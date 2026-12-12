// Run from the repository root with node --test tests/combat.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/combat.js');
const { create, step, cpu, skills } = globalThis.Fight;

function duel(id = 0, distance = 116) {
  const s = create(id, 1);
  s.p[0].x = 234;
  s.p[1].x = 234 + distance;
  return s;
}

function run(s, frames, control = () => []) {
  const events = [];
  for (let f = 0; f < frames && s.winner === null; f++) {
    step(s, ...control(f));
    events.push(...s.events);
  }
  return events;
}

test('All twelve picks have working skills, including Davis counter and upgraded masks', () => {
  assert.equal(skills.length, 12);
  for (let id = 0; id < 12; id++) {
    assert.equal(skills[id].length, 3);
    for (const [slot, move] of skills[id].entries()) {
      const tag = id + ' ' + move.name;
      const s = duel(id, id === 6 && slot === 0 ? 101 : 215);
      s.p[0].energy = 4;
      const events = run(s, 100, f => [
        { [['s1', 's2', 'ult'][slot]]: f === 0 },
        { atk: id === 6 && slot === 0 && f === 4 }
      ]);
      assert.equal(events[0].type, slot === 2 ? 'ult' : 'cast', tag);
      assert.ok(events.some(e => e.side === 0 && e.type === 'hit' && e.damage > 0), tag);
      assert.equal(s.p[0].hp, s.p[0].maxHp, tag);
      if (slot < 2) assert.equal(s.p[0].cd[slot], move.cd * 60 - 99, tag);
      else assert.equal(s.p[0].energy, 0, tag);
      if (move.pose === 'shoot') assert.equal(events.filter(e => e.type === 'shot').length, move.count, tag);
      if (move.pose === 'dunk') assert.equal(events.filter(e => e.type === 'land').length, 1, tag);
    }
  }
  for (const id of [0, 1]) {
    assert.ok(create(id, id + 10).p[1].maxHp > create(id, id + 10).p[0].maxHp);
    assert.ok(skills[id + 10][0].cd < skills[id][0].cd);
    assert.ok(skills[id + 10][1].cd < skills[id][1].cd);
  }
});

test('Four normal hits launch, build meter, then allow recovery', () => {
  const s = duel();
  const hits = run(s, 72, () => [{ atk: true }]).filter(e => e.type === 'hit');
  assert.deepEqual(hits.map(h => h.damage), [5, 5, 7, 10]);
  assert.equal(s.p[0].combo, 4);
  assert.ok(s.p[0].energy > 1 && s.p[1].z > 0);
  run(s, 60);
  assert.equal(s.p[0].combo, 0);
  assert.equal(s.p[1].z, 0);
});

test('Skill buffered during a normal cancels its recovery, respecting cooldown', () => {
  const s = duel();
  const events = run(s, 120, f => [{ atk: f === 0, s1: f === 2 || f === 90 }]);
  assert.deepEqual(events.map(e => e.type), ['hit', 'cast', 'hit']);
  assert.equal(s.p[0].skill, -1);
  assert.ok(s.p[0].cd[0] > 0);
});

test('Evade requires hitstun and meter, crosses behind and grants limited protection', () => {
  const s = duel();
  const [a, b] = s.p;
  step(s, {}, { evade: true });
  assert.equal(b.cd[2], 0);
  run(s, 15);
  run(s, 8, () => [{ atk: true }]);
  const before = b.energy;
  step(s, {}, { evade: true });
  assert.equal(b.cd[2], 720);
  assert.equal(b.pose, 'evade');
  assert.ok(b.x < a.x && b.inv > 0 && !b.stun);
  assert.ok(Math.abs(b.energy + 1 - before) < 1e-6);
  assert.equal(a.combo, 0);
  run(s, 59);
  assert.equal(b.inv, 0);
  for (const field of ['cd', 'energy']) {
    const other = duel();
    if (field === 'cd') other.p[1].cd[2] = 120;
    else other.p[1].energy = 0;
    run(other, 7, () => [{ atk: true }]);
    step(other, {}, { evade: true });
    assert.equal(other.p[1].pose, 'hurt');
  }
});

test('Damage protection stops a corner loop and then expires', () => {
  const s = create(0, 1);
  s.p[0].x = 1080;
  s.p[1].x = 1190;
  const events = run(s, 170, () => [{ atk: true }]);
  assert.equal(events.filter(e => e.type === 'protect').length, 1);
  assert.ok(s.p[1].inv > 0);
  const hp = s.p[1].hp;
  run(s, 20, () => [{ atk: true }]);
  assert.equal(s.p[1].hp, hp);
  run(s, 80);
  assert.equal(s.p[1].inv, 0);
});

