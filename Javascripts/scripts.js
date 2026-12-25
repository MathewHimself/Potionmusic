(() => {
  'use strict';

  /* ==========================================================================
     Настройки. Всё, что влияет на звук и рецепт, лежит здесь.
     ========================================================================== */

  const LEVEL = { melody: -4, bass: -5, pad: -21, kick: -3, hat: -9, snap: -5, ember: -16, splash: -14 }; // дБ
  const TEMPO = { max: 78, cool: 15, low: 50, high: 180, step: 4 };   // меха добавляют до 78 BPM, огонь остывает примерно за 15 с
  const DISSOLVE = 8;                    // столько тактов растворяется трава
  const BOIL = .62;                      // с такого жара зелье кипит и само меняет ноты
  const ROWS = 15;                       // высота пузыря: три октавы пентатоники
  const UNDO = 60;

  /* Лады. scale: ступени для аккордов, melody: ноты пузырей, chords: ступень на каждый такт */
  const MODES = {
    dark:    { scale: [0, 2, 3, 5, 7, 8, 10], melody: [0, 3, 5, 7, 8],  chords: [0, 5, 3, 4] },
    neutral: { scale: [0, 2, 3, 5, 7, 9, 10], melody: [0, 3, 5, 7, 10], chords: [0, 3, 6, 4] },
    bright:  { scale: [0, 2, 4, 5, 7, 9, 11], melody: [0, 2, 4, 7, 9],  chords: [0, 4, 5, 3] },
  };
  const MODE_ORDER = ['dark', 'neutral', 'bright'];
  const ROOT = 50;                       // D3, нижний пузырь

  /* Рисунки баса и барабанов: по цифре громкости на шестнадцатую, 0 = тишина */
  const GROOVES = {
    steady:  { kick: '9000000070000000', snap: '0000800000008000', hat: '0030003000300040', bass: '9000006000700050' },
    busy:    { kick: '9000006090000060', snap: '0000800200008003', hat: '4363436343634365', bass: '9060708090607060' },
    sparse:  { kick: '9000000000000000', snap: '0000000080000000', hat: '0000003000000030', bass: '9000000000000000' },
    heavy:   { kick: '9000000000900000', snap: '0000000090000000', hat: '5000500050005000', bass: '9000000080000090' },
    rolling: { kick: '9000009000090000', snap: '0000800000008000', hat: '3033033030330330', bass: '9009009009009070' },
    airy:    { kick: '7000000000000000', snap: '0000000000000000', hat: '0202020202020202', bass: '8000000060000000' },
  };

  /* Котёл задаёт тембр обоих синтов: октава, огибающая, второй осциллятор, эффекты */
  const POTS = {
    copper: { name: 'Медь',      waves: ['triangle', 'triangle'], octave: 0,  attack: .012, decay: .22, sustain: .35, release: .09, cut: 3600, env: 1.8, ratio: 1,  mix: .5, dist: .04, chorus: .35 },
    iron:   { name: 'Чугун',     waves: ['sawtooth', 'square'],   octave: -1, attack: .004, decay: .16, sustain: .3,  release: .05, cut: 1300, env: 3.5, ratio: .5, mix: .6, dist: .45, chorus: .1 },
    glass:  { name: 'Стекло', waves: ['sine', 'sine'],        octave: 1,  attack: .002, decay: .32, sustain: 0,   release: .35, cut: 7000, env: 1.2, ratio: 3,  mix: .28, dist: 0,  chorus: .7 },
  };

  /* Огонь задаёт темп и характер барабанов */
  const FIRES = {
    ember: { name: 'Угли',   bpm: 72,  low: 44, sweep: 1.6, tail: .16, hat: 5200, snap: 900,  crush: 0,   level: .8,  crackle: .5 },
    flame: { name: 'Пламя',  bpm: 92,  low: 48, sweep: 3,   tail: .12, hat: 8000, snap: 1900, crush: .12, level: 1,   crackle: .2 },
    witch: { name: 'Ведьмин', bpm: 108, low: 55, sweep: 6,  tail: .07, hat: 9500, snap: 3200, crush: .85, level: .95, crackle: .1 },
  };

  const WAVES = {
    sine:     { name: 'синус',       gain: 1,   path: 'M4 12c3-11 8-11 11 0s8 11 11 0' },
    triangle: { name: 'треугольник', gain: .95, path: 'M3 17 9 6l9 12 7-12' },
    sawtooth: { name: 'пила',        gain: .5,  path: 'M4 18 15 6v12L26 6' },
    square:   { name: 'квадрат',     gain: .42, path: 'M4 19V6h11v13h11V6' },
  };
  const WAVE_ORDER = Object.keys(WAVES);
  const RATES = [4, 8, 16];              // какой долей такта становится один шаг мелодии
  const LENGTHS = [8, 16, 32];
  const ECHOES = [0, .3, .6, 1];

  /* turn меняет мелодию навсегда, fx нарастает и спадает, пока трава растворяется.
     Клавиши стоят квадратом QWE / ASD / ZXC, как травы на полке. */
  const HERBS = [
    { id: 'nettle',     key: 'Q', name: 'Крапива',    hue: 95, groove: 'busy',    fx: { bright: .5 },            say: 'паузы зарастают нотами',            turn: fillRests },
    { id: 'mint',       key: 'W', name: 'Мята',       hue: 135, groove: 'sparse',  fx: { echo: 1, room: .3 },     say: 'половина нот тает, остаётся эхо',   turn: thinOut },
    { id: 'mushroom',   key: 'E', name: 'Мухомор',    hue: -25, fx: { wobble: 1 },             say: 'мелодия пошла задом наперёд',       turn: reverse },
    { id: 'stjohn',     key: 'A', name: 'Зверобой',   hue: 35, groove: 'steady',  fx: { bright: 1.3 },           say: 'лад светлеет, конец тянется вверх', turn: (s, b) => tint(s, b, 1) },
    { id: 'belladonna', key: 'S', name: 'Белладонна', hue: -95, fx: { room: 1, bright: -.8 },  say: 'лад темнеет, конец оседает вниз',   turn: (s, b) => tint(s, b, -1) },
    { id: 'mandrake',   key: 'D', name: 'Мандрагора', hue: 15, groove: 'heavy',   fx: { dist: 1, crush: .6 },    say: 'всё рычит октавой ниже',            turn: (s) => shiftOctave(s, -5) },
    { id: 'dandelion',  key: 'Z', name: 'Одуванчик',  hue: 25, groove: 'airy',    fx: { room: .6, echo: .4 },    say: 'ноты разлетаются октавой выше',     turn: (s) => shiftOctave(s, 5) },
    { id: 'fern',       key: 'X', name: 'Папоротник', hue: 75, groove: 'rolling', fx: { echo: .3 },              say: 'первый завиток повторяется лесенкой', turn: unfurl },
    { id: 'firefly',    key: 'C', name: 'Светлячок',  hue: 45, groove: 'random',  fx: { bright: .8, wobble: .3 }, say: 'часть нот вспыхнула наугад',       turn: scatter },
  ];

  /* Готовые сборы. Мелодия: высота пузыря a–o, точка = пауза, цифра после ноты = дробление */
  const BLENDS = [
    { name: 'Боевое',  tune: 'ff.fi.f2h.f.ed.c2',                  mode: 'dark',    groove: 'heavy',   pot: 'iron',   fire: 'flame', waves: ['sawtooth', 'square'],   echo: 0, rate: 16, tempo: 104 },
    { name: 'Лесное',  tune: 'k.mk.h.ik.nm.k2i.',                  mode: 'bright',  groove: 'rolling', pot: 'copper', fire: 'flame', waves: ['triangle', 'sawtooth'], echo: 1, rate: 16, tempo: 92 },
    { name: 'Сонное',  tune: 'h.j.i.f..h.m.ki.',                   mode: 'neutral', groove: 'airy',    pot: 'glass',  fire: 'witch', waves: ['sine', 'triangle'],     echo: 3, rate: 8,  tempo: 76 },
  ];
  const START = { tune: 'f.h.i..jh.i.f.d.', mode: 'neutral', groove: 'steady', pot: 'copper', fire: 'flame', waves: ['triangle', 'triangle'], echo: 1, rate: 16, tempo: 92 };
  const SHELF_KEY = 'zelye-shelf-v2';

  /* ==========================================================================
     Помощники
     ========================================================================== */

  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (parent) parent.append(el);
    return el;
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const wrap = (i, n) => ((i % n) + n) % n;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const easeOut = (t) => 1 - (1 - t) ** 3;
  const easeInOut = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const CALM = matchMedia('(prefers-reduced-motion: reduce)');

  const parseTune = (text) => [...text.matchAll(/([a-o.])(\d?)/g)]
    .map(([, c, r]) => (c === '.' ? null : { row: c.charCodeAt(0) - 97, split: +r || 1 }));

  /* ==========================================================================
     Зелье: единственный источник правды. Звук и картинка только читают его.
     steps: массив шагов, null = пауза, { row, split } = нота и её дробление.
     coals: свой рисунок барабанов из 16 шагов (k бочка, s хлопок, . тишина), null = рисунок из groove.
     ========================================================================== */

  const brewFrom = ({ tune, waves, name, ...rest }) => ({ ...rest, coals: null, waves: [...waves], steps: parseTune(tune) });
  const copy = (value) => JSON.parse(JSON.stringify(value));

  let brew = brewFrom(START);
  const history = [];
  const dissolving = [];                 // { herb, age (в тактах) }
  const fire = { heat: 0, glow: 0 };     // heat: цель от мехов, glow: сглаженный жар
  const channels = {
    melody: { name: 'Мелодия', level: .7, muted: false, wave: 0 },
    bass: { name: 'Бас', level: .6, muted: false, wave: 1 },
    drums: { name: 'Барабаны', level: .6, muted: false, parts: { kick: true, hat: true, snap: true } },
  };
  const PART_NAMES = { kick: 'Бочка', hat: 'Хэт', snap: 'Треск' };

  const remember = () => {
    history.push(copy(brew));
    if (history.length > UNDO) history.shift();
  };
  const notes = (steps) => steps.flatMap((s, i) => (s ? [i] : []));
  const note = (row, split = 1) => ({ row: clamp(Math.round(row), 0, ROWS - 1), split });

  /* ---------- Превращения. Каждое получает шаги и возвращает новые ---------- */

  function fillRests(steps) {
    const at = notes(steps);
    const rests = shuffle(steps.flatMap((s, i) => (s ? [] : [i])));
    const out = copy(steps);
    if (!at.length) return scatter(steps);
    if (!rests.length) return grind(steps);
    for (const i of rests.slice(0, Math.max(2, Math.ceil(rests.length / 2)))) {
      const next = at.find((n) => n > i) ?? at[0];
      const prev = at.filter((n) => n < i).pop() ?? at[at.length - 1];
      const middle = (steps[prev].row + steps[next].row) / 2;
      out[i] = note(steps[prev].row === steps[next].row ? middle + pick([-1, 1]) : middle);
    }
    return out;
  }
  function thinOut(steps) {
    const at = notes(steps);
    if (at.length <= 2) return rotate(steps, 2);
    const drop = new Set(at.filter((_, k) => k % 2));
    return steps.map((s, i) => (drop.has(i) || !s ? null : { ...s, split: 1 }));
  }
  function reverse(steps) { return [...steps].reverse(); }
  function tint(steps, potion, way) {
    potion.mode = MODE_ORDER[clamp(MODE_ORDER.indexOf(potion.mode) + way, 0, 2)];
    const from = steps.length / 2;
    return steps.map((s, i) => (s && i >= from ? note(s.row + way * (i >= from * 1.5 ? 2 : 1), s.split) : s));
  }
  function shiftOctave(steps, by) {
    return steps.map((s) => {
      if (!s) return s;
      const row = s.row + by;
      return note(row < 0 || row >= ROWS ? s.row : row, s.split);
    });
  }
  let lastLadder = -1;
  function unfurl(steps) {
    const ladders = [[0, 1, 2, 3], [0, 2, 4, 1], [0, -1, -2, 1], [0, 3, 1, -1]];
    lastLadder = pick([0, 1, 2, 3].filter((i) => i !== lastLadder));
    let curl = steps.slice(0, 4);
    if (!notes(curl).length) curl = [note(7), null, note(8), null];
    return steps.map((_, i) => {
      const s = curl[i % 4];
      return s ? note(s.row + ladders[lastLadder][Math.floor(i / 4) % 4], s.split) : null;
    });
  }
  function scatter(steps) {
    const chosen = new Set(shuffle([...steps.keys()]).slice(0, Math.ceil(steps.length * .45)));
    return steps.map((s, i) => (!chosen.has(i) ? s : Math.random() < .3 ? null : note(rand(4, 13), Math.random() < .15 ? 2 : 1)));
  }
  function rotate(steps, by) { return steps.map((_, i) => steps[wrap(i - by, steps.length)]); }
  function grind(steps) {
    const whole = notes(steps).filter((i) => steps[i].split < 3);
    if (!whole.length) return steps.map((s) => s && { ...s, split: 1 });
    const chosen = new Set(shuffle(whole).slice(0, Math.max(1, Math.ceil(whole.length / 3))));
    return steps.map((s, i) => (chosen.has(i) ? { ...s, split: s.split + 1 } : s));
  }
  function mutate(steps) {
    const i = pick(notes(steps)) ?? 0;
    const out = copy(steps);
    out[i] = out[i] ? note(out[i].row + pick([-2, -1, 1, 2]), out[i].split) : note(7);
    return out;
  }
  /* Новая основа: мотив, его повтор с поворотом, ответ и возврат */
  function freshTune() {
    const motif = () => {
      let row = pick([5, 6, 7, 8]);
      return [0, 1, 2, 3].map((i) => {
        row = clamp(row + pick([-2, -1, 1, 2]), 3, 11);
        return i === 0 || Math.random() < .5 ? note(row) : null;
      });
    };
    const a = motif(), b = motif();
    const lift = (m, by) => m.map((s) => s && note(s.row + by));
    return [...a, ...lift(a, pick([1, 2])), ...b, ...lift(a, pick([-1, 0]))];
  }

  /* ==========================================================================
     Звук. Узлы создаются один раз, осцилляторы не останавливаются:
     Tone 14 теряет по узлу на каждую ноту, если запускать их заново.
     ========================================================================== */

  const db = (v) => Tone.dbToGain(v);
  const fx = {};
  const out = {};
  const voices = {};
  const pulse = { melody: 0, bass: 0, drums: 0 };
  let ready = null, playing = false;

  class Voice {
    constructor(target, level) {
      this.amp = new Tone.Gain(0).connect(target);
      this.filter = new Tone.Filter({ type: 'lowpass', frequency: 2000, rolloff: -12, Q: .8 }).connect(this.amp);
      this.second = new Tone.Gain(0).connect(this.filter);
      this.a = new Tone.Oscillator(220, 'sine').connect(this.filter);
      this.b = new Tone.Oscillator({ frequency: 220, type: 'sine', detune: 7 }).connect(this.second);
      this.level = db(level);
    }
    start() { this.a.start(); this.b.start(); }
    wave(type, pot) {
      this.gain = this.level * WAVES[type].gain;
      if (this.a.type !== type) { this.a.type = type; this.b.type = type; }
      this.ratio = pot.ratio;
      this.second.gain.rampTo(pot.mix, .05);
    }
    hit(time, midi, length, velocity, tone) {
      const freq = hz(midi);
      this.a.frequency.setValueAtTime(freq, time);
      this.b.frequency.setValueAtTime(freq * this.ratio, time);
      const cut = clamp(tone.cut, freq * 1.2, 14000);
      const f = this.filter.frequency;
      f.cancelScheduledValues(time);
      f.setValueAtTime(Math.min(16000, cut * (1 + tone.env * velocity)), time);
      f.exponentialRampToValueAtTime(cut, time + tone.decay + .05);
      const g = this.amp.gain;
      const peak = velocity * this.gain;
      g.cancelAndHoldAtTime(time);
      g.linearRampToValueAtTime(peak, time + tone.attack);
      g.setTargetAtTime(peak * tone.sustain, time + tone.attack, tone.decay);
      g.setTargetAtTime(0, time + Math.max(length, tone.attack + .01), tone.release);
    }
    hush(time) {
      this.amp.gain.cancelAndHoldAtTime(time);
      this.amp.gain.setTargetAtTime(0, time, .04);
    }
  }

  /* Шумовой удар: источник звучит всегда, громкость открывается на миг */
  class Burst {
    constructor(source, type, frequency, q, level, target) {
      this.amp = new Tone.Gain(0).connect(target);
      this.filter = new Tone.Filter({ type, frequency, Q: q }).connect(this.amp);
      source.connect(this.filter);
      this.level = db(level);
    }
    hit(time, velocity, tail) {
      const g = this.amp.gain;
      g.cancelScheduledValues(time);
      g.setValueAtTime(velocity * this.level, time);
      g.setTargetAtTime(0, time + .003, tail);
    }
  }

  const buildAudio = () => {
    /* Общий выход */
    const ceiling = db(-1), knee = .7;   // лимитер пропускает короткие пики, их мягко скругляет потолок
    const soft = new Tone.WaveShaper((x) => {
      const a = Math.abs(x);
      return a <= knee ? x : Math.sign(x) * (knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)));
    }, 4096).toDestination();
    out.limiter = new Tone.Limiter(-3).connect(soft);
    out.gate = new Tone.Gain(0).connect(out.limiter);
    out.glue = new Tone.Compressor({ threshold: -16, ratio: 2.5, attack: .02, release: .2 }).connect(out.gate);

    /* Канал 1, «Мелодия»: дисторшн → вибрато → эхо → реверб */
    out.melody = new Tone.Channel({ pan: .12 }).connect(out.glue);
    fx.dist = new Tone.Distortion({ distortion: .7, oversample: '2x', wet: 0 });
    fx.wobble = new Tone.Vibrato({ frequency: 5, depth: 0, maxDelay: .006 });
    fx.echo = new Tone.FeedbackDelay({ delayTime: .3, maxDelay: 1.5, feedback: .3, wet: 0 });
    fx.room = new Tone.Reverb({ decay: 3.2, preDelay: .02, wet: .1 });
    fx.dist.chain(fx.wobble, fx.echo, fx.room, out.melody);

    /* Канал 2, «Бас»: хорус → фильтр */
    out.bass = new Tone.Channel({ pan: -.12 }).connect(out.glue);
    fx.chorus = new Tone.Chorus({ frequency: .6, delayTime: 4, depth: .5, wet: .3 });
    fx.damp = new Tone.Filter({ type: 'lowpass', frequency: 1400, rolloff: -12 });
    fx.chorus.chain(fx.damp, out.bass);

    /* Канал 3, «Барабаны»: биткраш → компрессор */
    out.drums = new Tone.Channel().connect(out.glue);
    fx.press = new Tone.Compressor({ threshold: -18, ratio: 4, attack: .005, release: .12 }).connect(out.drums);
    fx.clean = new Tone.Gain(1).connect(fx.press);
    fx.crush = new Tone.Gain(0).connect(fx.press);
    const drums = new Tone.Gain(1).connect(fx.clean);
    drums.chain(new Tone.WaveShaper((x) => Math.round(x * 5) / 5, 4096), fx.crush);

    voices.melody = Array.from({ length: 6 }, () => new Voice(fx.dist, LEVEL.melody));
    voices.bass = new Voice(fx.damp, LEVEL.bass);
    voices.pad = Array.from({ length: 3 }, () => new Voice(fx.chorus, LEVEL.pad));
    voices.next = 0;

    const white = new Tone.Noise('white'), pink = new Tone.Noise('pink');
    voices.noise = [white, pink];
    voices.kickAmp = new Tone.Gain(0).connect(drums);
    voices.kick = new Tone.Oscillator(48, 'sine').connect(voices.kickAmp);
    voices.hat = new Burst(white, 'highpass', 8000, .7, LEVEL.hat, drums);
    voices.snap = new Burst(pink, 'bandpass', 1900, .9, LEVEL.snap + 6, drums);
    voices.ember = new Burst(white, 'bandpass', 3000, 5, LEVEL.ember + 12, drums);
    voices.splash = new Burst(pink, 'lowpass', 900, 2, LEVEL.splash, out.melody);

    applyTimbre();
    applyLevels();
    Tone.Transport.scheduleRepeat(onStep, '16n', 0);
  };

  const applyTimbre = () => {
    if (!voices.melody) return;
    const pot = POTS[brew.pot], flame = FIRES[brew.fire];
    voices.melody.forEach((v) => v.wave(brew.waves[0], pot));
    voices.bass.wave(brew.waves[1], { ratio: 1, mix: .4 });
    voices.pad.forEach((v) => v.wave(brew.waves[1], { ratio: 1, mix: .8 }));
    fx.chorus.wet.rampTo(pot.chorus, .1);
    voices.hat.filter.frequency.rampTo(flame.hat, .05);
    voices.snap.filter.frequency.rampTo(flame.snap, .05);
  };
  const applyLevels = () => {
    if (!out.melody) return;
    for (const [id, c] of Object.entries(channels)) {
      out[id].volume.rampTo(c.muted || c.level < .02 ? -90 : 40 * Math.log10(c.level / .65), .08);
    }
  };

  /* Автоматизация: трава быстро отдаёт эффект и медленно растворяется */
  const strength = (d) => {
    const t = d.age / DISSOLVE;
    return t < .12 ? easeOut(t / .12) : 1 - easeInOut(clamp((t - .12) / .88, 0, 1));
  };
  const shapeEffects = (time, stepLength) => {
    const sum = { dist: 0, wobble: 0, echo: 0, room: 0, bright: 0, crush: 0 };
    for (const d of dissolving) for (const [k, v] of Object.entries(d.herb.fx)) sum[k] += v * strength(d);
    const pot = POTS[brew.pot], flame = FIRES[brew.fire], t = stepLength;
    const crush = clamp(flame.crush + sum.crush, 0, 1);
    fx.dist.wet.linearRampTo(clamp(pot.dist + sum.dist * .7, 0, 1), t, time);
    fx.wobble.depth.linearRampTo(clamp(sum.wobble * .45, 0, .7), t, time);
    fx.echo.wet.linearRampTo(clamp(ECHOES[brew.echo] * .38 + sum.echo * .4, 0, .6), t, time);
    fx.echo.feedback.linearRampTo(clamp(.15 + ECHOES[brew.echo] * .35 + sum.echo * .2, 0, .68), t, time);
    fx.room.wet.linearRampTo(clamp(ECHOES[brew.echo] * .45 + sum.room * .35, 0, .7), t, time);
    fx.damp.frequency.linearRampTo(clamp(1100 * 2 ** (sum.bright * .8 + fire.glow), 300, 6000), t, time);
    fx.crush.gain.linearRampTo(crush, t, time);
    fx.clean.gain.linearRampTo(1 - crush, t, time);
    fx.bright = 2 ** (sum.bright + fire.glow * .8);
  };

  const pitchOf = (row, octave = POTS[brew.pot].octave) => ROOT + 12 * (Math.floor(row / 5) + octave) + MODES[brew.mode].melody[row % 5];
  const chordTone = (bar, n) => {
    const m = MODES[brew.mode];
    const d = m.chords[bar % 4] + n;
    return m.scale[d % 7] + 12 * Math.floor(d / 7);
  };
  const near = (semitones, low) => low + wrap(semitones + 38 - low, 12);   // та же нота не ниже low
  const nextVoice = () => voices.melody[voices.next++ % voices.melody.length];
  const potTone = () => { const p = POTS[brew.pot]; return { ...p, cut: p.cut * (fx.bright || 1) }; };
  const draw = (time, fn) => Tone.Draw.schedule(fn, time);

  /* ---------- Главный шаг: шестнадцатая ---------- */

  const tempoNow = () => brew.tempo + fire.glow * TEMPO.max;
  let lastEchoTime = 0;
  function onStep(time) {
    const pos = Math.round(Tone.Transport.getTicksAtTime(time) / (Tone.Transport.PPQ / 4));
    const beat = pos % 16, bar = Math.floor(pos / 16);
    Tone.Transport.bpm.value = tempoNow();
    const len = 15 / Tone.Transport.bpm.value;

    dissolving.forEach((d) => { d.age += 1 / 16; });
    for (let i = dissolving.length - 1; i >= 0; i--) if (dissolving[i].age >= DISSOLVE) dissolving.splice(i, 1);
    shapeEffects(time, len);
    if (Math.abs(len * 3 - lastEchoTime) > .012) { lastEchoTime = len * 3; fx.echo.delayTime.linearRampTo(lastEchoTime, .12, time); }

    if (beat === 0 && fire.glow > BOIL && Math.random() < .75) {
      brew.steps = mutate(brew.steps);
      say('Кипит: зелье само меняет ноту');
    }

    playMelody(pos, beat, time, len);
    playBass(bar, beat, time, len);
    playDrums(bar, beat, time);
  }

  const playMelody = (pos, beat, time, len) => {
    const stride = 16 / brew.rate;
    if (pos % stride) return;
    const count = brew.steps.length, i = (pos / stride) % count, s = brew.steps[i];
    draw(time, () => { view.step = i; });
    if (!s) return;
    len *= stride;
    let gap = 1;
    while (gap * stride < 8 && gap < 4 && !brew.steps[(i + gap) % count]) gap++;
    const accent = beat % 8 === 0 ? .95 : beat % 4 === 0 ? .82 : rand(.6, .74);
    for (let k = 0; k < s.split; k++) {
      const long = s.split > 1 ? len / s.split * .8 : gap * len * .85;
      nextVoice().hit(time + k * len / s.split, pitchOf(s.row), long, accent * .8 ** k, potTone());
    }
    draw(time, () => { pulse.melody = 1; view.columns[i].hit = 1; });
  };

  const playBass = (bar, beat, time, len) => {
    const v = +GROOVES[brew.groove].bass[beat];
    if (v) {
      const root = near(chordTone(bar, 0), 33);
      const midi = v === 6 ? near(chordTone(bar, 4), 36) : v === 7 ? root + 12 : root;
      voices.bass.hit(time, midi, len * 2.2, v / 10, { attack: .006, decay: .2, sustain: .55, release: .06, cut: 420, env: 3 });
      draw(time, () => { pulse.bass = 1; });
    }
    if (beat === 0) {
      [0, 2, 4].forEach((n, k) => voices.pad[k].hit(time, near(chordTone(bar, n), 53), len * 15, .9, { attack: len * 3, decay: .8, sustain: .8, release: .3, cut: 1800, env: 0 }));
    }
  };

  const coalAt = (beat) => {
    if (brew.coals) return brew.coals[beat];
    const g = GROOVES[brew.groove];
    return +g.kick[beat] ? 'k' : +g.snap[beat] ? 's' : '.';
  };
  const playDrums = (bar, beat, time) => {
    const g = GROOVES[brew.groove], flame = FIRES[brew.fire];
    const { parts } = channels.drums, coal = coalAt(beat);
    const hat = +g.hat[beat];
    let kick = +g.kick[beat], snap = +g.snap[beat];
    if (brew.coals) { kick = coal === 'k' ? 8 : 0; snap = coal === 's' ? 8 : 0; }
    draw(time, () => { view.beat = beat; });
    if (bar % 4 === 3 && beat > 11 && !snap && Math.random() < .45) snap = 4;   // сбивка в конце круга
    if (kick && parts.kick) {
      const f = voices.kick.frequency, a = voices.kickAmp.gain, v = kick / 9 * flame.level * db(LEVEL.kick);
      f.cancelScheduledValues(time);
      f.setValueAtTime(flame.low * flame.sweep, time);
      f.exponentialRampToValueAtTime(flame.low, time + .07);
      a.cancelAndHoldAtTime(time);
      a.linearRampToValueAtTime(v, time + .002);
      a.setTargetAtTime(0, time + .04, flame.tail);
      draw(time, () => { pulse.drums = 1; });
    }
    if (snap && parts.snap) { voices.snap.hit(time, snap / 9 * flame.level, .05); draw(time, () => { pulse.drums = Math.max(pulse.drums, .6); }); }
    if (hat && parts.hat) voices.hat.hit(time, hat / 6 * flame.level, .018);
    if (parts.snap && Math.random() < flame.crackle + fire.glow * .3) {
      voices.ember.filter.frequency.setValueAtTime(rand(1500, 5200), time);
      voices.ember.hit(time + rand(0, .04), rand(.3, 1), .006);
    }
  };

  /* ---------- Старт, пауза, отдельные звуки ---------- */

  const start = () => {
    if (!ready) {
      ready = Tone.start().then(async () => {
        buildAudio();
        await fx.room.ready;
        [...voices.melody, voices.bass, ...voices.pad].forEach((v) => v.start());
        voices.kick.start();
        voices.noise.forEach((n) => n.start());
        fx.chorus.start();
      }).catch((e) => { ready = null; say('Браузер не включил звук, нажми ещё раз'); throw e; });
    }
    return ready;
  };
  const setPlaying = async (on) => {
    if (on) await start();
    if (playing === on) return;
    playing = on;
    const now = Tone.now();
    if (on) Tone.Transport.start(now + .03);
    else {
      Tone.Transport.pause(now);
      [...voices.melody, voices.bass, ...voices.pad].forEach((v) => v.hush(now));
    }
    out.gate.gain.rampTo(on ? .85 : 0, on ? .05 : .3);
    document.body.classList.toggle('is-playing', on);
    $('play').setAttribute('aria-label', on ? 'Пауза' : 'Играть');
  };
  const ignite = () => setPlaying(true).catch(() => {});
  const preview = (row) => {
    if (playing) nextVoice().hit(Tone.now(), pitchOf(row), .15, .6, potTone());
  };
  const plop = () => {
    if (!playing) return;
    const now = Tone.now();
    voices.splash.hit(now, 1, .09);
    const row = pick([5, 6, 7]);
    [0, 2, 4].forEach((d, i) => nextVoice().hit(now + i * .055, pitchOf(row + d), .06, .4, potTone()));
  };

  /* ==========================================================================
     Действия. Каждое меняет зелье и просит перерисовать подписи.
     ========================================================================== */

  let sayAt = 0;
  const say = (text) => { $('message').textContent = text; sayAt = performance.now(); };
  const capital = (text) => text[0].toUpperCase() + text.slice(1);

  const stirIn = (herb) => {
    remember();
    leaveTrace();
    brew.steps = herb.turn(brew.steps, brew);
    if (herb.groove) {
      brew.groove = herb.groove === 'random' ? pick(Object.keys(GROOVES).filter((g) => g !== brew.groove)) : herb.groove;
      brew.coals = null;
    }
    const same = dissolving.findIndex((d) => d.herb === herb);
    if (same >= 0) dissolving.splice(same, 1);
    dissolving.push({ herb, age: 0 });
    if (dissolving.length > 5) dissolving.shift();
    say(`${herb.name}: ${herb.say}`);
    plop();
    splash();
    refresh();
  };
  const toss = (herb, from) => {
    ignite();
    fly(herb, from).then(() => stirIn(herb));
  };
  const tossHandful = () => {
    shuffle(HERBS).slice(0, pick([2, 3])).forEach((h, i) => setTimeout(() => toss(h), i * 420));
  };

  const setPot = (id) => {
    if (brew.pot === id) return;
    remember();
    brew.pot = id;
    brew.waves = [...POTS[id].waves];
    say({ copper: 'Медный котёл: тепло и мягко', iron: 'Чугунный котёл: низко и грязно', glass: 'Стеклянный котёл: звонко и высоко' }[id]);
    flash($('pot'), 'is-swapped');
    refresh();
  };
  const setFire = (id) => {
    if (brew.fire === id) return;
    remember();
    brew.fire = id;
    brew.tempo = FIRES[id].bpm;
    say({ ember: 'Угли: медленно, барабаны глухие', flame: 'Пламя: ровный темп', witch: 'Ведьмин огонь: быстро, барабаны хрустят' }[id]);
    flash($('fire'), 'is-swapped');
    refresh();
  };
  const setWave = (i, wave) => {
    remember();
    brew.waves[i] = wave;
    say(`${i ? 'Бас' : 'Мелодия'}: ${WAVES[wave].name}`);
    refresh();
  };
  const setTempo = (by) => {
    remember();
    brew.tempo = clamp(brew.tempo + by, TEMPO.low, TEMPO.high);
    refresh();
  };
  const setRate = (rate) => {
    if (brew.rate === rate) return;
    remember();
    brew.rate = rate;
    say({ 4: 'Ступка: крупные ноты, мелодия тянется', 8: 'Ступка: восьмые', 16: 'Ступка: мелкие ноты, мелодия бежит' }[rate]);
    refresh();
  };
  const setLength = (n) => {
    if (brew.steps.length === n) return;
    remember();
    while (brew.steps.length < n) {              // продолжение повторяет начало с другим концом
      const next = copy(brew.steps);
      for (let i = Math.floor(next.length * .6); i < next.length; i++) if (next[i]) next[i] = note(next[i].row + pick([-2, -1, 1, 2]), next[i].split);
      brew.steps = [...brew.steps, ...next];
    }
    brew.steps = brew.steps.slice(0, n);
    say(`Песочные часы: ${n} ${n === 32 ? 'шага' : 'шагов'}`);
    refresh();
  };
  const setEcho = (echo) => {
    if (brew.echo === echo) return;
    remember();
    brew.echo = echo;
    say(echo ? 'Перегонный куб: больше пара, больше эха' : 'Перегонный куб: сухо, без эха');
    refresh();
  };
  const toggleCoal = (beat) => {
    remember();
    const coals = [...Array(16).keys()].map(coalAt);
    coals[beat] = coals[beat] === '.' ? (beat % 8 === 4 ? 's' : 'k') : '.';
    brew.coals = coals.join('');
    say(coals[beat] === '.' ? 'Уголь погас, здесь тишина' : 'Уголь разгорелся, здесь удар');
    refresh();
  };
  const stir = (way, keep = true) => {
    if (keep) { remember(); swingSpoon(); }
    brew.steps = rotate(brew.steps, way);
    dissolving.forEach((d) => { d.age += .5; });
    view.slide = -way;
    say(way > 0 ? 'Ложка: мелодия сдвинулась вперёд' : 'Ложка: мелодия сдвинулась назад');
  };
  const pump = () => {
    ignite();
    fire.heat = Math.min(1, fire.heat + .17);
    flash($('bellows'), 'is-pumped', 170);
    say(fire.heat > BOIL ? 'Меха: сейчас закипит' : 'Меха: огонь ускоряет мелодию');
  };
  const pourOut = () => {
    remember();
    leaveTrace();
    brew.steps = freshTune();
    brew.mode = pick(MODE_ORDER);
    brew.groove = pick(['steady', 'sparse', 'rolling']);
    brew.coals = null;
    dissolving.length = 0;
    say('Новая основа: у каждого зелья своя мелодия');
    refresh();
  };
  const undo = () => {
    const last = history.pop();
    if (!last) return say('Отменять больше нечего');
    leaveTrace();
    brew = last;
    say('Шаг назад');
    refresh();
  };

  /* ---------- Полка с готовыми зельями ---------- */

  const shelf = [...BLENDS.map((b) => ({ name: b.name, fixed: true, brew: brewFrom(b) })), null, null, null];
  try { (JSON.parse(localStorage.getItem(SHELF_KEY)) || []).forEach((b, i) => { if (b && Array.isArray(b.brew?.steps)) shelf[3 + i] = b; }); } catch (e) { /* хранилище закрыто */ }
  const saveShelf = () => { try { localStorage.setItem(SHELF_KEY, JSON.stringify(shelf.slice(3))); } catch (e) { /* хранилище закрыто */ } };

  const useBottle = (i) => {
    const bottle = shelf[i];
    if (!bottle) {
      shelf[i] = { name: `Зелье ${i - 2}`, brew: copy(brew) };
      saveShelf();
      say(`${shelf[i].name} закупорено, клавиша ${i + 1} вернёт его в котёл`);
      return refresh();
    }
    remember();
    brew = copy(bottle.brew);
    dissolving.length = 0;
    say(`${bottle.name} в котле`);
    ignite();
    splash();
    refresh();
  };
  const uncork = (i) => {
    say(`${shelf[i].name} вылито, бутылка пустая`);
    shelf[i] = null;
    saveShelf();
    refresh();
  };

  /* ==========================================================================
     Картинка
     ========================================================================== */

  const view = { step: -1, beat: -1, cursor: -1, columns: [], coals: [], slide: 0, traceAge: 9, drops: [], badges: '' };
  const image = (name) => `images/${name}.webp`;
  const notesArea = $('notes');

  const flash = (el, name, ms = 520) => {
    el.classList.remove(name);
    void el.getBoundingClientRect();
    el.classList.add(name);
    clearTimeout(el.flashTimer);
    el.flashTimer = setTimeout(() => el.classList.remove(name), ms);
  };

  /* Шестнадцать шагов стоят через 44 точки, на тех же вертикалях, что и угли */
  const TOP = 100, LOW = 322, REST = 344;
  const columnX = (i, count = brew.steps.length) => (i + .5) * 704 / count;
  const rowY = (row) => LOW - row * (LOW - TOP) / (ROWS - 1);
  const whereIs = (x, y) => ({
    i: clamp(Math.floor(x / 704 * brew.steps.length), 0, brew.steps.length - 1),
    row: clamp(Math.round((LOW - y) / (LOW - TOP) * (ROWS - 1)), 0, ROWS - 1),
  });

  for (let i = 0; i < 32; i++) {
    const trace = svg('g', { class: 'trace' }, $('traces'));
    svg('circle', { r: 16.5 }, trace);
    const g = svg('g', { class: 'bubble' }, $('bubbles'));
    view.columns.push({
      row: 0, size: 0, rest: 1, hit: 0, g, trace,
      parts: [svg('circle', { cx: 13, cy: -14, r: 7 }, g), svg('circle', { cx: -13, cy: -14, r: 6 }, g)],
      body: svg('circle', { r: 16.5 }, g),
      shine: svg('path', { d: 'M-10-2c0-4 3-7 6-8' }, g),
    });
  }
  for (let i = 0; i < 16; i++) {
    const g = svg('g', { class: 'coal', transform: `translate(${22 + i * 44} 877)` }, $('coals'));
    svg('circle', { r: 6.5 }, g);
    svg('circle', { class: 'coal__hit', r: 21 }, g);
    g.addEventListener('click', () => toggleCoal(i));
    view.coals.push(g);
  }

  /* Прежняя мелодия остаётся бледным следом: видно, что именно изменила трава */
  const leaveTrace = () => {
    view.traceAge = 0;
    view.columns.forEach((c, i) => {
      const s = brew.steps[i];
      c.trace.style.display = s ? '' : 'none';
      if (s) c.trace.setAttribute('transform', `translate(${columnX(i)} ${rowY(s.row)}) scale(${bubbleScale()})`);
    });
  };
  const bubbleScale = () => (brew.steps.length === 32 ? .6 : brew.steps.length === 8 ? 1.2 : 1);

  const splash = () => {
    if (CALM.matches) return;
    for (let i = 0; i < 12; i++) {
      const el = svg('circle', { class: 'drop', r: rand(3, 8) }, $('drops'));
      view.drops.push({ el, x: rand(280, 420), y: 420, vx: rand(-210, 210), vy: rand(-440, -220) });
    }
  };
  const ghostOf = (herb) => {
    const ghost = new Image();
    ghost.src = image(`herb-${herb.id}`);
    ghost.className = 'ghost';
    ghost.alt = '';
    document.body.append(ghost);
    return ghost;
  };
  const fly = (herb, from) => {
    const button = document.querySelector(`[data-herb="${herb.id}"]`);
    const a = from || (({ left, top, width, height }) => ({ x: left + width / 2, y: top + height / 2 }))(button.getBoundingClientRect());
    const box = $('liquid').getBoundingClientRect();
    const b = { x: box.left + box.width * rand(.4, .6), y: box.top + box.height / 2 };
    const ghost = ghostOf(herb);
    const at = (x, y, turn, size) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${size})`;
    button.classList.add('is-held');
    const flight = ghost.animate([
      { transform: at(a.x, a.y, 0, .8), easing: 'cubic-bezier(.2, .6, .5, 1)' },
      { transform: at((a.x + b.x) / 2, Math.min(a.y, b.y) - 90, -100, 1), easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: at(b.x, b.y, -200, .4) },
    ], { duration: CALM.matches ? 1 : 460, fill: 'forwards' });
    return flight.finished.catch(() => {}).then(() => { ghost.remove(); button.classList.remove('is-held'); });
  };
  const swingSpoon = () => {
    if (CALM.matches) return;
    const at = (x, y, turn) => ({ transform: `translate(${x}em, ${y}em) rotate(${turn}deg)` });
    $('spoon').animate([at(0, 0, 0), at(-13.5, -14, 6), at(-17, -13, -6), at(-14, -12.5, 4), at(-13.5, -14, 6), at(0, 0, 0)], { duration: 760, easing: 'ease-in-out' });
  };

  const drawBubbles = (dt) => {
    const count = brew.steps.length, k = 1 - Math.exp(-dt * 13), base = bubbleScale();
    view.slide *= Math.exp(-dt * 11);
    if (Math.abs(view.slide) < .01) view.slide = 0;
    view.traceAge += dt;
    $('traces').style.opacity = CALM.matches ? 0 : .4 * clamp(2.4 - view.traceAge, 0, 1);
    const boil = fire.glow > BOIL && !CALM.matches ? 2.5 : 0;
    view.columns.forEach((c, i) => {
      const s = brew.steps[i], on = i < count;
      c.g.style.display = on ? '' : 'none';
      if (!on) { c.size = 0; return; }
      const goal = s ? rowY(s.row) : REST;
      if (!c.size) c.y = goal;
      c.y += (goal - c.y) * k;
      c.size += ((s ? base : .2 * Math.sqrt(base)) - c.size) * k;
      c.hit *= Math.exp(-dt * 7);
      const now = playing && i === view.step;
      const x = columnX(i + view.slide) + (s ? rand(-boil, boil) : 0), y = c.y + (s ? rand(-boil, boil) : 0);
      c.g.setAttribute('transform', `translate(${x} ${y}) scale(${c.size * (1 + (s ? c.hit * .2 + now * .2 : 0))})`);
      c.g.setAttribute('class', `bubble${now ? ' is-now' : ''}${i === view.cursor ? ' is-cursor' : ''}`);
      const split = s ? s.split : 1;
      c.parts[0].style.display = split > 1 ? '' : 'none';
      c.parts[1].style.display = split > 2 ? '' : 'none';
      c.shine.style.display = s ? '' : 'none';
    });
    view.coals.forEach((g, i) => g.classList.toggle('is-now', playing && i === view.beat));
  };

  const drawFire = (t) => {
    const power = playing ? .95 + fire.glow * .25 + pulse.drums * .05 : .75;
    [...$('fire').children].forEach((el, i) => {
      const flicker = CALM.matches || !playing ? 0 : Math.sin(t * (7 + fire.glow * 8) + i * 2.1) * .025;
      const skew = CALM.matches || !playing ? 0 : Math.sin(t * 2.7 + i * 1.7) * 1.4;
      el.style.transform = `scaleY(${power + flicker}) skewX(${skew}deg)`;
    });
    $('fire').style.opacity = playing ? 1 : .6;
  };

  const drawScene = (t, dt) => {
    /* Пар: чем больше эха, тем он гуще, а растворяющиеся травы меняют его цвет */
    let shift = 0, wet = 0;
    for (const d of dissolving) {
      shift += d.herb.hue * strength(d);
      wet += ((d.herb.fx.echo || 0) + (d.herb.fx.room || 0)) * strength(d) * .3;
    }
    shift = clamp(shift, -80, 80);
    const hue = { copper: shift, iron: 75 + shift * .5, glass: -shift * .7 }[brew.pot];
    const thick = playing ? clamp(.28 + Math.sqrt(ECHOES[brew.echo]) * .68 + wet, 0, 1) : .35;
    const steam = $('steam');
    view.thick = (view.thick ?? thick) + (thick - (view.thick ?? thick)) * (1 - Math.exp(-dt * 3));
    steam.style.opacity = view.thick.toFixed(3);
    steam.style.filter = Math.abs(hue) < 3 ? '' : `hue-rotate(${Math.round(hue / 3) * 3}deg) saturate(.8)`;
    if (!CALM.matches && playing) steam.style.transform = `scale(${.94 + view.thick * .06 + Math.sin(t * .5) * .012}, ${.9 + view.thick * .1 + Math.sin(t * .7) * .015}) skewX(${Math.sin(t * .4) * 1.5}deg)`;
    if (!CALM.matches) $('pot').style.transform = fire.glow > BOIL ? `translate(${rand(-.06, .06)}em, ${rand(-.06, .06)}em)` : '';
    for (let i = view.drops.length - 1; i >= 0; i--) {
      const d = view.drops[i];
      d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      d.el.setAttribute('cx', d.x); d.el.setAttribute('cy', d.y);
      if (d.y > 440) { d.el.remove(); view.drops.splice(i, 1); }
    }
    drawDissolving();
  };

  /* Значки растворяющихся трав: кольцо показывает, сколько осталось */
  const RING = 2 * Math.PI * 28.5;
  const drawDissolving = () => {
    const shown = dissolving.slice(-4);
    const key = shown.map((d) => d.herb.id).join();
    if (key !== view.badges) {
      view.badges = key;
      $('dissolving').replaceChildren(...shown.map((d) => {
        const badge = document.createElement('div');
        badge.className = 'badge';
        const ring = svg('svg', { viewBox: '0 0 60 60' }, badge);
        svg('circle', { cx: 30, cy: 30, r: 28.5 }, ring);
        svg('circle', { class: 'badge__left', cx: 30, cy: 30, r: 28.5, transform: 'rotate(-90 30 30)', 'stroke-dasharray': RING }, ring);
        const img = new Image();
        img.src = image(`herb-${d.herb.id}`); img.alt = '';
        badge.append(img);
        return badge;
      }));
    }
    [...$('dissolving').children].forEach((el, i) => el.querySelector('.badge__left').setAttribute('stroke-dashoffset', RING * clamp(shown[i].age / DISSOLVE, 0, 1)));
  };

  let before = performance.now();
  const frame = (now) => {
    const dt = Math.min(.05, (now - before) / 1000);
    before = now;
    fire.heat *= Math.exp(-dt / TEMPO.cool);
    if (fire.heat < .015) fire.heat = 0;
    fire.glow += (fire.heat - fire.glow) * (1 - Math.exp(-dt * 3));
    for (const id in pulse) pulse[id] *= Math.exp(-dt * 8);
    drawBubbles(dt); drawFire(now / 1000); drawScene(now / 1000, dt);
    $('tempo').textContent = Math.round(tempoNow());
    if (now - sayAt > 5000 && playing) $('message').textContent = '';
    requestAnimationFrame(frame);
  };

  /* Подписи и состояния, которые меняются только от действий */
  const press = (list, value) => { for (const b of $(list).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.value === String(value)); };
  const show = (el, name) => { const src = image(name); if (el.getAttribute('src') !== src) el.src = src; };
  const refresh = () => {
    applyTimbre();
    if (view.cursor >= brew.steps.length) view.cursor = brew.steps.length - 1;
    document.documentElement.dataset.fire = brew.fire;
    show($('pot').firstElementChild, `pot-${brew.pot}`);
    show($('strip-pot').firstElementChild, `pot-${brew.pot}`);
    show($('strip-fire').firstElementChild, `fire-${brew.fire}`);
    for (const el of $('fire').children) show(el, `fire-${brew.fire}`);
    show($('steam'), brew.pot === 'glass' ? 'steam-blue' : 'steam-red');
    press('pot-list', brew.pot); press('fire-list', brew.fire);
    press('rate', brew.rate); press('length', brew.steps.length); press('echo', brew.echo);
    view.coals.forEach((g, i) => g.classList.toggle('is-on', coalAt(i) !== '.'));
    for (const c of Object.values(channels)) {
      c.row.classList.toggle('is-muted', c.muted);
      c.tube.setAttribute('aria-valuenow', Math.round(c.level * 100));
      c.tube.setAttribute('aria-valuetext', c.muted ? 'выключен' : `${Math.round(c.level * 100)}`);
      const top = 44 - c.level * 34;
      c.fluid.setAttribute('d', `M4 ${top}h18V37a9 9 0 0 1-18 0Z`);
      if (c.wave !== undefined) {
        c.caption.textContent = WAVES[brew.waves[c.wave]].name;
        for (const b of c.toggles.children) b.setAttribute('aria-pressed', b.dataset.value === brew.waves[c.wave]);
      } else for (const b of c.toggles.children) b.setAttribute('aria-pressed', c.parts[b.dataset.value]);
    }
    [...$('bottles').children].forEach((li, i) => {
      const b = shelf[i];
      li.classList.toggle('is-empty', !b);
      show(li.querySelector('img'), b ? ['bottle-red', 'bottle-green', 'bottle-blue'][i] || 'bottle-red' : 'bottle-empty');
      li.firstElementChild.setAttribute('aria-label', b ? `${b.name}: вернуть в котёл` : 'Пустая бутылка: налить зелье');
      li.firstElementChild.title = b ? b.name : 'Налить зелье из котла';
      li.querySelector('.uncork').hidden = !b || !!b.fixed;
    });
  };

  /* ==========================================================================
     Панели и управление
     ========================================================================== */

  const make = (tag, className, parent, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (tag === 'button') el.type = 'button';
    if (text !== undefined) el.textContent = text;
    if (parent) parent.append(el);
    return el;
  };
  const picture = (name, parent) => { const img = make('img', '', parent); img.src = image(name); img.alt = ''; img.draggable = false; return img; };

  /* Котлы и огни */
  const choices = (list, table, prefix, choose) => {
    for (const [id, { name }] of Object.entries(table)) {
      const button = make('button', 'choice', make('li', '', $(list)));
      button.dataset.value = id;
      picture(`${prefix}-${id}`, button);
      make('span', '', button, name);
      button.addEventListener('click', () => choose(id));
    }
  };
  choices('pot-list', POTS, 'pot', setPot);
  choices('fire-list', FIRES, 'fire', setFire);

  /* Дробность, шаги, эхо */
  const options = (list, values, choose) => values.forEach((v) => {
    const b = make('button', 'option', $(list), v);
    b.dataset.value = v;
    b.addEventListener('click', () => choose(v));
  });
  options('rate', RATES, setRate);
  options('length', LENGTHS, setLength);
  options('echo', ECHOES.map((_, i) => i), setEcho);

  /* Голоса: пробирка с громкостью, название, волны или части барабанов */
  for (const [id, c] of Object.entries(channels)) {
    c.row = make('div', 'voice', $('voices'));
    c.tube = make('div', `tube tube--${id}`, c.row);
    c.tube.tabIndex = 0;
    c.tube.title = 'Тяни вверх и вниз: громкость. Нажми: выключить';
    for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': `Громкость: ${c.name}`, 'aria-valuemin': 0, 'aria-valuemax': 100 })) c.tube.setAttribute(k, v);
    const art = svg('svg', { viewBox: '0 0 26 48', 'aria-hidden': 'true' }, c.tube);
    c.fluid = svg('path', { class: 'tube__fluid' }, art);
    svg('path', { class: 'tube__glass', d: 'M1.5 2h23M4 2v35a9 9 0 0 0 18 0V2' }, art);
    const name = make('div', 'voice__name', c.row, c.name);
    c.toggles = make('div', 'toggles', c.row);
    if (c.wave !== undefined) {
      c.caption = make('small', '', name);
      for (const [wave, w] of Object.entries(WAVES)) {
        const b = make('button', 'toggle toggle--wave', c.toggles);
        b.dataset.value = wave; b.title = w.name;
        b.setAttribute('aria-label', `${c.name}: ${w.name}`);
        svg('path', { d: w.path }, svg('svg', { viewBox: '0 0 30 24', 'aria-hidden': 'true' }, b));
        b.addEventListener('click', () => setWave(c.wave, wave));
      }
    } else {
      for (const part of Object.keys(c.parts)) {
        const b = make('button', 'toggle', c.toggles, PART_NAMES[part]);
        b.dataset.value = part;
        b.addEventListener('click', () => { c.parts[part] = !c.parts[part]; refresh(); });
      }
    }
    const change = () => { applyLevels(); refresh(); };
    const setLevel = (v) => { c.level = clamp(v, 0, 1); c.muted = false; change(); };
    const mute = () => { c.muted = !c.muted; say(`${c.name}: ${c.muted ? 'голос молчит' : 'голос снова звучит'}`); change(); };
    let from = null;
    c.tube.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      c.tube.setPointerCapture(e.pointerId);
      from = { y: e.clientY, level: c.level, moved: false };
    });
    c.tube.addEventListener('pointermove', (e) => {
      if (!from || (!from.moved && Math.abs(e.clientY - from.y) < 4)) return;
      from.moved = true;
      setLevel(from.level + (from.y - e.clientY) / 70);
    });
    c.tube.addEventListener('pointerup', () => { if (from && !from.moved) mute(); from = null; });
    c.tube.addEventListener('pointercancel', () => { from = null; });
    c.tube.addEventListener('keydown', (e) => {
      const by = { ArrowUp: .1, ArrowRight: .1, ArrowDown: -.1, ArrowLeft: -.1 }[e.code];
      if (by) { e.preventDefault(); setLevel(c.level + by); }
      if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); mute(); }
    });
  }

  /* Траву можно нажать или перетащить в котёл */
  for (const herb of HERBS) {
    const button = make('button', 'herb', make('li', '', $('herbs')));
    picture(`herb-${herb.id}`, button);
    make('span', '', button, herb.name);
    make('kbd', '', button, herb.key);
    button.dataset.herb = herb.id;
    button.title = capital(herb.say);
    let drag = null;
    button.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      button.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, ghost: null };
    });
    button.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
        drag.ghost = ghostOf(herb);
        button.classList.add('is-held');
      }
      if (drag.ghost) drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(-12deg)`;
    });
    const drop = (e) => {
      if (!drag) return;
      const { ghost } = drag;
      drag = null;
      if (!ghost) return;
      ghost.remove();
      button.classList.remove('is-held');
      button.dragged = true;
      setTimeout(() => { button.dragged = false; }, 0);
      const box = $('scene').getBoundingClientRect();
      const inside = e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
      if (e.type === 'pointerup' && inside) toss(herb, { x: e.clientX, y: e.clientY });
    };
    button.addEventListener('pointerup', drop);
    button.addEventListener('pointercancel', drop);
    button.addEventListener('click', () => { if (!button.dragged) toss(herb); });
  }

  shelf.forEach((_, i) => {
    const li = make('li', `tint-${i + 1}`, $('bottles'));
    const button = make('button', 'bottle', li);
    make('img', '', button).alt = '';
    make('kbd', '', button, i + 1);
    button.addEventListener('click', () => useBottle(i));
    const close = make('button', 'uncork', li, '×');
    close.setAttribute('aria-label', 'Вылить из бутылки');
    close.addEventListener('click', () => uncork(i));
  });

  const scenePoint = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(notesArea.getScreenCTM().inverse());
    return [p.x, p.y];
  };

  /* Пузыри: тянуть меняет ноту, клик лопает, клик по пустому шагу выдувает новый */
  let grab = null;
  const field = $('field');
  field.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    field.setPointerCapture(e.pointerId);
    view.cursor = -1;
    const [x, y] = scenePoint(e);
    const { i, row } = whereIs(x, y);
    const s = brew.steps[i];
    const onBubble = !!s && Math.abs(rowY(s.row) - y) < 24;
    remember();
    grab = { i, y, moved: false, onBubble };
    if (!onBubble) { brew.steps[i] = note(row, s ? s.split : 1); preview(row); }
  });
  field.addEventListener('pointermove', (e) => {
    if (!grab || grab.i >= brew.steps.length) return;
    const [x, y] = scenePoint(e);
    if (!grab.moved && Math.abs(y - grab.y) < 7) return;
    grab.moved = true;
    const { row } = whereIs(x, y);
    const s = brew.steps[grab.i];
    if (s && s.row === row) return;
    brew.steps[grab.i] = note(row, s ? s.split : 1);
    preview(row);
  });
  field.addEventListener('pointerup', () => {
    if (grab && grab.onBubble && !grab.moved) { brew.steps[grab.i] = null; say('Пузырь лопнул, теперь здесь пауза'); }
    else if (grab) say('Нота изменилась');
    grab = null;
  });
  field.addEventListener('pointercancel', () => { grab = null; });
  field.addEventListener('blur', () => { view.cursor = -1; });
  field.addEventListener('keydown', (e) => {
    const n = brew.steps.length, way = { ArrowLeft: -1, ArrowRight: 1 }[e.code], lift = { ArrowUp: 1, ArrowDown: -1 }[e.code];
    if (!way && !lift && e.code !== 'Delete') return;
    e.preventDefault();
    if (view.cursor < 0) { view.cursor = 0; return; }
    if (way) { view.cursor = wrap(view.cursor + way, n); return; }
    remember();
    const s = brew.steps[view.cursor];
    brew.steps[view.cursor] = lift ? (s ? note(s.row + lift, s.split) : note(7)) : null;
    if (lift) preview(brew.steps[view.cursor].row);
  });

  /* Ложка: нажать на неё или крутить по поверхности зелья, каждые 45° сдвигают мелодию на шаг */
  let twirl = null;
  const liquid = $('liquid');
  const angleAt = (e) => { const [x, y] = scenePoint(e); return Math.atan2((y - 426) * 4, x - 352); };
  liquid.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    liquid.setPointerCapture(e.pointerId);
    twirl = { angle: angleAt(e), sum: 0, turned: false };
  });
  liquid.addEventListener('pointermove', (e) => {
    if (!twirl) return;
    const a = angleAt(e);
    twirl.sum += Math.atan2(Math.sin(a - twirl.angle), Math.cos(a - twirl.angle));
    twirl.angle = a;
    while (Math.abs(twirl.sum) > Math.PI / 4) {
      const way = Math.sign(twirl.sum);
      twirl.sum -= way * Math.PI / 4;
      stir(way, !twirl.turned);
      twirl.turned = true;
    }
  });
  const letGo = () => { twirl = null; };
  liquid.addEventListener('pointerup', letGo);
  liquid.addEventListener('pointercancel', letGo);
  $('spoon').addEventListener('click', () => stir(1));

  /* Меха: нажать или держать */
  let pumping = null;
  const bellows = $('bellows');
  bellows.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    bellows.setPointerCapture(e.pointerId);
    pump();
    clearInterval(pumping);
    pumping = setInterval(pump, 420);
  });
  const rest = () => { clearInterval(pumping); pumping = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => bellows.addEventListener(n, rest));
  bellows.addEventListener('click', (e) => { if (e.detail === 0) pump(); else ignite(); });   // detail 0 = нажали с клавиатуры

  const fold = (on) => { $('workshop').classList.toggle('is-folded', on); $(on ? 'expand' : 'collapse').focus({ preventScroll: true }); };
  $('collapse').addEventListener('click', () => fold(true));
  $('expand').addEventListener('click', () => fold(false));
  if (matchMedia('(min-width: 821px) and (max-width: 1000px)').matches) $('workshop').classList.add('is-folded');

  const after = (list, value) => list[(list.indexOf(value) + 1) % list.length];
  const nextPot = () => setPot(after(Object.keys(POTS), brew.pot));
  const nextFire = () => setFire(after(Object.keys(FIRES), brew.fire));
  const nextRate = () => setRate(after(RATES, brew.rate));
  const nextLength = () => setLength(after(LENGTHS, brew.steps.length));
  const nextEcho = () => setEcho((brew.echo + 1) % ECHOES.length);

  Object.entries({
    play: () => setPlaying(!playing).catch(() => {}), handful: tossHandful, undo, pour: pourOut,
    'tempo-down': () => setTempo(-TEMPO.step), 'tempo-up': () => setTempo(TEMPO.step),
    'strip-pot': nextPot, 'strip-fire': nextFire, 'strip-rate': nextRate, 'strip-length': nextLength, 'strip-echo': nextEcho,
  }).forEach(([id, act]) => $(id).addEventListener('click', act));

  /* Клавиатура. Коды клавиш не зависят от раскладки, русская тоже подходит */
  const KEYS = {
    KeyR: tossHandful, KeyF: pump, KeyG: nextRate, KeyT: nextLength, KeyH: nextEcho, KeyN: pourOut, Backspace: undo, KeyV: nextPot, KeyB: nextFire,
    KeyY: () => setWave(0, after(WAVE_ORDER, brew.waves[0])), KeyU: () => setWave(1, after(WAVE_ORDER, brew.waves[1])),
    Minus: () => setTempo(-TEMPO.step), Equal: () => setTempo(TEMPO.step),
  };
  HERBS.forEach((h) => { KEYS[`Key${h.key}`] = () => toss(h); });
  shelf.forEach((_, i) => { KEYS[`Digit${i + 1}`] = () => useBottle(i); });

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); undo(); }
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); stir(e.shiftKey ? -1 : 1); return; }
    if (e.code === 'Enter' && !e.target.closest('button')) { setPlaying(!playing).catch(() => {}); return; }
    if (e.repeat && e.code !== 'KeyF') return;
    if (KEYS[e.code]) { e.preventDefault(); KEYS[e.code](); }
  });
  /* Пробел на кнопке мешает зелье, а не нажимает её второй раз */
  addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });

  refresh();
  requestAnimationFrame(frame);
})();
