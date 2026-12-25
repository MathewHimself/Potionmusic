(() => {
  'use strict';

  /* ==========================================================================
     Настройки. Всё, что влияет на звук и рецепт, лежит здесь.
     ========================================================================== */

  const LEVEL = { lead: 0, answer: -1, magic: -15, bass: -5, spell: -20, chord: -15, drone: -25, choir: -21, kick: -3, hat: -13, snap: -11, bubble: -15, ember: -10, splash: -14 }; // дБ
  const TEMPO = { max: 78, cool: 15, low: 50, high: 180, step: 4 };   // меха добавляют до 78 BPM, огонь остывает примерно за 15 с
  const BAR = 12;                        // такт: 12 восьмых, четыре доли по три или два вальсовых круга
  const DISSOLVE = 8;                    // столько тактов растворяется трава
  const BOIL = .62;                      // с такого жара зелье кипит и само меняет ноты
  const SCALE = 7;                       // ступеней в октаве
  const ROWS = 15;                       // высота пузыря: две октавы лада
  const UNDO = 60;

  /* Старинные лады от ре: фригийский, дорийский, миксолидийский, лидийский. chords: ступень на каждый такт.
     Самый мрачный, dark, открывается только в чугунном котле */
  const MODES = {
    dark:    { scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 0, 6] },
    dusk:    { scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 0, 6] },
    neutral: { scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 6, 0, 3] },
    bright:  { scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 0, 4] },
  };
  const MODE_ORDER = ['dark', 'dusk', 'neutral', 'bright'];
  const ROOT = 50;                       // D3, нижний пузырь

  /* Рисунки баса и ударных: цифра громкости на каждую восьмую, 0 = тишина.
     В басе 6 = квинта, 7 = октава. Первый рисунок для жиги, waltz для вальса */
  const GROOVES = {
    steady:  { kick: '900000800000', snap: '000700000700', hat: '405405405405', bass: '900060700060', waltz: { kick: '900000700000', snap: '005050005050', hat: '402020402020', bass: '900000600000' } },
    busy:    { kick: '900300900306', snap: '000802000804', hat: '645645645645', bass: '907906907906', waltz: { kick: '900003900030', snap: '006060006063', hat: '424242424242', bass: '900060700060' } },
    sparse:  { kick: '900000000000', snap: '000000700000', hat: '000004000004', bass: '900000000000', waltz: { kick: '700000000000', snap: '000000005000', hat: '000040000040', bass: '900000000000' } },
    heavy:   { kick: '900009900000', snap: '000000900000', hat: '500500500500', bass: '900008900080', waltz: { kick: '900000900000', snap: '009000009000', hat: '500000500000', bass: '900080900080' } },
    rolling: { kick: '900700800700', snap: '004004004006', hat: '504504504504', bass: '900600900700', waltz: { kick: '900070700070', snap: '004000004040', hat: '402040402040', bass: '900060900070' } },
    airy:    { kick: '600000000000', snap: '000000000000', hat: '020020020020', bass: '800000600000', waltz: { kick: '500000000000', snap: '000000000000', hat: '002000002000', bass: '800000000000' } },
  };

  /* Живые инструменты. Каждый файл: ноты подряд, через step полутонов от low, по slot секунд с паузой GAP.
     ring: струна или колокольчик звенит сама, иначе нота держится до следующей */
  const GAP = .1;
  const INSTRUMENTS = {
    lute:     { low: 38, step: 4, count: 12, slot: 2,   ring: 1.1 },
    recorder: { low: 62, step: 4, count: 8,  slot: 2 },
    bassoon:  { low: 34, step: 4, count: 9,  slot: 2 },
    fiddle:   { low: 50, step: 4, count: 9,  slot: 2 },
    celesta:  { low: 62, step: 4, count: 9,  slot: 1.4, ring: 1.4 },
    ocarina:  { low: 62, step: 4, count: 9,  slot: 2 },
    harp:     { low: 38, step: 4, count: 13, slot: 2,   ring: 1.6 },
    pizz:     { low: 26, step: 4, count: 8,  slot: 1.1, ring: .9 },
    voices:   { low: 50, step: 4, count: 8,  slot: 3.9 },
    bagpipe:  { low: 50, step: 7, count: 2,  slot: 4.7 },
    drums:    { low: 0,  step: 1, count: 8,  slot: 1.3, ring: 1.3 },
  };
  const HIT = { taiko: 0, frame: 1, conga: 2, tambourine: 3, triangle: 4, belltree: 5, shaker: 6, rim: 7 };

  /* Котёл это свой мир: кто играет, в каком ладу, что за танец, как звенит стенка и какое вокруг помещение.
     lead задаёт вопрос, answer отвечает. Волны синтов звучат под ними слоем чар: огибающая от attack до mix, громкость spell */
  const POTS = {
    copper: {
      name: 'Медь', mode: 'neutral', waves: ['triangle', 'sawtooth'], octave: 0, meter: 3,
      lead: 'lute', answer: 'recorder', lift: 12, bass: 'pizz', chord: 'lute', drone: ['bagpipe', 50, 57],
      kick: ['frame', .82, 1], hat: ['tambourine', 1, 1], wall: { freq: 540, partials: [1, 1.52, 2.41, 2.93, 3.76, 4.9], ring: .3, noise: .25 },
      room: { time: 1.1, damp: .45, size: 1 }, wet: .3, chorus: .2, dist: 0,
      attack: .012, decay: .22, sustain: .3, release: .09, cut: 2600, env: 1.6, ratio: 1, mix: .5, spell: -6,
    },
    iron: {
      name: 'Чугун', mode: 'dark', waves: ['sawtooth', 'square'], octave: -1, meter: 3,
      lead: 'bassoon', answer: 'fiddle', lift: 12, bass: 'pizz', chord: 'pizz', drone: ['voices', 50, 57],
      kick: ['taiko', .8, 1.15], hat: ['shaker', .8, .9], wall: { freq: 196, partials: [1, 1.36, 2.09, 2.74, 3.9, 5.3], ring: .13, noise: .6 },
      room: { time: 2.6, damp: .75, size: 2.2 }, wet: .42, chorus: .1, dist: .1,
      attack: .02, decay: .16, sustain: .3, release: .06, cut: 700, env: 3, ratio: .5, mix: .6, spell: 2,
    },
    glass: {
      name: 'Стекло', mode: 'bright', waves: ['sine', 'sine'], octave: 1, meter: 2,
      lead: 'celesta', answer: 'ocarina', lift: 0, bass: 'harp', chord: 'harp', drone: ['voices', 62, 69],
      kick: ['frame', 1.1, .5], hat: ['triangle', 1.2, .5], wall: { freq: 1480, partials: [1, 2.32, 4.25, 6.63], ring: .55, noise: .06 },
      room: { time: 3.8, damp: .15, size: 1.6 }, wet: .55, chorus: .6, dist: 0,
      attack: .05, decay: .32, sustain: .2, release: .35, cut: 6000, env: 1, ratio: 2, mix: .3, spell: -8,
    },
  };

  /* Огонь задаёт темп и характер ударных: pitch строит барабаны выше или ниже */
  const FIRES = {
    ember: { name: 'Угли',    bpm: 68,  pitch: .86, crush: 0,   level: .8,  crackle: .5 },
    flame: { name: 'Пламя',   bpm: 92,  pitch: 1,   crush: 0,   level: 1,   crackle: .2 },
    witch: { name: 'Ведьмин', bpm: 116, pitch: 1.14, crush: .4, level: .95, crackle: .12 },
  };

  const WAVES = {
    sine:     { name: 'синус',       gain: 1,   path: 'M4 12c3-11 8-11 11 0s8 11 11 0' },
    triangle: { name: 'треугольник', gain: .95, path: 'M3 17 9 6l9 12 7-12' },
    sawtooth: { name: 'пила',        gain: .5,  path: 'M4 18 15 6v12L26 6' },
    square:   { name: 'квадрат',     gain: .42, path: 'M4 19V6h11v13h11V6' },
  };
  const WAVE_ORDER = Object.keys(WAVES);
  const RATES = [4, 6, 12];              // сколько шагов мелодии помещается в такт
  const LENGTHS = [6, 12, 24];
  const ECHOES = [0, .3, .6, 1];

  /* turn меняет мелодию навсегда, fx нарастает и спадает, пока трава растворяется.
     Клавиши стоят квадратом QWE / ASD / ZXC, как травы на полке. */
  const HERBS = [
    { id: 'nettle',     key: 'Q', name: 'Крапива',    hue: 95, groove: 'busy',    fx: { bright: .5 },            say: 'паузы зарастают нотами',            turn: fillRests },
    { id: 'mint',       key: 'W', name: 'Мята',       hue: 135, groove: 'sparse',  fx: { echo: 1, room: .3 },     say: 'половина нот тает, остаётся эхо',   turn: thinOut },
    { id: 'mushroom',   key: 'E', name: 'Мухомор',    hue: -25, fx: { wobble: 1 },             say: 'мелодия пошла задом наперёд',       turn: reverse },
    { id: 'stjohn',     key: 'A', name: 'Зверобой',   hue: 35, groove: 'steady',  fx: { bright: 1.3 },           say: 'лад светлеет, конец тянется вверх', turn: (s, b) => tint(s, b, 1) },
    { id: 'belladonna', key: 'S', name: 'Белладонна', hue: -95, fx: { room: 1, bright: -.8 },  say: 'лад темнеет, конец оседает вниз',   turn: (s, b) => tint(s, b, -1) },
    { id: 'mandrake',   key: 'D', name: 'Мандрагора', hue: 15, groove: 'heavy',   fx: { dist: 1, crush: .6 },    say: 'всё рычит и уходит вниз',           turn: (s) => shiftAll(s, -1) },
    { id: 'dandelion',  key: 'Z', name: 'Одуванчик',  hue: 25, groove: 'airy',    fx: { room: .6, echo: .4 },    say: 'ноты разлетаются вверх',            turn: (s) => shiftAll(s, 1) },
    { id: 'fern',       key: 'X', name: 'Папоротник', hue: 75, groove: 'rolling', fx: { echo: .3 },              say: 'первый завиток повторяется лесенкой', turn: unfurl },
    { id: 'firefly',    key: 'C', name: 'Светлячок',  hue: 45, groove: 'random',  fx: { bright: .8, wobble: .3 }, say: 'часть нот вспыхнула наугад',       turn: scatter },
  ];

  /* Готовые сборы. Мелодия: высота пузыря a–o, точка = пауза, цифра после ноты = дробление */
  const BLENDS = [
    { name: 'Боевое',  tune: 'h.hi.hk.jih.h.hi.hf.gh..', mode: 'dark',    groove: 'heavy',   pot: 'iron',   fire: 'flame', waves: ['sawtooth', 'square'],   echo: 1, rate: 12, tempo: 88 },
    { name: 'Лесное',  tune: 'l.jh.jl.ml..n.ml.jk2.ih..', mode: 'neutral', groove: 'rolling', pot: 'copper', fire: 'flame', waves: ['triangle', 'sawtooth'], echo: 1, rate: 12, tempo: 104 },
    { name: 'Сонное',  tune: 'l.o.n.k...l.m.l.k2.h.....', mode: 'bright',  groove: 'steady',  pot: 'glass',  fire: 'ember', waves: ['sine', 'sine'],         echo: 2, rate: 12, tempo: 66 },
  ];
  const START = { tune: 'h.llmlkjij..i.kmlkjigh..', mode: 'neutral', groove: 'steady', pot: 'copper', fire: 'flame', waves: ['triangle', 'sawtooth'], echo: 1, rate: 12, tempo: 92 };
  const SHELF_KEY = 'zelye-shelf-v3';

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
     coals: свой рисунок ударных из 12 шагов (k барабан, s ложка, . тишина), null = рисунок из groove.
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
  const PART_NAMES = { kick: 'Барабан', hat: 'Бубен', snap: 'Ложка' };

  const remember = () => {
    history.push(copy(brew));
    if (history.length > UNDO) history.shift();
  };
  const notes = (steps) => steps.flatMap((s, i) => (s ? [i] : []));
  const note = (row, split = 1) => ({ row: clamp(Math.round(row), 0, ROWS - 1), split });
  /* Ближайшая устойчивая ступень: первая, третья или пятая. На сильной доле случай не фальшивит */
  const settle = (row) => {
    const near = [...Array(ROWS).keys()].filter((v) => [0, 2, 4].includes(v % SCALE));
    return near.reduce((a, b) => (Math.abs(b - row) < Math.abs(a - row) ? b : a));
  };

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
    potion.mode = MODE_ORDER[clamp(MODE_ORDER.indexOf(potion.mode) + way, potion.pot === 'iron' ? 0 : 1, 3)];
    const from = steps.length / 2;
    return steps.map((s, i) => (s && i >= from ? note(s.row + way * (i >= from * 1.5 ? 2 : 1), s.split) : s));
  }
  function shiftAll(steps, way) {
    const fits = (by) => steps.every((s) => !s || (s.row + by >= 0 && s.row + by < ROWS));
    const by = way * ([SCALE, 4, 2].find((n) => fits(n * way)) ?? 1);   // октава, квинта, терция: что поместится в котёл
    return steps.map((s) => s && note(s.row + by, s.split));
  }
  let lastLadder = -1;
  function unfurl(steps) {
    const ladders = [[0, 1, 2, 3], [0, 2, 4, 1], [0, -1, -2, 1], [0, 3, 1, -1]];
    lastLadder = pick([0, 1, 2, 3].filter((i) => i !== lastLadder));
    const size = steps.length / 4 >= 3 ? 6 : 3;
    let curl = steps.slice(0, size);
    if (!notes(curl).length) curl = [note(7), null, note(8), note(9), null, null].slice(0, size);
    return steps.map((_, i) => {
      const s = curl[i % size];
      return s ? note(s.row + ladders[lastLadder][Math.floor(i / size) % 4], s.split) : null;
    });
  }
  function scatter(steps) {
    const chosen = new Set(shuffle([...steps.keys()]).slice(0, Math.ceil(steps.length * .45)));
    let row = 8;
    return steps.map((s, i) => {
      if (s) ({ row } = s);
      if (!chosen.has(i)) return s;
      row = clamp(row + pick([-4, -2, -1, 1, 2, 4]), 3, 13);
      if (i % 3 === 0) row = settle(row);
      return i % 3 && Math.random() < .35 ? null : note(row, Math.random() < .12 ? 2 : 1);
    });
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
  /* Новая основа: вопрос повисает на терции или квинте, ответ начинается так же и приходит домой */
  function freshTune() {
    const feet = [[1, 0, 1], [1, 1, 1], [1, 0, 0], [1, 1, 0]];
    const phrase = (row, beats) => Array.from({ length: beats }, () => pick(feet)).flatMap((foot) => foot.map((on, i) => {
      if (!on) return null;
      row = clamp(row + pick([-2, -1, -1, 1, 1, 2]), 4, 13);
      if (i === 0) row = settle(row);
      return note(row);
    }));
    const landing = (row) => [note(row), null, null];
    const opening = phrase(pick([7, 9, 11]), 2);
    return [...opening, ...phrase(10, 1), ...landing(pick([9, 11])), ...opening, note(pick([9, 10])), null, note(pick([6, 8])), ...landing(7)];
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

  /* Записи начинают грузиться сразу, чтобы к первому нажатию всё было готово */
  const records = Object.fromEntries(Object.keys(INSTRUMENTS).map((name) => [name,
    fetch(`sounds/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]));

  const playBuffer = (buffer, target, time, { offset = 0, rate = 1, gain = 1, hold = 9, release = .06 }) => {
    const ctx = Tone.getContext().rawContext;
    const source = ctx.createBufferSource(), amp = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(gain, time + .003);
    amp.gain.setTargetAtTime(0, time + Math.max(.02, hold), release);
    source.connect(amp);
    Tone.connect(amp, target);
    source.onended = () => { source.disconnect(); amp.disconnect(); };
    source.start(time, offset);
    source.stop(time + Math.max(.02, hold) + release * 7);
  };

  /* Живой инструмент: берёт ближайшую записанную ноту и чуть меняет ей высоту */
  class Sampler {
    constructor(name) { Object.assign(this, INSTRUMENTS[name], { name, marks: null }); }
    async load() {
      const data = await records[this.name];
      if (!data) return;
      this.buffer = await Tone.getContext().rawContext.decodeAudioData(data);
      const wave = this.buffer.getChannelData(0), rate = this.buffer.sampleRate;
      /* Браузеры по-разному добавляют тишину в начало mp3, поэтому начало каждой ноты ищем сами */
      this.marks = Array.from({ length: this.count }, (_, i) => {
        const from = Math.floor((GAP + i * (this.slot + GAP) - .05) * rate), to = Math.min(wave.length, from + Math.floor(.3 * rate));
        let at = from;
        while (at < to && Math.abs(wave[at]) < .02) at++;
        return Math.max(0, at / rate - .003);
      });
    }
    hit(target, time, midi, length, gain, bend = 1) {
      if (!this.marks) return;
      const i = clamp(Math.round((midi - this.low) / this.step), 0, this.count - 1);
      const drums = this.step === 1;
      const rate = (drums ? 1 : 2 ** ((midi - this.low - i * this.step) / 12)) * 2 ** (rand(-5, 5) / 1200) * bend;
      const tail = this.slot / rate - .02;
      playBuffer(this.buffer, target, time, { offset: this.marks[i], rate, gain, hold: Math.min(tail, this.ring ? Math.max(length, this.ring) : length), release: this.ring ? .25 : .05 });
    }
  }

  /* Удар ложкой о стенку котла: несколько негармоничных призвуков, у каждого металла свои */
  const strike = ({ freq, partials, ring, noise }) => {
    const rate = Tone.getContext().sampleRate, n = Math.floor(rate * ring * 5);
    const buffer = Tone.getContext().rawContext.createBuffer(1, n, rate), wave = buffer.getChannelData(0);
    partials.forEach((p, k) => {
      const w = 2 * Math.PI * freq * p / rate, fade = Math.exp(-1 / (rate * ring / (1 + k * .55)));
      let level = .5 / (1 + k * .6);
      for (let i = 0; i < n; i++) { wave[i] += Math.sin(w * i) * level; level *= fade; }
    });
    for (let i = 0; i < rate * .02; i++) wave[i] += rand(-1, 1) * noise * Math.exp(-i / (rate * .004));
    return buffer;
  };
  /* Пузырёк воздуха: короткий тон, который быстро ползёт вверх */
  const bubble = () => {
    const rate = Tone.getContext().sampleRate, n = Math.floor(rate * .14);
    const buffer = Tone.getContext().rawContext.createBuffer(1, n, rate), wave = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      phase += 2 * Math.PI * 420 * (1 + 9 * t) / rate;
      wave[i] = Math.sin(phase) * Math.min(1, t / .004) * Math.exp(-t / .032);
    }
    return buffer;
  };
  /* Каменное помещение: первые отражения от стен, потом хвост, который глохнет сверху вниз */
  const stoneRoom = ({ time, damp, size }) => {
    const rate = Tone.getContext().sampleRate, n = Math.floor(rate * time * 1.2);
    const buffer = Tone.getContext().rawContext.createBuffer(2, n, rate);
    for (let side = 0; side < 2; side++) {
      const wave = buffer.getChannelData(side);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate, open = mix(1, .04, clamp(damp * 1.4 * (t / time) ** .4, 0, 1));
        low += (rand(-1, 1) - low) * open;
        wave[i] = low / Math.sqrt(open) * Math.exp(-6.9 * t / time) * clamp((t - .012 * size) / .03, 0, 1) * .5;
      }
      [11, 17, 23, 31, 41, 53].forEach((ms, k) => { wave[Math.floor((ms + side * 1.7 + rand(0, 1.5)) * size * rate / 1000)] += (k % 2 ? -1 : 1) * 1.6 / (1 + k * .5); });
    }
    return buffer;
  };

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
      this.gain = this.level * WAVES[type].gain * db(pot.spell || 0);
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
    /* Колёсная лира: на сильной доле колесо дёргают, и дрон жужжит ярче */
    buzz(time, cut, force) {
      const f = this.filter.frequency;
      f.cancelScheduledValues(time);
      f.setValueAtTime(cut * (1 + force), time);
      f.exponentialRampToValueAtTime(cut, time + .18);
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

    /* Общая каменная комната: каждый канал посылает в неё свою долю */
    fx.room = new Tone.Gain(.3).connect(out.glue);
    fx.stone = new Tone.Convolver().connect(fx.room);
    const send = (channel, amount) => channel.connect(new Tone.Gain(amount).connect(fx.stone));

    /* Канал 1, «Мелодия»: завеса (фильтр) → дисторшн → вибрато → эхо */
    out.melody = new Tone.Channel({ pan: .1 }).connect(out.glue);
    send(out.melody, 1);
    fx.veil = new Tone.Filter({ type: 'lowpass', frequency: 7000, rolloff: -12, Q: .5 });
    fx.dist = new Tone.Distortion({ distortion: .5, oversample: '2x', wet: 0 });
    fx.wobble = new Tone.Vibrato({ frequency: 5, depth: 0, maxDelay: .006 });
    fx.echo = new Tone.FeedbackDelay({ delayTime: .3, maxDelay: 1.5, feedback: .3, wet: 0 });
    fx.veil.chain(fx.dist, fx.wobble, fx.echo, out.melody);
    /* Лютнист сидит слева, флейтист справа */
    fx.lead = new Tone.Panner(-.3).connect(fx.veil);
    fx.answer = new Tone.Panner(.35).connect(fx.veil);

    /* Канал 2, «Бас»: дрон и аккорды → хорус → корпус лиры → фильтр */
    out.bass = new Tone.Channel({ pan: -.08 }).connect(out.glue);
    send(out.bass, .45);
    fx.chorus = new Tone.Chorus({ frequency: .6, delayTime: 4, depth: .5, wet: .3 });
    fx.body = new Tone.Filter({ type: 'peaking', frequency: 620, Q: 1.6, gain: 7 });
    fx.damp = new Tone.Filter({ type: 'lowpass', frequency: 1800, rolloff: -12 });
    fx.chorus.chain(fx.body, fx.damp, out.bass);

    /* Канал 3, «Барабаны»: биткраш → компрессор */
    out.drums = new Tone.Channel().connect(out.glue);
    send(out.drums, .5);
    fx.press = new Tone.Compressor({ threshold: -18, ratio: 3, attack: .012, release: .15 }).connect(out.drums);
    fx.clean = new Tone.Gain(1).connect(fx.press);
    fx.crush = new Tone.Gain(0).connect(fx.press);
    const drums = new Tone.Gain(1).connect(fx.clean);
    drums.chain(new Tone.WaveShaper((x) => Math.round(x * 5) / 5, 4096), fx.crush);
    fx.kit = drums;

    voices.melody = Array.from({ length: 6 }, () => new Voice(fx.veil, LEVEL.magic));
    voices.bass = new Voice(fx.damp, LEVEL.spell);
    voices.drone = Array.from({ length: 3 }, () => new Voice(fx.chorus, LEVEL.drone));
    voices.next = 0;

    const white = new Tone.Noise('white'), pink = new Tone.Noise('pink');
    voices.noise = [white, pink];
    voices.ember = new Burst(white, 'bandpass', 3000, 5, LEVEL.ember, drums);
    voices.splash = new Burst(pink, 'lowpass', 900, 2, LEVEL.splash, out.melody);
    voices.bubble = bubble();
    voices.walls = {};
    voices.rooms = {};
    for (const [id, pot] of Object.entries(POTS)) { voices.walls[id] = strike(pot.wall); voices.rooms[id] = stoneRoom(pot.room); }

    applyTimbre();
    applyLevels();
    Tone.Transport.scheduleRepeat(onStep, '8t', 0);
  };

  const applyTimbre = () => {
    if (!voices.melody) return;
    const pot = POTS[brew.pot];
    voices.melody.forEach((v) => v.wave(brew.waves[0], pot));
    voices.bass.wave(brew.waves[1], { ratio: 1, mix: .4 });
    voices.drone.forEach((v) => v.wave(brew.waves[1], { ratio: 1, mix: .8 }));
    fx.chorus.wet.rampTo(pot.chorus, .1);
    if (fx.place !== brew.pot) { fx.place = brew.pot; fx.stone.buffer = new Tone.ToneAudioBuffer(voices.rooms[brew.pot]); }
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
    fx.dist.wet.linearRampTo(clamp(pot.dist + sum.dist * .45, 0, 1), t, time);
    fx.wobble.depth.linearRampTo(clamp(sum.wobble * .45, 0, .7), t, time);
    fx.echo.wet.linearRampTo(clamp(ECHOES[brew.echo] * .32 + sum.echo * .4, 0, .55), t, time);
    fx.echo.feedback.linearRampTo(clamp(.15 + ECHOES[brew.echo] * .35 + sum.echo * .2, 0, .68), t, time);
    fx.room.gain.linearRampTo(clamp(pot.wet * (.6 + ECHOES[brew.echo]) + sum.room * .45, 0, 1.1), t, time);
    fx.damp.frequency.linearRampTo(clamp(2200 * 2 ** (sum.bright * .8 + fire.glow), 300, 6000), t, time);
    fx.crush.gain.linearRampTo(crush, t, time);
    fx.clean.gain.linearRampTo(1 - crush, t, time);
    fx.bright = 2 ** (sum.bright + fire.glow * .8);
    fx.veil.frequency.linearRampTo(clamp(6500 * fx.bright, 1200, 15000), t, time);
  };

  const pitchOf = (row, octave = POTS[brew.pot].octave) => ROOT + 12 * (Math.floor(row / SCALE) + octave) + MODES[brew.mode].scale[wrap(row, SCALE)];
  const chordTone = (bar, n) => {
    const m = MODES[brew.mode];
    const d = m.chords[bar % 4] + n;
    return m.scale[d % SCALE] + 12 * Math.floor(d / SCALE);
  };
  const near = (semitones, low) => low + wrap(semitones + 38 - low, 12);   // та же нота не ниже low
  const nextVoice = () => voices.melody[voices.next++ % voices.melody.length];
  const potTone = () => { const p = POTS[brew.pot]; return { ...p, cut: p.cut * (fx.bright || 1) }; };
  const grooveNow = () => { const g = GROOVES[brew.groove]; return POTS[brew.pot].meter === 2 ? g.waltz : g; };
  /* Живой пульс: в жиге вторая восьмая запаздывает, в вальсе вторая доля чуть спешит */
  const lilt = (beat) => (POTS[brew.pot].meter === 3 ? [0, .13, .04][beat % 3] : [0, 0, -.12, 0, 0, 0][beat % 6]);
  const human = () => rand(0, .012);
  const draw = (time, fn) => Tone.Draw.schedule(fn, time);

  /* ---------- Главный шаг: восьмая ---------- */

  const tempoNow = () => brew.tempo + fire.glow * TEMPO.max;
  let lastEchoTime = 0;
  function onStep(time) {
    const pos = Math.round(Tone.Transport.getTicksAtTime(time) / (Tone.Transport.PPQ / 3));
    const beat = pos % BAR, bar = Math.floor(pos / BAR);
    Tone.Transport.bpm.value = tempoNow();
    const len = 20 / Tone.Transport.bpm.value;

    dissolving.forEach((d) => { d.age += 1 / BAR; });
    for (let i = dissolving.length - 1; i >= 0; i--) if (dissolving[i].age >= DISSOLVE) dissolving.splice(i, 1);
    shapeEffects(time, len);
    if (Math.abs(len * 3 - lastEchoTime) > .012) { lastEchoTime = len * 3; fx.echo.delayTime.linearRampTo(lastEchoTime, .12, time); }

    if (beat === 0 && fire.glow > BOIL && Math.random() < .75) {
      brew.steps = mutate(brew.steps);
      say('Кипит: зелье само меняет ноту');
    }

    const at = time + lilt(beat) * len;
    playMelody(pos, beat, at, len);
    playBass(bar, beat, at, len);
    playDrums(bar, beat, at);
  }

  /* Мрак есть только в чугуне. Ведьмин огонь, белладонна и мандрагора сгущают его: громче голоса, больше барабанов */
  const gloom = () => (brew.pot !== 'iron' ? 0 : .35 + (brew.fire === 'witch') * .35
    + dissolving.reduce((sum, d) => sum + (['belladonna', 'mandrake'].includes(d.herb.id) ? .45 * strength(d) : 0), 0));

  /* Одна нота мелодии: инструмент сверху, волна синта под ним */
  const sing = (time, row, length, velocity, cast = { lead: 1, answer: 0 }) => {
    const pot = POTS[brew.pot], midi = pitchOf(row);
    if (cast.lead) voices.live[pot.lead].hit(fx.lead, time, midi, length, velocity * cast.lead * db(LEVEL.lead));
    if (cast.answer) voices.live[pot.answer].hit(fx.answer, time + human(), midi + pot.lift, length, velocity * cast.answer * db(LEVEL.answer));
    if (cast.answer > .5 && gloom() > .6) voices.live.voices.hit(fx.answer, time, midi + 24, length, velocity * db(LEVEL.answer - 4));
    nextVoice().hit(time, midi, length, velocity, potTone());
  };
  const playMelody = (pos, beat, time, len) => {
    const stride = BAR / brew.rate;
    if (pos % stride) return;
    const count = brew.steps.length, i = (pos / stride) % count, s = brew.steps[i];
    draw(time, () => { view.step = i; });
    if (!s) return;
    len *= stride;
    let gap = 1;
    while (gap * stride < 9 && gap < 6 && !brew.steps[(i + gap) % count]) gap++;
    const { meter } = POTS[brew.pot];
    const strong = beat % (BAR / 2) === 0, accent = strong ? .95 : beat % meter === 0 ? .82 : rand(.58, .72);
    /* Вопрос играет один, отвечает другой, каждый второй круг они играют вместе */
    const round = Math.floor(pos / stride / count), answering = i >= count / 2;
    const cast = round % 2 ? { lead: .85, answer: .7 } : answering ? { lead: .4, answer: 1 } : { lead: 1, answer: 0 };
    let start = time + human();
    /* Украшения: форшлаг перед сильной нотой, мордент на долгой */
    if (s.split === 1 && beat % meter === 0 && Math.random() < .3) {
      const grace = Math.min(.055, len * .3);
      if (gap > 1 && Math.random() < .5) { sing(start, s.row, grace, accent * .7, cast); sing(start + grace, s.row + 1, grace, accent * .6, cast); start += grace * 2; }
      else { sing(start, s.row + pick([1, 1, -1]), grace, accent * .6, cast); start += grace; }
    }
    for (let k = 0; k < s.split; k++) {
      const long = s.split > 1 ? len / s.split * .85 : gap * len * .92 - (start - time);
      sing(start + k * len / s.split, s.row, Math.max(.05, long), accent * .85 ** k, cast);
    }
    draw(time, () => { pulse.melody = 1; view.columns[i].hit = 1; });
  };

  const playBass = (bar, beat, time, len) => {
    const pot = POTS[brew.pot], v = +grooveNow().bass[beat];
    if (v) {
      const root = near(chordTone(bar, 0), 33);
      const midi = v === 6 ? near(chordTone(bar, 4), 36) : v === 7 ? root + 12 : root;
      voices.live[pot.bass].hit(out.bass, time + human(), Math.max(midi, 38), len * 3, v / 10 * db(LEVEL.bass));
      voices.bass.hit(time, midi, len * 2.2, v / 10, { attack: .01, decay: .25, sustain: .5, release: .08, cut: 420, env: 3 });
      draw(time, () => { pulse.bass = 1; });
    }
    /* Аккорды: в жиге на слабую долю, в вальсе на вторую и третью. Струны перебираются, а не бьют разом */
    const chord = pot.meter === 3 ? beat % 6 === 3 : beat % 6 === 2 || beat % 6 === 4;
    if (chord && brew.groove !== 'sparse') {
      [0, 2, 4].forEach((n, k) => voices.live[pot.chord].hit(fx.chorus, time + k * .016 + human(), near(chordTone(bar, n), pot.octave > 0 ? 57 : 50), len * 2, rand(.7, .95) * db(LEVEL.chord)));
    }
    /* Дрон: ре и ля тянутся всегда, третий голос следует за аккордом */
    if (beat === 0) {
      const [name, ...notes] = pot.drone, long = len * BAR;
      notes.forEach((midi) => voices.live[name].hit(fx.chorus, time, midi, long, db(LEVEL.choir) * (1 + gloom() * 1.5)));
      [38, 45, near(chordTone(bar, 2), 50)].forEach((midi, k) => voices.drone[k].hit(time, midi + (pot.octave > 0 ? 12 : 0), long, .9, { attack: len, decay: .8, sustain: .85, release: .3, cut: 1100, env: 0 }));
    } else if (beat % pot.meter === 0 && pot.meter === 3) voices.drone.forEach((d) => d.buzz(time, 1100, 1.6));
  };

  const coalAt = (beat) => {
    if (brew.coals) return brew.coals[beat];
    const g = grooveNow();
    return +g.kick[beat] ? 'k' : +g.snap[beat] ? 's' : '.';
  };
  const drum = ([name, rate, level], time, gain) => voices.live.drums.hit(fx.kit, time + human(), HIT[name], 1.2, gain * level, rate * FIRES[brew.fire].pitch);
  const playDrums = (bar, beat, time) => {
    const g = grooveNow(), pot = POTS[brew.pot], flame = FIRES[brew.fire];
    const { parts } = channels.drums, coal = coalAt(beat);
    const hat = +g.hat[beat];
    let kick = +g.kick[beat], snap = +g.snap[beat];
    if (brew.coals) { kick = coal === 'k' ? 8 : 0; snap = coal === 's' ? 7 : 0; }
    draw(time, () => { view.beat = beat; });
    if (bar % 4 === 3 && beat > 8 && !snap && Math.random() < .5) snap = 4;   // сбивка в конце круга
    if (kick && parts.kick) {
      drum(pot.kick, time, kick / 9 * flame.level * db(LEVEL.kick));
      draw(time, () => { pulse.drums = 1; });
    }
    if (parts.kick && beat > 7 && gloom() > .6 && bar % 2) drum(pot.kick, time, (beat - 6) / 12 * db(LEVEL.kick));   // мрачная дробь в конце такта
    if (snap && parts.snap) {
      playBuffer(voices.walls[brew.pot], fx.kit, time + human(), { rate: rand(.98, 1.02) * (beat % 2 ? 1.12 : 1), gain: snap / 9 * flame.level * db(LEVEL.snap) });
      draw(time, () => { pulse.drums = Math.max(pulse.drums, .6); });
    }
    if (hat && parts.hat) drum(pot.hat, time, hat / 6 * rand(.8, 1) * flame.level * db(LEVEL.hat));
    if (parts.hat && brew.pot === 'glass' && beat === 0 && bar % 4 === 0) drum(['belltree', 1, .5], time, db(LEVEL.hat));
    if (!parts.snap) return;
    /* Зелье булькает, угли трещат: чем сильнее огонь, тем чаще */
    if (Math.random() < .16 + fire.glow * .5) {
      playBuffer(voices.bubble, fx.kit, time + rand(0, .08), { rate: rand(.6, 1.8) * (pot.octave < 0 ? .6 : pot.octave > 0 ? 1.7 : 1), gain: rand(.4, 1) * db(LEVEL.bubble) });
    }
    if (Math.random() < flame.crackle + fire.glow * .3) {
      voices.ember.filter.frequency.setValueAtTime(rand(1500, 5200), time);
      voices.ember.hit(time + rand(0, .04), rand(.3, 1), .006);
    }
  };

  /* ---------- Старт, пауза, отдельные звуки ---------- */

  const start = () => {
    if (!ready) {
      ready = Tone.start().then(async () => {
        say('Музыканты настраивают инструменты');
        voices.live = Object.fromEntries(Object.keys(INSTRUMENTS).map((name) => [name, new Sampler(name)]));
        await Promise.all(Object.values(voices.live).map((v) => v.load().catch(() => {})));
        buildAudio();
        say(Object.values(voices.live).every((v) => v.marks) ? '' : 'Записи инструментов не загрузились, играют только волны');
        [...voices.melody, voices.bass, ...voices.drone].forEach((v) => v.start());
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
      [...voices.melody, voices.bass, ...voices.drone].forEach((v) => v.hush(now));
    }
    out.gate.gain.rampTo(on ? 1.2 : 0, on ? .05 : .3);
    document.body.classList.toggle('is-playing', on);
    $('play').setAttribute('aria-label', on ? 'Пауза' : 'Играть');
  };
  const ignite = () => setPlaying(true).catch(() => {});
  const preview = (row) => {
    if (playing) sing(Tone.now(), row, .2, .6);
  };
  const plop = () => {
    if (!playing) return;
    const now = Tone.now();
    voices.splash.hit(now, 1, .09);
    [7, 9, 11, 14].forEach((row, i) => sing(now + i * .05, row, .08, .4));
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
    brew.mode = POTS[id].mode;
    say({ copper: 'Медь: таверна, лютня и флейта', iron: 'Чугун: мрачная версия, фагот и скрипка', glass: 'Стекло: вальс фей, челеста и окарина' }[id]);
    flash($('pot'), 'is-swapped');
    refresh();
  };
  const setFire = (id) => {
    if (brew.fire === id) return;
    remember();
    brew.fire = id;
    brew.tempo = FIRES[id].bpm;
    say({ ember: 'Угли: медленно, барабаны глухие', flame: 'Пламя: ровный темп', witch: brew.pot === 'iron' ? 'Ведьмин огонь: чугун поёт ещё мрачнее' : 'Ведьмин огонь: быстро, барабаны хрустят' }[id]);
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
    say({ 4: 'Ступка: крупные ноты, мелодия тянется', 6: 'Ступка: ноты через одну', 12: 'Ступка: мелкие ноты, мелодия бежит' }[rate]);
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
    say(`Песочные часы: ${n} ${n === 24 ? 'шага' : 'шагов'}`);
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
    const coals = [...Array(BAR).keys()].map(coalAt);
    coals[beat] = coals[beat] === '.' ? (beat % 6 === 3 ? 's' : 'k') : '.';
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
    brew.mode = pick({ copper: ['neutral', 'neutral', 'bright', 'dusk'], iron: ['dark', 'dark', 'dusk'], glass: ['bright', 'bright', 'neutral'] }[brew.pot]);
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

  /* Шаги стоят на тех же вертикалях, что и двенадцать углей */
  const TOP = 100, LOW = 322, REST = 344;
  const columnX = (i, count = brew.steps.length) => (i + .5) * 704 / count;
  const rowY = (row) => LOW - row * (LOW - TOP) / (ROWS - 1);
  const whereIs = (x, y) => ({
    i: clamp(Math.floor(x / 704 * brew.steps.length), 0, brew.steps.length - 1),
    row: clamp(Math.round((LOW - y) / (LOW - TOP) * (ROWS - 1)), 0, ROWS - 1),
  });

  for (let i = 0; i < Math.max(...LENGTHS); i++) {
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
  for (let i = 0; i < BAR; i++) {
    const g = svg('g', { class: 'coal', transform: `translate(${columnX(i, BAR)} 877)` }, $('coals'));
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
  const bubbleScale = () => ({ 6: 1.2, 12: 1, 24: .78 }[brew.steps.length]);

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