test('Depth sidesteps dodge straight shots, long range amplifies Allen but not dunks', () => {
  const shot = (id, distance, sidestep = false) => {
    const s = duel(id, distance);
    run(s, 100, f => [{ s1: f === 0 }, { y: sidestep ? 1 : 0 }]);
    return s.p[1].maxHp - s.p[1].hp;
  };
  assert.equal(shot(7, 900, true), 0);
  assert.ok(shot(7, 900) > shot(7, 140));
  assert.equal(shot(9, 900), 0);
  assert.equal(shot(0, 900), 0);
  assert.equal(shot(0, 310), 23);
});

test('Time limit uses HP percentage, simultaneous knockouts draw, terminal state is stable', () => {
  const s = create(0, 1);
  run(s, 4499);
  assert.equal(s.time, 1);
  assert.equal(s.winner, null);
  step(s);
  assert.equal(s.winner, 2);
  const ko = duel();
  ko.p.forEach(p => { p.hp = 2; });
  run(ko, 30, () => [{ atk: true }, { atk: true }]);
  assert.equal(ko.winner, 2);
  const end = ko.frame;
  step(ko);
  assert.equal(ko.frame, end);
  assert.deepEqual(ko.events, []);
});

test('JSON state resumes deterministically, with finite bounded coordinates', () => {
  const s = create(11, 6);
  run(s, 15, () => [{ s1: true }]);
  assert.ok(s.balls.length > 0);
  const copy = JSON.parse(JSON.stringify(s));
  for (let i = 0; i < 220; i++) {
    for (const match of [s, copy]) {
      step(match, cpu(match, 0, 2), cpu(match, 1, 2));
      for (const p of match.p) {
        assert.ok(p.x >= 90 && p.x <= 1190 && p.y >= 440 && p.y <= 570 && p.z >= 0);
        assert.ok(p.phase >= 0 && p.phase <= 1 && p.energy >= 0 && p.energy <= 4);
      }
    }
    assert.deepEqual(s, copy);
  }
});

test('AI can finish rounds on each difficulty with every pick', () => {
  for (let level = 0; level < 3; level++) {
    for (let id = 0; id < 12; id++) {
      const s = create(id, (id + 1) % 12);
      run(s, 4500, () => [cpu(s, 0, level), cpu(s, 1, level)]);
      assert.ok([0, 1, 2].includes(s.winner));
      assert.ok(s.p[0].hp < s.p[0].maxHp || s.p[1].hp < s.p[1].maxHp);
    }
  }
});
test('Holding the stick and attack closes the gap, while a neutral press swings on demand',()=>{
 const s=duel(0,544);
 const [a,b]=s.p;
 step(s,{x:1,atk:true},{});
 assert.equal(a.pose,'run');
 const fight=run(s,95,()=>[{x:1,atk:true},{}]);
 assert.ok(fight.some(e=>e.type==='hit'&&e.side===0));
 assert.ok(b.hp<b.maxHp);
 const far=duel(0,560);
 step(far,{atk:true},{});assert.equal(far.p[0].pose,'jab');
 const lane=duel(1,114);lane.p[0].y=440;lane.p[1].y=570;
 step(lane,{y:1,atk:true},{});assert.equal(lane.p[0].pose,'run');
 assert.ok(run(lane,66,()=>[{y:1,atk:true},{}]).some(e=>e.type==='hit'));
});

test('Simultaneous volleys produce stable unique ball identifiers on the wire',()=>{
 const s=create(2,2);
 s.p[0].x=160;s.p[1].x=1120;s.p.forEach(p=>p.energy=4);
 const seen=new Set();
 for(let i=0;i<90;i++){
  step(s,{ult:!i},{ult:!i});
  for(const b of s.balls){
   assert.ok(Number.isSafeInteger(b.serial));seen.add(b.serial);
  }
  assert.equal(new Set(s.balls.map(b=>b.serial)).size,s.balls.length);
 }
 assert.equal(seen.size,12);
});

