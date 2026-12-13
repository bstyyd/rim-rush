// Synthesized court sounds and a small CC0 audience / sneaker atlas.
(() => {
  'use strict';
  let ctx, mix, master, noise, effects, fxLevel=1, muted=false;
  const last = new Map(), live = new Set();
  const interval = { block: .054, bounce: .13, tap: .045, select: .06, land: .12 };

  function unlock() {
    if (muted) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {Deck.mediaOnly();return}
    if (!ctx) {
      try { ctx = new Context({latencyHint: 'interactive'}); }
      catch { Deck.mediaOnly();return; }
      mix = ctx.createDynamicsCompressor();
      mix.threshold.value = -12;
      mix.knee.value = 8;
      mix.ratio.value = 8;
      mix.attack.value = .003;
      mix.release.value = .09;
      master = ctx.createGain();
      master.gain.value = .63;
      effects=ctx.createGain();effects.gain.value=fxLevel;effects.connect(mix);
      Deck.connect(ctx,mix);
      loadingHall=loadHall();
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
      if (!muted) unlock();else Deck.set(false);
      return;
    }
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(muted ? 0 : .63, now, .006);
    if (muted) {
      Deck.set(false);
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
    tone.connect(amp); amp.connect(rhythm?bed:effects);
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

  // Fixed offsets in a short stereo atlas. The original recordings and
  // processing notes are credited in README. Never wait for a sample to play.
  let hall,loadingHall,cheers=0,steps=0,lastCrowd=-5;
  async function loadHall(){
    try {
      let bytes;
      if(window.rimStands)bytes=Uint8Array.from(atob(window.rimStands),ch=>ch.charCodeAt(0)).buffer;
      else{
        if(location.protocol==='file:')return;
        const response=await fetch('assets/stands.mp3');
        if(!response.ok)return;
        bytes=await response.arrayBuffer()
      }
      const sound=await ctx.decodeAudioData(bytes);
      if(sound.duration>=12.30)hall=sound
    }catch{ /* use the synthesized audience */ }
  }
  function sample(at,offset,span,volume,rate,rise,fade){
    if(!hall||live.size>=35)return false;
    const node=ctx.createBufferSource(),amp=ctx.createGain();
    node.buffer=hall;
    node.playbackRate.value=rate;
    const end=at+span/rate;
    amp.gain.setValueAtTime(0,at);
    amp.gain.linearRampToValueAtTime(volume,at+rise);
    amp.gain.linearRampToValueAtTime(volume*.89,Math.max(at+rise,end-fade));
    amp.gain.linearRampToValueAtTime(0,end);
    node.connect(amp);amp.connect(effects);
    node.onended=()=>{live.delete(node);node.disconnect();amp.disconnect()};
    live.add(node);
    node.start(at,offset);node.stop(end);
    return true
  }
  function cheer(t,power){
    if(live.size>27||t-lastCrowd<.52)return;
    lastCrowd=t;
    // A big dunk gets the full roar. A shorter collective gasp follows
    // blocks, and catch-and-shoot threes get the whistling upper deck.
    const n=++cheers;
    const big=power>.5,mid=power>.36;
    const length=big?2.24:mid?1.65:power>=.34?1.28:1;
    const offset=big?.13+(n%3)*.89:mid?4.54+.36*(n%3):7.32+.084*(n%4);
    if(sample(t,offset,length,power*(big?.70:mid?.69:.62),.94+Math.random()*.095,.105,length*.67))return;
    // A wide roar, then individual distant claps and a falling shout.
    const tint=.92+.16*Math.random();
    voice(t,.83,680,1280,power*.47,'noise',.093,.76);
    voice(t+.027,1.39,1480*tint,638,power*.4,'noise',.124,1.47);
    voice(t+.15,.96,474*tint,344,power*.42,'noise',.135,3.2);
    voice(t+.06,1.34,2820,1380,power*.26,'noise',.19);
    if(power>.41){
      for(const delta of [.133,.253,.416,.524]){
        voice(t+delta,.104,1900+Math.random()*1380,1710,power*.21,'noise',.006)
      }
    }
  }
  function levels(value){
    if(fxLevel===value)return;
    fxLevel=value;
    if(effects)effects.gain.setTargetAtTime(value,ctx.currentTime,.014)
  }

  function play(type,three=false) {
    if (!ctx || muted || ctx.state === 'closed') return;
    const t = ctx.currentTime;
    if (t - (last.get(type) ?? -1) < (interval[type] ?? .08)) return;
    if (live.size > 20 && (type === 'tap' || type === 'bounce')) return;
    last.set(type, t);
    if(['win','lose','land','block','basket','swish','ult','green'].includes(type))Deck.accent(type==='green'?.69:.39);
    if(type==='land'||type==='win')cheer(t+.055,.57);
    else if(type==='block')cheer(t+.04,.36);
    else if((type==='swish'||type==='basket')&&t-(last.get('land')??-1)>.48)cheer(t+.08,three?.46:type==='swish'?.34:.25);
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
      case 'block':
        dribble(t,.27);
        voice(t,.092,3100,320,.57,'noise',.001);
        voice(t,.121,318,98,.26,'triangle',.001);
        voice(t+.014,.23,108,57,.32);
        break;
      case 'catch':
        voice(t,.09,1500,316,.33,'noise',.002);
        voice(t,.114,211,119,.22,'triangle',.003);
        break;
      case 'bank':
        dribble(t,.23);
        voice(t,.26,375,322,.22,'triangle',.005);
        voice(t+.017,.2,775,773,.11);
        break;
      case 'rim':
        // Transient rubber and the rim's two short metallic partials.
        dribble(t,.20);
        voice(t,.11,2640,1150,.36,'noise',.001);
        [486,970,1527].forEach((f,i)=>voice(t+.012,.22+i*.02,f,f*.97,.19/(1+i),'triangle'));
        break;
      case 'green':
        voice(t,.21,710,3010,.23,'noise',.04);
        voice(t,.16,988,990,.18,'sine',.01);
        voice(t+.062,.31,1482,1480,.14,'sine',.011);
        break;
      case 'basket':
      case 'swish': {
        // The net stretches and snaps back in three bands.
        const g=type==='swish'?.59:.32;
        voice(t,.084,8100,3520,g,'noise',.019,1.12);
        voice(t+.052,.226,4520,820,g*.94,'noise',.027,.61);
        voice(t+.095,.158,1790,4870,g*.48,'noise',.058);
        voice(t+.105,.104,265,143,g*.32,'triangle',.021);
        break;
      }
      case 'whistle':
        voice(t,.29,1690,1840,.084,'triangle',.03);
        voice(t,.23,1720,1880,.064,'triangle',.014);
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
        if(sample(t+.009,11+.45*((steps++)%3),.417,dash?.33:.25,.91+Math.random()*.18,.007,.163))break;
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

  // Fallback for browsers without MP3 decoding. Schedule ahead on the audio
  // clock so note timing stays steady if rendering drops a frame.
  let beatTime=0, beatStep=0, bed, rhythm=false;
  function backing(enabled,urgent=false,id=0,gain=.4) {
    if (!ctx || !bed){Deck.set(enabled&&!muted,id,gain);return}
    const usable=enabled&&!muted&&ctx.state==='running';
    enabled=Deck.set(usable,id,gain)&&usable;
    const now=ctx.currentTime;
    if (!enabled || muted || ctx.state!=='running') {
      if(beatTime){bed.gain.setTargetAtTime(0,now,.03);beatTime=0}
      return;
    }
    if(!beatTime || now-beatTime>.3) {
      beatTime=now+.015;beatStep=0;
      bed.gain.setTargetAtTime(gain*.73,now,.07)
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
  window.Sfx = {unlock, play, mute, backing, levels, get loaded(){return loadingHall},get audience(){return !!hall}};
})();
