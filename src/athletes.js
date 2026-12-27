// Two bone IK for the wrists and feet. Units are court pixels, relative to the soles.
(() => {
  'use strict';
  const ink = '#100d1b', white = '#fffafa', gold = '#ffca28', violet = '#552094';
  const sin = Math.sin, cos = Math.cos, pi = Math.PI, clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = n => (n = clamp(n), n * n * (3 - 2 * n));
  const textiles = [
    ['MIAMI', '#252330', '#ed2734', '#fff4df', '#914129', '#e6874e'],
    ['LAKERS', '#ffca28', '#552095', '#fff9ea', '#a65031', '#fc9a5e'],
    ['GOLDEN STATE', '#123291', '#ffc727', '#ffc727', '#df8a52', '#ffd196'],
    ['SPURS', '#222331', '#bcc4cd', '#f6f7ff', '#a85330', '#fa9e67'],
    ['', '#5439ac', '#b694ff', '#fffafb', '#9e4c30', '#e98a54'],
    ['THUNDER', '#087be4', '#ff7527', '#fffafa', '#a55431', '#ec9557'],
    ['wizards', '#f4f5fb', '#ee2935', '#ec102e', '#bc633c', '#ffac6a'],
    ['CELTICS', '#f6faf8', '#037249', '#046444', '#b85d37', '#ffaf6c'],
    ['CELTICS', '#f6faf8', '#037249', '#046444', '#a65332', '#f8a867'],
    ['CELTICS', '#f6faf8', '#037249', '#046444', '#74361f', '#cd6d43'],
    null,
    null,
    ['BULLS', '#da1727', '#131420', '#171525', '#92452a', '#eb854e'],
    ['GOLDEN STATE', '#193c9a', '#ffc727', '#ffc727', '#da8345', '#ffd391'],
    ['ROCKETS', '#fff7f6', '#d81c32', '#c31127', '#e29b66', '#ffd7a4'],
    ['LAKERS', '#ffca28', '#552095', '#fff9ea', '#833e27', '#d37840'],
    ['Sixers', '#fff9ed', '#c1222b', '#211f2e', '#b56339', '#ffac68'],
    ['ROCKETS', '#e6202a', '#f5eded', '#ffffff', '#8a412b', '#e1854e'],
    ['THUNDER', '#f6fbff', '#2478c7', '#1977bd', '#7e4029', '#d47949'],
    ['ROCKETS', '#e62024', '#f5eded', '#ffffff', '#783b22', '#cd6f46'],
    ['LAKERS', '#4c2485', '#f3b718', '#ffc532', '#87422a', '#df874c'],
    ['CELTICS', '#f6faf8', '#037249', '#046444', '#efae86', '#ffe2ab'],
    ['BULLS', '#f9f5f4', '#da1c26', '#ed1c28', '#8b472c', '#dd7947'],
    ['SPURS', '#fafaff', '#272736', '#191825', '#783d28', '#cb7445'],
    ['ROCKETS', '#fff7f6', '#e21c32', '#c31127', '#773821', '#ce7046'],
    ['SPURS', '#fbfbff', '#2c2736', '#191825', '#925033', '#e69559'],
    ['DALLAS', '#f7f7ff', '#1b426d', '#142447', '#e9a376', '#ffd298'],
    ['TORONTO', '#542582', '#211a27', '#fffafa', '#813c20', '#d47a3e'],
    ['SUNS', '#fff6ee', '#ff682a', '#34164e', '#dd996b', '#ffdca3'],
    ['HEAT', '#fafafe', '#d12233', '#c8232b', '#713a24', '#c97040'],
    ['Clippers', '#f9faff', '#2c5890', '#1c4690', '#8e482d', '#ee945a'],
    ['BULLS', '#d41e30', '#1a1528', '#171725', '#a75a36', '#f49b61'],
    ['THUNDER', '#ffffff', '#1087df', '#136fb2', '#ae5b39', '#ee9563'],
    ['NEW YORK', '#154eb2', '#f97c27', '#ff8c2b', '#e09862', '#ffd695'],
    ['CLEVELAND', '#841b36', '#f6b424', '#ffc33a', '#793e26', '#e07d4c'],
    ['RAPTORS', '#f4f2ef', '#ce1727', '#161b29', '#80402a', '#d47e4c'],
    ['BUCKS', '#fff5dd', '#0b4632', '#064231', '#85482e', '#d78553'],
    ['NUGGETS', '#fdfdff', '#182443', '#16243e', '#eaa376', '#ffdcac'],
    ['DALLAS', '#162b50', '#7fca5f', '#b4ea7e', '#e8a476', '#ffd6a5']
  ];
  const uniforms=Players.map(p=>{
    const id=p.mask?p.id-10:p.id;
    const [name,shirt,trim,text,skin,shine]=textiles[id];
    const weight=p.kg/(p.cm/100)**2;
    const width=p.build*.835;
    const body=width*(.97+.03*weight/24);
    return {name,no:p.no,id,shirt,trim,text,skin,shine,width,body,arms:p.arms,height:p.height,
      dark:[0,2,3,4,12,13,17,19,20,27,31,33,34,38].includes(id),
      studio:p.mask?'mask':p.id===4?'tee':'court'}
  });

  const fitted=new Map(),skins=[
    ['#e7a274','#ffdbb1'],['#c5774a','#ffbb81'],['#ae6037','#fda569'],['#88402a','#d9844f'],['#673321','#b86843']
  ];
  function uniformOf(p){
    const slot=p.pick,card=Cards[slot];
    if(!card?.profile)return uniforms[p.id];
    if(fitted.has(slot))return fitted.get(slot);
    const {source:id,no,height,arms,prime}=card;
    const kit={...uniforms[p.id],slot,prime};
    if(card.jersey){
      const [name,shirt,trim]=card.jersey,[skin,shine]=skins[card.skin];
      const width=card.build*.835,dark=!['湖人','步行者'].includes(card.team);
      Object.assign(kit,{id,no,height,arms,width,body:width*(.97+.03*card.kg/(card.cm/100)**2/24),
        name,shirt,trim,skin,shine,dark,text:dark?'#fff9ef':trim,studio:'court'})
    }
    fitted.set(slot,kit);
    return kit
  }

  // The paths are immutable. Store them once, even when there are several afterimages.
  const geometry = new Map();
  function shape(c, data, fill, line = null, weight = 2.4) {
    let path = geometry.get(data);
    if (!path) geometry.set(data, path = new Path2D(data));
    if (fill) { c.fillStyle = fill; c.fill(path); }
    if (line) { c.lineWidth = weight; c.strokeStyle = line; c.stroke(path); }
  }
  function dot(c, x, y, r, color, edge, size = 2) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * pi);
    c.fillStyle = color; c.fill();
    if (edge) { c.lineWidth = size; c.strokeStyle = edge; c.stroke(); }
  }

  function ball(c, x, y, r, angle = 0) {
    c.save(); c.translate(x, y); c.scale(r / 24, r / 24);
    const leather = c.createRadialGradient(-8, -12, 1, 0, 0, 24);
    leather.addColorStop(0, '#ffdb84'); leather.addColorStop(.38, '#ff8b1f');
    leather.addColorStop(.75, '#f0480c'); leather.addColorStop(1, '#8e1807');
    dot(c, 0, 0, 24, leather, '#1b1015', 2.7);
    c.save(); c.rotate(angle);
    shape(c, 'M-23.6 0 Q-3 5 23.6 0 M-2 -24 Q8 1 -2 24 M-20 -12 C-4 -11 1 -17 4 -23 M-21 11 Q-2 10 5 23', null, '#371313', 2.25);
    shape(c, 'M-20 -10 Q-6 -10 0 -15 M4 1 Q12 1 22 -.75', null, '#ffcb5e', .85);
    c.restore();
    shape(c, 'M-22 -6 Q-16 -25 4 -22 Q-11 -20 -22 -6 M20 6 Q16 18 6 21 L16 16Z', '#fff6ad');
    shape(c, 'M-13 -12 Q-9 -17 -4 -15', null, '#ffebbd', 2.2);
    c.restore();
  }

  // Bend the joint toward the chosen side of the root-to-goal line.
  function joint(a, b, length, side) {
    const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || .01;
    const bend = side * Math.sqrt(Math.max(0, length * length - .25 * d * d)) / d;
    return [a[0] + x / 2 + bend * y, a[1] + y / 2 - bend * x];
  }
  // Each limb path is authored along +Y with length 40.
  function link(c, a, b, w) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    c.save(); c.translate(...a); c.rotate(Math.atan2(-dx, dy));
    c.scale(w, Math.hypot(dx, dy) / 40);
  }

  // Reuse the kit artwork on mobile. Only the rigid pieces are baked.
  // Pose, reach, contact and the ball still follow the live skeleton.
  const kits=new Map();
  function kit(u){
    if(kits.has(u))return kits.get(u);
    const sheet=document.createElement('canvas');
    sheet.width=4*168;sheet.height=2*216+120;
    const pen=sheet.getContext('2d');
    pen.lineJoin='round';pen.lineCap='round';
    for(let i=0;i<8;i++){
      pen.setTransform(3,0,0,3,(i%4)*168+63,(i>>2)*216+60);
      const near=!!(i%2);
      pieces[i](pen,u,near,sleeveFor(u,near))
    }
    // Reuse the same 3x sheet for the moving hands, waist and elbow
    // details. They still rotate independently at the live joint positions.
    pen.setTransform(3,0,0,3,90,465);waist(pen,u);
    for(let i=0;i<2;i++){
      pen.setTransform(3,0,0,3,240+i*120,480);fingers(pen,u,!!i);
      pen.setTransform(3,0,0,3,480+i*120,492);jointCap(pen,u,elbowTint(u,!!i))
    }
    sheet.addEventListener('contextlost',()=>{if(kits.get(u)===sheet)kits.delete(u)});
    if(kits.size>=4)kits.delete(kits.keys().next().value);
    kits.set(u,sheet);
    return sheet
  }
  const pieces=[shoe,shorts,shin,shin,bicep,bicep,forearm,forearm];
  function part(c,sheet,i,u,near,sleeve){
    if(!sheet)return pieces[i](c,u,near,sleeve);
    c.drawImage(sheet,(i%4)*168,(i>>2)*216,168,216,-21,-20,56,72)
  }
  function shoe(c,u){
    const base = [0,3,9,12,17,19,20,27,31,35].includes(u.id) ? '#302b3a' : white;
    const accent = [1,2,13,15].includes(u.id) ? gold : u.trim;
    shape(c, 'M-10 -8 L1 -4 L8 -9 L14 0 Q28 2 28 8 L26 11 L-10 11 Q-14 5 -10 -8Z', base, ink);
    shape(c, 'M-10 -6 L-4 1 L6 2 L15 -1 L8 6 L-10 7Z', accent);
    shape(c, 'M-10 -4 L-3 2 L5 6 L-10 6Z M16 0 L24 3 L20 4 L14 3Z', '#14092778');
    shape(c, 'M-7 -5 L-4 -1 L4 -4 L10 1 L4 0 L1 3 L-5 1Z', '#85849b');
    shape(c, 'M-10 1 L-6 3 L0 3 L19 0 L4 5 L-8 4Z', '#fff6e6');
    shape(c, 'M-11 6 L6 7 L28 5 L27 10 L18 12 L-10 11Z', accent, ink, 1.6);
    shape(c, 'M-9 7 L6 8 L24 6 M4 -3 L11 -4 M8 0 L13 -1 M11 2 L15 1', null, white, 1.3);
    shape(c, 'M-7 9 L-7 10 M0 9 L0 10 M7 9 L7 10 M18 8 L18 10 M22 8 L22 10', null, ink, 1);
    shape(c,'M-10 5 L-4 5 L1 6 L5 5 L21 4 L27 5 M-9 8 L0 9 L9 9 M-6 -6 L-1 -4',null,'#fffafaac',.85);
    shape(c,'M0 -5 L5 -2 M4 -7 L9 -4 M7 -7 L12 -3 M9 -4 L15 -2 M12 -1 L18 0',null,ink,.85);
    dot(c,-5,2,1.36,u.trim,ink,.62);
  }
  function shorts(c,u){
    const shorts = u.id === 4 ? '#241d44' : u.shirt;
    shape(c, 'M-13 19 L13 19 L10 41 Q3 48 -10 42Z', u.skin, ink,1.8);
    shape(c, 'M-9 35 L6 29 L10 38 L5 43 L4 39 L-5 44 L-9 41Z', '#2f163635');
    shape(c, 'M9 32 Q10 36 7 40 L4 37 L3 40 L2 36Z',u.shine);
    shape(c, 'M-8 39 Q-6 42 0 43 M-9 41 L-5 43',null,'#250c2f77',.9);
    shape(c, 'M-12 27 L-9 42 L-2 45 L0 34 L11 32 L11 23Z', '#39112991');
    shape(c, 'M-14 -7 L11 -7 L17 16 L16 21 L19 25 L20 31 Q5 35 -17 36 L-15 27 L-17 11Z', shorts, ink,2.15);
    shape(c, 'M-15 26 L16 21 L0 26 L11 24 L17 26 L9 26 L14 28 L-14 31Z', '#130a2935');
    shape(c, 'M-13 0 L6 16 L-1 13 L16 26 L-11 30 L-14 19 L-7 21Z', '#100f2573');
    shape(c, 'M-14 0 L-9 0 L-7 34 L-15 35 L-13 25Z', u.trim);
    shape(c, 'M-11 2 L-9 32 M-15 30 L17 26', null, '#ffffffb0', 1.5);
    shape(c, 'M-16 33 L19 29', null, u.trim, 3);
    shape(c, 'M4 4 L14 22 L7 18 L12 20Z', '#ffffff8c');
    shape(c, 'M-7 4 L0 13 L-2 8 L9 17 M-6 14 L4 23 L-4 20 M15 25 L11 22 L1 18', null, '#14153169', 1.2);
    shape(c,'M14 20 L15 24 M10 12 L14 20 M9 13 L12 20 M6 14 L9 20 M-6 25 L-2 28 M-4 24 L1 28 M-2 23 L3 27 M1 23 L6 26',null,'#29224359',.86);
    shape(c,'M-15 34 Q-3 34 19 30 M-8 2 L-5 4 M11 8 L14 16',null,'#fff7daac',.85);
  }
  function shin(c,u,near){
    const sock = [0, 3, 9, 17, 19, 23, 27, 31, 33, 34, 35].includes(u.id) ? '#272530' : white;
    shape(c, 'M-10 -8 L9 -7 Q12 -2 10 6 L7 40 L-7 40 L-9 26 Q-14 16 -10 4Z', u.skin, ink,1.86);
    shape(c, 'M-11 1 L-1 9 L-1 14 L-7 25Z M-8 6 L-10 17 L-7 12 L-6 19 L0 21Z', '#451531b3');
    shape(c, 'M8 2 L8 15 L5 22 L4 7Z', u.shine);
    shape(c, 'M-9 19 Q0 22 9 19 L8 40 L-8 40Z', sock, ink, 1.6);
    shape(c, 'M-8 21 L-2 23 L-3 39 L-8 40Z', '#140f4073');
    shape(c, 'M-8 25 Q0 28 8 25', null, u.trim, 2);
    shape(c,'M-6 25 L-5 37 M-3 26 L-2 36 M1 27 L1 34 M6 25 L5 34',null,'#8d8aa988',.85);
    if([6,17,22,23,26,31,33,34,35].includes(u.id) && (near || [6,31,33].includes(u.id))){
      shape(c,'M-11 -2 L10 -3 L9 17 Q1 21 -8 18Z',u.dark?'#282535':'#eef1f9',ink,1.3);
      shape(c,'M-9 6 L-2 11 L8 7 M-6 14 L6 10',null,'#80859c9b',1.45);
    }
  }
  function bicep(c,u,near,sleeve){
    shape(c, 'M-13 5 Q-14 -11 -4 -13 Q10 -15 13 1 Q15 8 11 16 Q15 23 9 39 Q0 50 -10 40 Q-14 28 -11 21Z', u.skin, ink,2);
    shape(c, 'M-11 6 Q-3 12 7 8 L2 14 L10 11 L1 19 L-5 18 L-1 17 L-6 15 L-4 15 Q-11 12 -11 6 M10 19 L5 29 L8 27 L5 38 L-2 42 L6 42 L10 34Z','#29092554');
    shape(c, 'M-12 0 Q-16 15 -5 21 L-9 21 L-4 31 L-8 40 L-12 23Z M5 18 L11 12 L10 23 L6 29 L9 19Z', '#3e11249e');
    shape(c, 'M-11 -4 Q-4 -17 8 -8 Q-2 -8 -7 0Z M2 17 Q10 12 11 4 Q13 15 2 17 M-6 15 L1 18 L-4 16Z', u.shine);
    shape(c, 'M-12 0 Q-8 -12 4 -11 L-5 -8Z', '#fff5bf');
    shape(c, 'M-11 13 Q-9 18 -1 22 M10 24 Q10 28 7 32 M-2 37 Q3 35 4 30', null, '#230e277c', 1.3);
    shape(c, 'M-11 18 Q-14 29 -9 35 L-9 28 L-5 25 L-10 28Z', u.shine);
    shape(c, 'M-3 -6 L1 -1 M-6 -4 L-1 2 M-7 -2 L-2 4 M-8 0 L-4 5 M-8 3 L-5 7 M0 28 L5 21 M-2 27 L3 20 M-4 26 L0 20',null,'#38143047',.88);
    shape(c, 'M6 -6 Q11 -3 11 6 M8 24 L9 18 M7 25 L8 19 M-8 24 L-9 29',null,'#fff8dc8a',.84);
    if ([0,1,3,4,6,16,17,19,23,27,31,34,35,38].includes(u.id)) tattoo(c, u.id);
    if (u.id === 4 || u.id === 6) {
      shape(c, 'M-15 1 Q-12 -14 1 -14 Q16 -13 16 6 L14 20 L-14 20Z', u.id === 6 ? white : u.shirt, ink, 2);
      shape(c, 'M-14 5 L-10 13 L3 16 L-7 12 L-10 0 L-9 11 L3 4 L-5 14 L13 18 L-14 19Z', '#19153168');
    }
    if (sleeve) {
      shape(c, 'M-12 23 L12 23 L10 41 Q0 48 -10 42Z', sleeve, ink, 2);
      shape(c, 'M-11 25 Q0 27 10 25', null, '#ffffff63', 1.2);
    }
    shape(c,'M-9 -5 Q-3 -11 3 -10 M4 5 L6 0 M6 6 L9 1 M-8 26 L-9 31 M-6 26 L-8 31',null,'#ffefc259',.74);
    if ((u.id === 8 && !near) || u.id === 9) shape(c, 'M-11 31 L11 31 L10 41 Q0 48 -10 42Z', white, ink, 1.8);
  }
  function forearm(c,u,near,sleeve){
    const brace = u.id === 8 && !near;
    const color = sleeve || (brace ? white : u.skin);
    shape(c, 'M-9 0 Q-13 11 -8 22 L-6 40 L7 40 L9 24 Q13 10 9 0', color, ink,1.86);
    shape(c, 'M-10 0 Q-6 11 -1 13 L-5 12 L-3 37 L-7 29Z M-9 0 Q1 7 9 0 Q3 11 -9 4Z', '#270f2966');
    shape(c, 'M7 3 Q10 9 8 13 L4 28 L2 14Z', sleeve || brace ? '#fff9ff47' : u.shine);
    shape(c, 'M-9 13 L-4 25 M-6 4 L-1 6 L4 4 M8 18 L3 27', null, '#26133061', 1);
    if (brace) shape(c, 'M-8 16 L9 16 L7 39 L-6 39Z', u.skin, ink, 1.2);
    if (!sleeve&&[0,6,16,23,31,34,35,38].includes(u.id)) tattoo(c, 6);
    if ([0,5,8,12,14,18,20,21,22,24,25,26,30,36].includes(u.id)) shape(c, 'M-8 29 L9 29 L8 39 L-7 39Z', u.id === 8 ? u.trim : white, ink, 1.5);
    if(u.prime&&near)shape(c,'M-8 29 L9 29 L8 37 L-7 37Z',gold,ink,1.1);
  }
  function sleeveFor(u,near){
    if(near&&[40,44,56,60,62,66,85,86,91,92,93,101,117,120].includes(u.id))return u.dark?'#202034':white;
    return u.id === 1 && (near || u.studio==='mask') ? '#4b217b' :
      ([3,12,17,19,27].includes(u.id)&&near||u.id===34&&!near) ? '#242333' :
      (u.id===32||[16,29,30,35].includes(u.id)&&near) ? white : null;
  }
  function sneaker(c, u, x, y, tilt, sheet) {
    c.save(); c.translate(x, y); c.rotate(tilt);
    c.scale(.9 + .08*(u.width-1), .945);
    part(c,sheet,0,u);
    c.restore();
  }
  function leg(c, u, pose, near, sheet) {
    const s = near ? -1 : 1, foot = near ? pose.back : pose.front;
    const hip = [pose.x + s * 13 * u.width, pose.y], knee = joint(hip, foot, 48.6, pose.relaxed?.075:near?.81:.95);
    if(pose.relaxed)knee[0]+=(near?-1:1)*2;
    link(c, knee, foot, u.width);
    part(c,sheet,near?3:2,u,near);
    c.restore();
    sneaker(c, u, foot[0], foot[1], foot[2], sheet);
    link(c, hip, knee, u.width);
    part(c,sheet,1,u);
    c.restore();
  }

  function lettering(c, u, flip) {
    if (u.no==='') return;
    c.save(); c.scale(flip, 1);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.transform(1, -.045 * flip, -.07, 1, 0, 0);
    if ([2,13].includes(u.id)) {
      dot(c, 0, -32, 18, gold, gold);
      dot(c, 0, -32, 16.5, gold, u.shirt, 1.8);
      shape(c, 'M-14 -29 Q-10 -37 -9 -43 L-9 -20 M-9 -41 Q-3 -30 15 -26 M-14 -27 L15 -25 M-4 -33 L-4 -19 M1 -31 L1 -18 M6 -29 L6 -18', null, u.shirt, 1.5);
      c.fillStyle = u.shirt; c.font = '900 13px sans-serif'; c.fillText(u.no, 4, -39);
      c.fillStyle=gold;c.font='900 5.4px Arial';c.fillText('GOLDEN STATE',0,-54,42);c.fillText('WARRIORS',0,-10,36);
    } else {
      const ad=u.id===6,laker=[1,15,20].includes(u.id),bulls=[12,22,31].includes(u.id);
      const outline=ad||bulls||laker&&u.id===20||[5,16,33,32].includes(u.id);
      const italic=laker||[0,6,14,16,17,19,24,30].includes(u.id);
      const text=ad?'#102145':laker&&u.id!==20?u.trim:u.id===35?white:u.text;
      c.fillStyle=text;
      c.font=(italic?'italic ':'')+'900 '+(bulls?14:12.4)+'px Arial, sans-serif';
      const label=u.name;
      c.strokeStyle=outline||laker?white:u.id===18?'#f8a747':u.id===32?'#ff6816':u.trim;
      if(laker||bulls||u.id===18||u.id===33||u.id===32){
        c.lineWidth=1.95;c.strokeText(label,0,-43,44)
      }
      c.fillText(label,0,-43,44);
      c.font='900 26px Impact, Arial, sans-serif';
      if(outline||laker||u.id===18||u.id===32||u.id===34||u.id===12||u.id===15){
        c.strokeStyle=ad||bulls&&u.id!==22||[16,33,20,5].includes(u.id)?white:[18,32].includes(u.id)?'#ff741a':laker?u.trim:ink;
        c.lineWidth=u.id===16?1.26:2.36;c.strokeText(u.no,0,-23.5,32)
      }
      c.fillStyle=u.text;
      c.fillText(u.no,0,-23.5,32);
      if(u.id===37)shape(c,'M-20 -52 H19',null,gold,1.6);
    }
    c.restore();
  }
  function jersey(c, u, flip) {
    const shirt = 'M-13 -76 L-33 -69 Q-37 -51 -28 -36 L-23 -14 L-26 -3 Q-3 4 27 -3 L25 -13 L30 -36 Q37 -56 29 -70 L13 -76Z';
    shape(c, shirt, u.shirt, ink, 3);
    if (u.id===35)shape(c,'M-29 -55 L1 -62 L31 -55 L29 -36 L1 -43 L-26 -35Z',u.trim);
    if (u.id===37)shape(c,'M-29 -51 H31 L30 -36 H-27Z',gold);
    if (u.id === 6) {
      shape(c, 'M-31 -68 L-12 -76 L16 -75 L29 -69 L32 -51 L-33 -51Z', u.trim);
      shape(c, 'M-28 -35 L29 -35 L27 -25 L-25 -25Z', '#192245');
    }
    shape(c, 'M-27 -70 Q-28 -53 -22 -43 L-15 -7 L-23 -4 L-26 -28 L-32 -47Z', u.trim);
    shape(c, 'M-30 -66 L-25 -42 L-21 -22 L-16 -7 L13 -6 L-22 -2 L-23 -13 L-27 -33Z', '#100f2573');
    shape(c, 'M27 -60 L25 -28 L23 -21 L25 -15 L21 -10 L25 -8 L28 -38 L33 -54Z', '#150e314d');
    shape(c, 'M-26 -7 L-17 -14 L-8 -10 L-17 -17 L-10 -21 L-3 -15 L-13 -17 L0 -8 L18 -11 L13 -8 L24 -6 L17 -3 L-12 -4Z', '#130c2e85');
    shape(c, 'M-16 -62 L-8 -52 L-17 -57 M16 -56 L26 -61 L25 -57 M11 -12 L23 -19 L16 -13Z', '#ffffff88');
    shape(c, 'M-24 -65 Q-23 -49 -17 -43 M25 -69 Q32 -57 30 -44', null, '#ffffffab', 1.6);
    shape(c, 'M-10 -85 L13 -85 L14 -75 L20 -71 Q18 -61 6 -54 Q-8 -58 -15 -72 L-10 -75Z', u.skin, ink);
    shape(c, 'M-10 -81 L14 -78 L17 -65 L2 -60 L-9 -69Z', '#2d101bab');
    shape(c, 'M-16 -72 Q-9 -58 6 -54 Q17 -60 20 -71', null, u.trim, 4);
    shape(c, 'M-16 -70 Q-8 -56 6 -52 Q18 -59 21 -70', null, '#ffffffc4', 1.15);
    shape(c, 'M-29 -67 Q-32 -52 -27 -40 M-19 -66 L-13 -59 M23 -65 L28 -53 M19 -25 L16 -16 M-13 -22 L-7 -18 L-8 -15',null,'#14132c59',1);
    shape(c,'M-17 -58 L-13 -51 L-17 -46 M19 -52 L22 -57 L22 -54 M-9 -7 L6 -8 L15 -12 M-21 -12 L-10 -5 M20 -34 L22 -27',null,'#fff8da71',1);
    c.save(); c.translate(3, 0); lettering(c, u, flip); c.restore();
    if(u.id!==4){
     shape(c,'M-22 -5 Q-6 -2 23 -6 L24 -2 Q0 3 -23 -1Z',u.dark?'#fffaff38':'#12132335');
     shape(c,'M-15 -4 H-7 V-1 H-15Z','#fff5d7b0');
     shape(c,'M-14 -4 H-10 V-1 H-14Z','#214989');
     shape(c,'M17 -56 L21 -57 L21 -52 L17 -51Z',white,ink,.67);
     shape(c,'M19 -56 L21 -57 L21 -52 L19 -52Z','#dc3347');
    }
  }
  function tattoo(c, id) {
    if (id === 0 || id === 1) {
      shape(c, 'M-9 0 L-5 3 L-4 -3 L0 2 L5 -4 L6 3 L10 0 L7 8 L-7 8Z M-5 10 L7 10 L-2 14Z', '#27162a9c');
      shape(c, 'M-8 15 Q5 6 9 13 L3 11 M6 14 L-7 23 L-4 17 L3 19 L-3 24', null, '#27162a93', 1.5);
    } else {
      shape(c, 'M-10 3 Q4 14 7 -1 Q-4 -9 -6 1 L0 3 L-1 -2 M-6 19 L8 6 L2 17 L-4 15 L-1 10 M8 11 Q9 22 -4 28 L-5 19 L-10 14 L-6 10', null, '#27162a9c', 2);
    }
  }
  function arm(c, u, sheet, shoulder, hand, near) {
    const elbow = joint(shoulder, hand, (36 + 7 * ease((shoulder[1] - hand[1]) / 44))*u.arms, -1);
    if(Math.abs(shoulder[0]-hand[0])<18&&hand[1]-shoulder[1]>61){
      elbow[0]=mix(elbow[0],shoulder[0]-4,.62)
    }
    if (near) {
      // The elbow comes toward the viewer while the dribble hand moves behind the hip.
      // Interpolate into a foreshortened arm instead of flipping the bend direction.
      const side = ease((shoulder[0] - hand[0] + 8) / 32);
      elbow[0] = mix(elbow[0], (shoulder[0] + hand[0]) / 2 - 14, side);
      elbow[1] = mix(elbow[1], (shoulder[1] + hand[1]) / 2 + 4, side);
    }
    const sleeve=sleeveFor(u,near);
    link(c, shoulder, elbow, u.width);
    part(c,sheet,near?5:4,u,near,sleeve);
    c.restore();
    const elbowColor=elbowTint(u,near);
    dot(c, ...elbow, 9.2 * u.width, elbowColor, ink, 1.65);
    link(c, elbow, hand, u.width);
    part(c,sheet,near?7:6,u,near,sleeve);
    c.restore();
    c.save(); c.translate(...elbow); c.rotate(Math.atan2(hand[0] - shoulder[0], shoulder[1] - hand[1]));
    if(sheet)c.drawImage(sheet,near?540:420,432,120,120,-20,-20,40,40);
    else jointCap(c,u,elbowColor);
    c.restore();
  }
  function elbowTint(u,near){
    return sleeveFor(u,near)||((u.id===8&&!near)||u.id===9?white:u.skin)
  }
  function jointCap(c,u,tint){
    dot(c,0,0,8.5*u.width,tint);
    shape(c, 'M-9 -4 L-5 3 L3 5 Q-8 5 -9 9Z', '#120a294d');
    shape(c, 'M7 -7 L8 1 L5 6 L5 0Z', '#ffd3aa77');
  }
  function palm(c, u, sheet, hand, target, open, follow, relaxed) {
    c.save(); c.translate(...hand);
    c.rotate(relaxed ? .14 : target ? Math.atan2(hand[0] - target[0], target[1] - hand[1]) : follow ? -.83 : hand[1] < -158 ? -2.7 : -1.04);
    c.scale(relaxed?.46:.66,.76);
    const spread=target||open||follow;
    if(sheet)c.drawImage(sheet,spread?300:180,432,120,120,-20,-16,40,40);
    else fingers(c,u,spread);
    c.restore()
  }
  function fingers(c,u,spread){
    if (spread) {
      shape(c, 'M-7 -4 L-12 1 L-16 7 Q-17 11 -13 9 L-9 6 L-8 15 Q-5 18 -4 14 L-3 7 L-2 17 Q1 19 2 15 L3 6 L5 15 Q9 18 9 12 L8 5 L12 10 Q15 11 14 6 L8 -2 L5 -5Z', u.skin, ink, 1.8);
      shape(c, 'M-6 -2 L1 -3 L6 1 L-3 3Z M-13 5 L-9 2 L-14 8 M-7 9 L-6 14 L-6 7 M-1 8 L1 14 L0 6 M5 7 L8 14 L7 7', u.shine);
    } else {
      shape(c, 'M-8 -6 L6 -6 L10 -1 L8 7 L5 9 L-7 8 L-10 4Z', u.skin, ink, 2);
      shape(c, 'M-6 -3 L5 -4 L7 1 L2 1 L0 4 L-4 3Z', u.shine);
    }
  }
  function waist(c,u){
    shape(c,'M-23 -4 Q-26 9 -17 15 L-5 25 L0 25 L8 18 L24 11 L21 -2Z',u.id===4?'#241d44':u.shirt);
    shape(c,'M-21 1 L-5 9 L-10 7 L-4 16 L-1 9 L-2 6 L14 3 L0 11 L20 7 L6 16 L-3 25 L-6 20 L-15 15 L-8 17Z','#09081d68');
    shape(c,'M-21 0 L-7 1 L-16 5 M4 2 L20 0 L10 5Z','#ffffff5c');
    shape(c,'M-24 -2 Q-5 1 24 -3 L22 4 Q0 8 -23 4Z',u.id===4?'#241d44':u.trim,ink,1.4);
    shape(c,'M-15 1 Q4 3 19 0 M1 1 L3 9 M4 2 L7 7',null,'#fff8e297',1.13);
  }

  // The torso is independent from the shoulders. Bake its stitches and lettering
  // once per direction, so a quick turn never mirrors a number or redraws text.
  const shirts=new Map();
  function shirtSprite(u,flip){
    const key=(u.slot??u.id)*2+(flip===-1?1:0);
    if(shirts.has(key))return shirts.get(key);
    const card=document.createElement('canvas');
    const f=4;
    card.width=88*f;card.height=100*f;
    const ctx=card.getContext('2d');
    ctx.scale(f,f);ctx.translate(44,91);
    ctx.lineJoin='round';ctx.lineCap='round';
    jersey(ctx,u,flip);
    const fabric=ctx.createLinearGradient(-30,0,30,0);
    fabric.addColorStop(0,'#07081570');fabric.addColorStop(.32,'#00000004');
    fabric.addColorStop(.68,'#ffedce1c');fabric.addColorStop(1,'#15113366');
    ctx.globalCompositeOperation='source-atop';ctx.fillStyle=fabric;
    ctx.fillRect(-40,-82,80,90);
    ctx.fillStyle=u.dark?'#e0e7ff23':'#4d426123';
    for(let k=0;k<24;k++)for(let j=-8;j<9;j++)ctx.fillRect(2.6*j+(k%2)*1.2,-62+2.28*k,.65,.6);
    if(u.prime){
      shape(ctx,'M-30 -12 L-12 -6 L-12 -3 L-30 -8 Z M30 -12 L12 -6 L12 -3 L30 -8 Z',gold,ink,.55);
      shape(ctx,'M-19 -63 L-16 -58 L-13 -62 L-10 -58 L-7 -63 L-9 -55 L-17 -55Z',gold,ink,.7)
    }
    card.addEventListener('contextlost',e=>{if(shirts.get(key)===e.target)shirts.delete(key)});
    if(shirts.size>=10)shirts.delete(shirts.keys().next().value);
    shirts.set(key,card);return card
  }
  // At rest the crown is exactly cm units above the sole. Head size varies
  // much less than height, so taller players gain most of their length below it.
  const headSize=u=>34.2/Math.pow(u.height,.54);
  function standing(p){
    const u=uniformOf(p),h=198-(71*.909+headSize(u)-3);
    return {hip:[0,h],lean:0,yaw:0,tilt:0,back:[-20,11,0],front:[19,11,0],
     near:[-34,90],far:[34,90],ball:null,hand:-1,roll:0,open:1,follow:0,hang:0,relaxed:true}
  }
  function physical(p,a){
    const u=uniformOf(p);
    const turn=Math.cos(a.yaw*.94);
    const body=u.body*(.98-.19*(1-turn));
    const trunk=.909;
    const locate=(x,y)=>[a.hip[0]+x*cos(a.lean)-y*sin(a.lean),-a.hip[1]+y*cos(a.lean)+x*sin(a.lean)];
    const near=locate(-24*body+12*a.yaw,-62*trunk),far=locate(23*body-6*a.yaw,-62*trunk);
    const flip=p.face===-1?-1:1, h=headSize(u);
    const head=locate(3+2*a.yaw,-71*trunk);
    const xy=v=>[v[0],-v[1]];
    return {u,body,trunk,relaxed:a.relaxed,flip,h,head,near,far,back:[...xy(a.back),a.back[2]],front:[...xy(a.front),a.front[2]],
     x:a.hip[0],y:-a.hip[1],l:xy(a.near),r:xy(a.far),ball:a.ball?xy(a.ball):null}
  }
  // During a cold download, use the same player's roster thumbnail.
  // Draw an interim profile if even the thumbnail has not arrived yet.
  function drawFace(c,u,id,h,image){
    if(image?.complete&&image.naturalWidth){
      const w=h*image.naturalWidth/image.naturalHeight;
      c.drawImage(image,-w*.374,-h+3,w,h);
      return
    }
    const strip=image?.strip;
    if(strip?.complete&&strip.naturalWidth){
      const cell=strip.naturalHeight;
      c.drawImage(strip,cell*(id%10),0,cell,cell,-h*.396,-h+3,h,h);
      return
    }
    c.scale(h/34,h/34);
    shape(c,'M-5 -7 Q-14 -16 -8 -25 C-4 -34 12 -34 15 -24 L16 -18 L19 -13 L16 -12 L15 -4 Q14 5 6 2Z',u.skin,ink,1.7);
    shape(c,'M-5 -22 Q5 -33 13 -24 L15 -17 L11 -19 L4 -15 L8 -7 L2 -8 L0 -17Z',u.shine);
    if(![1,7,9,12,15].includes(u.id))
      shape(c,'M-7 -10 Q-15 -26 -4 -30 Q11 -35 15 -25 Q6 -24 0 -18 L-2 -12Z',ink);
    if([0,5,6,8,16].includes(u.id))
      shape(c,'M-10 -21 Q1 -28 14 -27 L15 -23 L-9 -17Z',u.id===0?ink:white);
    if([0,4,6,19,31,34,35].includes(u.id))
      shape(c,'M-6 -12 Q3 0 14 -5 Q15 5 6 3 L-5 -4Z',ink);
    if(id===10||id===11)shape(c,'M0 -18 L14 -22 L19 -13 L15 -9 L3 -12Z',id===10?ink:'#fff6d457',ink,.7);
    shape(c,'M7 -15 L15 -16 L13 -13 L9 -13Z',white,ink,.9);
    shape(c,'M12 -16 L15 -16 L14 -13 L12 -13Z M11 -7 L16 -8 L16 -6Z',ink)
  }
  function draw(c,p,frame,headImage,carry=false,custom=null,bake=false){
    const a=custom||Motion.sample(p,carry,frame);
    const v=physical(p,a),{u,flip,body,near,far,h,head,l,r,ball:held}=v;
    const sheet=bake?kit(u):null;
    c.save();c.scale(flip*u.height,u.height);
    c.lineJoin='round';c.lineCap='round';
    const farTarget=held&&Math.hypot(r[0]-held[0],r[1]-held[1])<24?held:null;
    const nearTarget=held&&Math.hypot(l[0]-held[0],l[1]-held[1])<24?held:null;
    leg(c,u,v,false,sheet);
    arm(c,u,sheet,far,r,false);
    if(!farTarget)palm(c,u,sheet,r,null,a.open||r[1]<-178,0,a.relaxed);
    leg(c,u,v,true,sheet);
    c.save();c.translate(v.x,v.y);c.scale(u.width,1);
    if(sheet)c.drawImage(sheet,0,432,180,120,-30,-11,60,40);
    else waist(c,u);
    c.restore();
    c.save();c.translate(v.x,v.y);c.rotate(a.lean);c.scale(body,v.trunk);
    c.drawImage(shirtSprite(u,flip),-44,-91,88,100);
    c.restore();
    const raised=l[1]<-178||a.follow||a.hang;
    if(raised)arm(c,u,sheet,near,l,true);
    c.save();c.translate(...head);c.rotate(a.tilt+.36*a.lean);
    drawFace(c,u,Cards[p.pick]?.source??p.id,h,headImage);
    c.restore();
    if(!raised)arm(c,u,sheet,near,l,true);
    if(held){
      const squash=clamp((18/u.height+held[1])*.031);
      c.save();c.translate(...held);c.scale(1+squash,1-squash);
      ball(c,0,0,Court.ball/u.height,a.roll);c.restore()
    }
    if(farTarget)palm(c,u,sheet,r,farTarget,true);
    palm(c,u,sheet,l,nearTarget,a.open||carry||l[1]<-176,a.follow,a.relaxed);
    c.restore();
    return a
  }
  globalThis.Athletes=Object.freeze({draw,ball,physical,uniforms,shirtSprite,standing});
})();
