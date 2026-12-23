(() => {
  'use strict';

  /* ==========================================================================
     Настройки. Всё, что влияет на звук и горение, лежит здесь.
     ========================================================================== */

  const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
  const CALM = matchMedia('(prefers-reduced-motion: reduce)');

  /* Громкости в дБ */
  const LEVEL = {
    guitar: -3, piano: -4, violin: -7, drum: -1, bells: -9, flute: -8, voice: 2,
    hum: -25, sine: -32, crackle: -4, spark: -25, air: -27, whoosh: -13, hiss: -11, snap: -16, breath: -33,
  };

  /* bars: сколько тактов горит. cut: исходный lowpass, Гц. echo и room: посылы в эхо и реверб */
  const TOOLS = [
    { id: 'guitar', name: 'Гитара',       color: '#FF8A1F', bars: 16, cut: 5200, echo: .12, room: .18 },
    { id: 'piano',  name: 'Пианино',      color: '#FFC81F', bars: 20, cut: 7500, echo: .45, room: .3 },
    { id: 'violin', name: 'Скрипка',      color: '#F5274E', bars: 14, cut: 4200, echo: .12, room: .35 },
    { id: 'drum',   name: 'Барабан',      color: '#C4161C', bars: 18, cut: 1800, echo: .03, room: .12 },
    { id: 'bells',  name: 'Колокольчики', color: '#2FBF6B', bars: 24, cut: 6500, echo: .3,  room: .4 },
    { id: 'flute',  name: 'Флейта',       color: '#3FB4F5', bars: 10, cut: 6000, echo: .22, room: .35 },
    { id: 'voice',  name: 'Голос',        color: '#8E5BEF', bars: 20, cut: 1900, echo: .1,  room: .6 },
  ];

  const LIFE = {
    flashBars: 1, emberBars: 2, ashBars: 2,
    flashDb: 3, emberDb: -10,
    burnCut: .6,             // до какой доли закрывается lowpass к концу горения
    emberHz: 500,
    speed: DEBUG ? 8 : 1,
  };

  const FIRE = {
    heatK: .35, heatSmooth: .16,
    weight: { flash: 1.2, burn: 1, ember: .3, ash: 0, idle: 0 },
    crackle: [.6, .25, .08], // шаги 4 и 12, остальные чётные, нечётные
    crackleHeat: .35,        // насколько жар добавляет треска
    spark: [.09, .3],        // вероятность искры на восьмую: пустой костёр, полный жар
    growl: .25,              // хрип на полном жаре
    growlRoar: .4,
    heatDb: 3,
    blowSpeed: 2, blowDb: 1.5, blowCut: 1.5,
    fluteCut: 1.4, fluteTall: 1.15,
    douseBars: 2,
    roarFrom: 6, roarWaitBars: 2, roarBars: 4,
  };

  const GUITAR = { detune: 12, detuneEnd: 30, snapChance: 1 / 12 }; // 6 нот в такте, лопается раз в 2 такта
  const TEMPO = { start: 84, min: 60, max: 132, step: 4 };
  const MAX_PARTICLES = 200;

  /* ==========================================================================
     Гармония: Am F C G, по такту на аккорд
     ========================================================================== */

  const CHORDS = [
    { low: 45, third: 3 },   // Am
    { low: 41, third: 4 },   // F
    { low: 48, third: 4 },   // C
    { low: 43, third: 4 },   // G
  ];
  const PENTA = [81, 84, 86, 88, 91, 93, 96];
  const STEP = 48;           // тиков в шестнадцатой при 192 PPQ
  const BAR = STEP * 16;

  const hz = (midi, cents = 0) => 440 * 2 ** ((midi - 69 + cents / 100) / 12);
  const degree = (ch, d) => ch.low + [0, ch.third, 7, 12][d];
  /* Та же ступень, но самая низкая из тех, что не ниже from */
  const degreeFrom = (ch, d, from) => {
    let m = degree(ch, d) % 12;
    while (m < from) m += 12;
    return m;
  };
  /* n звуков аккорда подряд вверх, начиная от from */
  const climb = (ch, from, n) => {
    const out = [];
    const pcs = [0, 1, 2].map((d) => degree(ch, d) % 12);
    for (let m = from; out.length < n; m++) if (pcs.includes(m % 12)) out.push(m);
    return out;
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const $ = (id) => document.getElementById(id);

  /* ==========================================================================
     Состояние. Звук и картинка только читают его.
     ========================================================================== */

  const fire = {
    started: false, playing: false,
    heat: 0, wind: 0, blowing: false, douse: 0,
    roar: 0, roarWait: 0,    // в тиках
  };
  const tools = TOOLS.map((cfg, index) => ({
    ...cfg, index, state: 'idle', age: 0, partFrom: 0, count: 0, pulse: 0, lastAt: 0,
  }));
  const byId = Object.fromEntries(tools.map((t) => [t.id, t]));

  const spans = (t) => {
    const flash = LIFE.flashBars * BAR;
    const burn = flash + t.bars * BAR;
    const ember = burn + LIFE.emberBars * BAR;
    return { flash, burn, ember, ash: ember + LIFE.ashBars * BAR };
  };
  const isHot = (t) => t.state === 'flash' || t.state === 'burn';
  const burnProgress = (t) => {
    const s = spans(t);
    return clamp((t.age - s.flash) / (s.burn - s.flash), 0, 1);
  };
  const emberProgress = (t) => {
    const s = spans(t);
    return clamp((t.age - s.burn) / (s.ember - s.burn), 0, 1);
  };

  /* Общее «колыхание»: качает и пламя, и ноту скрипки. От -1 до 1 */
  const sway = () => {
    const t = performance.now() / 1000;
    return clamp(.5 * Math.sin(t * .9) + .3 * Math.sin(t * 2.1 + 1) + .2 * Math.sin(t * 3.7 + 2) + fire.wind * .6, -1, 1);
  };

  /* ==========================================================================
     Звук. Все узлы создаются один раз.
     ========================================================================== */

  const db = Tone.dbToGain;
  const out = {};
  let limiter, meter;

  const buildMaster = () => {
    /* Мягкий потолок после лимитера: выше -1 дБ сигнал не выйдет никогда */
    const ceiling = db(-1.05), knee = .7;
    const shape = new Tone.WaveShaper((x) => {
      const a = Math.abs(x);
      if (a <= knee) return x;
      const soft = knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee));
      return Math.sign(x) * soft;
    }, 4096);
    meter = new Tone.Analyser('waveform', 2048);
    limiter = new Tone.Limiter(-1);
    out.user = new Tone.Gain(.8);
    limiter.chain(shape, out.user, Tone.Destination);
    shape.connect(meter);

    out.play = new Tone.Gain(0).connect(limiter);          // пауза
    out.heat = new Tone.Gain(1).connect(out.play);
    const comp = new Tone.Compressor({ threshold: -20, ratio: 2.5, attack: .02, release: .2 }).connect(out.heat);
    out.tone = new Tone.Filter({ type: 'lowpass', frequency: 14000, rolloff: -12, Q: .3 }).connect(comp);
    out.growl = new Tone.Gain(0).connect(out.tone);
    const dist = new Tone.Distortion({ distortion: .55, oversample: '2x' }).connect(new Tone.Filter(2600, 'lowpass').connect(out.growl));
    out.wind = new Tone.Vibrato({ frequency: 4.2, depth: 0, maxDelay: .004 });
    out.wind.connect(out.tone);
    out.wind.connect(dist);
    out.bus = new Tone.Gain(1).connect(out.wind);
    out.echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: .35, wet: 1 }).connect(out.bus);
    out.room = new Tone.Reverb({ decay: 4, preDelay: .02, wet: 1 }).connect(out.bus);
  };

  /* Инструмент → lowpass → громкость → шина и посылы */
  const buildChannel = (t) => {
    t.level = new Tone.Gain(db(LEVEL[t.id]));
    t.dry = new Tone.Gain(1).connect(out.bus);
    t.level.connect(t.dry);
    t.level.connect(new Tone.Gain(t.echo).connect(out.echo));
    t.level.connect(new Tone.Gain(t.room).connect(out.room));
    t.filter = new Tone.Filter({ type: 'lowpass', frequency: t.cut, rolloff: -12, Q: .4 }).connect(t.level);
    t.input = t.filter;
  };

  const SAMPLES = {
    guitar: { notes: 'E2 A2 D3 G3 C4 F4 A4', release: .9 },
    piano:  { notes: 'C4 A4 C5 A5 C6 A6', release: 1.2 },
    violin: { notes: 'A3 C4 E4 G4 A4 C5 E5', attack: .3, release: .8 },
    flute:  { notes: 'C4 E4 A4 C5 E5 A5', attack: .06, release: .25 },
    voice:  { notes: 'C3 Gb3 C4 Gb4 C5', attack: .5, release: 1.5 },
  };

  const buildSampler = (t) => {
    const s = SAMPLES[t.id];
    /* Не загрузился сэмпл: инструмент остаётся на простом синтезаторе */
    t.spare = new Tone.PolySynth(Tone.Synth, {
      maxPolyphony: 8, volume: -14, oscillator: { type: 'triangle' },
      envelope: { attack: s.attack || .005, decay: .6, sustain: s.attack ? .7 : .1, release: s.release },
    }).connect(t.input);
    t.sampler = new Tone.Sampler({
      urls: Object.fromEntries(s.notes.split(' ').map((n) => [n, `${n}.mp3`])),
      baseUrl: `audio/${t.id}/`,
      attack: s.attack || 0, release: s.release, curve: 'linear',
      onerror: () => { t.failed = true; },
    }).connect(t.input);
  };

  /* Короткие шумы: один источник всё время звучит, а громкость открывается на миг.
     Так на каждый щелчок не нужны новые узлы. */
  const burstLine = (type, filter, freq, q, level, target) => {
    const gain = new Tone.Gain(0).connect(target);
    const f = new Tone.Filter({ type: filter, frequency: freq, Q: q }).connect(gain);
    noise[type].connect(f);
    return {
      f,
      hit(time, peak, attack, length) {
        const g = gain.gain;
        g.cancelScheduledValues(time);
        g.setValueAtTime(0, time);
        g.linearRampToValueAtTime(peak * db(level), time + attack);
        g.setTargetAtTime(0, time + attack, length / 3);
        g.setValueAtTime(0, time + attack + length * 3);
      },
    };
  };
  const noise = {};
  const line = {};
  const own = {};

  const buildFire = () => {
    for (const type of ['white', 'pink', 'brown']) noise[type] = new Tone.Noise(type);
    line.crackle = burstLine('white', 'bandpass', 2400, 1.4, LEVEL.crackle, out.bus);
    line.snap = burstLine('white', 'highpass', 2500, .5, LEVEL.snap, byId.guitar.input);
    line.whoosh = burstLine('pink', 'bandpass', 400, 1.2, LEVEL.whoosh + 14, out.bus);
    line.hiss = burstLine('white', 'bandpass', 5200, .4, LEVEL.hiss, out.bus);
    line.breath = burstLine('pink', 'bandpass', 2600, .8, LEVEL.breath + 14, byId.flute.input);

    out.hum = new Tone.Gain(0).connect(out.bus);
    const slow = new Tone.Gain(1).connect(out.hum);
    own.lfo = new Tone.LFO({ frequency: .11, min: .65, max: 1.1 }).connect(slow.gain);
    noise.brown.connect(new Tone.Filter(180, 'lowpass').connect(new Tone.Gain(db(LEVEL.hum + 16)).connect(slow)));
    own.sine = new Tone.Oscillator(55, 'sine').connect(new Tone.Gain(db(LEVEL.sine + 8)).connect(slow));
    out.air = new Tone.Gain(0).connect(out.bus);
    noise.pink.connect(new Tone.Filter({ type: 'bandpass', frequency: 900, Q: .5 }).connect(out.air));

    own.spark = new Tone.Synth({
      oscillator: { type: 'sine' }, envelope: { attack: .004, decay: .5, sustain: 0, release: .4 }, volume: LEVEL.spark,
    }).connect(out.bus);
    own.spark.connect(new Tone.Gain(.9).connect(out.echo));
  };

  const buildAudio = () => {
    Tone.Transport.bpm.value = TEMPO.start;
    buildMaster();
    tools.forEach(buildChannel);
    ['guitar', 'piano', 'flute', 'voice'].forEach((id) => buildSampler(byId[id]));

    /* Скрипка дрожит вместе с пламенем: вибрато и тремоло получают глубину из sway() */
    own.tremolo = new Tone.Gain(1).connect(byId.violin.filter);
    own.vibrato = new Tone.Vibrato({ frequency: 5.6, depth: .08 }).connect(own.tremolo);
    byId.violin.input = own.vibrato;
    buildSampler(byId.violin);

    own.string = new Tone.Synth({
      oscillator: { type: 'triangle' }, envelope: { attack: .002, decay: .25, sustain: 0, release: .1 }, volume: -15,
    }).connect(byId.guitar.input);
    own.drum = new Tone.MembraneSynth({
      pitchDecay: .045, octaves: 3.2, envelope: { attack: .004, decay: .42, sustain: 0, release: .3 },
    }).connect(byId.drum.input);
    own.bells = Array.from({ length: 6 }, () => new Tone.FMSynth({
      harmonicity: 2.76, modulationIndex: 3.2,
      oscillator: { type: 'sine' }, modulation: { type: 'sine' },
      envelope: { attack: 1.2, decay: 4, sustain: 0, release: 2, attackCurve: 'sine' },
      modulationEnvelope: { attack: .8, decay: 2.5, sustain: .1, release: 2 },
    }).connect(byId.bells.input));
    own.bellAt = 0;
    buildFire();
    Tone.Transport.scheduleRepeat(onStep, '16n', 0);
  };

  /* Моно-синтам нужны строго возрастающие времена */
  const lastAt = new WeakMap();
  const after = (node, time) => {
    const t = Math.max(time, (lastAt.get(node) ?? -1) + .005);
    lastAt.set(node, t);
    return t;
  };

  const sing = (t, midi, length, time, vel, cents = 0) => {
    const node = t.sampler.loaded ? t.sampler : t.spare;
    node.triggerAttackRelease(hz(midi, cents), length, time, vel);
  };
  const blink = (t, time, power = 1) => {
    Tone.Draw.schedule(() => { t.pulse = Math.max(t.pulse, power); }, time);
  };

  /* ---------- Партии. b: длительность шестнадцатой в секундах ---------- */

  const pluck = (t, midi, length, time, vel) => {
    const spread = mix(GUITAR.detune, GUITAR.detuneEnd, burnProgress(t));
    sing(t, midi, length, time, vel, rand(-spread, spread));
  };
  const snap = (midi, time) => {
    line.snap.hit(time, rand(.7, 1), .001, .02);
    const at = after(own.string, time);
    own.string.triggerAttackRelease(hz(midi), .24, at, .8);
    own.string.frequency.setValueAtTime(hz(midi), at);
    own.string.frequency.exponentialRampToValueAtTime(hz(midi - 9), at + .2);
    emitAt(time, 'spark', byId.guitar.color, 5);
  };
  const ringBell = (midi, time, vel, attack) => {
    const bell = own.bells[own.bellAt++ % own.bells.length];
    bell.envelope.attack = attack;
    bell.triggerAttackRelease(hz(midi), 4.5, after(bell, time), vel);
  };
  const thump = (midi, time, vel) => {
    own.drum.triggerAttackRelease(hz(midi), .3, after(own.drum, time), vel);
    Tone.Draw.schedule(() => { view.squash = Math.max(view.squash, vel); }, time);
  };

  const GUITAR_STEPS = { 0: 0, 3: 2, 6: 3, 8: 1, 11: 2, 14: 3 };
  /* Фраза флейты: [такт из двух, шаг, ступень, длина]. Между нотами дыхание */
  const FLUTE_PHRASE = [[0, 0, 2, 5], [0, 6, 3, 3], [0, 10, 1, 4], [1, 2, 2, 3], [1, 6, 1, 7]];

  const PARTS = {
    guitar(t, step, bar, ch, time, b, ok) {
      if (!(step in GUITAR_STEPS) || !ok()) return;
      const d = GUITAR_STEPS[step];
      const midi = degree(ch, d) + (d === 1 ? 12 : 0);    // терция октавой выше, внизу она гудит
      pluck(t, midi, b * 5, time, step === 0 ? .85 : rand(.5, .68));
      if (t.state === 'burn' && Math.random() < GUITAR.snapChance) snap(midi + 12, time);
      blink(t, time, .5);
    },
    piano(t, step, bar, ch, time, b, ok) {
      if (step % 8 || !ok()) return;
      climb(ch, step ? 76 : 72, 4).forEach((m, i) => {
        const at = time + i * b / 2;
        sing(t, m, b * 4, at, .72 * .78 ** i);
        emitAt(at, 'spark', t.color, 1);
        blink(t, at, .4);
      });
    },
    violin(t, step, bar, ch, time, b, ok) {
      if (step || !ok()) return;
      sing(t, degreeFrom(ch, bar % 2 ? 1 : 2, 69), b * 16 + .25, time, .7);
      blink(t, time, .5);
    },
    drum(t, step, bar, ch, time, b, ok) {
      const hits = { 0: [33, .9], 6: [33, .6], 8: [40, .5], 14: [33, .5] };
      if (!hits[step] || (step === 14 && Math.random() > .4) || !ok()) return;
      thump(hits[step][0], time, hits[step][1]);
      blink(t, time, .6);
    },
    bells(t, step, bar, ch, time, b, ok) {
      if ((step !== 0 && step !== 10) || !ok()) return;
      ringBell(degreeFrom(ch, step ? 2 : 3, step ? 76 : 69), time, .7, 1.2);
      blink(t, time + .6, .7);
    },
    flute(t, step, bar, ch, time, b, ok) {
      const note = FLUTE_PHRASE.find((n) => n[0] === bar % 2 && n[1] === step);
      if (!note || !ok()) return;
      sing(t, degreeFrom(ch, note[2], 69), b * note[3] * .9, time, .65);
      line.breath.hit(time, 1, .05, b * note[3] * .8);
      blink(t, time, .5);
    },
    voice(t, step, bar, ch, time, b, ok) {
      /* Сэмпл хора длится 3 с. Если такт длиннее, берём аккорд ещё раз на середине */
      const long = b * 16 > 2.95;
      if ((step !== 0 && !(long && step === 8)) || (step === 0 && !ok())) return;
      if (step === 8 && t.state === 'ember') return;
      const root = degreeFrom(ch, 0, 53);
      [root, root + ch.third, root + 7].forEach((m) => sing(t, m, b * (long ? 8 : 16), time, .75));
      blink(t, time, .4);
    },
  };

  /* Первая громкая нота сразу после броска */
  const FIRST = {
    guitar(t, ch, time) { [0, 2, 3].forEach((d, i) => pluck(t, degree(ch, d), 1.5, time + i * .025, .95)); pluck(t, degree(ch, 1) + 12, 1.5, time + .08, .9); },
    piano(t, ch, time) { climb(ch, 72, 5).forEach((m, i) => sing(t, m, 1, time + i * .06, .95 - i * .1)); },
    violin(t, ch, time) { t.sampler.attack = .05; sing(t, degreeFrom(ch, 2, 69), .9, time, .9); t.sampler.attack = SAMPLES.violin.attack; },
    drum(t, ch, time) { thump(33, time, 1); },
    bells(t, ch, time) { ringBell(degreeFrom(ch, 3, 69), time, .7, .01); },
    flute(t, ch, time) { sing(t, degreeFrom(ch, 2, 69), .5, time, .9); line.breath.hit(time, 1.6, .02, .4); },
    voice(t, ch, time) { t.sampler.attack = .08; [0, 1, 2].forEach((d) => sing(t, degreeFrom(ch, 0, 53) + [0, ch.third, 7][d], 1.2, time, .9)); t.sampler.attack = SAMPLES.voice.attack; },
  };

  /* Перегрев: вместо партий все держат один аккорд */
  const HOLD = {
    guitar(t, step, ch, time, b) { if (step % 8 === 0) [0, 2, 3].forEach((d, i) => pluck(t, degree(ch, d), b * 8, time + i * .02, .85)); },
    piano(t, step, ch, time, b) { if (step % 8 === 0) climb(ch, 60, 4).forEach((m) => sing(t, m, b * 8, time, .6)); },
    violin(t, step, ch, time, b) { sing(t, degreeFrom(ch, 2, 69), b * (16 - step) + .25, time, .8); },
    drum(t, step, ch, time) { if (step % 4 === 0) thump(33, time, .85); },
    bells(t, step, ch, time) { ringBell(degreeFrom(ch, 3, 69), time, .7, .4); },
    flute(t, step, ch, time, b) { sing(t, degreeFrom(ch, 1, 69), b * (16 - step) * .95, time, .65); },
    voice(t, step, ch, time, b) { const r = degreeFrom(ch, 0, 53); [r, r + ch.third, r + 7].forEach((m) => sing(t, m, b * (16 - step), time, .9)); },
  };
  const HOLD_EVERY_BEAT = new Set(['guitar', 'piano', 'drum']);

  const chordAt = (pos) => CHORDS[Math.floor(pos / 16) % 4];
  const posNow = () => Math.floor(Tone.Transport.ticks / STEP);

  const releaseTool = (t, time) => {
    if (t.sampler) { t.sampler.releaseAll(time); t.spare.releaseAll(time); }
    if (t.id === 'bells') own.bells.forEach((s) => s.triggerRelease(time));
    if (t.id === 'drum') own.drum.triggerRelease(time);
  };

  /* ---------- Главный шаг: шестнадцатая ---------- */

  let roarFirst = false;

  function onStep(time) {
    const pos = Math.round(Tone.Transport.getTicksAtTime(time) / STEP);
    const step = pos % 16, bar = Math.floor(pos / 16), ch = chordAt(pos);
    const b = Tone.Transport.toSeconds('16n');

    advance(step);
    shapeSound(time);
    if (fire.douse > 0) return;

    playFire(step, time);
    if (fire.roar > 0) {
      for (const t of tools) {
        if (!isHot(t)) continue;
        if (roarFirst || step === 0 || HOLD_EVERY_BEAT.has(t.id)) HOLD[t.id](t, step, ch, time, b);
        if (step % 4 === 0) blink(t, time, .6);
      }
      roarFirst = false;
      return;
    }
    for (const t of tools) {
      if (t.state === 'idle' || t.state === 'ash' || pos < t.partFrom) continue;
      /* В углях остаётся каждая вторая нота */
      const ok = () => t.state !== 'ember' || t.count++ % 2 === 0;
      PARTS[t.id](t, step, bar, ch, time, b, ok);
    }
  }

  /* Горение считается по тикам Transport, поэтому на паузе оно стоит */
  function advance(step) {
    const dt = STEP * LIFE.speed;
    if (fire.douse > 0) fire.douse = Math.max(0, fire.douse - STEP);

    if (fire.roar > 0) {
      fire.roar -= dt;
      if (fire.roar <= 0) {
        fire.roar = 0;
        for (const t of tools) if (isHot(t)) { t.age = spans(t).burn; t.state = 'ember'; t.count = 1; releaseTool(t); }
        say('Костёр догорает');
      }
    } else {
      const speed = fire.blowing ? FIRE.blowSpeed : 1;
      for (const t of tools) {
        if (t.state === 'idle') continue;
        t.age += dt * speed;
        const s = spans(t);
        const next = t.age < s.flash ? 'flash' : t.age < s.burn ? 'burn' : t.age < s.ember ? 'ember' : t.age < s.ash ? 'ash' : 'idle';
        if (next === t.state) continue;
        t.state = next;
        if (next === 'ember') t.count = 0;
        if (next === 'ash') { emit('ash', '#9AA2A5', 6); say(`${t.name}: остался пепел`); }
      }
      const hot = tools.filter(isHot).length;
      fire.roarWait = hot >= FIRE.roarFrom ? fire.roarWait + dt : 0;
      if (fire.roarWait > FIRE.roarWaitBars * BAR && step % 4 === 0) {
        fire.roar = FIRE.roarBars * BAR;
        fire.roarWait = 0;
        roarFirst = true;
        tools.forEach((t) => { if (isHot(t)) releaseTool(t); });
        say('Костёр ревёт');
      }
    }
    const sum = tools.reduce((a, t) => a + FIRE.weight[t.state], 0);
    const target = fire.roar > 0 ? 1 : 1 - Math.exp(-FIRE.heatK * sum);
    fire.heat += (target - fire.heat) * FIRE.heatSmooth;
  }

  function shapeSound(time) {
    const { heat } = fire;
    const roar = fire.roar > 0, wet = fire.douse > 0;
    const blow = fire.blowing ? 1 : 0;
    const flute = isHot(byId.flute);

    for (const t of tools) {
      if (t.state === 'idle' || t.state === 'ash') continue;
      const burn = burnProgress(t), ember = t.state === 'ember' ? emberProgress(t) : 0;
      let cut = t.cut * mix(1, LIFE.burnCut, burn);
      if (blow) cut *= FIRE.blowCut;
      if (flute && t.id !== 'flute') cut *= FIRE.fluteCut;
      if (roar) cut = t.cut * 1.3;
      if (t.state === 'ember') cut = mix(cut, LIFE.emberHz, Math.min(1, ember * 1.6));
      let gain = LEVEL[t.id];
      if (t.state === 'flash') gain += LIFE.flashDb;
      if (t.state === 'ember') gain += LIFE.emberDb * Math.min(1, ember * 4 + .25);
      if (t.id === 'bells' && t.state === 'burn' && !roar) gain -= 7 * Math.abs(burn * 2 - 1);
      t.filter.frequency.rampTo(clamp(cut, 80, 16000), .2, time);
      t.level.gain.rampTo(db(gain), .15, time);
    }

    const s = Math.abs(sway());
    own.vibrato.depth.rampTo(.05 + .13 * s, .15, time);
    own.tremolo.gain.rampTo(1 - .35 * s, .15, time);

    out.wind.depth.rampTo(Math.min(.14, Math.abs(fire.wind) * .16), .2, time);
    out.growl.gain.rampTo(roar ? FIRE.growlRoar : FIRE.growl * heat, .3, time);
    out.tone.frequency.rampTo(clamp(9500 + 4000 * heat + 4500 * blow, 200, 18000), .3, time);
    out.heat.gain.rampTo(db(FIRE.heatDb * heat + FIRE.blowDb * blow), .3, time);
    out.hum.gain.rampTo(wet ? 0 : roar ? 2 : 1 + .5 * heat + .3 * blow, wet ? .3 : .9, time);
    out.air.gain.rampTo(blow ? db(LEVEL.air + 14) : 0, .35, time);
  }

  function playFire(step, time) {
    const { heat } = fire;
    const [strong, even, odd] = FIRE.crackle;
    const chance = (step === 4 || step === 12 ? strong : step % 2 ? odd : even) + FIRE.crackleHeat * heat;
    if (Math.random() < chance) {
      line.crackle.f.frequency.setValueAtTime(rand(900, 4800), time);
      const accent = step === 4 || step === 12 ? 1 : .65;
      line.crackle.hit(time, accent * rand(.25, 1), .0008, rand(.003, .015));
    }
    if (step % 2 === 0 && Math.random() < mix(FIRE.spark[0], FIRE.spark[1], heat)) {
      const m = PENTA[Math.floor(Math.random() * PENTA.length)];
      own.spark.triggerAttackRelease(hz(m), .3, after(own.spark, time), rand(.4, .9));
      emitAt(time, 'spark', '#FF9A4A', 1);
    }
  }

  /* ==========================================================================
     Действия
     ========================================================================== */

  /* Tone 14 на каждую ноту синтезатора создаёт новый осциллятор и не отпускает старый.
     Поэтому осцилляторы запускаем один раз, а ноты открывает только огибающая. */
  const keepRunning = () => {
    const oscs = [own.string, own.drum, own.spark].map((s) => s.oscillator);
    for (const b of own.bells) oscs.push(b.oscillator, b.modulation);
    for (const o of oscs) {
      o.start();
      o.start = o.stop = o.restart = () => o;
    }
  };

  let starting = null;
  const start = () => {
    if (!starting) {
      starting = Tone.start().then(() => {
        Object.values(noise).forEach((n) => n.start());
        own.lfo.start();
        own.sine.start();
        keepRunning();
        fire.started = true;
        setPlaying(true);
      }).catch((e) => { starting = null; throw e; });
    }
    return starting;
  };

  const setPlaying = (on) => {
    if (fire.playing === on) return;
    fire.playing = on;
    const now = Tone.now();
    if (on) {
      Tone.Transport.start(now);
    } else {
      setBlow(false);
      Tone.Transport.pause(now);
      tools.forEach((t) => releaseTool(t, now));
    }
    out.play.gain.rampTo(on ? 1 : 0, on ? .15 : .3, now);
    document.body.classList.toggle('is-playing', on);
    $('play').setAttribute('aria-label', on ? 'Пауза' : 'Играть');
  };

  const whoosh = () => {
    const now = Tone.immediate() + .01;
    const f = line.whoosh.f.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(400, now);
    f.exponentialRampToValueAtTime(4000, now + .3);
    line.whoosh.hit(now, 1, .12, .3);
  };

  /* Инструмент коснулся огня */
  const ignite = (t) => {
    const now = Tone.now();
    const pos = posNow();
    const fresh = t.state === 'idle' || t.state === 'ash';
    fire.douse = 0;
    t.age = 0;
    t.state = 'flash';
    if (fresh) { t.count = 0; t.partFrom = (Math.floor(pos / 4) + 1) * 4; }
    t.filter.frequency.cancelScheduledValues(now);
    t.filter.frequency.rampTo(t.cut, .03, now);
    t.level.gain.cancelScheduledValues(now);
    t.level.gain.rampTo(db(LEVEL[t.id] + LIFE.flashDb), .03, now);
    t.dry.gain.cancelScheduledValues(now);
    t.dry.gain.rampTo(1, .02, now);
    if (fire.roar <= 0) FIRST[t.id](t, chordAt(pos), now);
    t.pulse = 1.6;
    view.flare = 1;
    emit('spark', t.color, 14);
    say(`${t.name} горит`);
  };

  const douse = async () => {
    await start();
    setPlaying(true);
    const now = Tone.now();
    fire.douse = FIRE.douseBars * BAR;
    fire.roar = fire.roarWait = 0;
    for (const t of tools) {
      if (t.state === 'idle') continue;
      t.state = 'idle';
      t.age = 0;
      /* Сухой звук обрывается, а в эхе и ревербе остаётся хвост */
      t.dry.gain.cancelScheduledValues(now);
      t.dry.gain.rampTo(0, .12, now);
      releaseTool(t, now);
    }
    line.hiss.hit(now, 1, .03, 1.6);
    emit('steam', '#B9C2C5', 34);
    say('Огонь залит');
  };

  const setBlow = (on) => {
    if (fire.blowing === on) return;
    fire.blowing = on;
    $('blow').classList.toggle('is-held', on);
    $('blow').setAttribute('aria-pressed', String(on));
  };
  let blowHeld = false;
  const holdBlow = async (on) => {
    blowHeld = on;
    if (!on) { setBlow(false); return; }
    await start();
    setPlaying(true);
    if (blowHeld) setBlow(true);
  };

  let bpm = TEMPO.start;
  const setTempo = (v) => {
    bpm = clamp(v, TEMPO.min, TEMPO.max);
    Tone.Transport.bpm.value = bpm;
    out.echo.delayTime.rampTo(45 / bpm, .3);   // восьмая с точкой
    $('tempo').textContent = bpm;
    $('tempo-down').disabled = bpm === TEMPO.min;
    $('tempo-up').disabled = bpm === TEMPO.max;
  };
  let volume = 80;
  const setVolume = (v) => {
    volume = clamp(v, 0, 100);
    out.user.gain.rampTo((volume / 100) ** 1.6, .08);
    $('volume').textContent = volume;
  };

  const say = (text) => { $('status').textContent = text; };

  /* ==========================================================================
     Полка и бросок
     ========================================================================== */

  const SVG = 'http://www.w3.org/2000/svg';
  const icon = (id) => {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'tool__icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', `#i-${id}`);
    svg.append(use);
    return svg;
  };

  const buildShelf = () => {
    for (const t of tools) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tool tool--${t.id}`;
      btn.title = `Клавиша ${t.index + 1}`;
      const pic = document.createElement('span');
      pic.className = 'tool__pic';
      const ring = document.createElementNS(SVG, 'svg');
      ring.setAttribute('class', 'tool__ring');
      ring.setAttribute('viewBox', '0 0 84 84');
      ring.setAttribute('aria-hidden', 'true');
      const circle = document.createElementNS(SVG, 'circle');
      for (const [k, v] of [['cx', 42], ['cy', 42], ['r', 39], ['pathLength', 100]]) circle.setAttribute(k, v);
      ring.append(circle);
      pic.append(ring, icon(t.id));
      const label = document.createElement('span');
      label.textContent = t.name;
      btn.append(pic, label);
      li.append(btn);
      $('shelf').append(li);
      Object.assign(t, { btn, pic, circle });
      bindTool(t);
    }
  };

  const spot = () => ({ x: view.x, y: view.y - view.unit * .18 });
  const overFire = (x, y) => {
    const s = spot();
    return Math.hypot((x - s.x) / Math.max(150, view.unit * .5), (y - s.y) / Math.max(150, view.unit * .62)) < 1;
  };

  const makeGhost = (t) => {
    const g = document.createElement('div');
    g.className = `ghost tool--${t.id}`;
    g.append(icon(t.id));
    document.body.append(g);
    return g;
  };
  const place = (x, y, scale = 1, turn = 0) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`;

  const toss = async (t) => {
    const from = t.pic.getBoundingClientRect();
    $('hint').classList.add('is-gone');
    await start();
    setPlaying(true);
    whoosh();
    const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2;
    const { x, y } = spot();
    const top = Math.min(y0, y) - 90;
    const frames = [];
    const n = CALM.matches ? 1 : 14;
    for (let i = 0; i <= n; i++) {
      const k = i / n, u = 1 - k;
      frames.push({
        transform: place(u * u * x0 + 2 * u * k * mix(x0, x, .55) + k * k * x, u * u * y0 + 2 * u * k * top + k * k * y, mix(1, .7, k), (x > x0 ? 1 : -1) * k * 200),
        opacity: k > .85 ? .4 : 1,
      });
    }
    const g = makeGhost(t);
    await g.animate(frames, { duration: CALM.matches ? 160 : 360, easing: 'cubic-bezier(.35,.1,.7,1)' }).finished.catch(() => {});
    g.remove();
    ignite(t);
  };

  function bindTool(t) {
    const { btn } = t;
    let drag = null, skipClick = false;

    btn.addEventListener('pointerdown', (e) => {
      if (e.button || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ghost: null };
      btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        drag.ghost = makeGhost(t);
        btn.classList.add('is-dragged');
      }
      drag.ghost.style.transform = place(e.clientX, e.clientY, 1.15);
      view.near = overFire(e.clientX, e.clientY) ? 1 : 0;
    });
    const drop = async (e, cancelled) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { ghost } = drag;
      drag = null;
      view.near = 0;
      if (!ghost) return;
      skipClick = true;
      setTimeout(() => { skipClick = false; }, 0);
      btn.classList.remove('is-dragged');
      if (!cancelled && overFire(e.clientX, e.clientY)) {
        ghost.remove();
        $('hint').classList.add('is-gone');
        await start();
        setPlaying(true);
        whoosh();
        ignite(t);
        return;
      }
      const r = t.pic.getBoundingClientRect();
      await ghost.animate(
        [{ transform: place(e.clientX, e.clientY, 1.15) }, { transform: place(r.left + r.width / 2, r.top + r.height / 2, .8) }],
        { duration: CALM.matches ? 1 : 260, easing: 'cubic-bezier(.2,.8,.2,1)' },
      ).finished.catch(() => {});
      ghost.remove();
    };
    btn.addEventListener('pointerup', (e) => drop(e, false));
    btn.addEventListener('pointercancel', (e) => drop(e, true));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => {
      if (skipClick) return;
      if (e.detail) btn.blur();                 // чтобы пробел потом раздувал огонь, а не бросал ещё раз
      toss(t);
    });
  }

  const STATE_TEXT = { idle: 'бросить в огонь', flash: 'горит', burn: 'горит', ember: 'тлеет', ash: 'пепел' };
  const drawShelf = () => {
    for (const t of tools) {
      if (t.shown !== t.state) {
        t.shown = t.state;
        t.btn.classList.toggle('is-burning', isHot(t));
        t.btn.classList.toggle('is-embers', t.state === 'ember');
        t.btn.classList.toggle('is-ash', t.state === 'ash');
        t.btn.setAttribute('aria-label', `${t.name}, ${STATE_TEXT[t.state]}`);
      }
      if (t.state === 'idle' || t.state === 'ash') continue;
      const s = spans(t);
      const left = t.state === 'ember' ? 1 - emberProgress(t) : 1 - t.age / s.burn;
      const dash = `${(clamp(left, 0, 1) * 100).toFixed(1)} 200`;
      if (t.dash !== dash) { t.dash = dash; t.circle.setAttribute('stroke-dasharray', dash); }
    }
  };

  const bindControls = () => {
    $('play').addEventListener('click', async () => {
      if (!fire.started) await start();
      else setPlaying(!fire.playing);
    });
    $('tempo-down').addEventListener('click', () => setTempo(bpm - TEMPO.step));
    $('tempo-up').addEventListener('click', () => setTempo(bpm + TEMPO.step));
    $('vol-down').addEventListener('click', () => setVolume(volume - 10));
    $('vol-up').addEventListener('click', () => setVolume(volume + 10));
    $('douse').addEventListener('click', douse);
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.btn');
      if (b && e.detail) b.blur();
    });

    const showInfo = (on) => { $('credits').hidden = !on; $('info').setAttribute('aria-expanded', String(on)); };
    $('info').addEventListener('click', () => showInfo($('credits').hidden));
    document.addEventListener('pointerdown', (e) => {
      if (!$('credits').hidden && !e.target.closest('#credits, #info')) showInfo(false);
    });

    const blow = $('blow');
    blow.addEventListener('pointerdown', (e) => { if (!e.button) { blow.setPointerCapture(e.pointerId); holdBlow(true); } });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) blow.addEventListener(type, () => holdBlow(false));
    blow.addEventListener('contextmenu', (e) => e.preventDefault());

    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { showInfo(false); return; }
      const onButton = e.target.closest?.('button, a');
      if (e.code === 'Space' && (!onButton || onButton === blow)) { e.preventDefault(); if (!e.repeat) holdBlow(true); return; }
      if (e.code === 'Enter' && onButton === blow) { e.preventDefault(); if (!e.repeat) holdBlow(true); return; }
      if (e.repeat) return;
      const digit = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
      if (digit) toss(tools[digit[1] - 1]);
      else if (e.code === 'KeyW') douse();
      else if (e.code === 'KeyP') $('play').click();
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') { if (e.target === blow) e.preventDefault(); holdBlow(false); } });
    addEventListener('blur', () => holdBlow(false));

    /* Ветер: движение указателя рядом с огнём */
    let last = null;
    addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (last && now - last.t < 120) {
        const near = 1 - clamp(Math.hypot(e.clientX - view.x, e.clientY - (view.y - view.unit * .3)) / (view.unit * .9), 0, 1);
        const speed = (e.clientX - last.x) / Math.max(8, now - last.t);
        fire.wind = clamp(fire.wind + speed * near * .16, -1, 1);
      }
      last = { x: e.clientX, t: now };
    }, { passive: true });
  };

  /* ==========================================================================
     Пламя: один фрагментный шейдер
     ========================================================================== */

  const view = {
    w: 0, h: 0, x: 0, y: 0, unit: 1, dpr: 1, quality: 1,
    time: 40, heat: 0, blow: 0, play: 1, alive: 1, roar: 0, tall: 1,
    squash: 0, flare: 0, near: 0, nearNow: 0, lean: 0,
    lobes: tools.map(() => ({ x: 0, w: 0, dim: 0 })),
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  const FRAG = `
precision highp float;
uniform vec2 uOrigin;
uniform float uUnit, uScale, uTime, uHeat, uTall, uAlive, uRoar, uSquash, uFlare, uLean;
uniform vec4 uLobe[7];
uniform vec3 uColor[7];

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * .55 + noise(p * 2.03 + 17.) * .28 + noise(p * 4.1 + 5.) * .17;
}
/* Один язык: внизу круглый, вверху сходится в мягкий кончик */
float tongue(vec2 p, float x, float h, float w, float seed) {
  float y = p.y / h;
  if (y > 1.25 || y < -.6) return 0.;
  float up = max(y, 0.);
  float bend = (noise(vec2(seed * 9.1, p.y * 2.6 - uTime * 1.1)) - .5) * .34 * up;
  float belly = mix(1., .16, smoothstep(0., 1.05, up)) * (1. + .3 * sin(clamp(up, 0., 1.) * 3.14159));
  float dx = (p.x - x * (1. - .3 * up) - bend * h) / (w * belly);
  float rise = smoothstep(1.2, .35, y) * smoothstep(-.34, .1, y);
  return exp(-dx * dx) * rise;
}
/* Поворот оттенка: перламутровые переливы */
vec3 hue(vec3 c, float a) {
  const vec3 k = vec3(.57735);
  float s = sin(a), o = cos(a);
  return c * o + cross(k, c) * s + k * dot(k, c) * (1. - o);
}

void main() {
  vec2 p = (gl_FragCoord.xy - uOrigin) / uUnit;
  if (abs(p.x) > 1.25 || p.y < -.4 || p.y > 1.75) { gl_FragColor = vec4(0.); return; }

  p.x -= uLean * max(p.y, 0.) * max(p.y, 0.) * .8;
  p.x /= 1. + uSquash * .16;
  p.y /= (1. - uSquash * .12) * uTall;

  float up = max(p.y, 0.);
  vec2 flow = vec2(p.x * 3.2, p.y * 2.3 - uTime * .85);
  float n1 = fbm(flow), n2 = fbm(flow * 1.25 + vec2(31.7, 9.2 - uTime * .25));
  vec2 q = p + vec2((n1 - .5) * (.07 + .42 * up), (n2 - .5) * (.05 + .3 * up));

  /* Края костра чуть выше середины: снизу он круглый */
  q.y -= p.x * p.x * .55;
  /* Пряди переплетаются: у цвета своё искажение, сильнее, чем у формы */
  vec2 r = q + vec2(noise(vec2(p.x * 2.4 + 40., p.y * 4.6 - uTime * .9)) - .5, 0.) * .3;

  /* Собственный огонь костра */
  float base = tongue(q, 0., (.42 + .3 * uHeat) * uAlive + .02, .125 + .07 * uHeat, 3.) * uAlive;
  float total = base;
  vec3 warm = mix(vec3(1., .56, .27), vec3(1., .72, .50), n2);
  float k0 = pow(base * .62, 2.6);
  vec3 col = warm * k0;
  float sum = k0, top = k0, dull = 0.;

  for (int i = 0; i < 7; i++) {
    vec4 L = uLobe[i];
    if (L.y < .01) continue;
    float seed = float(i) + 1.;
    float s = noise(q * 4.2 + vec2(seed * 13.7, -uTime * .7 + seed * 5.));
    float d = tongue(q, L.x, (.44 + .4 * uHeat) * (.55 + .45 * L.y) * (.86 + .28 * fract(seed * .618)) + L.w * .06, .115 * (.6 + .4 * L.y) + .02 * uHeat, seed) * min(L.y * 1.6, 1.15);
    total += d * .8;
    /* Высокая степень: цвета идут рядом прядями и не смешиваются в бурый */
    float dr = tongue(r, L.x, .95, .17, seed) * min(L.y * 1.6, 1.15);
    float k = pow(max(d, dr * .9) * (.3 + 1.4 * s), 3.) * 3.;
    vec3 c = hue(uColor[i], (n2 - .5) * .7);
    c = mix(c, vec3(.62, .60, .60), L.z * .55);
    col += c * k;
    sum += k;
    top = max(top, k);
  }
  col /= max(sum, 1e-5);

  /* На стыке цветов светлая прожилка вместо грязи */
  float pure = top / max(sum, 1e-5);
  col = mix(col, vec3(1., .95, .92), (1. - smoothstep(.42, .85, pure)) * .5);

  /* Светлое ядро внутри, насыщенный край снаружи */
  float core = smoothstep(.62, 1.35, total + (n1 - .5) * .7) * (1. - smoothstep(.1, .8, up / (.45 + .5 * uHeat)));
  vec3 cream = mix(vec3(1., .965, .88), vec3(1., .95, .80), uRoar);
  col = mix(col, cream, clamp(core * (.8 + .3 * uFlare) + uRoar * smoothstep(1.1, 2.6, total + (n2 - .5)) * .5, 0., .9));
  col = mix(col, vec3(1.), smoothstep(.62, .86, n2) * .3);

  float edge = total + (n1 - .5) * .4 * smoothstep(.02, .3, total);
  float a = smoothstep(.1, .62, edge) * .97;
  float halo = smoothstep(0., .5, total) * .16;
  a = max(a, halo);

  float g = hash(floor(gl_FragCoord.xy / uScale) + floor(mod(uTime * 9., 97.)) * 3.1) - .5;
  col += g * .15;
  a = clamp(a + g * .16 * a * (1. - a) * 4., 0., 1.);
  gl_FragColor = vec4(clamp(col, 0., 1.) * a, a);
}`;

  const canvas = $('flame');
  let gl = null, uni = null, flat = null;

  const initGL = () => {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { flat = canvas.getContext('2d'); return; }
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    uni = {};
    for (const n of ['uOrigin', 'uUnit', 'uScale', 'uTime', 'uHeat', 'uTall', 'uAlive', 'uRoar', 'uSquash', 'uFlare', 'uLean', 'uLobe', 'uColor']) uni[n] = gl.getUniformLocation(prog, n);
    gl.uniform3fv(uni.uColor, tools.flatMap((t) => rgb(t.color)));
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); uni = null; });
  canvas.addEventListener('webglcontextrestored', () => { initGL(); resize(); });

  const bits = $('particles');
  const pen = bits.getContext('2d');

  const resize = () => {
    view.w = innerWidth;
    view.h = innerHeight;
    view.dpr = Math.min(devicePixelRatio || 1, 2);
    view.unit = Math.min(view.h * .43, view.w * .74);
    view.x = view.w / 2;
    view.y = view.w <= 660 ? Math.min(view.h * .56, view.h - 244 - view.unit * .24) : view.h * .635;
    const s = view.dpr * view.quality;
    canvas.width = Math.round(view.w * s);
    canvas.height = Math.round(view.h * s);
    bits.width = Math.round(view.w * view.dpr);
    bits.height = Math.round(view.h * view.dpr);
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const drawFlame = () => {
    const s = view.dpr * view.quality;
    const tall = view.tall * mix(.42, 1, view.play) * (1 + view.blow * .22 + view.nearNow * .1 + view.flare * .14 + view.roar * .22);
    if (gl) {
      if (!uni) return;
      const data = view.lobes.flatMap((l, i) => [l.x, l.w * mix(.6, 1, view.play), l.dim, tools[i].pulse]);
      gl.uniform2f(uni.uOrigin, view.x * s, (view.h - view.y) * s);
      gl.uniform1f(uni.uUnit, view.unit * s);
      gl.uniform1f(uni.uScale, Math.max(1, s * .75));
      gl.uniform1f(uni.uTime, view.time);
      gl.uniform1f(uni.uHeat, view.heat);
      gl.uniform1f(uni.uTall, tall);
      gl.uniform1f(uni.uAlive, view.alive);
      gl.uniform1f(uni.uRoar, view.roar);
      gl.uniform1f(uni.uSquash, view.squash);
      gl.uniform1f(uni.uFlare, view.flare);
      gl.uniform1f(uni.uLean, view.lean);
      gl.uniform4fv(uni.uLobe, data);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    /* Без WebGL: простые размытые капли */
    flat.setTransform(s, 0, 0, s, 0, 0);
    flat.clearRect(0, 0, view.w, view.h);
    const blob = (x, h, w, color, a) => {
      if (a < .02) return;
      flat.save();
      flat.translate(view.x + (x + view.lean * .2) * view.unit, view.y - h * view.unit * .4);
      flat.scale(w * view.unit, h * view.unit * .62);
      const g = flat.createRadialGradient(0, .3, 0, 0, 0, 1);
      g.addColorStop(0, '#FFF6E2'); g.addColorStop(.35, color); g.addColorStop(1, `${color}00`);
      flat.globalAlpha = Math.min(1, a);
      flat.fillStyle = g;
      flat.fillRect(-1, -1, 2, 2);
      flat.restore();
    };
    blob(0, (.45 + .3 * view.heat) * tall, .26, '#FF9A5A', view.alive);
    view.lobes.forEach((l, i) => blob(l.x, (.45 + .4 * view.heat) * tall * (.6 + .4 * Math.sin(view.time * 2 + i) ** 2), .2, tools[i].color, l.w * .8));
  };

  /* ---------- Частицы ---------- */

  const dust = [];
  const emit = (type, color, n) => {
    if (document.hidden) return;
    const amount = CALM.matches ? Math.ceil(n / 3) : n;
    for (let i = 0; i < amount && dust.length < MAX_PARTICLES; i++) {
      const u = view.unit;
      const p = { type, color, age: 0, x: view.x + rand(-.12, .12) * u, y: view.y - rand(.1, .35) * u, seed: rand(0, 9) };
      if (type === 'spark') Object.assign(p, { vx: rand(-60, 60), vy: rand(-300, -150), size: rand(1.6, 3.4), life: rand(.9, 2) });
      if (type === 'ash') Object.assign(p, { vx: rand(-22, 22), vy: rand(-90, -45), size: rand(3, 6), life: rand(2.6, 4.5) });
      if (type === 'steam') Object.assign(p, { x: view.x + rand(-.3, .3) * u, y: view.y - rand(-.05, .3) * u, vx: rand(-26, 26), vy: rand(-110, -40), size: rand(.09, .19) * u, life: rand(1.4, 3) });
      dust.push(p);
    }
  };
  const emitAt = (time, type, color, n) => Tone.Draw.schedule(() => emit(type, color, n), time);

  const drawDust = (dt) => {
    pen.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    pen.clearRect(0, 0, view.w, view.h);
    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.age += dt;
      if (p.age >= p.life) { dust.splice(i, 1); continue; }
      const k = p.age / p.life;
      const drift = Math.sin(p.age * 3 + p.seed) * (p.type === 'steam' ? 8 : 26) + view.lean * 160;
      p.x += (p.vx + drift) * dt;
      p.y += p.vy * dt * (1 - k * .5);
      pen.fillStyle = p.color;
      if (p.type === 'steam') {
        const r = p.size * (1 + k * 1.3), a = .3 * Math.sin(Math.PI * Math.min(1, k * 1.05 + .05));
        const g = pen.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, p.color); g.addColorStop(1, `${p.color}00`);
        pen.globalAlpha = Math.max(0, a);
        pen.fillStyle = g;
        pen.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      } else if (p.type === 'ash') {
        pen.globalAlpha = .8 * (1 - k);
        pen.save();
        pen.translate(p.x, p.y);
        pen.rotate(p.seed + p.age * 1.6);
        pen.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        pen.restore();
      } else {
        pen.globalAlpha = 1 - k * k;
        pen.beginPath();
        pen.arc(p.x, p.y, p.size * (1 - k * .5), 0, 7);
        pen.fill();
      }
    }
    pen.globalAlpha = 1;
  };

  /* ---------- Кадр ---------- */

  const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  const updateView = (dt) => {
    const calm = CALM.matches;
    const idle = fire.started && !fire.playing;
    fire.wind = ease(fire.wind, 0, 1.6, dt);
    view.heat = ease(view.heat, fire.heat, 5, dt);
    view.blow = ease(view.blow, fire.blowing ? 1 : 0, 5, dt);
    view.play = ease(view.play, idle ? 0 : 1, 4, dt);
    view.alive = ease(view.alive, fire.douse > BAR * .4 ? 0 : 1, fire.douse > 0 ? 6 : 1.4, dt);
    view.roar = ease(view.roar, fire.roar > 0 ? 1 : 0, 1.8, dt);
    view.tall = ease(view.tall, isHot(byId.flute) ? FIRE.fluteTall : 1, 3, dt);
    view.nearNow = ease(view.nearNow, view.near, 8, dt);
    view.lean = ease(view.lean, sway() * (idle ? .04 : calm ? .06 : .13) + fire.wind * .42, 7, dt);
    view.squash = calm ? 0 : ease(view.squash, 0, 13, dt);
    view.flare = calm ? 0 : ease(view.flare, 0, 2.6, dt);
    view.time = (view.time + dt * (idle ? .12 : calm ? .4 : 1) * (1 + .7 * view.heat + 1.1 * view.blow)) % 4000;

    /* Горящие языки расходятся по ширине костра, чтобы один всегда был по центру */
    const live = tools.filter((t) => t.state !== 'idle' && t.state !== 'ash');
    const width = .1 + .24 * view.heat + live.length * .02;
    const order = [3, 0, 5, 1, 6, 2, 4];         // соседние цвета контрастны
    live.sort((a, b) => order[a.index] - order[b.index]);
    for (const t of tools) {
      const l = view.lobes[t.index];
      const i = live.indexOf(t);
      if (i >= 0) {
        const to = live.length > 1 ? (i / (live.length - 1) * 2 - 1) * width : 0;
        l.x = l.w < .02 ? to : ease(l.x, to, 2.5, dt);
      }
      const w = i < 0 ? 0 : t.state === 'ember' ? mix(.6, .35, emberProgress(t)) : t.state === 'flash' ? 1.15 : 1;
      l.w = ease(l.w, w, w > l.w ? 6 : 2, dt);
      l.dim = ease(l.dim, t.state === 'ember' ? 1 : 0, 2, dt);
      t.pulse = calm ? 0 : ease(t.pulse, 0, 4, dt);
    }
  };

  let prev = 0, slow = 0, seen = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const gap = now - prev;
    prev = now;
    const dt = Math.min(gap / 1000, .06);
    updateView(dt);
    drawFlame();
    drawDust(dt);
    drawShelf();
    if (DEBUG) drawDebug();

    /* Не успеваем за кадр: снижаем разрешение шейдера */
    if (gap < 250) {
      slow = mix(slow || gap, gap, .06);
      if (++seen > 50 && slow > 21 && view.quality > .3) {
        view.quality = Math.max(.3, view.quality * .8);
        seen = 0;
        resize();
      }
    }
  };

  /* ---------- Отладка ---------- */

  const peak = () => {
    let p = 0;
    for (const v of meter.getValue()) p = Math.max(p, Math.abs(v));
    return Tone.gainToDb(p);
  };
  const drawDebug = () => {
    $('debug').textContent = [
      `heat ${fire.heat.toFixed(2)}  roar ${fire.roar > 0 ? 'да' : 'нет'}  douse ${fire.douse > 0 ? 'да' : 'нет'}`,
      `пик ${peak().toFixed(1)} дБ  частиц ${dust.length}  качество ${view.quality.toFixed(2)}`,
      ...tools.map((t) => `${t.name.padEnd(13)}${t.state.padEnd(6)} ${(t.age / BAR).toFixed(1)}${t.failed ? '  синтезатор' : ''}`),
    ].join('\n');
  };

  /* ==========================================================================
     Запуск
     ========================================================================== */

  buildAudio();
  buildShelf();
  bindControls();
  setTempo(TEMPO.start);
  setVolume(volume);
  initGL();
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
  if (DEBUG) {
    $('debug').hidden = false;
    window.kostyor = { fire, tools, view, dust, out, own, LEVEL, LIFE, FIRE, peak, meter };
  }
})();
