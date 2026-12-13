// Two-player rooms. The directory only introduces players, it never simulates a match.
(() => {
  'use strict';
  const namespace = 'rimrush-hoops-v2-';
  const label = 'rimrush-game-v2';
  const revision = 22;
  const mismatch = '游戏版本不同，请双方刷新或更新游戏文件后重新开房';
  const offline = '连不上房间服务，请检查网络后重试';
  const timeout = '两端无法建立连接，请切换网络或连接同一 Wi-Fi 后重试';
  const lost = '对手已离开或连接中断，请重新开房';
  const invalid = '请输入 6 位数字房间号';
  const noop = () => {};
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0];

  // peerOptions is for deployments with their own PeerServer or temporary TURN credentials.
  function open({ code = '', onStatus = noop, onOpen = noop, onData = noop,
                  onClose = noop, peerOptions = {} } = {}) {
    let number = String(code).trim();
    const host = !number;
    let peer, active, done = false, lastSeen = 0, retryCount = 0;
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
      peer?.destroy();
      if (reason) onClose(reason);
    }
    // A browser can put the page in its back/forward cache with the UI still on screen.
    const leave = event => stop(event?.persisted ? '已离开游戏，请重新开房' : '');

    function sendFrame(frame) {
      if (done || !active?.open) return false;
      // Bound queuing in poor conditions so a frozen phone cannot fill the other one's memory.
      if (active.dataChannel.bufferedAmount > 512 * 1024) {
        stop('网络拥堵，请换一个稳定的网络重试');
        return false;
      }
      try {
        active.send(frame);
        return !done;
      } catch {
        stop(lost);
        return false;
      }
    }

    function ready(conn) {
      active = conn;
      clearTimeout(deadline);
      clearTimeout(reconnect);
      clearTimeout(pending.get(conn));
      pending.delete(conn);
      lastSeen = performance.now();
      heartbeat = setInterval(() => {
        if (performance.now() - lastSeen > 14000) return stop(lost);
        sendFrame(['keep']);
      }, 2000);
      onOpen(number);
    }

    function attach(conn) {
      if (!conn) return stop(offline);
      // A pending or rejected player must never take down the current match.
      if (done || conn.label !== label || pending.size >= 4) {
        conn.close();
        return;
      }
      const discard = () => {
        clearTimeout(pending.get(conn));
        pending.delete(conn);
        if (done) return;
        if (conn === active) stop(lost);
        else if (!host) stop(timeout);
      };
      pending.set(conn, setTimeout(() => {
        discard();
        conn.close();
      }, 18000));
      conn.on('error', discard);
      conn.on('close', discard);
      conn.on('open', () => {
        if (!done && !host) conn.send(['hello', number, revision]);
      });
      conn.on('data', packet => {
        if (done || !Array.isArray(packet)) return;
        const [type, value] = packet;
        if (active === conn) {
          lastSeen = performance.now();
          if (type === 'play' && value && typeof value === 'object') onData(value);
          return;
        }
        if (!pending.has(conn)) return;
        if (host && type === 'hello' && value === number) {
          if (packet[2] !== revision) {
            conn.send(['update']);
            discard();
            setTimeout(() => conn.close(), 800);
          } else if (active) {
            conn.send(['full']);
            discard();
            setTimeout(() => conn.close(), 800);
          } else {
            // The channel is ordered, so the welcome always precedes the first game frame.
            conn.send(['welcome', number, revision]);
            ready(conn);
          }
        } else if (!host && type === 'welcome' && value === number) {
          if (packet[2] !== revision) return stop(mismatch);
          ready(conn);
        } else if (!host && type === 'update') {
          stop(mismatch);
        } else if (!host && type === 'full') {
          stop('房间已满，请换一个房间号');
        }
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
        if (done || current !== peer || active) return;
        registered = true;
        retryCount = 0;
        clearTimeout(deadline);
        if (host) {
          onStatus('等待好友加入…', number);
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
        if (done || active || current !== peer) return;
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
      peer.on('disconnected', () => {
        // Losing the directory does not invalidate an established WebRTC channel.
        if (done || active || current !== peer) return;
        if (!host || !registered || ++retryCount > 3) return stop(offline);
        onStatus('正在恢复房间连接…', number);
        clearTimeout(deadline);
        deadline = setTimeout(() => stop(offline), 15000);
        reconnect = setTimeout(() => {
          if (done || active || current !== peer || !peer.disconnected) return;
          try { peer.reconnect(); } catch { stop(offline); }
        }, 1000 * retryCount);
      });
    }

    window.addEventListener('pagehide', leave);
    queueMicrotask(start);
    return { send: value => sendFrame(['play', value]), close: leave };
  }
  const lan = document.documentElement.hasAttribute('data-lan');
  function localRoom({code='', onStatus=noop, onOpen=noop, onData=noop, onClose=noop}) {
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
    window.addEventListener('pagehide',leave);
    socket.onopen=()=>socket.send(code||'open');
    socket.onmessage=e=>{
      if(closed)return;
      let frame;
      try{frame=JSON.parse(e.data)}catch{return}
      if(!Array.isArray(frame))return;
      const [kind,value]=frame;
      if(paired){
        if(kind==='play'&&value&&typeof value==='object')onData(value);
        return
      }
      clearTimeout(timer);
      if(kind==='error')return stop(value);
      if(!/^\d{6}$/.test(value))return stop(invalid);
      if(kind==='room')onStatus('等待同一 Wi-Fi 的好友加入…',value);
      if(kind==='paired'){paired=true;onOpen(value)}
    };
    socket.onerror=()=>stop('局域网连接失败，请检查电脑端服务');
    socket.onclose=()=>stop(lost);
    return {close:leave,send(value){
      if(!paired||closed||socket.readyState!==1)return false;
      if(socket.bufferedAmount>512*1024){stop('网络拥堵，请恢复连接后再试');return false}
      socket.send(JSON.stringify(['play',value]));return true
    }}
  }
  window.Rooms = { lan, open: lan ? localRoom : open };
})();
