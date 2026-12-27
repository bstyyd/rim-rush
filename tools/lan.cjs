'use strict';
// Optional two-player relay for trusted Wi-Fi networks. No external services,
// directory listing or filesystem writes. Both browsers keep the same host simulation.
const http=require('node:http');
const os=require('node:os');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {WebSocketServer,WebSocket}=require('./ws');
const qr=require('../vendor/qrcode.js');
const root=path.resolve(__dirname,'..');
const mime={'.json':'application/json','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.mp3':'audio/mpeg','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'};
const isPrivate=ip=>/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip);
function addresses(){
 const priority=name=>/wlan|wi-?fi|wireless|无线/i.test(name)?0:/virtual|vmware|docker|vpn|wsl/i.test(name)?2:1;
 const devices=Object.entries(os.networkInterfaces()).sort(([a],[b])=>priority(a)-priority(b));
 const ips=devices.flatMap(([,list])=>list).filter(p=>p&&!p.internal&&
  (p.family==='IPv4'||p.family===4)&&isPrivate(p.address)).map(p=>p.address);
 return [...new Set(ips)]
}
// Game input is also a sign of life. A single delayed pong can be caused by
// a phone changing radio state or the relay pausing under load.
function monitorPeer(socket){
 let missed=0;
 const active=()=>{missed=0};
 socket.on('pong',active);
 socket.on('message',active);
 return ()=>{
  if(socket.readyState!==WebSocket.OPEN)return;
  if(missed>=3){socket.terminate();return}
  missed++;socket.ping()
 }
}
function openLan(ip='127.0.0.1',port=38178){
 if(ip!=='127.0.0.1'&&!addresses().includes(ip))throw new Error('仅能选择本机的局域网地址');
 const rooms=new Map(),wss=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false});
 const origin=()=>ip+':'+server.address().port;
 const server=http.createServer((request,response)=>{
  if(request.headers.host!==origin()||!['GET','HEAD'].includes(request.method)){
   response.writeHead(403);return response.end()
  }
  let file=request.url.split('?')[0].replace(/^\/rim-rush\//,'/');
  if(file==='/')file='/index.html';
  if(!/^\/(index\.html|play\.html|start\.html|version\.json|style\.css|battle\.css|src\/[a-z]+\.js|vendor\/(qrcode|peerjs.min)\.js|manifest\.webmanifest|assets\/[\w-]+\.(webp|svg|png|mp3))$/.test(file)){
   response.writeHead(404);return response.end()
  }
  fs.readFile(path.join(root,file),(err,data)=>{
   if(err){response.writeHead(404);return response.end()}
   if(file==='/index.html')data=data.toString().replace('<html lang="zh-CN">','<html lang="zh-CN" data-lan>');
   response.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
   response.end(data)
  })
 });
 server.on('upgrade',(req,socket,head)=>{
  if(req.headers.host!==origin()||req.headers.origin!=='http://'+origin()||req.url!=='/duel'||wss.clients.size>=40)return socket.destroy();
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
 });
 wss.on('connection',socket=>{
  let room,id=0;
  socket.pulse=monitorPeer(socket);
  const timer=setTimeout(()=>socket.terminate(),5000);
  function send(user,msg,body){
   if(user?.readyState!==WebSocket.OPEN)return;
   const m=msg[1];
   if(user.bufferedAmount>12288&&msg[0]==='play'&&m?.t==='world'&&m.s?.winner===null&&
      m.cd!==1&&Array.isArray(m.fx)&&m.fx.every(e=>e?.type==='bounce'))return;
   if(user.bufferedAmount>512*1024)return user.terminate();
   user.send(body??JSON.stringify(msg))
  }
  const fail=msg=>{send(socket,['error',msg]);socket.close()};
  const pair=(user,slot)=>send(user,['paired',room.code,room.size,slot,room.version]);
  socket.on('message',(data,binary)=>{
   if(binary||socket.readyState!==WebSocket.OPEN)return socket.close();
   let packet;
   try{packet=JSON.parse(data)}catch{return fail('游戏版本不同，请刷新后重新开房')}
   if(!Array.isArray(packet))return fail('请刷新游戏后重新开房');
   const [kind,value,arg]=packet;
   if(room){
    // Sender identity is taken from this socket. Guests have no relay controls.
    if(!id&&kind==='lock'){room.locked=!!value;return}
    if(!id&&kind==='drop'){
     const peer=room.guests.get(value);
     if(peer){send(peer,['error','已离开房间，请重新加入']);peer.close()}
     return
    }
    if(kind!=='play'||!value||typeof value!=='object')return;
    const msg=['play',value,id];
    if(id)return send(room.host,msg);
    if(Array.isArray(arg)){
     if(arg.length>9||!arg.every(Number.isSafeInteger))return;
     const body=JSON.stringify(msg);
     for(const recipient of new Set(arg))send(room.guests.get(recipient),msg,body);
     return
    }
    if(arg!=null)return send(room.guests.get(arg),msg);
    for(const guest of room.guests.values())send(guest,msg);
    return
   }
   clearTimeout(timer);
   if(typeof arg!=='string'||!/^[a-zA-Z0-9.-]{1,64}$/.test(arg))return fail('游戏版本不同，请刷新后重新开房');
   if(kind==='host'&&[1,3,5].includes(value)){
    let code;
    do{code=String(crypto.randomInt(100000,1000000))}while(rooms.has(code));
    room={code,host:socket,size:value,version:arg,guests:new Map(),next:1};
    rooms.set(code,room);
    send(socket,['room',code]);
    if(value>1)pair(socket,0);
    return
   }
   if(kind!=='join'||!rooms.has(value))return fail('房间不存在或已关闭，请核对房间号');
   const found=rooms.get(value);
   if(found.version!==arg)return fail('游戏版本不同，请双方刷新后重新开房');
   if(found.locked)return fail('本场擂台已开始，请等房主重新开局');
   if(found.guests.size>=found.size*2-1)return fail('房间已满，请换一个房间号');
   if(found.host.readyState!==WebSocket.OPEN)return fail('房主已离开');
   room=found;id=room.next++;room.guests.set(id,socket);
   pair(socket,id);
   if(room.size===1)pair(room.host,0);
   else send(room.host,['join',id])
  });
  socket.on('error',()=>socket.terminate());
  socket.on('close',()=>{
   clearTimeout(timer);
   if(!room||rooms.get(room.code)!==room)return;
   room.guests.delete(id);
   if(id&&room.size>1)return send(room.host,['part',id]);
   rooms.delete(room.code);
   if(id)room.host.close();
   for(const user of room.guests.values()){
    send(user,['error','房主已离开或连接中断']);user.close()
   }
  })
 });
 const timer=setInterval(()=>{
  for(const ws of wss.clients)ws.pulse()
 },4000).unref();
 server.once('close',()=>{clearInterval(timer);wss.close()});
 server.stop=()=>{for(const ws of wss.clients)ws.terminate();server.close()};
 return server.listen(port,ip)
}
module.exports={openLan,addresses,monitorPeer};
if(require.main===module){
 const wifi=process.argv.includes('--wifi');
 const preferred=process.argv.find(arg=>arg.startsWith('--ip='))?.slice(5);
 const candidates=addresses();
 const ips=wifi?(preferred?candidates.filter(ip=>ip===preferred):candidates.slice(0,1)):['127.0.0.1'];
 if(!ips.length){console.error('没有找到局域网地址。请连接 Wi-Fi 后重试。');process.exitCode=1}
 for(const ip of ips){
  const server=openLan(ip,38178);
  server.on('error',err=>{
   process.exitCode=1;
   if(err.code==='EADDRINUSE')console.error('局域网端口已占用。如果已开房，请返回原来的启动窗口。');
   else console.error('启动失败',ip,err.code)
  });
  server.on('listening',()=>{
   const addr='http://'+ip+':38178/rim-rush/';
   const code=qr(0,'M');code.addData(addr);code.make();
   console.log('\n'+code.createASCII(1,2));
   console.log('街球对决   /   '+addr);
   console.log('所有设备连接同一 Wi-Fi，扫同一个码进入。保持此窗口打开，按 Ctrl+C 停止。');
   // Only the Windows launcher requests an interactive local welcome screen.
   if(wifi&&process.platform==='win32'&&process.argv.includes('--show')){
    const {execFile}=require('node:child_process');
    execFile('explorer.exe',[addr+'#phones'],{windowsHide:true},()=>{});
    console.log('若扫码页未打开，可在电脑浏览器访问 '+addr+'#phones')
   }
  })
 }
}
