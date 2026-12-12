// Fixed 60 Hz. X and Y are on the court, Z is height above the court.
(() => {
  'use strict';
  const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  const X = x => clamp(x, 90, 1190);
  const Y = y => clamp(y, 440, 570);
  const axis = n => Number.isFinite(n) ? clamp(n, -1, 1) : 0;
  const toward = (p, q) => Math.sign(q.x - p.x) || p.face;
  const addEnergy = (p, n) => { p.energy = Math.min(4, Math.round((p.energy + n) * 100) / 100); };
  const keys = ['s1', 's2', 'ult', 'evade', 'atk'];
  const evadeCD = 12 * 60;

  // A move is a short timeline. Travel and range are separate: a stopped
  // drive can still reach an opponent, while a dunk only hits on landing.
  const drive = (name, desc, cd, travel, damage, extra) => ({
    name, desc, cd, pose: 'drive', frames: 36, travel, reach: 140, width: 42,
    damage, lift: 58, push: 10, ...extra
  });
  const shot = (name, desc, cd, speed, damage, extra) => ({
    name, desc, cd, pose: 'shoot', frames: 35, travel: 0, reach: 1140, width: 30,
    damage, speed, count: 1, jump: 45, lift: 24, push: 7, ...extra
  });
  const slam = (name, desc, cd, travel, damage, extra) => ({
    name, desc, cd, pose: 'dunk', frames: 47, travel, reach: 164, width: 68,
    damage, jump: 140, lift: 88, push: 13, ...extra
  });
  const skills = [
    [
      drive('重装突破', '顶住硬直向前强突，撞飞同路对手。', 5, 436, 23, { armor: 30, width: 52 }),
      slam('战斧劈扣', '跃向对手，腾空护体，落地震飞附近敌人。', 7, 355, 30, { armor: 26 }),
      slam('君临禁区', '带球撞开防线，腾空追身重扣。', 0, 670, 43, { rush: 13, reach: 228, width: 94 })
    ], [
      shot('曼巴后仰', '后跳避开近攻，在空中打出快球。', 5, 24, 20, { travel: -157, jump: 77, evade: 12 }),
      drive('转身切入', '近身转到背后，反向挑飞对手。', 6, 290, 23, { cross: true, evade: 10, lift: 92 }),
      shot('绝杀时刻', '后仰连投三发，末球强力击退。', 0, 29, 18, { travel: -188, count: 3, frames: 54, jump: 97, aim: 56, push: 17 })
    ], [
      shot('接球速射', '原地快速连投两球，封住直线。', 4, 28, 11, { frames: 27, count: 2, jump: 17 }),
      shot('无球绕切', '绕过近处对手，回身打出一记快投。', 6, 24, 22, { travel: 285, cross: true, evade: 11, aim: 26 }),
      shot('佛光普照', '短时间内连续六投，追瞄对手的跑位。', 0, 27, 9, { frames: 74, count: 6, aim: 85, width: 42 })
    ], [
      drive('低位背打', '架肩挤入内线，击中后长时间硬直。', 5, 195, 22, { armor: 26, push: 3, stun: 37 }),
      shot('翻身直臂', '高高跃起，以大弧线打出中距离重投。', 6, 19, 29, { jump: 89, travel: -83, reach: 630, width: 51, lift: 65 }),
      shot('天际中投', '抢占中距离，以大范围的高弧线球重击。', 0, 22, 54, { travel: 205, frames: 49, jump: 125, aim: 72, width: 64, r: 41, lift: 108 })
    ], [
      drive('交叉变向', '斜向切入，横跨球道打出挑击。', 5, 350, 19, { zig: 39, track: 93, lift: 98, evade: 9 }),
      shot('侧撤跳投', '向侧后方撤步，瞄准原球道投射。', 6, 23, 22, { travel: -125, strafe: 57, aim: 82, evade: 11 }),
      slam('风车暴扣', '变向穿越防线，从背后完成风车扣篮。', 0, 612, 55, { cross: true, track: 132, jump: 163, width: 96 })
    ], [
      shot('节奏急停', '突进急停抛投。蛇形突破命中后可提前接此招。', 4, 22, 21, { travel: 270, jump: 54, aim: 55, lift: 51 }),
      drive('蛇形突破', '先慢后快地变向穿过对手，命中后可接急停。', 6, 392, 23, { cross: true, zig: 63, track: 110, evade: 20, frames: 39, stun: 35, push: 6 }),
      drive('雷霆变奏', '一慢一快连续变向，突袭异侧对手。', 0, 770, 53, { cross: true, zig: 74, track: 132, width: 72, frames: 47, lift: 115, push: 19 })
    ], [
      { name: '禁区封锁', desc: '短时格挡，挡下攻击后立即追身反扣。', cd: 7, pose: 'block', frames: 54, travel: 0, reach: 220, width: 78 },
      slam('空接暴扣', '高高跃起，追踪斜前方的对手。', 6, 410, 25, { track: 95, jump: 173, width: 86 }),
      slam('遮天蔽日', '长臂飞扑，砸出横跨球场纵深的震波。', 0, 536, 55, { width: 140, reach: 258, lift: 128 })
    ], [
      shot('闪电出手', '极短前摇的直线远投，距离越远伤害越高。', 4, 32, 15, { frames: 21, far: 11, jump: 18 }),
      shot('底角漂移', '滑向另一条球道，远距离斜射。', 6, 24, 15, { travel: -245, strafe: 93, aim: 130, far: 15, evade: 10 }),
      shot('绝境三分', '跳投一记高速远射，拉开距离可增伤。', 0, 35, 45, { travel: -190, aim: 104, far: 22, width: 50, r: 36, lift: 86 })
    ], [
      drive('虚晃试探', '佯退骗招，再跨步贴近并挑起对手。', 5, 314, 22, { fake: 79, evade: 14, frames: 43, lift: 85 }),
      drive('真理背打', '护住球强推近身对手，便于接普攻。', 5, 154, 21, { reach: 166, armor: 24, stun: 33, push: 2 }),
      shot('冷血终结', '假动作后撤，冷静连投两记重球。', 0, 22, 27, { travel: -216, count: 2, frames: 53, width: 49, aim: 84, r: 32 })
    ], [
      slam('铁血怒吼', '震开身周对手，短时间免疫硬直。', 7, 0, 19, { frames: 27, reach: 240, width: 122, jump: 13, armor: 107, push: 19 }),
      drive('狼王长臂', '大步上前，以长臂从远处将对手挑飞。', 5, 205, 24, { reach: 236, width: 57, lift: 117 }),
      slam('狼啸山林', '跃入人群，以巨大冲击波震飞对手。', 0, 420, 53, { reach: 405, width: 132, jump: 158, push: 23 })
    ], [
      drive('黑甲重装', '更远的强突，附带护甲和纵深追踪。', 4, 567, 28, { armor: 38, track: 90, width: 67, lift: 85 }),
      slam('暗炎战斧', '跃进时追加一次撞击，落地大范围震飞。', 6, 462, 30, { rush: 9, reach: 224, width: 92, armor: 28 }),
      slam('暗夜君临', '长距离撞击追身，战斧重扣撼动全场。', 0, 880, 54, { rush: 16, reach: 298, width: 139, track: 130, jump: 158 })
    ], [
      shot('幻影后仰', '延长闪避，后仰接两记追踪快投。', 4, 29, 14, { travel: -194, jump: 97, evade: 19, count: 2, aim: 76 }),
      drive('曼巴瞬步', '快速穿过对手，反身打出高浮空。', 5, 443, 30, { cross: true, track: 104, width: 71, evade: 19, lift: 115 }),
      shot('终场幻影', '空中连投五发，逐球重新瞄准。', 0, 34, 14, { count: 5, frames: 58, travel: -220, jump: 119, aim: 132, width: 55, push: 20 })
    ]
  ];
  const counter = slam('', '', 0, 640, 32, { frames: 32, reach: 192, width: 89, track: 110, jump: 90 });
  const basics = [
    { pose: 'jab',  frames: 16, damage: 5, reach: 142, width: 37, push: 2, stun: 19 },
    { pose: 'jab',  frames: 16, damage: 5, reach: 151, width: 38, push: 3, stun: 20 },
    { pose: 'hook', frames: 20, damage: 7, reach: 155, width: 42, push: 3, stun: 26, lift: 60 },
    { pose: 'hook', frames: 29, damage: 10, reach: 168, width: 45, push: 15, stun: 31, lift: 96 }
  ];
  const health = [318, 287, 278, 310, 286, 276, 307, 272, 296, 310, 354, 322];
  const speed = [6.1, 6.6, 6.2, 5.7, 6.8, 7.1, 6, 6.55, 6.2, 6.0, 6.8, 7.2];
  function player(id, side) {
    if (!Number.isInteger(id) || !skills[id]) id = side;
    return {
      id, x: side ? 886 : 394, y: 505, z: 0, face: side ? -1 : 1,
      hp: health[id], maxHp: health[id], energy: 1, cd: [0, 0, 0],
      pose: 'idle', phase: 0, combo: 0, inv: 0, stun: 0, armor: 0, skill: -1,
      held: 0, buf: [0, 0, 0, 0, 0], chain: 0, chainT: 0, comboT: 0, damage: 0,
      vx: 0, vz: 0, act: null
    };
  }
  function create(a, b) {
    return { p: [player(a, 0), player(b, 1)], time: 4500, winner: null, frame: 0, balls: [], events: [] };
  }
  function emit(s, type, side, pos, skill = -1, damage = 0) {
    s.events.push({ type, side, x: pos.x, y: pos.y, z: pos.z, skill, damage });
  }
  function buffer(p, input) {
    let bits = 0;
    keys.forEach((key, i) => {
      const bit = 1 << i;
      if (input[key]) bits |= bit;
      if (bits & bit && !(p.held & bit)) p.buf[i] = 13;
      else if (p.buf[i]) p.buf[i]--;
    });
    p.held = bits;
  }
  // The only information stored about a move in progress is its timeline
  // cursor and targets. A JSON snapshot can resume on the exact next frame.
  function definition(p) {
    if (p.act.counter) return counter;
    if (p.skill < 0) return basics[p.act.index];
    return skills[p.id][p.skill];
  }
  function begin(s, side, slot, riposte = false) {
    const p = s.p[side], q = s.p[1 - side];
    p.face = toward(p, q);
    p.skill = slot;
    const index = slot < 0 && p.chainT ? p.chain : 0;
    p.act = { t: 0, index, counter: riposte, hit: false };
    const m = definition(p);
    p.pose = m.pose;
    p.phase = 0;
    p.z = p.vz = p.vx = 0;
    p.buf.fill(0);
    if (slot < 0) {
      p.chain = (index + 1) % 4;
      p.chainT = m.frames + 21;
    } else {
      p.chainT = 0;
      if (slot === 2) p.energy = 0;
      else if (!riposte) p.cd[slot] = m.cd * 60;
      p.inv = Math.max(p.inv, slot === 2 || riposte ? m.frames : m.evade || 0);
      p.armor = Math.max(p.armor, m.armor || 0);
      emit(s, slot === 2 ? 'ult' : 'cast', side, p, slot);
    }
    const distance = Math.abs(q.x - p.x);
    const limit = m.travel ?? 22;
    const dx = limit < 0 ? limit : Math.min(limit, Math.max(0, distance - (m.cross ? -92 : 91)));
    const track = m.track ?? (m.pose === 'dunk' ? 50 : 0);
    const dy = m.strafe ? (p.y > 505 ? -1 : 1) * m.strafe : clamp(q.y - p.y, -track, track);
    Object.assign(p.act, { x: p.x, y: p.y, dir: p.face, dx: dx * p.face, dy });
    if (m.pose === 'dunk') {
      const end = X(p.x + dx * p.face);
      const side = (m.cross && end !== q.x ? Math.sign(q.x - end) : p.face);
      p.act.rim = end + side * 103;
      p.act.board = side;
    }
  }
  function evade(s, i) {
    const p = s.p[i], q = s.p[1 - i];
    emit(s, 'evade', i, p);
    const back = q.x - q.face * 107;
    p.x = X(back < 90 || back > 1190 ? q.x + q.face * 107 : back);
    p.y = q.y;
    p.face = toward(p, q);
    p.stun = p.vz = p.vx = p.z = p.armor = 0;
    p.energy = Math.round((p.energy - 1) * 100) / 100;
    p.cd[2] = evadeCD;
    p.inv = 51;
    p.pose = 'evade';
    p.phase = 0;
    p.buf.fill(0);
    q.combo = q.comboT = q.damage = 0;
  }
  function launch(s, side, m, last) {
    const p = s.p[side], q = s.p[1 - side];
    const x = p.x + p.face * 74;
    const dist = Math.max(0, (q.x - x) * p.face);
    const flight = Math.max(1, dist / m.speed);
    const aim = m.aim || 0;
    const ball = {
      owner: side, skill: p.skill, serial: s.frame * 2 + side, last, x, y: p.y, z: p.z + 193,
      r: m.r || (p.skill === 2 ? 29 : 21), startZ: p.z + 193,
      vx: m.speed * p.face, vy: clamp(q.y - p.y, -aim, aim) / flight,
      age: 0, flight, distance: 0
    };
    s.balls.push(ball);
    emit(s, 'shot', side, ball, p.skill);
  }
  function animate(s, side, hits) {
    const p = s.p[side], q = s.p[1 - side], a = p.act, m = definition(p);
    const t = ++a.t;
    const k = p.phase = t / m.frames;
    const dunk = m.pose === 'dunk', shoot = m.pose === 'shoot';
    const u = clamp((k - (dunk ? .18 : m.fake ? .24 : .04)) /
      (dunk ? .5 : shoot ? .36 : .45), 0, 1);
    // Gilgeous-Alexander hesitates, then accelerates through his change of direction.
    const tempo = p.id===5 && m.zig ? (u<.38 ? u*.46 : .1748+(u-.38)*.8252/.62) : u;
    const ease = tempo * tempo * (3 - 2 * tempo);
    const fake = m.fake && k < .49 ? -a.dir * m.fake * Math.sin(Math.PI * k / .49) : 0;
    p.x = X(a.x + a.dx * ease + fake);
    p.y = Y(a.y + a.dy * ease + (m.zig || 0) * (a.y > 505 ? -1 : 1) * Math.sin(u * Math.PI));
    if (m.cross && dunk && k >= .455) p.face = a.board;
    else if (m.cross && u >= .9) p.face = toward(p, q);
    if (dunk) p.z = 4 * m.jump * u * (1 - u);
    if (shoot) {
      p.z = k >= .93 ? 0 : m.jump * Math.sin(Math.max(0, (k - .07) / .86) * Math.PI);
      for (let j = 0; j < m.count; j++) {
        const release = Math.round(m.frames * (.42 + j * .37 / Math.max(1, m.count - 1)));
        if (t === release) launch(s, side, m, j === m.count - 1);
      }
      return;
    }
    const dx = (q.x - p.x) * p.face, dy = Math.abs(q.y - p.y);
    if (dunk) {
      if (m.rush && !a.rushed && u >= .15 && u < .96 && Math.abs(dx) < 207 && dy <= m.width) {
        a.rushed = true;
        hits.push({ side, slot: p.skill, m: { damage: m.rush, push: 0, lift: 45, stun: 25 } });
      }
      if (t === Math.ceil(.68 * m.frames)) {
        const center = m.travel === 0 ? 0 : 65;
        emit(s, 'land', side, { x: p.x + p.face * center, y: p.y, z: 0 }, p.skill);
        if (Math.abs(dx - center) <= m.reach && dy <= m.width) hits.push({ side, slot: p.skill, m });
      }
      return;
    }
    if (m.pose === 'block' || a.hit) return;
    const active = p.skill < 0 ? k >= .35 && k <= .54 : k >= (m.cross || m.fake ? .5 : .29) && k <= .7;
    if (active && dx >= -38 && dx <= m.reach && dy <= m.width && q.z < 153) {
      a.hit = true;
      hits.push({ side, slot: p.skill, m });
    }
  }
  function quickStop(p) {
    return p.id===5 && p.skill===1 && p.act?.hit && p.phase>=.55 && !p.cd[0];
  }
  function control(s, i, input, hits) {
    const p = s.p[i], q = s.p[1 - i];
    buffer(p, input);
    for (let k = 0; k < 3; k++) if (p.cd[k]) p.cd[k]--;
    if (p.inv) p.inv--;
    if (p.armor) p.armor--;
    if (p.chainT) p.chainT--;
    if (p.comboT && !--p.comboT) p.combo = p.damage = 0;
    if (p.stun) {
      if (p.buf[3] && !p.cd[2] && p.energy >= 1 && p.pose === 'hurt') {
        evade(s, i);
        return;
      }
      p.x = X(p.x + p.vx);
      p.vx *= .87;
      p.z = Math.max(0, p.z + p.vz);
      p.vz -= 1.1;
      p.phase = Math.min(1, p.phase + .06);
      if (!--p.stun) p.vx = p.vz = p.z = 0;
      return;
    }
    if (p.pose === 'evade' && p.inv > 42) { p.phase += .1; return; }
    if (p.act && p.act.t >= definition(p).frames) p.act = null;
    // Holding attack with a direction chases until the next normal would connect.
    // A stationary press still swings freely, including intentional whiffs.
    const x = axis(input.x), y = axis(input.y);
    const normal = basics[p.chainT ? p.chain : 0];
    const inRange = Math.abs(q.x - p.x) <= normal.reach + 17 && Math.abs(q.y - p.y) <= normal.width;
    const chase = input.atk && (x || y) && !inRange;
    // A connected normal can be cancelled into a special during recovery.
    if (quickStop(p) && p.buf[0]) begin(s, i, 0);
    else if (!p.act || (p.skill < 0 && p.act.hit && p.phase > .48)) {
      if (p.buf[2] && p.energy >= 4) begin(s, i, 2);
      else if (p.buf[0] && !p.cd[0]) begin(s, i, 0);
      else if (p.buf[1] && !p.cd[1]) begin(s, i, 1);
      else if (!p.act && !chase && (p.buf[4] || input.atk)) begin(s, i, -1);
    }
    if (p.act) { animate(s, i, hits); return; }
    walk(p, q, x, y);
  }
  function walk(p, q, x, y) {
    const v = speed[p.id] / Math.max(1, Math.hypot(x, y));
    p.x = X(p.x + v * x);
    p.y = Y(p.y + v * y * .43);
    p.z = 0;
    p.face = toward(p, q);
    p.skill = -1;
    p.pose = x || y ? 'run' : 'idle';
    p.phase = (p.phase + (x || y ? .042 : .015)) % 1;
  }
  // Test the swept paths, so two fast shots cannot pass through each other
  // between ticks. The two court lanes and the height of a lob both matter.
  function clash(s) {
    const balls=s.balls;
    if (balls.length < 2) return;
    const spent = new Set();
    for (let i=0; i<balls.length; i++) {
      const a=balls[i];
      if (spent.has(a)) continue;
      for (let j=i+1; j<balls.length; j++) {
        const b=balls[j];
        if (spent.has(b) || a.owner===b.owner || a.vx*b.vx>=0) continue;
        const t=clamp((b.x-a.x)/(a.vx-b.vx),0,1);
        const dx=a.x-b.x+(a.vx-b.vx)*t, dy=a.y-b.y+(a.vy-b.vy)*t;
        if (Math.hypot(dx,dy*1.3,a.z-b.z) > a.r+b.r) continue;
        const major=a.skill===2, other=b.skill===2, equal=major===other;
        if (equal || other) spent.add(a);
        if (equal || major) spent.add(b);
        const shot=major?a:b;
        emit(s,equal?'clash':'break',shot.owner,{
          x:(a.x+b.x+(a.vx+b.vx)*t)*.5, y:(a.y+b.y+(a.vy+b.vy)*t)*.5, z:(a.z+b.z)*.5
        },shot.skill);
        if (spent.has(a)) break;
      }
    }
    if (spent.size) s.balls=balls.filter(b=>!spent.has(b));
  }
  function projectiles(s, hits) {
    clash(s);
    s.balls = s.balls.filter(b => {
      const q = s.p[1 - b.owner], m = skills[s.p[b.owner].id][b.skill];
      b.x += b.vx;
      b.y += b.vy;
      b.distance += Math.abs(b.vx);
      const t = Math.min(1, ++b.age / b.flight);
      b.z = b.startZ + (112 - b.startZ) * t + Math.sin(Math.PI * t) * m.jump * .45;
      if (b.distance > m.reach) return false;
      if (Math.abs(q.x - b.x) < b.r + 45 && Math.abs(q.y - b.y) <= m.width &&
          b.z >= q.z - b.r && b.z <= q.z + 209 + b.r) {
        const damage = m.damage + Math.round((m.far || 0) * Math.min(1, b.distance / 745));
        hits.push({ side: b.owner, slot: b.skill, m: { ...m, damage, ...(!b.last && { lift: 7, push: 2, stun: 17 }) } });
        return false;
      }
      return b.x > 0 && b.x < 1280 && b.y > 350 && b.y < 650;
    });
  }
  function resolve(s, { side, m, slot }) {
    const p = s.p[side], q = s.p[1 - side];
    if (q.inv) return;
    if (q.pose === 'block' && q.phase <= .76 && slot !== 2) {
      begin(s, 1 - side, 0, true);
      return;
    }
    const damage = Math.min(q.hp, m.damage);
    q.hp -= damage;
    p.combo++;
    p.comboT = 49;
    p.damage += damage;
    if (slot !== 2) addEnergy(p, slot < 0 ? .2 : Math.min(1, damage / 23));
    addEnergy(q, damage / 61);
    emit(s, 'hit', side, { x: q.x, y: q.y, z: q.z + 116 }, slot, damage);
    if (!q.hp || !q.armor || slot === 2) {
      q.pose = 'hurt';
      q.phase = 0;
      q.skill = -1;
      q.act = null;
      q.chainT = q.armor = 0;
      q.stun = m.stun || (m.lift > 55 ? 31 : 23);
      q.vx = (Math.sign(q.x - p.x) || p.face) * m.push;
      // Attack lift is a target apex, not an impulse to accumulate on a
      // dunk or juggle. Repeated launches should stay inside the court.
      q.vz = Math.sqrt(2.2 * Math.max(0, (m.lift || 0) - q.z));
      if (!q.hp || p.combo >= 9 || p.damage >= 78) {
        q.pose = 'down';
        q.stun = 35;
        q.inv = 77;
        q.vx = Math.sign(q.vx || p.face) * 16;
        q.vz = q.z = 0;
        if (q.hp) emit(s, 'protect', 1 - side, q);
      }
    }
  }
  function step(s, inputA, inputB) {
    s.events.length = 0;
    if (s.winner !== null) return s;
    s.frame++;
    s.time--;
    const hits = [];
    control(s, 0, inputA || {}, hits);
    control(s, 1, inputB || {}, hits);
    const [a, b] = s.p;
    // Only grounded walking players are solid; a crossover can pass through.
    const gap = Math.abs(a.x - b.x);
    if (gap < 84 && Math.abs(a.y - b.y) < 32 && !a.act && !b.act && !a.stun && !b.stun) {
      const d = toward(a, b) * (84 - gap) * .5;
      a.x = X(a.x - d);
      b.x = X(b.x + d);
    }
    projectiles(s, hits);
    for (const hit of hits) resolve(s, hit);
    if (!a.hp || !b.hp || !s.time) {
      const diff = a.hp * b.maxHp - b.hp * a.maxHp;
      s.winner = !diff ? 2 : diff > 0 ? 0 : 1;
    }
    return s;
  }

  // Deterministic, stateless decisions so replaying a snapshot gives the
  // same opponent. Easier opponents take longer to reassess the court.
  function cpu(s, side = 1, difficulty = 1) {
    const p = s.p[side], q = s.p[1 - side];
    const level = clamp(difficulty | 0, 0, 2);
    const cadence = [34, 19, 9][level];
    let seed = Math.imul(1 + Math.floor(s.frame / cadence), 0x9e3779b1) ^ ((side + 1) * 4159 + p.id * 317);
    const roll = () => ((seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)) >>> 0) / 4294967296;
    const input = { x: 0, y: 0, atk: false, s1: false, s2: false, ult: false, evade: false };
    const dx = Math.abs(q.x - p.x), delta = q.y - p.y, dy = Math.abs(delta);
    if (p.stun) {
      input.evade = p.energy >= 1 && !p.cd[2] && q.combo >= [4, 3, 2][level] && roll() < [.19, .52, .78][level];
      return input;
    }
    if (quickStop(p) && level>0) { input.s1=true; return input; }
    if (p.act && (p.skill >= 0 || !p.act.hit)) return input;
    if (s.frame < [66, 34, 12][level]) return input;
    // Leave deliberate gaps so new players have time to try a punish.
    const reset = (s.frame + side * 90) % 299;
    if (reset < [77, 40, 0][level] || roll() < [.49, .24, .04][level]) return input;
    const dir = toward(p, q);
    const threatened = s.balls.some(b => b.owner !== side && (p.x - b.x) * b.vx > 0 &&
      Math.abs(b.x - p.x) < 550 && Math.abs(b.y - p.y) < 39);
    if (p.id === 6 && !p.cd[0] && (threatened || (dx < 195 && q.act))) {
      input.s1 = true;
      return input;
    }
    if (threatened && roll() < [.03, .38, .82][level]) {
      input.y = p.y > 505 ? -1 : 1;
      return input;
    }
    const first = roll() < .5 ? 0 : 1;
    for (const n of [2, first, 1 - first]) {
      if (n === 2 ? p.energy < 4 : p.cd[n] || roll() > [.35, .62, .85][level]) continue;
      const m = skills[p.id][n];
      if (m.pose === 'block') continue;
      const reach = m.reach + Math.max(0, m.travel);
      if (dx > reach - 24 || dy > m.width + (m.track || m.aim || 0)) continue;
      input[keys[n]] = true;
      return input;
    }
    input.x = dx > 107 ? dir : 0;
    input.y = dy > 13 ? Math.sign(delta) : 0;
    if (q.inv > 20 && dx < 235) input.x = -dir;
    else if (dx < 152 && dy <= 33) input.atk = true;
    else if (dx > 300 && roll() < [.05, .24, .38][level]) input.y = p.y > 505 ? -1 : 1;
    return input;
  }
  // Client-side display only. Do not extrapolate contact, damage, moves or the other player.
  // At most 150 ms of unacknowledged walking, using the exact simulation speed and bounds.
  function previewWalk(p, q, pending) {
    if (p.act || p.stun || (p.pose !== 'idle' && p.pose !== 'run')) return null;
    const view = { ...p };
    for (let i = 0; i < Math.min(9, pending.length); i++) {
      const data = pending[i].data;
      if (keys.some(k => data[k])) break;
      walk(view, q, axis(data.x), axis(data.y));
      if (Math.abs(view.x - q.x) < 96) return null;
    }
    return view;
  }
  globalThis.Fight = { create, step, cpu, skills, previewWalk };
})();
