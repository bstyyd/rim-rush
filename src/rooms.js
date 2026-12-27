// Star topology: every remote player has one ordered channel to the host.
// The sender id belongs to the channel, never to a field supplied by a client.
(() => {
  'use strict';
  const namespace = 'rimrush-hoops-v2-';
  const label = 'rimrush-game-v2';
  const revision = '3.5.0-203510023ab0';
  const full = '房间已满，请换一个房间号';
  const busy = '本场擂台已开始，请等房主重新开局';
  const validSize = n => [1, 3, 5].includes(n);
  const mismatch = '游戏版本不同，请双方刷新或更新游戏文件后重新开房';
  const offline = '连不上房间服务，请检查网络后重试';
  const timeout = '两端无法建立连接，请切换网络或连接同一 Wi-Fi 后重试';
  const lost = '对手已离开或连接中断，请重新开房';
  const invalid = '请输入 6 位数字房间号';
  const noop = () => {};
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0];

  // peerOptions is for deployments with their own PeerServer or temporary TURN credentials.
  function open({ code = '', onStatus = noop, onOpen = noop, onData = noop,
                  onClose = noop, peerOptions = {}, size = 1, onJoin = noop, onPart = noop } = {}) {
    let number = String(code).trim();
    const host = !number;
    if (!validSize(size)) size = 1;
    let peer, opened = false, done = false, locked = false, retryCount = 0, nextId = 1;
    const connections = new Map();
    const settled = () => opened && (!host || size === 1);
    let deadline, heartbeat, reconnect;
    const pending = new Map();

    function stop(reason) {
      if (done) return;
      done = true;
      window.removeEventListener('pagehide', leave);
      clearTimeout(deadline);
      clearTimeout(reconnect);
      clearInterval(heartbeat);
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
      connections.clear();
      peer?.destroy();
      if (reason) onClose(reason);
    }
    // A browser can put the page in its back/forward cache with the UI still on screen.
    const leave = event => stop(event?.persisted ? '已离开游戏，请重新开房' : '');

    function discard(conn) {
      clearTimeout(pending.get(conn));
      pending.delete(conn);
      if (done) return;
      const id = conn.slot;
      if (connections.get(id) === conn) {
        connections.delete(id);
        if (host && size > 1) onPart(id);
        else stop(host || size === 1 ? lost : '房主已离开或连接中断');
      } else if (!host && !opened) stop(timeout);
    }
    function evict(conn, reason) {
      if (!conn || done) return;
      try { if (conn.open) conn.send(['refuse', reason]); } catch {}
      discard(conn);
      setTimeout(() => conn.close(), 400);
    }
    function transmit(conn, frame) {
      if (done || !conn?.open) return false;
      // Bound queues per channel. A sleeping spectator cannot stall the court.
      const bytes=conn.dataChannel?.bufferedAmount||0;
      if (redundant(frame,bytes)) return true;
      if (bytes > 512 * 1024) {
        evict(conn, '网络拥堵，请换一个稳定的网络重试');
        return false;
      }
      try { conn.send(frame); return !done; }
      catch { discard(conn); return false; }
    }
    function send(value, to) {
      const packet = ['play', value];
      if (host && Array.isArray(to)) {
        let sent=false;
        for(const id of to)sent=transmit(connections.get(id),packet)||sent;
        return sent;
      }
      if (!host || to !== undefined) return transmit(connections.get(host ? to : 0), packet);
      let sent = false;
      for (const c of connections.values()) sent = transmit(c, packet) || sent;
      return sent;
    }
    function announce(id) {
      if (opened || done) return;
      opened = true;
      clearTimeout(deadline);
      clearTimeout(reconnect);
      let lastCheck=performance.now();
      heartbeat = setInterval(() => {
        const now = performance.now();
        // The browser may deliver a suspended timer before its queued
        // messages. Allow one heartbeat exchange before evicting a peer.
        const resumed=now-lastCheck>6000;
        lastCheck=now;
        for (const c of connections.values()) {
          if(resumed)c.seen=Math.max(c.seen,now-9500);
          if (now - c.seen > 14000) evict(c, lost);
          else transmit(c, ['keep']);
        }
      }, 2000);
      onOpen(number, size, id);
    }
    function accept(conn, id) {
      clearTimeout(pending.get(conn));
      pending.delete(conn);
      conn.slot = host ? id : 0;
      conn.seen = performance.now();
      connections.set(conn.slot, conn);
      if (host && size > 1) onJoin(id);
      else announce(host ? 0 : id);
    }
    function attach(conn) {
      if (!conn) return stop(offline);
      if (done || conn.label !== label || pending.size >= Math.max(4, size * 3)) {
        conn.close();
        return;
      }
      pending.set(conn, setTimeout(() => {
        discard(conn);
        conn.close();
      }, 18000));
      conn.on('error', () => discard(conn));
      conn.on('close', () => discard(conn));
      conn.on('open', () => {
        if (!done && !host) transmit(conn, ['hello', number, revision]);
      });
      conn.on('data', packet => {
        if (done || !Array.isArray(packet)) return;
        const [type, value, build, count, id] = packet;
        if (connections.get(conn.slot) === conn) {
          conn.seen = performance.now();
          if (!host && type === 'refuse') return stop(typeof value === 'string' ? value : lost);
          if (type === 'play' && value && typeof value === 'object') onData(value, conn.slot);
          return;
        }
        if (!pending.has(conn)) return;
        if (host && type === 'hello' && value === number) {
          const reject = build !== revision ? 'update' : locked ? 'busy' :
            connections.size >= size * 2 - 1 ? 'full' : '';
          if (reject) {
            transmit(conn, [reject]);
            discard(conn);
            setTimeout(() => conn.close(), 500);
          } else {
            const slot = nextId++;
            if (transmit(conn, ['welcome', number, revision, size, slot])) accept(conn, slot);
          }
        } else if (!host && type === 'welcome' && value === number) {
          if (build !== revision || !validSize(count) || !Number.isSafeInteger(id) || id < 1) return stop(mismatch);
          size = count;
          accept(conn, id);
        } else if (!host && type === 'update') stop(mismatch);
        else if (!host && type === 'full') stop(full);
        else if (!host && type === 'busy') stop(busy);
      });
    }

    function start() {
      if (done) return;
      if (!host && !/^\d{6}$/.test(number)) return stop(invalid);
      if (!window.Peer || !window.RTCPeerConnection) {
        return stop('当前浏览器不支持联机，请使用新版 Chrome 或 Safari');
      }
      if (host && !number) number = String(100000 + random() % 900000);
      const id = namespace + (host ? number : 'guest-' + random() + '-' + random());
      onStatus(host ? '正在创建房间…' : '正在查找房间…', '');
      const defaults = window.peerjs?.util?.defaultConfig?.iceServers || [];
      try {
        peer = new Peer(id, {
          secure: true,
          config: { iceServers: [...defaults, { urls: 'stun:stun.cloudflare.com:3478' }] },
          ...peerOptions
        });
      } catch {
        return stop(offline);
      }
      const current = peer;
      let registered = false;
      deadline = setTimeout(() => stop(offline), 15000);
      peer.on('open', () => {
        if (done || current !== peer || settled()) return;
        registered = true;
        clearTimeout(reconnect);
        retryCount = 0;
        clearTimeout(deadline);
        if (host) {
          if (!opened) onStatus('等待好友加入…', number);
          if (size > 1) announce(0);
        } else {
          onStatus('正在连接房主…', number);
          attach(peer.connect(namespace + number, { label, reliable: true, serialization: 'json' }));
        }
      });
      peer.on('connection', conn => {
        if (!host || done || current !== peer) conn.close();
        else attach(conn);
      });
      peer.on('call', call => call.close());
      peer.on('error', error => {
        if (done || settled() || current !== peer) return;
        if (error.type === 'peer-unavailable') {
          if (!host) stop('房间不存在或已关闭，请核对房间号');
        } else if (error.type === 'unavailable-id') {
          if (registered || ++retryCount > 3) return stop('房间号已被占用，请重新开房');
          clearTimeout(deadline);
          if (host) number = '';
          // PeerJS destroys the old instance immediately after reporting a collision.
          // Its disconnected event must not cancel the replacement room.
          peer = null;
          queueMicrotask(start);
        } else if (error.type === 'webrtc') {
          // ICE candidate errors are not fatal. The per-connection timer handles failure.
        } else if (!registered || !host) {
          stop(offline);
        }
      });
      function retryDirectory() {
        if(done||settled()||current!==peer||!peer.disconnected||peer.destroyed)return;
        clearTimeout(reconnect);
        retryCount++;
        // Once a team room is live its ordered data channels do not
        // depend on the public directory. Keep the match during outages.
        if(!opened&&retryCount>3)return stop(offline);
        reconnect=setTimeout(()=>{
          if(done||settled()||current!==peer||!peer.disconnected||peer.destroyed)return;
          try{peer.reconnect()}catch{retryDirectory()}
        },Math.min(8000,1000*retryCount))
      }
      peer.on('disconnected', () => {
        if(done||settled()||current!==peer)return;
        if(!host||!registered)return stop(offline);
        onStatus('正在恢复房间连接…',number);
        clearTimeout(deadline);
        if(!opened)deadline=setTimeout(()=>stop(offline),15000);
        retryDirectory()
      });
    }

    window.addEventListener('pagehide', leave);
    queueMicrotask(start);
    return { send, close: leave, lock(v) { if (host) locked = !!v; },
      drop(id, reason = busy) { if (host) evict(connections.get(id), reason); } };
  }
  // A later snapshot supersedes motion. Never shed inputs or results.
  function redundant(frame,bytes){
    const m=frame[1];
    return bytes>12288&&frame[0]==='play'&&m?.t==='world'&&m.s?.winner===null&&
      m.cd!==1&&m.fx?.every(e=>e.type==='bounce');
  }
  const lan = document.documentElement.hasAttribute('data-lan');
  function localRoom({code='', size=1, onStatus=noop, onOpen=noop, onData=noop,
                      onClose=noop, onJoin=noop, onPart=noop}={}) {
    let paired=false, closed=false;
    const socket=new WebSocket('ws://'+location.host+'/duel');
    const timer=setTimeout(()=>stop('局域网房间连接超时，请检查电脑端服务'),10000);
    const leave=event=>stop(event?.persisted?'已离开游戏，请重新开房':'');
    function stop(reason) {
      if(closed)return;
      closed=true;
      clearTimeout(timer);
      window.removeEventListener('pagehide',leave);
      socket.close();
      if(reason)onClose(reason)
    }
    function transmit(frame) {
      if(!paired||closed||socket.readyState!==1)return false;
      if(redundant(frame,socket.bufferedAmount))return true;
      if(socket.bufferedAmount>512*1024){stop('网络拥堵，请恢复连接后再试');return false}
      socket.send(JSON.stringify(frame));return true
    }
    window.addEventListener('pagehide',leave);
    socket.onopen=()=>socket.send(JSON.stringify([code?'join':'host',code||size,revision]));
    socket.onmessage=e=>{
      if(closed)return;
      let frame;
      try{frame=JSON.parse(e.data)}catch{return}
      if(!Array.isArray(frame))return;
      const [kind,value,from,id,build]=frame;
      if(kind==='error')return stop(value);
      if(paired){
        if(kind==='play'&&value&&typeof value==='object')onData(value,from);
        else if(!code&&kind==='join')onJoin(value);
        else if(!code&&kind==='part')onPart(value);
        return
      }
      clearTimeout(timer);
      if(!/^\d{6}$/.test(value))return stop(invalid);
      if(kind==='room')onStatus('等待同一 Wi-Fi 的好友加入…',value);
      if(kind==='paired'){
        if(!validSize(from)||build!==revision)return stop(mismatch);
        paired=true;onOpen(value,from,id)
      }
    };
    socket.onerror=()=>stop('局域网连接失败，请检查电脑端服务');
    socket.onclose=()=>stop(lost);
    return {close:leave,send:(value,to)=>transmit(['play',value,to]),
      lock:v=>!code&&transmit(['lock',!!v]),drop:id=>!code&&transmit(['drop',id])}
  }
  window.Rooms = { lan, revision, open: lan ? localRoom : open };
})();
