// Two bone IK for the wrists and feet. Units are court pixels, relative to the soles.
(() => {
  'use strict';
  const ink = '#100d1b', white = '#fffafa', gold = '#ffca28', violet = '#552094';
  const sin = Math.sin, cos = Math.cos, pi = Math.PI, clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = n => (n = clamp(n), n * n * (3 - 2 * n));
  const uniforms = [
    // Team, number, jersey, trim, lettering, skin, reflected light, build, height
    ['MIAMI', 6, '#252330', '#ec2834', white, '#95432b', '#eb8853', 1.13, 1.01],
    ['LAKERS', 24, gold, violet, white, '#a65031', '#fc9a5e', 1, .99],
    ['GOLDEN STATE', 11, '#123291', gold, gold, '#e59056', '#ffd094', 1, .99],
    ['SPURS', 12, '#252632', '#bfc4d5', white, '#a85330', '#fa9e67', 1.05, 1.05],
    ['', 0, '#5439ac', '#b694ff', white, '#9e4c30', '#e98a54', 1, 1],
    ['THUNDER', 2, '#097be2', '#ff7623', white, '#a55431', '#ec9557', .91, .98],
    ['Wizards', 23, '#eff3fc', '#ef2736', '#ed132a', '#ba6139', '#ffae6d', 1.1, 1.04],
    ['CELTICS', 20, '#fafdfb', '#037249', '#02603e', '#bb6038', '#ffaf69', .99, .97],
    ['CELTICS', 34, '#fafdfb', '#037249', '#02603e', '#a65332', '#f8a867', 1.08, 1],
    ['CELTICS', 5, '#fafdfb', '#037249', '#02603e', '#74361f', '#cd6d43', .98, 1.07]
  ].map(([name, no, shirt, trim, text, skin, shine, width, height], id) =>
    ({name, no, shirt, trim, text, skin, shine, width, height, id}));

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

  function sneaker(c, u, x, y, tilt) {
    const base = u.id === 0 || u.id === 3 ? '#302b3a' : white;
    const accent = u.id === 1 || u.id === 2 ? gold : u.trim;
    c.save(); c.translate(x, y); c.rotate(tilt);
    shape(c, 'M-10 -8 L1 -4 L8 -9 L14 0 Q28 2 28 8 L26 11 L-10 11 Q-14 5 -10 -8Z', base, ink);
    shape(c, 'M-10 -6 L-4 1 L6 2 L15 -1 L8 6 L-10 7Z', accent);
    shape(c, 'M-10 -4 L-3 2 L5 6 L-10 6Z M16 0 L24 3 L20 4 L14 3Z', '#14092778');
    shape(c, 'M-7 -5 L-4 -1 L4 -4 L10 1 L4 0 L1 3 L-5 1Z', '#85849b');
    shape(c, 'M-10 1 L-6 3 L0 3 L19 0 L4 5 L-8 4Z', '#fff6e6');
    shape(c, 'M-11 6 L6 7 L28 5 L27 10 L18 12 L-10 11Z', accent, ink, 1.6);
    shape(c, 'M-9 7 L6 8 L24 6 M4 -3 L11 -4 M8 0 L13 -1 M11 2 L15 1', null, white, 1.3);
    shape(c, 'M-7 9 L-7 10 M0 9 L0 10 M7 9 L7 10 M18 8 L18 10 M22 8 L22 10', null, ink, 1);
    c.restore();
  }
  function leg(c, u, pose, near) {
    const s = near ? -1 : 1, foot = near ? pose.back : pose.front;
    const hip = [pose.x + s * 13 * u.width, pose.y], knee = joint(hip, foot, 46, near ? .63 : 1);
    const shorts = u.id === 4 ? '#241d44' : u.shirt;
    const sock = [0, 3, 9].includes(u.id) ? '#272530' : white;
    link(c, knee, foot, u.width);
    shape(c, 'M-10 -8 L9 -7 Q14 -1 10 6 L7 40 L-7 40 L-9 25 Q-14 15 -10 4Z', u.skin, ink);
    shape(c, 'M-11 1 L-1 9 L-1 14 L-7 25Z M-8 6 L-10 17 L-7 12 L-6 19 L0 21Z', '#451531b3');
    shape(c, 'M8 2 L8 15 L5 22 L4 7Z', u.shine);
    shape(c, 'M-9 19 Q0 22 9 19 L8 40 L-8 40Z', sock, ink, 1.6);
    shape(c, 'M-8 21 L-2 23 L-3 39 L-8 40Z', '#140f4073');
    shape(c, 'M-8 25 Q0 28 8 25', null, u.trim, 2);
    c.restore();
    sneaker(c, u, foot[0], foot[1], foot[2]);
    link(c, hip, knee, u.width);
    shape(c, 'M-13 19 L13 19 L10 41 Q2 51 -10 42Z', u.skin, ink);
    shape(c, 'M-12 27 L-9 42 L-2 45 L0 34 L11 32 L11 23Z', '#39112991');
    shape(c, 'M-14 -7 L11 -7 L17 16 L16 21 L19 25 L20 31 L-17 36 L-15 27 L-17 11Z', shorts, ink);
    shape(c, 'M-13 0 L6 16 L-1 13 L16 26 L-11 30 L-14 19 L-7 21Z', '#100f2573');
    shape(c, 'M-14 0 L-9 0 L-7 34 L-15 35 L-13 25Z', u.trim);
    shape(c, 'M-11 2 L-9 32 M-15 30 L17 26', null, '#ffffffb0', 1.5);
    shape(c, 'M-16 33 L19 29', null, u.trim, 3);
    shape(c, 'M4 4 L14 22 L7 18 L12 20Z', '#ffffff8c');
    shape(c, 'M-7 4 L0 13 L-2 8 L9 17 M-6 14 L4 23 L-4 20 M15 25 L11 22 L1 18', null, '#14153169', 1.2);
    c.restore();
  }

  function lettering(c, u, flip) {
    if (!u.no) return;
    c.save(); c.scale(flip, 1);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.transform(1, -.045 * flip, -.07, 1, 0, 0);
    if (u.id === 2) {
      dot(c, 0, -32, 18, gold, gold);
      dot(c, 0, -32, 16.5, gold, u.shirt, 1.8);
      shape(c, 'M-14 -29 Q-10 -37 -9 -43 L-9 -20 M-9 -41 Q-3 -30 15 -26 M-14 -27 L15 -25 M-4 -33 L-4 -19 M1 -31 L1 -18 M6 -29 L6 -18', null, u.shirt, 1.5);
      c.fillStyle = u.shirt; c.font = '900 13px sans-serif'; c.fillText('11', 4, -39);
    } else {
      const ad = u.id === 6;
      c.fillStyle = ad ? '#142346' : u.text;
      c.font = (u.id < 2 ? 'italic ' : '') + '900 12px Arial, sans-serif';
      if (u.id === 1) { c.strokeStyle = white; c.lineWidth = 1.7; c.strokeText(u.name, 0, -43, 45); c.fillStyle = u.trim; }
      c.fillText(u.name, 0, -43, 45);
      c.font = '900 26px Impact, Arial, sans-serif';
      if (u.id < 2 || ad) {
        c.strokeStyle = ad ? white : u.trim; c.lineWidth = 2.8;
        c.strokeText(u.no, 0, -24, 32);
      }
      c.fillStyle = u.text; c.fillText(u.no, 0, -24, 32);
    }
    c.restore();
  }
  function jersey(c, u, flip) {
    const shirt = 'M-13 -76 L-33 -69 Q-37 -51 -28 -36 L-23 -14 L-26 -3 Q-3 4 27 -3 L25 -13 L30 -36 Q37 -56 29 -70 L13 -76Z';
    shape(c, shirt, u.shirt, ink, 3);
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
    c.save(); c.translate(4, 0); lettering(c, u, flip); c.restore();
  }
  function tattoo(c, id) {
    if (id === 0 || id === 1) {
      shape(c, 'M-9 0 L-5 3 L-4 -3 L0 2 L5 -4 L6 3 L10 0 L7 8 L-7 8Z M-5 10 L7 10 L-2 14Z', '#27162a9c');
      shape(c, 'M-8 15 Q5 6 9 13 L3 11 M6 14 L-7 23 L-4 17 L3 19 L-3 24', null, '#27162a93', 1.5);
    } else {
      shape(c, 'M-10 3 Q4 14 7 -1 Q-4 -9 -6 1 L0 3 L-1 -2 M-6 19 L8 6 L2 17 L-4 15 L-1 10 M8 11 Q9 22 -4 28 L-5 19 L-10 14 L-6 10', null, '#27162a9c', 2);
    }
  }
  function arm(c, u, awake, shoulder, hand, near) {
    const elbow = joint(shoulder, hand, 42 + 6 * ease((shoulder[1] - hand[1]) / 25), -1);
    if (near) {
      // The elbow comes toward the viewer while the dribble hand moves behind the hip.
      // Interpolate into a foreshortened arm instead of flipping the bend direction.
      const side = ease((shoulder[0] - hand[0] + 8) / 32);
      elbow[0] = mix(elbow[0], (shoulder[0] + hand[0]) / 2 - 14, side);
      elbow[1] = mix(elbow[1], (shoulder[1] + hand[1]) / 2 + 4, side);
    }
    const sleeve = u.id === 1 && (near || awake) ? '#4b217b' : u.id === 3 && near ? '#262434' : null;
    link(c, shoulder, elbow, u.width);
    shape(c, 'M-14 4 Q-15 -11 -4 -13 Q11 -16 14 1 Q16 8 12 16 Q16 24 10 39 Q0 52 -10 40 Q-15 28 -12 21Z', u.skin, ink);
    shape(c, 'M-12 0 Q-16 15 -5 21 L-9 21 L-4 31 L-8 40 L-12 23Z M5 18 L11 12 L10 23 L6 29 L9 19Z', '#3e11249e');
    shape(c, 'M-11 -4 Q-4 -17 8 -8 Q-2 -8 -7 0Z M2 17 Q10 12 11 4 Q13 15 2 17 M-6 15 L1 18 L-4 16Z', u.shine);
    shape(c, 'M-12 0 Q-8 -12 4 -11 L-5 -8Z', '#fff5bf');
    shape(c, 'M-11 13 Q-9 18 -1 22 M10 24 Q10 28 7 32 M-2 37 Q3 35 4 30', null, '#230e277c', 1.3);
    shape(c, 'M-11 18 Q-14 29 -9 35 L-9 28 L-5 25 L-10 28Z', u.shine);
    if ([0, 1, 3, 4, 6].includes(u.id)) tattoo(c, u.id);
    if (u.id === 4 || u.id === 6) {
      shape(c, 'M-15 1 Q-12 -14 1 -14 Q16 -13 16 6 L14 20 L-14 20Z', u.id === 6 ? white : u.shirt, ink, 2);
      shape(c, 'M-14 5 L-10 13 L3 16 L-7 12 L-10 0 L-9 11 L3 4 L-5 14 L13 18 L-14 19Z', '#19153168');
    }
    if (sleeve) {
      shape(c, 'M-12 23 L12 23 L10 41 Q0 48 -10 42Z', sleeve, ink, 2);
      shape(c, 'M-11 25 Q0 27 10 25', null, '#ffffff63', 1.2);
    }
    if ((u.id === 8 && !near) || u.id === 9) shape(c, 'M-11 31 L11 31 L10 41 Q0 48 -10 42Z', white, ink, 1.8);
    c.restore();
    const elbowColor = sleeve || ((u.id === 8 && !near) || u.id === 9 ? white : u.skin);
    dot(c, ...elbow, 10 * u.width, elbowColor, ink, 2);
    link(c, elbow, hand, u.width);
    const brace = u.id === 8 && !near;
    const color = sleeve || (brace ? white : u.skin);
    shape(c, 'M-10 0 Q-13 11 -8 22 L-6 40 L7 40 L9 24 Q14 10 10 0', color, ink);
    shape(c, 'M-10 0 Q-6 11 -1 13 L-5 12 L-3 37 L-7 29Z M-9 0 Q1 7 9 0 Q3 11 -9 4Z', '#270f2966');
    shape(c, 'M7 3 Q10 9 8 13 L4 28 L2 14Z', sleeve || brace ? '#fff9ff47' : u.shine);
    shape(c, 'M-9 13 L-4 25 M-6 4 L-1 6 L4 4 M8 18 L3 27', null, '#26133061', 1);
    if (brace) shape(c, 'M-8 16 L9 16 L7 39 L-6 39Z', u.skin, ink, 1.2);
    if (u.id === 0 || u.id === 6) tattoo(c, 6);
    if (u.id === 0 || u.id === 5 || u.id === 8) shape(c, 'M-8 29 L9 29 L8 39 L-7 39Z', u.id === 8 ? u.trim : white, ink, 1.5);
    c.restore();
    dot(c, ...elbow, 8 * u.width, elbowColor);
    c.save(); c.translate(...elbow); c.rotate(Math.atan2(hand[0] - shoulder[0], shoulder[1] - hand[1]));
    shape(c, 'M-9 -4 L-5 3 L3 5 Q-8 5 -9 9Z', '#120a294d');
    shape(c, 'M7 -7 L8 1 L5 6 L5 0Z', '#ffd3aa77');
    c.restore();
  }
  function palm(c, u, hand, target, open, follow) {
    c.save(); c.translate(...hand);
    c.rotate(target ? Math.atan2(hand[0] - target[0], target[1] - hand[1]) : follow ? -.83 : hand[1] < -158 ? -2.7 : -1.04);
    if (target || open) {
      shape(c, 'M-7 -4 L-12 1 L-16 7 Q-17 11 -13 9 L-9 6 L-8 15 Q-5 18 -4 14 L-3 7 L-2 17 Q1 19 2 15 L3 6 L5 15 Q9 18 9 12 L8 5 L12 10 Q15 11 14 6 L8 -2 L5 -5Z', u.skin, ink, 1.8);
      shape(c, 'M-6 -2 L1 -3 L6 1 L-3 3Z M-13 5 L-9 2 L-14 8 M-7 9 L-6 14 L-6 7 M-1 8 L1 14 L0 6 M5 7 L8 14 L7 7', u.shine);
    } else {
      shape(c, 'M-8 -6 L6 -6 L10 -1 L8 7 L5 9 L-7 8 L-10 4Z', u.skin, ink, 2);
      shape(c, 'M-6 -3 L5 -4 L7 1 L2 1 L0 4 L-4 3Z', u.shine);
    }
    c.restore();
  }

  function stance(p, frame) {
    const t = p.phase || 0, swing = frame * .248 + p.id, stride = sin(swing), step = cos(swing);
    const breath = sin(frame * .105 + p.id), bounce = 1 - Math.abs(cos(swing * .5));
    // A parabolic bounce keeps the ball off the ground except at contact.
    const a = { x: 0, y: -87 + 2 * breath, lean: .2 + .025 * breath, tilt: -.06,
      back: [-49, -13, .08], front: [44, -12, 0],
      near: [-57, -104 + 34 * bounce], far: [86, -122 + 5 * breath],
      ball: [-54, -83 + 60 * bounce], roll: swing, layer: 'near' };
    const pulse = (peak, end) => ease(t / peak) * ease((1 - t) / (1 - end));
    if (p.pose === 'run') {
      a.y = -89 + 6 * Math.abs(stride);
      a.lean = .36;
      a.back = [-7 + stride * 49, -12 - 36 * Math.max(0, step), .13 + .5 * Math.max(0, step)];
      a.front = [7 - stride * 49, -12 - 36 * Math.max(0, -step), .13 + .5 * Math.max(0, -step)];
      a.far = [67 + 40 * stride, -109 - 29 * stride];
      a.near = [4 - 48 * stride, -97 + 34 * bounce];
      a.ball = [a.near[0] + 12, -79 + 57 * bounce];
    } else if (p.pose === 'jab' || p.pose === 'hook') {
      const hook = p.pose === 'hook', wind = sin(clamp(t / .38) * pi), hit = pulse(.38, .47);
      const second = p.act?.index === 1, finish = p.act?.index === 3;
      a.x = 13 * hit - 5 * wind; a.y += 6 * wind;
      a.lean = .15 + .4 * hit - .24 * wind;
      a.front = [40 + 21 * hit, -12, 0]; a.back = [-45, -12 - 7 * hit, .38 * hit];
      a.near = [-53 + 65 * hit - 20 * wind, -111 + (hook ? 24 : -13) * hit];
      a.far = [76 + (second ? 66 : 58) * hit - 24 * wind, -115 - (finish ? 62 : hook ? 36 : second ? -17 : 14) * hit + (hook ? 39 : -23) * wind];
      a.ball = [a.far[0] + 18, a.far[1] - (hook ? 8 : 0)]; a.layer = 'far';
    } else if (p.pose === 'drive' || p.pose === 'evade') {
      const low = p.pose === 'evade', d = pulse(.27, .74);
      a.x = 9 * d; a.y += (low ? 29 : 14) * d; a.lean += (low ? .87 : .56) * d;
      a.tilt -= .18 * d;
      a.back = [-45 - 29 * d, -12 - 10 * d, .53 * d]; a.front = [40 + 26 * d, -12, 0];
      a.far = [86 + 48 * d, -110 + (low ? 51 : -11) * d];
      a.near = [-50 + 66 * d, -110 + (low ? 62 : 27) * d];
      a.ball = [a.near[0] + 18, a.near[1] + 11];
    } else if (p.pose === 'shoot' || p.pose === 'block') {
      const guard = p.pose === 'block', lift = pulse(.25, .78), release = pulse(.44, .75);
      const fade = !guard && [1, 3, 8, 11].includes(p.id);
      a.lean -= (fade ? .55 : .18) * lift;
      a.y += 12 * sin(clamp(t / .27) * pi) - 6 * release;
      a.tilt -= .15 * release;
      a.back = [-42 + 10 * lift, -12 - 6 * lift, .35 * lift];
      a.front = [40 + 8 * lift, -12, -.15 * lift];
      const follow = guard ? 0 : pulse(.52, .61) * ease((t - .4) / .15);
      const handX = 54 - (fade ? 21 : 4) * lift + 21 * release;
      const gather = ease(t / .17) * ease((1 - t) / .2);
      a.near = [mix(-50, handX - 14, gather), -112 - 56 * lift - 38 * release];
      a.far = [mix(82, handX + 8, lift) + 22 * follow, -105 - 72 * lift - 26 * release + 44 * follow];
      if (guard) {
        a.near = [mix(-48, -40, lift), -110 - 123 * lift];
        a.far = [85, -113 - 111 * lift];
      }
      a.ball = guard || t >= .42 ? null : [a.far[0] - 2, a.far[1] - 8];
    } else if (p.pose === 'dunk') {
      const jump = ease(t / .25), slam = ease((t - .44) / .24), land = ease((1 - t) / .26);
      const air = jump * (1 - slam), down = slam * land;
      a.lean = .12 - .27 * air + .93 * down;
      a.y += 10 * air + 27 * down;
      a.front = [40 + 17 * air + 20 * down, -12 - 28 * air, .42 * air];
      a.back = [-45 - 20 * air - 6 * down, -12 - 38 * air, .8 * air + .3 * down];
      a.near = [-55 + 15 * air + 117 * down + 102 * sin(pi * slam), -110 - 111 * air + 67 * down];
      a.far = [80 + 9 * air + 47 * down, -112 - 24 * air + 32 * down];
      a.ball = [a.near[0] + 6, a.near[1] - 19 * air + 19 * down];
    } else if (p.pose === 'hurt' || p.pose === 'down') {
      const drop = p.pose === 'down';
      a.ball = null; a.lean = drop ? -.12 : -.52; a.tilt = -.28;
      a.near = [-87, -72]; a.far = [54, -121];
      if (drop) { a.back = [-23, -8, .3]; a.front = [21, -8, .3]; a.near = [-21, -53]; }
    }
    // Adjust the stance and crossovers by playing style. Every hand target is
    // localized to the player, so turning around never mirrors the lettering.
    const id = p.id % 10, stage = p.act?.index || 0;
    const fade = id === 1 || id === 3 || id === 8;
    if (p.pose === 'idle') {
      const guard = [0, -1, -4, -7, 4, 7, -5, 3, 2, -6][id];
      a.y += guard;
      a.lean += [.06, .03, -.02, -.07, .045, .13, -.1, .04, 0, -.06][id];
      a.front[0] += [4, 0, -4, -6, 4, 8, 1, 0, 6, 2][id];
      a.far[1] += guard + [0, -14, 5, -3, 9, 14, -24, 7, -11, -20][id];
      a.near[1] += guard * (1 - bounce);
      a.ball[1] += guard * (1 - bounce);
      if (id === 5 || id === 4 || id === 1) {
        // The basketball crosses the body at ground contact.
        const cross = .5 - .5 * cos(swing * .5);
        a.ball[0] += cross * 105;
        a.near[0] = a.ball[0] - 6;
        a.x = (cross - .5) * 12;
        a.lean += cross * .06;
      }
    }
    if (p.pose === 'jab' || p.pose === 'hook') {
      const hit = pulse(.38, .49), load = sin(pi * clamp(t / .35));
      if (stage === 1) {
        // A low cross with the near hand on the second touch.
        a.near = [mix(-44, 104, hit) - 19 * load, -101 + 29 * load - 6 * hit];
        a.far = [mix(76, 109, hit), -129 - 13 * load];
        a.layer = 'near'; a.ball = [a.near[0] + 20, a.near[1] + 4];
        a.lean += .095 * hit;
      } else if (stage === 2) {
        a.y += load * 11 - hit * 5;
        a.far[1] += load * 13 - hit * 6;
        a.ball = [a.far[0] + 16, a.far[1] - 10];
        a.front[1] -= 14 * hit; a.front[2] = -.21 * hit;
      } else if (stage === 3) {
        // Launch through the legs and lead with a high, forward swing.
        a.y += 13 * load - 7 * hit;
        a.back = [-47 - 13 * hit, -12 - 22 * hit, .66 * hit];
        a.far = [80 + 54 * hit - 17 * load, -100 - 82 * hit + 34 * load];
        a.ball = [a.far[0] + 16, a.far[1] - 14];
        a.near = [-49 + 56 * hit, -83 + 17 * hit];
        a.tilt -= .24 * hit;
      }
      a.roll = swing + (stage + 2) * hit;
    }
    if (p.pose === 'drive') {
      const d = pulse(.27, .74), finish = pulse(.52, .62);
      if (id === 3 || (id === 8 && p.skill === 1)) {
        // Post up with the ball tucked away from the defender.
        a.lean -= .43 * d; a.y += 4 * d;
        a.far = [84 - 15 * d, -106 - 38 * d];
        a.near = [-52 + 21 * d, -106 + 28 * d];
        a.ball = [a.near[0] - 19, a.near[1] + 2];
        a.front = [42 + 14 * d, -12, .06];
        a.back = [-50 - 8 * d, -12, .08];
      } else if (id === 4 || id === 5 || id === 1) {
        const weave = sin((id === 5 ? 4.6 : 3.1) * pi * t);
        a.lean += weave * .17 * d;
        a.near = [-50 + (65 + weave * 52) * d, -97 + (49 - 16 * Math.abs(weave)) * d];
        a.ball = [a.near[0] + 11, a.near[1] + 20 + 6 * d];
        a.front[1] -= 18 * Math.max(0, weave) * d;
        a.back[1] -= 17 * Math.max(0, -weave) * d;
        a.far[1] -= 29 * finish;
        a.roll += 3 * weave;
      } else if (id === 8) {
        const fake = sin(pi * clamp(t / .49));
        a.lean -= .73 * fake; a.x -= 14 * fake;
        a.near[1] -= 84 * fake; a.near[0] += 26 * fake;
        a.ball = [a.near[0] + 18, a.near[1] + 2];
        a.far[0] -= 65 * fake;
      } else if (id === 9) {
        a.far = [92 + 69 * d, -92 - 78 * finish];
        a.layer = 'far'; a.ball = [a.far[0] + 20, a.far[1] - 7 * d];
        a.lean -= .15 * d;
      } else {
        a.lean += .08 * d;
        a.far[1] += 34 * d;
        a.near = [-46 + 104 * d, -106 + 26 * d];
        a.ball = [a.near[0] + 16, a.near[1] + 10];
      }
    }
    if (p.pose === 'shoot') {
      const lift = pulse(.3, .77), flick = pulse(.43, .8);
      if (fade) {
        a.front[0] += 13 * lift; a.front[1] -= (id === 1 ? 26 : 13) * lift;
        a.back[0] += 14 * lift; a.back[1] -= 6 * lift;
        a.front[2] -= .18 * lift;
      }
      if (id === 3) {
        a.far[1] -= 25 * flick; a.near[1] -= 14 * flick;
        a.far[0] -= 18 * flick;
        a.lean += .2 * lift;
      } else if (id === 7 || id === 2) {
        a.back[0] += 18 * lift; a.front[0] -= 20 * lift;
        a.back[2] += .13 * lift; a.front[2] += .41 * lift;
        a.near[0] -= 12 * flick; a.far[1] -= 12 * flick;
        a.far[0] -= 14 * flick;
      } else if (id === 5) {
        a.near = [-48 + lift * 63, -114 + lift * 43];
        a.far[1] -= 8 * lift;
        a.front[1] -= 38 * lift; a.back[2] += .21 * lift;
        a.lean += .21 * lift;
      }
      // A fresh gather and wrist snap for every projectile in a volley.
      const move = Fight.skills[p.id][p.skill];
      const cursor = t * move.frames;
      let past = -100, next = Infinity;
      for (let j = 0; j < move.count; j++) {
        const fire = Math.round(move.frames * (.42 + j * .37 / Math.max(1, move.count - 1)));
        if (cursor + .001 < fire) { next = fire; break; }
        past = fire;
      }
      const recoil = Math.sin(pi * clamp((cursor - past + .4) / 4));
      a.far[0] += recoil * 15; a.far[1] += 13 * recoil;
      a.near[1] += 16 * recoil;
      a.layer = 'far'; a.ball = null;
      if (Number.isFinite(next) && (past === -100 || next - cursor < 3.7)) {
        const reload = past === -100 ? 0 : ease((next - cursor) / 3.8);
        a.far[1] += reload * 34; a.far[0] -= reload * 23;
        a.ball = [a.far[0] + 4, a.far[1] - 13];
      }
    }
    if (p.pose === 'dunk') {
      const air = ease(t / .25) * (1 - ease((t - .44) / .24));
      if (id === 4) {
        // A windmill starts at the hip and loops behind the shoulder.
        const spin = ease((t - .035) / .42) * pi;
        const blend = ease(t / .12) * ease((.6 - t) / .15);
        const wrist = [-35 - 83 * sin(spin), -136 + 87 * cos(spin)];
        a.near = a.near.map((v, i) => mix(v, wrist[i], blend));
        a.ball = [mix(a.ball[0], wrist[0] - 18 * sin(spin), blend), mix(a.ball[1], wrist[1] + 18 * cos(spin), blend)];
        a.roll -= spin * 2.4; a.front[1] -= 12 * air;
      } else if (id === 9 && p.skill === 0) {
        // Garnett plants his feet, winds both arms in, then flares them outward.
        const coil = pulse(.32, .48), flex = pulse(.66, .82);
        a.lean = .16 + coil * .23 - flex * .33;
        a.y = -91 + coil * 22; a.x = 0; a.tilt = -.02 - .16 * flex;
        a.front = [49, -12, 0]; a.back = [-53, -12, 0];
        a.near = [-42 + 35 * coil - 49 * flex, -79 - 42 * coil - 56 * flex];
        a.far = [60 - 22 * coil + 43 * flex, -90 - 43 * coil - 48 * flex];
        a.ball = null;
      } else if (id === 9 || id === 6) {
        // Two-hand finishes reach above the backboard.
        const both = pulse(.25, .72);
        a.near[0] += 38 * air;
        a.ball[0] += 47 * air;
        a.far[0] = mix(a.far[0], a.ball[0] + 19, both);
        a.far[1] = mix(a.far[1], a.ball[1] + 11, both);
        a.front[0] -= 19 * air; a.back[0] += 35 * air;
      } else if (id === 0) {
        a.lean -= .08 * air;
        a.front[1] -= 15 * air;
        a.back[0] -= 8 * air;
        a.near[0] -= 17 * air; a.ball[0] -= 17 * air;
        a.far[1] += 18 * air;
      }
    }
    if (p.pose === 'hurt') {
      const recoil = 1 - ease(t * 1.15);
      a.lean = -.11 - .54 * recoil; a.tilt = -.28 * recoil;
      a.y += 5 - 7 * recoil; a.front[1] -= recoil * 12;
      a.near[1] -= 25 * recoil; a.far[0] -= 19 * recoil;
    }
    return a;
  }

  function draw(c, p, frame, headImage) {
    const u = uniforms[p.id % 10], flip = p.face === -1 ? -1 : 1;
    const a = stance(p, frame), awake = p.id >= 10;
    const locate = (x, y) => [a.x + x * cos(a.lean) - y * sin(a.lean), a.y + y * cos(a.lean) + x * sin(a.lean)];
    const near = locate(-26 * u.width, -62), far = locate(24 * u.width, -62);
    c.save(); c.scale(flip * u.height, u.height); c.lineJoin = 'round'; c.lineCap = 'round';
    if (p.pose === 'down') {
      const tumble = ease(p.phase * 1.8);
      c.translate(98 * tumble, -34 * tumble - 17 * sin(tumble * pi));
      c.rotate(-1.52 * tumble);
    }
    leg(c, u, a, false);
    arm(c, u, awake, far, a.far, false);
    leg(c, u, a, true);
    c.save(); c.translate(a.x, a.y); c.scale(u.width, 1);
    shape(c, 'M-23 -4 Q-26 9 -17 15 L-5 25 L0 25 L8 18 L24 11 L21 -2Z', u.id === 4 ? '#241d44' : u.shirt);
    shape(c, 'M-21 1 L-5 9 L-10 7 L-4 16 L-1 9 L-2 6 L14 3 L0 11 L20 7 L6 16 L-3 25 L-6 20 L-15 15 L-8 17Z', '#09081d68');
    shape(c, 'M-21 0 L-7 1 L-16 5 M4 2 L20 0 L10 5Z', '#ffffff5c');
    c.restore();
    c.save(); c.translate(a.x, a.y); c.rotate(a.lean); c.scale(u.width, 1);
    jersey(c, u, flip);
    c.restore();
    const raised = p.pose === 'shoot' || p.pose === 'block' || (p.pose === 'dunk' && (u.id === 6 || u.id === 9));
    if (raised) arm(c, u, awake, near, a.near, true);
    if (headImage && headImage.width) {
      const h = 64, w = h * headImage.width / headImage.height;
      c.save(); c.translate(...locate(3, -71)); c.rotate(a.tilt + .36 * a.lean);
      c.drawImage(headImage, -w * .36, -h + 4, w, h); c.restore();
    }
    if (!raised) arm(c, u, awake, near, a.near, true);
    if (a.ball) {
      // Dribble contacts flatten briefly on the court.
      const squash = clamp((a.ball[1] + 28) * .02);
      c.save(); c.translate(...a.ball); c.scale(1 + squash, 1 - squash);
      ball(c, 0, 0, 22, a.roll); c.restore();
    }
    const open = p.pose !== 'hurt' && p.pose !== 'down';
    palm(c, u, a.far, a.layer === 'far' ? a.ball : null, open);
    palm(c, u, a.near, a.layer === 'near' ? a.ball : null, open, p.pose === 'shoot' && p.phase >= .42);
    c.restore();
  }
  function anchor(p,frame) {
    const a = stance(p, frame), h = uniforms[p.id % 10].height;
    if (!a.ball) return null;
    return {x:p.x + p.face * a.ball[0] * h,y:p.y - p.z + a.ball[1] * h};
  }
  window.Athletes = {draw, ball, anchor};
})();