test('Every character can make and receive a clean hit after switching sides',()=>{
 for(let id=0;id<12;id++){
  const s=create(id,id);
  s.p[0].x=730;s.p[1].x=600;
  const events=run(s,26,()=>[{atk:true},{atk:true}]);
  assert.ok(events.some(e=>e.type==='hit'&&e.side===0));
  assert.ok(events.some(e=>e.type==='hit'&&e.side===1));
  assert.equal(s.p[0].face,-1);assert.equal(s.p[1].face,1);
  assert.equal(s.p[0].hp,s.p[1].hp);
 }
});
test('Opposing straight shots cancel in the same lane. A stronger ball carries through',()=>{
 const createShots=(strong=false,lane=false)=>{
  const s=create(7,7);
  s.p[0].x=240;s.p[1].x=1040;s.p[0].energy=4;
  if(lane){s.p[0].y=440;s.p[1].y=570}
  const events=run(s,80,t=>[{s1:!strong&&t===0,ult:strong&&t===0},{s1:t===(strong?9:0)}]);
  return {s,events}
 };
 const {s,events}=createShots();
 assert.ok(events.some(e=>e.type==='clash'));assert.equal(s.balls.length,0);
 assert.equal(s.p[0].hp,s.p[0].maxHp);assert.equal(s.p[1].hp,s.p[1].maxHp);
 const missed=createShots(false,true);
 assert.ok(!missed.events.some(e=>e.type==='clash'));
 const strong=createShots(true);assert.ok(strong.events.some(e=>e.type==='break'));
 assert.ok(strong.s.p[1].hp<strong.s.p[1].maxHp)
});
test('Gilgeous-Alexander can flow from a connected crossover into the quick stop, never on a miss',()=>{
 const s=duel(5,252);
 const seen=[];
 let stopNow=false;
 for(let i=0;i<55;i++){
  step(s,{s2:i===0,s1:stopNow},{});
  stopNow=s.events.some(e=>e.type==='hit'&&e.skill===1);
  seen.push(...s.events.map(e=>[s.frame,e.type,e.skill]))
 }
 const quick=seen.find(e=>e[1]==='cast'&&e[2]===0);
 assert.ok(quick&&quick[0]<skills[5][1].frames);
 assert.ok(seen.some(e=>e[1]==='hit'&&e[2]===0));
 assert.ok(s.p[0].cd[1]>0&&s.p[0].cd[0]>0);
 const miss=duel(5,850);
 const events=run(miss,36,i=>[{s2:!i,s1:i===22},{}]);
 assert.equal(events.filter(e=>e.type==='cast').length,1);
});
test('Guest walk preview matches all 12 walking speeds, is bounded and never changes the match', () => {
  const commands = Array.from({length: 9}, (_, t) => ({data: {x: -.93, y: t > 3 ? -.65 : .48}}));
  for (let id = 0; id < 12; id++) {
    const s = create(1, id);
    const before = structuredClone(s);
    const view = Fight.previewWalk(s.p[1], s.p[0], [...commands, ...commands]);
    assert.deepEqual(s, before);
    for (const {data} of commands) step(s, {}, data);
    for (const field of ['x', 'y', 'z', 'face', 'phase', 'pose']) assert.equal(view[field], s.p[1][field]);
    assert.equal(Fight.previewWalk({...s.p[1], pose: 'hurt', stun: 3}, s.p[0], commands), null);
    assert.equal(Fight.previewWalk({...s.p[1], x: s.p[0].x + 98}, s.p[0], commands), null);
    const shot = Fight.previewWalk(s.p[1], s.p[0], [{data:{x:-1, s2:true}}, ...commands]);
    assert.deepEqual(shot, s.p[1]);
  }
});
// No cooldown bypass or direct hit injection. Check every sparring opponent.
test('All twelve demonstration strings link against every opponent using ordinary inputs', () => {
  require('../src/drills.js');
  const {routes, place, inputs} = globalThis.Drills;
  assert.equal(routes.length, 12);
  for (const [id, route] of routes.entries()) for(let opponent = 0; opponent < 12; opponent++) {
    const s = create(id, opponent);
    place(s);
    s.p[0].energy=4;
    const slots=new Set();
    let peak=0, count=0;
    for(let t=0;t<route.end;t++) {
      step(s,...inputs(id,t));
      for(const e of s.events) if(e.type==='hit'&&e.side===0){slots.add(e.skill);count++}
      peak=Math.max(peak,s.p[0].combo)
    }
    assert.equal(peak,route.hits,'combo '+id+' vs '+opponent);
    assert.equal(peak,count);
    for(const [,k] of route.steps)assert.ok(slots.has(['atk','s1','s2','ult'].indexOf(k)-1));
    assert.equal(s.p[0].hp,s.p[0].maxHp)
  }
});
