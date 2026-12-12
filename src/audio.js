// Short synthesized court sounds. No network requests or context until the first gesture.
(() => {
  'use strict';
  let ctx, mix, master, noise, muted = false;
  const last = new Map(), live = new Set();
  const interval = { hit: .054, bounce: .13, tap: .045, select: .06, land: .12 };

  function unlock() {
    if (muted) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!ctx) {
      try { ctx = new Context({latencyHint: 'interactive'}); }
      catch { return; }
      mix = ctx.createDynamicsCompressor();
      mix.threshold.value = -12;
      mix.knee.value = 8;
      mix.ratio.value = 8;
      mix.attack.value = .003;
      mix.release.value = .09;
      master = ctx.createGain();
      master.gain.value = .63;
      bed=ctx.createGain();bed.gain.value=0;bed.connect(mix);
      mix.connect(master);
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; ++i) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function mute(value) {
    muted = !!value;
    if (!ctx) {
      if (!muted) unlock();
      return;
    }
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(muted ? 0 : .63, now, .006);
    if (muted) {
      for (const voice of live) voice.stop(now + .03);
      live.clear(); last.clear();
    } else unlock();
  }

  // A voice is either a pitched tone or a swept band of noise.
  function voice(at, duration, hz, endHz, level, wave = 'sine', attack = .005, q = .7) {
    if (live.size >= 38) return;
    const breath = wave === 'noise';
    const source = breath ? ctx.createBufferSource() : ctx.createOscillator();
    const tone = breath ? ctx.createBiquadFilter() : source;
    if (breath) {
      source.buffer = noise;
      source.loop = true;
      tone.type = 'bandpass';
      tone.Q.value = q;
      source.connect(tone);
    } else source.type = wave;
    tone.frequency.setValueAtTime(hz, at);
    tone.frequency.exponentialRampToValueAtTime(endHz, at + duration * .73);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + attack);
    amp.gain.exponentialRampToValueAtTime(.0001, at + duration);
    amp.gain.linearRampToValueAtTime(0, at + duration + .003);
    tone.connect(amp); amp.connect(rhythm?bed:mix);
    live.add(source);
    source.onended = () => {
      live.delete(source);
      if (breath) source.disconnect();
      tone.disconnect(); amp.disconnect();
    };
    if (breath) source.start(at, Math.random() * .6);
    else source.start(at);
    source.stop(at + duration + .005);
  }

  function dribble(at, power) {
    // Rubber tap, enclosed air resonance and a quieter floor reflection.
    const pitch = .96 + .08 * Math.random();
    voice(at, .055, 2400, 480, power * .58, 'noise', .001);
    voice(at, .18, 176 * pitch, 108 * pitch, power, 'sine', .002);
    voice(at + .003, .105, 386 * pitch, 276 * pitch, power * .36, 'triangle', .003);
    voice(at + .049, .15, 137, 91, power * .18);
  }

  function play(type) {
    if (!ctx || muted || ctx.state === 'closed') return;
    const t = ctx.currentTime;
    if (t - (last.get(type) ?? -1) < (interval[type] ?? .08)) return;
    if (live.size > 20 && (type === 'tap' || type === 'bounce')) return;
    last.set(type, t);
    switch (type) {
      case 'tap':
        voice(t, .085, 750, 455, .16, 'triangle');
        break;
      case 'select':
        dribble(t, .24);
        voice(t, .13, 490, 510, .15, 'triangle');
        voice(t + .044, .15, 777, 800, .13);
        break;
      case 'start':
        dribble(t, .41);
        voice(t, .21, 280, 295, .17, 'triangle');
        voice(t + .1, .35, 560, 590, .22, 'triangle');
        voice(t + .1, .28, 835, 880, .11);
        break;
      case 'bounce':
        dribble(t, .19);
        break;
      case 'swing':
        voice(t, .145, 240, 1750, .21, 'noise', .027);
        voice(t, .118, 174, 72, .143, 'triangle', .018);
        break;
      case 'heavy':
        voice(t, .33, 124, 43, .53);
        voice(t, .14, 400, 137, .43, 'triangle');
        voice(t + .018, .31, 600, 93, .37, 'noise');
        break;
      case 'hit':
        voice(t, .085, 3200, 430, .75, 'noise', .001);
        voice(t, .14, 268 + 40 * Math.random(), 69, .5, 'triangle', .001);
        voice(t + .012, .19, 103, 54, .43);
        break;
      case 'clash':
        dribble(t,.32);
        voice(t,.17,4100,370,.46,'noise',.003);
        voice(t,.25,1280,470,.19,'triangle',.008);
        voice(t+.044,.18,840,159,.12);
        break;
      case 'shot':
        voice(t, .22, 530, 3200, .4, 'noise', .043);
        voice(t + .025, .17, 890, 255, .12, 'triangle');
        voice(t, .16, 229, 128, .21);
        break;
      case 'cast':
      case 'evade': {
        const dash = type === 'evade';
        voice(t, .29, dash ? 3400 : 300, dash ? 290 : 2600, .51, 'noise', .052);
        voice(t, .16, 172, 76, .34);
        // Sole squeak on the pivot.
        const pitch = dash ? 1160 : 760;
        voice(t + .022, .09, pitch, pitch * 1.4, .099, 'triangle', .013);
        voice(t + .073, .095, pitch * 1.4, pitch * .72, .064);
        break;
      }
      case 'ult':
        voice(t, .47, 152, 1360, .49, 'noise', .21, 1.6);
        voice(t, .46, 96, 680, .24, 'triangle', .2);
        voice(t + .17, .52, 146, 44, .52);
        [294,440,588].forEach((f,i) => voice(t + .17 + i * .055, .42, f, f * .99, .19, 'triangle'));
        break;
      case 'land':
        dribble(t, .44);
        voice(t, .44, 91, 35, .55);
        voice(t, .47, 970, 77, .72, 'noise', .002);
        // Rim and backboard rattle.
        [405,823,1314].forEach((f,i) => voice(t + .02 + .021 * i, .27, f, f * .93, .15 / (i + 1), 'triangle'));
        voice(t + .13, .14, 2800, 1200, .2, 'noise');
        break;
      case 'timer':
        voice(t,.11,978,930,.13,'sine',.002);
        break;
      case 'win':
      case 'lose': {
        const win = type === 'win';
        const notes = win ? [392,494,587,784] : [330,294,247,165];
        notes.forEach((f,i) => {
          const at = t + i * (win ? .114 : .16);
          const length = i === 3 ? .78 : .32;
          voice(at, length, f, f, .23, 'triangle', .013);
          voice(at, length, f / 2, f / 2, .18);
        });
        if (win) voice(t + .15, .98, 400, 1860, .27, 'noise', .31);
        break;
      }
    }
  }

  // Original half-time court groove. Schedule slightly ahead on the audio
  // clock so note timing stays steady if rendering drops a frame.
  let beatTime=0, beatStep=0, bed, rhythm=false;
  function backing(enabled,urgent=false) {
    if (!ctx || !bed) return;
    const now=ctx.currentTime;
    if (!enabled || muted || ctx.state!=='running') {
      if(beatTime){bed.gain.setTargetAtTime(0,now,.03);beatTime=0}
      return;
    }
    if(!beatTime || now-beatTime>.3) {
      beatTime=now+.015;beatStep=0;
      bed.gain.setTargetAtTime(.29,now,.07)
    }
    const notes=[55,65.406,48.999,43.654], measures=[0,1,2,3,0,1,3,2];
    while(beatTime<now+.14){
      const t=beatTime,j=beatStep%16,bar=Math.floor(beatStep/16)%8;
      const root=notes[measures[bar]],delay=(j%2?.012:0);
      rhythm=true;
      try{
        if(j===0 || j===7 || j===10 || (j===14 && bar%2)){
          voice(t,.22,138,43,.69,'sine',.002);
          voice(t,.044,1420,110,.28,'noise',.001)
        }
        if(j===4||j===12){
          voice(t,.14,2850,980,.33,'noise',.002);
          voice(t+.024,.105,4260,1540,.19,'noise',.003);
          voice(t,.11,213,162,.22,'triangle')
        }
        if(j%2===0||j===15||urgent){
          voice(t+delay,j===6?.1:.047,8600,5320,j%4===2?.16:.076,'noise',.002,1.9)
        }
        if(j===0||j===6||j===10||j===13){
          const freq=root*(j===13?1.5:j===6?2:1);
          voice(t+delay,j===0?.48:.225,freq*1.04,freq,.43,'triangle',.012)
        }
        if(j===2||j===9||j===14&&bar%2){
          const pitch=root*(j===9?6:4);
          voice(t+delay,.34,pitch,pitch,.18,'sine',.018);
          voice(t+delay,.19,pitch*1.5,pitch*1.5,.091,'triangle',.018)
        }
      }finally{rhythm=false}
      beatTime+=15/(urgent?110:96);beatStep++
    }
  }
  window.Sfx = {unlock, play, mute, backing};
})();
