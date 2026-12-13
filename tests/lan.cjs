// Only bind loopback here. Exercise the optional Wi-Fi relay without a cloud dependency.
const test=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events');
const {WebSocket}=require('../tools/ws');
const {openLan,monitorPeer}=require('../tools/lan.cjs');
const create=async (endpoint,first)=>{
 const client=new WebSocket(endpoint+'/duel',{origin:endpoint.replace('ws:','http:')});
 await once(client,'open');
 const ready=once(client,'message');
 client.send(first);
 const [reply]=await ready;
 return [client,JSON.parse(reply)]
};
test('Wi-Fi relay pairs two guests, preserves order, rejects extra joins and releases rooms',{timeout:10000},async t=>{
 const relay=openLan('127.0.0.1',0);t.after(()=>relay.stop());
 await once(relay,'listening');
 const endpoint='ws://127.0.0.1:'+relay.address().port;
 const homepage=endpoint.replace('ws:','http:')+'/rim-rush/';
 assert.match(await(await fetch(homepage)).text(),/data-lan/);
 assert.equal((await fetch(homepage+'vendor/qrcode.js')).status,200);
 assert.equal((await fetch(homepage+'README.md')).status,404);
 const [a,[r,code]]=await create(endpoint,'open');
 assert.equal(r,'room');assert.match(code,/^[1-9]\d{5}$/);
 const pair=once(a,'message');
 const [b,[guest,res]]=await create(endpoint,code);
 assert.equal(guest,'paired');assert.equal(res,code);
 assert.deepEqual(JSON.parse((await pair)[0]),['paired',code]);
 const [,busy]=await create(endpoint,code);assert.match(busy[1],/已满/);
 const messages=[];
 let resolve;
 const complete=new Promise(done=>resolve=done);
 b.on('message',data=>{messages.push(JSON.parse(data)[1].tick);if(messages.length===150)resolve()});
 for(let i=0;i<150;i++)a.send(JSON.stringify(['play',{tick:i}]));
 await complete;
 assert.deepEqual(messages,Array.from({length:150},(_,i)=>i));
 const answer=once(a,'message');b.send(JSON.stringify(['play',{t:'input'}]));
 assert.deepEqual(JSON.parse((await answer)[0]),['play',{t:'input'}]);
 const depart=once(a,'close');b.close();await depart;
 const [,late]=await create(endpoint,code);
 assert.match(late[1],/不存在/)
});

test('Wi-Fi tolerates delayed pongs and accepts regular game traffic as a heartbeat',()=>{
 const {EventEmitter}=require('node:events');
 const client=new EventEmitter();
 let closed=0,pings=0;
 Object.assign(client,{readyState:WebSocket.OPEN,ping(){pings++},terminate(){closed++}});
 const pulse=monitorPeer(client);
 pulse();pulse();
 client.emit('message','input');
 pulse();pulse();
 client.emit('pong');
 pulse();pulse();pulse();
 assert.equal(pings,7);
 assert.equal(closed,0);
 pulse();
 assert.equal(closed,1);
 client.readyState=WebSocket.CLOSED;
 pulse();assert.equal(closed,1)
});
