(() => {
  'use strict';

  /* ==========================================================================
     Настройки. Всё, что влияет на звук и рецепт, лежит здесь.
     ========================================================================== */

  const LEVEL = { lead: 0, answer: -1, magic: -15, bass: -5, spell: -20, chord: -15, drone: -25, choir: -21, kick: -3, hat: -13, snap: -11, bubble: -15, ember: -10, splash: -14, hiss: -16, thump: -4, clank: -9 }; // дБ
  const BAR = 12;                        // такт: 12 восьмых, четыре доли по три или два вальсовых круга
  const DISSOLVE = 8;                    // столько тактов растворяется трава
  const SCALE = 7;                       // ступеней в октаве
  const ROWS = 15;                       // высота ноты: две октавы лада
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
  const ROOT = 50;                       // D3, нижняя нота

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
     steam: каким светом зелье подкрашивает пар у поверхности.
     lead задаёт вопрос, answer отвечает. Волны синтов звучат под ними слоем чар: огибающая от attack до mix, громкость spell */
  const POTS = {
    copper: {
      name: 'Медь', mode: 'neutral', steam: [1, .84, .7], waves: ['triangle', 'sawtooth'], octave: 0, meter: 3,
      card: { row: '0 2 1 . 4 3 . 5', props: ['Лютня и флейта', 'Весёлая жига, как в таверне'], note: 'Пахнет элем и жареным луком.' },
      lead: 'lute', answer: 'recorder', lift: 12, bass: 'pizz', chord: 'lute', drone: ['bagpipe', 50, 57],
      kick: ['frame', .82, 1], hat: ['tambourine', 1, 1], wall: { freq: 540, partials: [1, 1.52, 2.41, 2.93, 3.76, 4.9], ring: .3, noise: .25 },
      room: { time: 1.1, damp: .45, size: 1 }, wet: .3, chorus: .2, dist: 0,
      attack: .012, decay: .22, sustain: .3, release: .09, cut: 2600, env: 1.6, ratio: 1, mix: .5, spell: -6,
    },
    iron: {
      name: 'Чугун', mode: 'dark', steam: [.8, .9, .66], waves: ['sawtooth', 'square'], octave: -1, meter: 3,
      card: { row: '-4 -2 -3 . 0 -1 . 1', props: ['Фагот и скрипка, ноты ниже', 'Тяжёлая жига, всё мрачнеет'], note: 'Помнит всё, что в нём варили.' },
      lead: 'bassoon', answer: 'fiddle', lift: 12, bass: 'pizz', chord: 'pizz', drone: ['voices', 50, 57],
      kick: ['taiko', .8, 1.15], hat: ['shaker', .8, .9], wall: { freq: 196, partials: [1, 1.36, 2.09, 2.74, 3.9, 5.3], ring: .13, noise: .6 },
      room: { time: 2.2, damp: .75, size: 2.2 }, wet: .42, chorus: .1, dist: .1,
      attack: .02, decay: .16, sustain: .3, release: .06, cut: 700, env: 3, ratio: .5, mix: .6, spell: 2,
    },
    glass: {
      name: 'Стекло', mode: 'bright', steam: [.87, .83, 1], waves: ['sine', 'sine'], octave: 1, meter: 2,
      card: { row: '4 6 5 . 8 7 . 9', props: ['Челеста и окарина, ноты выше', 'Лёгкий вальс, как у фей'], note: 'Ложкой не стучать.' },
      lead: 'celesta', answer: 'ocarina', lift: 0, bass: 'harp', chord: 'harp', drone: ['voices', 62, 69],
      kick: ['frame', 1.1, .5], hat: ['triangle', 1.2, .5], wall: { freq: 1480, partials: [1, 2.32, 4.25, 6.63], ring: .55, noise: .06 },
      room: { time: 2.8, damp: .15, size: 1.6 }, wet: .55, chorus: .6, dist: 0,
      attack: .05, decay: .32, sustain: .2, release: .35, cut: 6000, env: 1, ratio: 2, mix: .3, spell: -8,
    },
  };

  /* Четыре огня: тлеющие угли и три костра. Огонь задаёт темп и характер ударных, самый сильный кипятит зелье.
     pitch строит барабаны выше или ниже, heat раскрывает звук */
  const FIRES = [
    { name: 'угли',    bpm: 64,  pitch: .88, crush: 0,   level: .8,  crackle: .5,  heat: 0 },
    { name: 'огонёк',  bpm: 84,  pitch: .96, crush: 0,   level: .95, crackle: .22, heat: .15 },
    { name: 'костёр',  bpm: 104, pitch: 1.04, crush: 0,  level: 1,   crackle: .3,  heat: .4 },
    { name: 'пламя',   bpm: 126, pitch: 1.12, crush: .15, level: 1,  crackle: .45, heat: .8 },
  ];
  const HOT = FIRES.length - 1;
  const paceOf = ({ bpm }) => `${bpm} ${bpm % 10 > 1 && bpm % 10 < 5 ? 'удара' : 'ударов'} в минуту`;

  const WAVES = {
    sine:     { name: 'синус',       gain: 1,   path: 'M4 12c3-11 8-11 11 0s8 11 11 0' },
    triangle: { name: 'треугольник', gain: .95 },
    sawtooth: { name: 'пила',        gain: .5 },
    square:   { name: 'квадрат',     gain: .42 },
  };
  const WAVE_ORDER = Object.keys(WAVES);
  const RATES = [4, 6, 12];              // сколько шагов мелодии помещается в такт
  const LENGTHS = [6, 12, 24];
  const ECHOES = [0, .3, .6, 1];

  /* turn меняет мелодию навсегда, fx нарастает и спадает, пока трава растворяется.
     Клавиши стоят квадратом QWE / ASD / ZXC, как травы в меню.
     card: что нарисовано на плашке. row: высота восьми нот на верёвке, ! изменилась, ) звенит эхом, . пауза, _ пусто */
  const HERBS = [
    { id: 'nettle',     key: 'Q', name: 'Крапива',    groove: 'busy',    fx: { bright: .5 },            turn: fillRests,
      card: { row: '0 2 1 3! 4 3 4! 5', props: ['Паузы зарастают нотами', 'Барабаны частят'], note: 'Рвать только в рукавицах.' } },
    { id: 'mint',       key: 'W', name: 'Мята',       groove: 'sparse',  fx: { echo: 1, room: .3 },     turn: thinOut,
      card: { row: '0) _ 1) _ . 3) _ .', props: ['Половина нот тает', 'Остаётся долгое эхо'], note: 'Холодит даже тех, кто стоит рядом.' } },
    { id: 'mushroom',   key: 'E', name: 'Мухомор',    fx: { wobble: 1 },             turn: reverse,
      card: { row: '5! . 3! 4! . 1! 2! 0!', props: ['Мелодия идёт задом наперёд', 'Звук плывёт'], note: 'Кто надкусил, вышел раньше, чем вошёл.' } },
    { id: 'stjohn',     key: 'A', name: 'Зверобой',   groove: 'steady',  fx: { bright: 1.3 },           turn: (s, b) => tint(s, b, 1),
      card: { row: '0 2 1 . 5! 4! . 7!', props: ['Конец мелодии тянется вверх', 'Лад светлеет'], note: 'Собирать в полдень, пока солнце смотрит.' } },
    { id: 'belladonna', key: 'S', name: 'Белладонна', fx: { room: 1, bright: -.8 },  turn: (s, b) => tint(s, b, -1),
      card: { row: '0 2 1 . 3! 2! . 3!', props: ['Конец мелодии оседает вниз', 'Лад темнеет'], note: 'Красивая. Этим и опасна.' } },
    { id: 'mandrake',   key: 'D', name: 'Мандрагора', groove: 'heavy',   fx: { dist: 1, crush: .6 },    turn: (s) => shiftAll(s, -1),
      card: { row: '-4! -2! -3! . 0! -1! . 1!', props: ['Вся мелодия уходит вниз', 'Звук рычит'], note: 'Выдёргивать, заткнув уши.' } },
    { id: 'dandelion',  key: 'Z', name: 'Одуванчик',  groove: 'airy',    fx: { room: .6, echo: .4 },    turn: (s) => shiftAll(s, 1),
      card: { row: '4! 6! 5! . 8! 7! . 9!', props: ['Вся мелодия улетает вверх', 'Звук становится просторнее'], note: 'Главное, не чихнуть.' } },
    { id: 'fern',       key: 'X', name: 'Папоротник', groove: 'rolling', fx: { echo: .3 },              turn: unfurl,
      card: { row: '0 2 1 2! 4! 3! 4! 6!', props: ['Первый мотив идёт лесенкой', 'Барабаны катятся'], note: 'Разворачивается не спеша.' } },
    { id: 'firefly',    key: 'C', name: 'Светлячок',  groove: 'random',  fx: { bright: .8, wobble: .3 }, turn: scatter,
      card: { row: '0 4! 1 3! 4 1! . 7!', props: ['Часть нот меняется наугад', 'Барабаны тоже'], note: 'Не трава, но сам прилетел.' } },
  ];

  /* Реакции: две травы, которые растворяются вместе, дают то, чего нет ни у одной из них.
     Порядок не важен. Каждая трава сочетается с двумя другими, сам звук реакций в react, playMelody и playDrums */
  const REACTIONS = [
    { id: 'dance',  pair: ['mushroom', 'firefly'],    name: 'Хоровод',          color: '#ffb02e', say: 'Мелодия каждый такт играет по-новому' },
    { id: 'sparks', pair: ['firefly', 'mint'],        name: 'Северное сияние',  color: '#4fe0b5', say: 'За каждой нотой летят искры' },
    { id: 'dream',  pair: ['mint', 'belladonna'],     name: 'Лунный сон',       color: '#8fb4ff', say: 'Мелодия засыпает: вдвое медленнее' },
    { id: 'choir',  pair: ['belladonna', 'mandrake'], name: 'Подземный хор',    color: '#b07cff', say: 'Мелодии подпевают голоса' },
    { id: 'stomp',  pair: ['mandrake', 'nettle'],     name: 'Топот тролля',     color: '#e06a2c', say: 'Барабан топает на каждую долю' },
    { id: 'swarm',  pair: ['nettle', 'stjohn'],       name: 'Шмелиный рой',     color: '#ffd23e', say: 'Каждая нота дробится на три' },
    { id: 'duet',   pair: ['stjohn', 'dandelion'],    name: 'Солнечный дуэт',   color: '#ffe680', say: 'Мелодия поёт на два голоса' },
    { id: 'seeds',  pair: ['dandelion', 'fern'],      name: 'Полёт семян',      color: '#c8f078', say: 'Из каждой ноты вырастает арпеджио' },
    { id: 'canon',  pair: ['fern', 'mushroom'],       name: 'Лесное эхо',       color: '#7fd06a', say: 'Мелодия догоняет сама себя' },
  ];

  /* Мелодия, с которой всё начинается: высота ноты a–o, точка = пауза, цифра после ноты = дробление */
  const START = { tune: 'h.llmlkjij..i.kmlkjigh..', mode: 'neutral', groove: 'steady', pot: 'copper', fire: 1, waves: ['triangle', 'sawtooth'], echo: 1, rate: 12 };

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
     fire: ступень огня, от неё темп.
     coals: свой рисунок ударных из 12 камней (k барабан, s ложка, . тишина), null = рисунок из groove.
     ========================================================================== */

  const brewFrom = ({ tune, waves, ...rest }) => ({ ...rest, coals: null, waves: [...waves], steps: parseTune(tune) });
  const copy = (value) => JSON.parse(JSON.stringify(value));

  let brew = brewFrom(START);
  const history = [];
  const dissolving = [];                 // { herb, age (в тактах) }
  const brews = [];                      // реакции, которые идут сейчас: { reaction, herbs, age }
  const reacts = (id) => brews.some((b) => b.reaction.id === id);
  const reactionOf = (a, b) => REACTIONS.find(({ pair }) => pair.includes(a.id) && pair.includes(b.id));
  const fire = { tempo: FIRES[START.fire].bpm, glow: FIRES[START.fire].heat, at: 0 };   // темп и жар плавно догоняют ступень огня
  const channels = {
    melody: { name: 'Мелодия', level: .7, muted: false },
    bass: { name: 'Бас', level: .6, muted: false },
    drums: { name: 'Барабаны', level: .6, muted: false },
  };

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
     Звук. Цепочки эффектов создаются один раз. Генераторы волн живут,
     только пока звучит нота: молчащие голоса не нагружают процессор.
     ========================================================================== */

  const db = (v) => Tone.dbToGain(v);
  const fx = {};
  const out = {};
  const voices = {};
  let ready = null, playing = false, open = false;   // open: крышка снята

  /* Порядок загрузки: сначала поляна, рядом с ней Tone.js и музыканты выбранного котла, остальные потом.
     Звук собирается заранее, поэтому крышке остаётся только его включить */
  const loaded = new Promise((done) => { addEventListener('load', done, { once: true }); });
  /* Музыке запас важнее мгновенного отклика: буфер побольше и ноты на 0,2 с вперёд переживают заминки страницы */
  const setContext = () => {
    const first = Tone.getContext();
    Tone.setContext(new Tone.Context({ latencyHint: 'playback', lookAhead: .2, updateInterval: .05 }));
    first.dispose();
  };
  const soon = () => Tone.immediate() + .02;               // для звуков в ответ на руку
  const library = new Promise((done, fail) => {
    const mine = (e) => e.target.id === 'tone';               // тег стоит ниже этого скрипта, поэтому ловим событие на документе
    document.addEventListener('load', (e) => { if (mine(e)) { setContext(); done(); } }, true);
    document.addEventListener('error', (e) => { if (mine(e)) fail(new Error('Tone.js не загрузился')); }, true);
  });
  const records = {};
  const record = (name) => records[name] ||= fetch(`sounds/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => { delete records[name]; return null; });
  const crew = ({ lead, answer, bass, chord, drone }) => [...new Set([lead, answer, bass, chord, drone[0], 'drums'])];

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
    load() { return this.loading ||= this.tune().catch(() => {}).then(() => { if (!this.marks) this.loading = null; }); }
    async tune() {
      const data = await record(this.name);
      if (!data) return;
      this.buffer = await Tone.getContext().rawContext.decodeAudioData(data.slice(0));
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
  const breath = () => new Promise((next) => { setTimeout(next); });
  const stoneRoom = async ({ time, damp, size }) => {
    const rate = Tone.getContext().sampleRate, n = Math.floor(rate * time * 1.2);
    const buffer = Tone.getContext().rawContext.createBuffer(2, n, rate);
    for (let side = 0; side < 2; side++) {
      const wave = buffer.getChannelData(side);
      let low = 0;
      for (let i = 0; i < n; i++) {
        if (i % 8192 === 8191) await breath();             // считаем кусочками, чтобы не подвешивать страницу
        const t = i / rate, open = mix(1, .04, clamp(damp * 1.4 * (t / time) ** .4, 0, 1));
        low += (rand(-1, 1) - low) * open;
        wave[i] = low / Math.sqrt(open) * Math.exp(-6.9 * t / time) * clamp((t - .012 * size) / .03, 0, 1) * .5;
      }
      [11, 17, 23, 31, 41, 53].forEach((ms, k) => { wave[Math.floor((ms + side * 1.7 + rand(0, 1.5)) * size * rate / 1000)] += (k % 2 ? -1 : 1) * 1.6 / (1 + k * .5); });
    }
    return buffer;
  };

  /* Стенка и комната каждого котла считаются один раз, когда понадобятся */
  const walls = {}, rooms = {};
  const wallOf = (id) => walls[id] ||= strike(POTS[id].wall);
  const roomOf = (id) => rooms[id] ||= stoneRoom(POTS[id].room);

  class Voice {
    constructor(target, level) {
      const ctx = Tone.getContext().rawContext;
      this.amp = ctx.createGain();
      this.filter = ctx.createBiquadFilter();
      this.second = ctx.createGain();
      this.amp.gain.value = 0;
      this.filter.type = 'lowpass';
      this.filter.Q.value = .8;
      this.second.connect(this.filter);
      this.filter.connect(this.amp);
      Tone.connect(this.amp, target);
      this.level = db(level);
      this.pair = null;                                    // два генератора, пока звучит нота
      this.until = 0;
    }
    wave(type, pot) {
      this.gain = this.level * WAVES[type].gain * db(pot.spell || 0);
      this.type = type;
      this.pair?.forEach((o) => { if (o.type !== type) o.type = type; });
      this.ratio = pot.ratio;
      this.second.gain.setTargetAtTime(pot.mix, Tone.immediate(), .02);
    }
    /* Нота внахлёст продолжает те же генераторы, иначе на стыке был бы щелчок */
    sound(time, freq, end) {
      if (!this.pair || this.until <= time) {
        const ctx = Tone.getContext().rawContext;
        const pair = [this.filter, this.second].map((to, k) => {
          const o = ctx.createOscillator();
          o.type = this.type;
          o.detune.value = k * 7;
          o.connect(to);
          o.start(time);
          return o;
        });
        pair[0].onended = () => { pair.forEach((o) => o.disconnect()); if (this.pair === pair) this.pair = null; };
        this.pair = pair;
      }
      this.until = end;
      this.pair.forEach((o, k) => { o.frequency.setValueAtTime(freq * (k ? this.ratio : 1), time); o.stop(end); });
    }
    hit(time, midi, length, velocity, tone) {
      const freq = hz(midi), hold = Math.max(length, tone.attack + .01);
      this.sound(time, freq, time + hold + tone.release * 7);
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
      g.setTargetAtTime(0, time + hold, tone.release);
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
      if (this.pair && this.until > time + .4) { this.until = time + .4; this.pair.forEach((o) => o.stop(this.until)); }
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
    out.ear = new Tone.Waveform(2048);
    soft.connect(out.ear);
    out.last = soft;
    out.limiter = new Tone.Limiter(-3).connect(soft);
    out.gate = new Tone.Gain(0).connect(out.limiter);
    out.props = new Tone.Gain(1).connect(out.limiter);   // крышка, поленья и вода слышны и на паузе
    out.glue = new Tone.Compressor({ threshold: -16, ratio: 2.5, attack: .02, release: .2 }).connect(out.gate);

    /* Общая каменная комната: каждый канал посылает в неё свою долю */
    fx.room = new Tone.Gain(.3).connect(out.glue);
    fx.stone = new Tone.Convolver().connect(fx.room);
    const send = (channel, amount) => channel.connect(new Tone.Gain(amount).connect(fx.stone));

    /* Канал 1, «Мелодия»: завеса (фильтр) → дисторшн → вибрато → эхо */
    out.melody = new Tone.Channel({ pan: .1 }).connect(out.glue);
    send(out.melody, 1);
    fx.veil = new Tone.Filter({ type: 'lowpass', frequency: 7000, rolloff: -12, Q: .5 });
    fx.dist = new Tone.Distortion({ distortion: .5, oversample: 'none', wet: 0 });
    fx.wobble = new Tone.Vibrato({ frequency: 5, depth: 0, maxDelay: .006 });
    fx.echo = new Tone.FeedbackDelay({ delayTime: .3, maxDelay: 1.5, feedback: .3, wet: 0 });
    fx.dist.connect(fx.wobble);
    fx.veil.connect(fx.echo);
    fx.echo.connect(out.melody);
    fx.spiced = false;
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
    voices.hiss = new Burst(white, 'highpass', 2600, .5, LEVEL.hiss, out.props);
    voices.bubble ||= bubble();

    fx.place = null;
    applyTimbre();
    applyLevels();
    voices.noise.forEach((n) => n.start());
    fx.chorus.start();
  };

  const applyTimbre = () => {
    if (!voices.melody) return;
    const pot = POTS[brew.pot];
    voices.melody.forEach((v) => v.wave(brew.waves[0], pot));
    voices.bass.wave(brew.waves[1], { ratio: 1, mix: .4 });
    voices.drone.forEach((v) => v.wave(brew.waves[1], { ratio: 1, mix: .8 }));
    fx.chorus.wet.rampTo(pot.chorus, .1);
    if (fx.place === brew.pot) return;
    const place = fx.place = brew.pot, stone = fx.stone;
    roomOf(place).then((room) => { if (fx.place === place && fx.stone === stone) stone.buffer = new Tone.ToneAudioBuffer(room); });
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
  /* Дисторшн и вибрато включаются в цепочку, только когда они слышны */
  const spice = (on) => {
    if (fx.spiced === on) return;
    fx.spiced = on;
    fx.veil.disconnect();
    if (on) { fx.veil.connect(fx.dist); fx.wobble.connect(fx.echo); } else { fx.wobble.disconnect(); fx.veil.connect(fx.echo); }
  };
  const shapeEffects = (time, stepLength) => {
    const sum = { dist: 0, wobble: 0, echo: 0, room: 0, bright: 0, crush: 0 };
    for (const d of dissolving) for (const [k, v] of Object.entries(d.herb.fx)) sum[k] += v * strength(d);
    const pot = POTS[brew.pot], flame = FIRES[brew.fire], t = stepLength;
    const crush = clamp(flame.crush + sum.crush, 0, 1);
    spice(pot.dist + sum.dist > .02 || sum.wobble > .02);
    fx.dist.wet.linearRampTo(clamp(pot.dist + sum.dist * .3, 0, 1), t, time);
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

  const view = { spin: { from: 0, way: 1 } };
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
  const draw = (time, fn) => Tone.getDraw().schedule(fn, time);

  /* ---------- Главный шаг: восьмая ---------- */

  /* Огонь разгорается и гаснет плавно, темп идёт за ним */
  const warm = () => {
    const now = performance.now(), k = 1 - Math.exp(-Math.min(1, (now - fire.at) / 1000) * 1.8), { bpm, heat } = FIRES[brew.fire];
    fire.at = now;
    fire.tempo += (bpm - fire.tempo) * k;
    fire.glow += (heat - fire.glow) * k;
  };
  let lastEchoTime = 0;
  function onStep(time) {
    const pos = Math.round(Tone.getTransport().getTicksAtTime(time) / (Tone.getTransport().PPQ / 3));
    const beat = pos % BAR, bar = Math.floor(pos / BAR);
    warm();
    Tone.getTransport().bpm.value = fire.tempo;
    const len = 20 / Tone.getTransport().bpm.value;

    dissolving.forEach((d) => { d.age += 1 / BAR; });
    for (let i = dissolving.length - 1; i >= 0; i--) if (dissolving[i].age >= DISSOLVE) dissolving.splice(i, 1);
    brews.forEach((b) => { b.age += 1 / BAR; });
    for (let i = brews.length - 1; i >= 0; i--) if (brews[i].age >= DISSOLVE) brews.splice(i, 1);
    shapeEffects(time, len);
    if (Math.abs(len * 3 - lastEchoTime) > .012) { lastEchoTime = len * 3; fx.echo.delayTime.linearRampTo(lastEchoTime, .12, time); }

    if (beat === 0 && brew.fire === HOT && Math.random() < .5) brew.steps = mutate(brew.steps);   // на сильном огне зелье кипит и само меняет ноту

    const at = time + lilt(beat) * len;
    playMelody(pos, beat, at, len);
    playBass(bar, beat, at, len);
    playDrums(bar, beat, at);
  }

  /* Мрак есть только в чугуне. Сильный огонь, белладонна и мандрагора сгущают его: громче голоса, больше барабанов */
  const gloom = () => (brew.pot !== 'iron' ? 0 : .35 + (brew.fire === HOT) * .35
    + dissolving.reduce((sum, d) => sum + (['belladonna', 'mandrake'].includes(d.herb.id) ? .45 * strength(d) : 0), 0));

  /* Одна нота мелодии: инструмент сверху, волна синта под ним */
  const sing = (time, row, length, velocity, cast = { lead: 1, answer: 0 }) => {
    const pot = POTS[brew.pot], midi = pitchOf(row);
    if (cast.lead) voices.live[pot.lead].hit(fx.lead, time, midi, length, velocity * cast.lead * db(LEVEL.lead));
    if (cast.answer) voices.live[pot.answer].hit(fx.answer, time + human(), midi + pot.lift, length, velocity * cast.answer * db(LEVEL.answer));
    if (cast.answer > .5 && gloom() > .6) voices.live.voices.hit(fx.answer, time, midi + 24, length, velocity * db(LEVEL.answer - 4));
    nextVoice().hit(time, midi, length, velocity, potTone());
  };
  const live = (name, target, time, midi, length, gain) => voices.live[name].hit(target, time, midi, length, gain);
  /* Что добавляет к одной ноте реакция трав */
  const echoReaction = (time, row, len, accent) => {
    const { lead, answer, lift } = POTS[brew.pot], quiet = accent * db(-6);
    if (reacts('sparks')) [7, 9, 14].forEach((up, k) => live('celesta', fx.answer, time + (k + 1) * len / 3, pitchOf(row + up), .6, quiet * .75 ** k));
    if (reacts('choir')) live('voices', fx.chorus, time, near(pitchOf(row) - 38, 50), len * 2.5, quiet * 1.2);
    if (reacts('duet')) live(answer, fx.answer, time + human(), pitchOf(row + 2) + lift, len * 1.6, quiet * 1.5);
    if (reacts('seeds')) [2, 4, 7].forEach((up, k) => live(k % 2 ? lead : 'harp', k % 2 ? fx.lead : fx.answer, time + (k + 1) * len / 4, pitchOf(row + up), len, quiet * (1 - k * .15)));
  };
  const playMelody = (pos, beat, time, len) => {
    const stride = BAR / brew.rate * (reacts('dream') ? 2 : 1);      // лунный сон растягивает мелодию вдвое
    if (pos % stride) return;
    const count = brew.steps.length;
    let i = (pos / stride) % count;
    if (reacts('dance')) {                                          // хоровод каждый такт начинает с другого места и может пойти назад
      if (beat === 0) view.spin = { from: Math.floor(rand(0, count / 3)) * 3, way: pick([1, 1, -1]) };
      i = wrap(view.spin.from + view.spin.way * i, count);
    }
    if (reacts('canon')) {                                          // эхо повторяет мелодию на полтакта позже
      const late = brew.steps[wrap(i - Math.max(1, Math.round(6 / stride)), count)];
      if (late) live(POTS[brew.pot].answer, fx.answer, time + human(), pitchOf(late.row) + POTS[brew.pot].lift, len * stride * 1.3, .6 * db(LEVEL.answer));
    }
    const s = brew.steps[i];
    if (!s) return;
    len *= stride;
    let gap = 1;
    while (gap * stride < 9 && gap < 6 && !brew.steps[(i + gap) % count]) gap++;
    const { meter } = POTS[brew.pot];
    const strong = beat % (BAR / 2) === 0, accent = strong ? .95 : beat % meter === 0 ? .82 : rand(.58, .72);
    /* Вопрос играет один, отвечает другой, каждый второй круг они играют вместе */
    const round = Math.floor(pos / stride / count), answering = i >= count / 2;
    const cast = round % 2 ? { lead: .85, answer: .7 } : answering ? { lead: .4, answer: 1 } : { lead: 1, answer: 0 };
    draw(time, () => { charms[i].swing = 1; });
    let start = time + human();
    /* Украшения: форшлаг перед сильной нотой, мордент на долгой */
    if (s.split === 1 && beat % meter === 0 && Math.random() < .3) {
      const grace = Math.min(.055, len * .3);
      if (gap > 1 && Math.random() < .5) { sing(start, s.row, grace, accent * .7, cast); sing(start + grace, s.row + 1, grace, accent * .6, cast); start += grace * 2; }
      else { sing(start, s.row + pick([1, 1, -1]), grace, accent * .6, cast); start += grace; }
    }
    const split = reacts('swarm') ? 3 : s.split;
    echoReaction(start, s.row, len, accent);
    for (let k = 0; k < split; k++) {
      const long = split > 1 ? len / split * .85 : gap * len * .92 - (start - time);
      sing(start + k * len / split, s.row, Math.max(.05, long), accent * .85 ** k, cast);
    }
  };

  const playBass = (bar, beat, time, len) => {
    const pot = POTS[brew.pot], v = +grooveNow().bass[beat];
    if (v) {
      const root = near(chordTone(bar, 0), 33);
      const midi = v === 6 ? near(chordTone(bar, 4), 36) : v === 7 ? root + 12 : root;
      voices.live[pot.bass].hit(out.bass, time + human(), Math.max(midi, 38), len * 3, v / 10 * db(LEVEL.bass));
      voices.bass.hit(time, midi, len * 2.2, v / 10, { attack: .01, decay: .25, sustain: .5, release: .08, cut: 420, env: 3 });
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
    const coal = coalAt(beat);
    const hat = +g.hat[beat];
    let kick = +g.kick[beat], snap = +g.snap[beat];
    if (brew.coals) { kick = coal === 'k' ? 8 : 0; snap = coal === 's' ? 7 : 0; }
    if (reacts('stomp') && beat % 3 === 0) {                        // тролль топает и рычит вполголоса
      voices.live.drums.hit(fx.kit, time, HIT.taiko, 1.2, (beat % 6 ? .7 : 1) * db(LEVEL.kick), .75);
      voices.live.drums.hit(fx.kit, time + human(), HIT.conga, 1, .5 * db(LEVEL.kick), .6);
    }
    draw(time, () => { stones.forEach((el, i) => el.classList.toggle('is-now', playing && i === beat)); });
    if (bar % 4 === 3 && beat > 8 && !snap && Math.random() < .5) snap = 4;   // сбивка в конце круга
    if (kick) {
      drum(pot.kick, time, kick / 9 * flame.level * db(LEVEL.kick));
    }
    if (beat > 7 && gloom() > .6 && bar % 2) drum(pot.kick, time, (beat - 6) / 12 * db(LEVEL.kick));   // мрачная дробь в конце такта
    if (snap) {
      playBuffer(wallOf(brew.pot), fx.kit, time + human(), { rate: rand(.98, 1.02) * (beat % 2 ? 1.12 : 1), gain: snap / 9 * flame.level * db(LEVEL.snap) });
    }
    if (hat) drum(pot.hat, time, hat / 6 * rand(.8, 1) * flame.level * db(LEVEL.hat));
    if (brew.pot === 'glass' && beat === 0 && bar % 4 === 0) drum(['belltree', 1, .5], time, db(LEVEL.hat));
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

  let prepared = null;
  const prepare = () => prepared ||= (async () => {
    await library;
    voices.live = Object.fromEntries(Object.keys(INSTRUMENTS).map((name) => [name, new Sampler(name)]));
    await Promise.all(crew(POTS[brew.pot]).map((name) => voices.live[name].load()));
    buildAudio();
    Tone.getTransport().scheduleRepeat(onStep, '8t', 0);
    wallOf(brew.pot);
    loaded.then(async () => {                             // остальные подтягиваются по одному и не мешают играть
      for (const v of Object.values(voices.live)) await v.load();
      for (const id of Object.keys(POTS)) { wallOf(id); await roomOf(id); }
    });
  })().catch((e) => { prepared = null; throw e; });
  const start = () => {
    if (!ready) {
      const slow = setTimeout(() => say('Музыканты настраивают инструменты', true), 250);
      ready = (window.Tone ? Tone.start() : library.then(() => Tone.start())).then(prepare).then(() => {
        const all = crew(POTS[brew.pot]).every((name) => voices.live[name].marks);
        say(all ? '' : 'Записи инструментов не загрузились, играют только волны', !all);
        listen();
      }).catch((e) => { ready = null; say('Браузер не включил звук, сдвинь крышку ещё раз', true); throw e; }).finally(() => clearTimeout(slow));
    }
    return ready;
  };
  /* Сторож. Когда на компьютере меняют громкость, наушники или колонки, браузер может остановить звук,
     а сбой в одном узле может заглушить всю цепочку. Сторож слушает выход и поднимает звук сам */
  const guard = { clock: 0, stuck: 0, silent: 0, busy: false, built: -1e6, light: false, from: null };
  const wake = async (restart) => {
    const ctx = Tone.getContext().rawContext;
    if (guard.busy || ctx.state === 'closed') return;
    guard.busy = true;
    const limit = new Promise((next) => { setTimeout(next, 1500); });          // без жеста resume может не ответить
    try {
      if (restart && ctx.state === 'running') await Promise.race([ctx.suspend(), limit]);
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), limit]);
    } catch { /* попробуем снова на следующем круге или по нажатию */ }
    guard.busy = false;
  };
  const rebuild = () => {
    if (performance.now() - guard.built < 20000) return;                       // не чаще раза в 20 секунд
    guard.built = performance.now();
    const old = [...Object.values(fx), ...Object.values(out), ...voices.noise];
    [...voices.melody, voices.bass, ...voices.drone].forEach((v) => { v.hush(Tone.immediate()); v.amp.disconnect(); });
    buildAudio();
    old.forEach((node) => node?.dispose?.());
    out.gate.gain.value = playing ? 1.2 : 0;
  };
  /* Процессор не успевает считать звук: часы звука отстают от настоящих. Тогда убираем самое тяжёлое */
  const lighten = () => {
    guard.light = true;
    fx.stone.disconnect();
    steam.rest();
  };
  const check = () => {
    if (!playing || guard.busy) return;
    const ctx = Tone.getContext().rawContext;
    if (ctx.state !== 'running') { guard.from = null; wake(); return; }
    guard.stuck = ctx.currentTime === guard.clock ? guard.stuck + 1 : 0;
    guard.clock = ctx.currentTime;
    if (guard.stuck >= 2) { guard.stuck = 0; guard.from = null; wake(true); return; }
    const now = performance.now();
    if (!guard.from || document.hidden) guard.from = { now, clock: ctx.currentTime };
    else if (now - guard.from.now > 4000) {
      const share = (ctx.currentTime - guard.from.clock) * 1000 / (now - guard.from.now);
      if (share < .93 && !guard.light) lighten();
      guard.from = null;
    }
    const wave = out.ear.getValue();
    const broken = wave.some((v) => !Number.isFinite(v));
    guard.silent = wave.every((v) => v === 0) ? guard.silent + 1 : 0;
    if (broken || guard.silent >= 6) { guard.silent = 0; rebuild(); }
  };
  const listen = () => {
    const ctx = Tone.getContext().rawContext, back = () => { if (playing) check(); };
    ctx.addEventListener('statechange', back);
    ctx.addEventListener('error', () => { if (playing) wake(true); });
    navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (playing) wake(true); });
    ['pointerdown', 'keydown', 'focus'].forEach((type) => addEventListener(type, back, true));
    document.addEventListener('visibilitychange', back);
    setInterval(check, 500);
  };
  /* Крышка долетает от точки from до своего места: на котле или рядом с ним */
  const landLid = (from, hop) => {
    const lid = $('lid');
    lid.animate([{ transform: from }, ...(hop ? [{ transform: hop }] : []), { transform: getComputedStyle(lid).transform }], { duration: CALM.matches ? 1 : hop ? 520 : 260, easing: 'ease-in-out' });
  };
  /* Крышка на котле = пауза */
  const cover = (on) => {
    const lid = $('lid'), from = getComputedStyle(lid).transform;
    open = !on;
    document.body.classList.toggle('is-open', open);
    if (open) steam.puff(.9);
    if (!lid.held) landLid(from, 'translate(-7em, -6em) rotate(-20deg)');
    $('lid').setAttribute('aria-label', open ? 'Крышка: накрыть котёл, пауза' : 'Крышка: сдвинуть с котла, зелье зазвучит');
    if (told?.thing) explain(told.thing);
  };
  const setPlaying = async (on) => {
    if (on === open) return;
    cover(!on);
    if (on) await start().catch((e) => { cover(true); throw e; });
    if (open !== on || playing === on || !voices.live) return;
    playing = on;
    const now = Tone.now();
    playBuffer(wallOf(brew.pot), out.props, now + (on ? 0 : .45), { rate: on ? 1.3 : .8, gain: db(LEVEL.clank) });
    if (on) Tone.getTransport().start(now + .03);
    else {
      Tone.getTransport().pause(now);
      [...voices.melody, voices.bass, ...voices.drone].forEach((v) => v.hush(now));
      stones.forEach((el) => el.classList.remove('is-now'));
    }
    out.gate.gain.rampTo(on ? 1.2 : 0, on ? .05 : .3);
  };
  const ignite = () => setPlaying(true).catch(() => {});
  const preview = (row) => { if (playing) sing(soon(), row, .2, .6); };
  const plop = () => {
    if (!playing) return;
    const now = soon();
    voices.splash.hit(now, 1, .09);
    [7, 9, 11, 14].forEach((row, i) => sing(now + i * .05, row, .08, .4));
  };

  /* ==========================================================================
     Действия. Каждое меняет зелье и просит перерисовать подписи.
     ========================================================================== */

  /* Подпись слышит экранный диктор, а на поляне она появляется, только если без неё не понять, что делать */
  const say = (text, shown = false) => { if (text) $('message').textContent = text; $('message').classList.toggle('is-shown', shown); };

  const stirIn = (herb) => {
    remember();
    brew.steps = herb.turn(brew.steps, brew);
    if (herb.groove) {
      brew.groove = herb.groove === 'random' ? pick(Object.keys(GROOVES).filter((g) => g !== brew.groove)) : herb.groove;
      brew.coals = null;
    }
    const partners = dissolving.filter((d) => reactionOf(d.herb, herb)).map((d) => d.herb);
    const same = dissolving.findIndex((d) => d.herb === herb);
    if (same >= 0) dissolving.splice(same, 1);
    dissolving.push({ herb, age: 0 });
    say(`${herb.name}. ${herb.card.props.join('. ')}`);
    plop();
    steam.puff(.6);
    spray('', 743, 415, 14, [-210, 210], [-460, -230]);
    partners.forEach((partner) => react(partner, herb));
    refresh();
  };
  /* Две травы встретились в котле: они всплывают, кружатся и сливаются в реакцию */
  let stageFree = 0;                     // когда закончится слияние, которое идёт над котлом
  const react = (first, second) => {
    const reaction = reactionOf(first, second);
    const brewed = { reaction, age: 0, herbs: [first, second] }, same = brews.findIndex((b) => b.reaction === reaction);
    if (same >= 0) brews.splice(same, 1);
    brews.push(brewed);
    say(`${reaction.name}: ${first.name} и ${second.name}. ${reaction.say}`);
    /* Слияния идут по очереди. Если их накопилось много, лишние видны только кружками */
    const clock = performance.now(), wait = Math.max(0, stageFree - clock);
    if (wait < 5000) { stageFree = clock + wait + 2300; setTimeout(() => merge(brewed), wait); }
    steam.puff(1);
    if (!playing) return;
    const now = soon();
    [0, 2, 4, 7, 9, 11, 14].forEach((row, k) => live(k % 2 ? 'harp' : 'celesta', fx.answer, now + .1 + k * .13, pitchOf(row, 1), 1, db(-9)));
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
    if (voices.live) crew(POTS[id]).forEach((name) => voices.live[name].load());
    say({ copper: 'Медь: таверна, лютня и флейта', iron: 'Чугун: мрачная версия, фагот и скрипка', glass: 'Стекло: вальс фей, челеста и окарина' }[id]);
    flash($('pot'), 'is-swapped');
    refresh();
  };
  const setFire = (level) => {
    remember();
    brew.fire = level;
    say(`Огонь: ${FIRES[level].name}, ${paceOf(FIRES[level])}`);
    refresh();
  };
  /* Полено поднимает огонь на ступень, вода из ведра опускает. Дрова не прогорают */
  /* Полено летит из поленницы или из руки. burn: оно упало в огонь */
  const feed = (from) => flyLog(from).then(burn);
  const burn = () => {
    if (voices.live) voices.live.drums.hit(out.props, soon(), HIT.conga, 1, db(LEVEL.thump), .55);
    spray('drop--spark', 743, 690, 10 + brew.fire * 4, [-190, 190], [-420, -160]);
    flash($('fire'), 'is-fed');
    if (brew.fire < HOT) setFire(brew.fire + 1);
  };
  const douse = () => {
    if ($('bucket').classList.contains('is-pouring')) return;
    pour(() => quench(840, 575));
  };
  /* Вода попала в огонь. x и y это край ведра */
  const quench = (x, y) => {
    if (voices.live) { voices.splash.hit(soon(), 1, .12); voices.hiss.hit(soon() + .08, 1, .3); }
    const aside = (743 - x) * 1.6;
    spray('drop--water', x, y, 18, [aside - 100, aside + 100], [-160, 40]);
    if (brew.fire > 0) setFire(brew.fire - 1);
  };
  const setWave = (i, wave) => {
    remember();
    brew.waves[i] = wave;
    say(`${i ? 'Бас' : 'Мелодия'}: ${WAVES[wave].name}`);
    refresh();
  };
  const setRate = (rate) => {
    if (brew.rate === rate) return;
    remember();
    brew.rate = rate;
    say({ 4: 'Крупные ноты, мелодия тянется', 6: 'Ноты через одну', 12: 'Мелкие ноты, мелодия бежит' }[rate]);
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
    say(`${n} ${n === 24 ? 'шага' : 'шагов'}`);
    refresh();
  };
  const setEcho = (echo) => {
    if (brew.echo === echo) return;
    remember();
    brew.echo = echo;
    say(echo ? 'Эха больше' : 'Без эха');
    refresh();
  };
  /* Камень у костра это удар: красный бьёт в барабан, жёлтый стучит ложкой, пустая лунка молчит.
     Камни берут из кучи на заднем плане и туда же возвращают */
  const laySay = { k: 'Камень у костра: барабан', s: 'Камень раскалился добела: ложка' };
  const setStones = (change) => {
    remember();
    const coals = [...Array(BAR).keys()].map(coalAt);
    change(coals);
    brew.coals = coals.join('');
    refresh();
  };
  const layStone = (i, kind = 'k') => { setStones((coals) => { coals[i] = kind; }); say(laySay[kind]); };
  const moveStone = (from, to) => { setStones((coals) => { [coals[from], coals[to]] = [coals[to], coals[from]]; }); say('Камень переложен'); };
  const takeStone = (i, from) => {
    setStones((coals) => { coals[i] = '.'; });
    say('Камень вернулся в кучу, здесь тишина');
    flyStone(from || middle(stones[i]), middle($('heap')), i);
  };
  const FREE = [0, 6, 3, 9, 2, 8, 5, 11, 4, 10, 1, 7];               // куда ложится камень из кучи: сначала на сильные доли
  const addStone = (i = FREE.find((n) => coalAt(n) === '.' && !flying.has(n))) => {
    if (i === undefined) { flash($('heap'), 'is-full', 400); say('У костра уже 12 камней, больше не поместится'); return; }
    if (flying.has(i)) return;
    flying.add(i);
    flyStone(middle($('heap')), middle(stones[i]), i).then(() => { flying.delete(i); layStone(i); });
  };
  const flying = new Set();
  const mute = (id) => {
    const c = channels[id];
    c.muted = !c.muted;
    say(`${c.name}: ${c.muted ? 'молчит' : 'снова звучит'}`);
    applyLevels();
  };
  const stir = (way, keep = true) => {
    if (keep) remember();
    brew.steps = rotate(brew.steps, way);
    [...dissolving, ...brews].forEach((d) => { d.age += .5; });
    steam.puff(.3);
    say(way > 0 ? 'Ложка: мелодия сдвинулась вперёд' : 'Ложка: мелодия сдвинулась назад');
  };
  const pourOut = () => {
    remember();
    brew.steps = freshTune();
    brew.mode = pick({ copper: ['neutral', 'neutral', 'bright', 'dusk'], iron: ['dark', 'dark', 'dusk'], glass: ['bright', 'bright', 'neutral'] }[brew.pot]);
    brew.groove = pick(['steady', 'sparse', 'rolling']);
    brew.coals = null;
    dissolving.length = 0;
    brews.length = 0;
    say('Новая основа: в котле другая мелодия');
    refresh();
  };
  const undo = () => {
    const last = history.pop();
    if (!last) return say('Отменять больше нечего');
    brew = last;
    say('Шаг назад');
    refresh();
  };

  /* ==========================================================================
     Картинка
     ========================================================================== */

  const VERSION = 36;                     // меняется вместе с ?v= в index.html, чтобы браузер не показывал старые рисунки
  const image = (name) => `images/${name}.webp?v=${VERSION}`;
  const make = (tag, className, parent, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (tag === 'button') el.type = 'button';
    if (text !== undefined) el.textContent = text;
    if (parent) parent.append(el);
    return el;
  };
  const picture = (name, parent, className = '') => { const img = make('img', className, parent); img.src = image(name); img.alt = ''; img.draggable = false; return img; };
  const show = (el, name) => { const src = image(name); if (el.getAttribute('src') !== src) el.src = src; };
  /* Живой фон: место и размер в пикселях рисунка 1536×1024.
     lamp мерцает на месте (окно хижины, луна, шляпки грибов), wisp ещё и бродит (огоньки, цвет четвёртым), star мигает звёздочкой,
     haze это дымка, fly летит: [рисунок, x, y, ширина, сдвиг по x, сдвиг по y, секунд на круг, начало круга] */
  const ALIVE = true;                                                    // true включает всё движение на фонах
  const PLACES = {
    copper: {
      haze: ['haze-copper'],
      ray: [[620, -60, 130, 820], [790, -60, 210, 840], [1000, -60, 110, 800]],
      wisp: [[560, 440, 30], [700, 330, 24], [900, 380, 28], [1000, 300, 26], [480, 380, 26], [1040, 440, 24]],
      fly: [['leaf', 1030, 130, 40, -480, 660, 13, 0], ['leaf', 1300, 180, 50, -560, 620, 15, 5], ['leaf', 410, 150, 34, 400, 640, 14, 7], ['leaf', 1420, 370, 44, -620, 430, 13, 10],
        ['swallow', -120, 400, 100, 1700, -90, 25, 0], ['swallow', -90, 420, 70, 1680, -120, 25, 1.3]],
    },
    iron: {
      haze: ['haze-iron-far', 'haze-iron-near'],
      lamp: [[264, 495, 130], [1094, 86, 400], [271, 655, 100], [270, 690, 70], [1080, 690, 220]],
      wisp: [[601, 400, 72], [440, 560, 72], [500, 640, 60], [1104, 520, 72], [1210, 620, 64], [820, 430, 60], [360, 420, 56], [1010, 330, 56], [1330, 700, 64]],
      fly: [['bat', 1540, 385, 74, -1620, -60, 24, 0], ['bat', 1540, 440, 54, -1600, -50, 24, 1.1], ['bat', 1540, 350, 42, -1580, 40, 24, 2], ['bat', -80, 330, 50, 1640, 70, 31, 14]],
    },
    glass: {
      haze: ['haze-glass'],
      lamp: [[75, 690, 330], [1465, 785, 330], [185, 915, 170], [1420, 895, 190]],
      wisp: [[550, 445, 76, '#ffe04d'], [261, 560, 72, '#ffd76a'], [931, 320, 68, '#c9b3ff'], [1024, 440, 68, '#f0a8f5'], [1029, 600, 76, '#6fe3c0'], [720, 400, 60, '#ffd76a'], [330, 330, 64, '#6fe3c0'], [610, 250, 60, '#f0a8f5']],
      star: [[436, 170, 20], [1059, 153, 28], [254, 329, 18], [643, 281, 28], [935, 296, 36], [457, 341, 18], [756, 362, 20], [1128, 371, 36], [423, 521, 36], [1080, 517, 28], [560, 90, 22], [860, 190, 18]],
      fly: [['petal', 330, 60, 19, 330, 670, 12, 0], ['petal-2', 460, 60, 15, 260, 670, 14, 4], ['petal', 210, 180, 19, 380, 590, 13, 8], ['petal-2', 380, 120, 16, 420, 610, 15, 11],
        ['petal', 1210, 70, 19, -330, 660, 13, 2], ['petal-2', 1140, 50, 15, -260, 680, 15, 6], ['petal', 1330, 180, 19, -420, 570, 12, 9], ['petal-2', 1260, 130, 16, -480, 600, 14, 12],
        ['butterfly', 420, 610, 64, 0, 0, 21, 0], ['butterfly', 1040, 500, 50, 0, 0, 23, 8], ['butterfly', 760, 390, 44, 0, 0, 19, 13]],
    },
  };
  const FLAP = { leaf: 'sways', swallow: 'beats', petal: 'sways', 'petal-2': 'sways', bat: 'beats', butterfly: 'flaps' };
  const put = (el, x, y, width) => Object.assign(el.style, { left: `${x / 16}em`, top: `${y / 16}em`, width: `${width / 16}em` });
  /* Фон текущего котла собирается сразу, остальные два тихо следом, чтобы смена была мгновенной */
  /* Пергамент чугуна и стекла грузится заранее, чтобы меню меняло цвет вместе с котлом, а не мигало */
  const sheets = [];
  const loadSheets = () => ['iron', 'glass'].forEach((id) => ['sheet-herbs', 'sheet-pot', 'sheet-pots', 'card-herb', 'card-pot', 'ribbon', 'cell', 'cell-on'].forEach((name) => {
    sheets.push(Object.assign(new Image(), { src: `images/${name}-${id}.svg` }));
  }));
  const showPlace = (id) => {
    const place = document.querySelector(`.place--${id}`);
    if (place.firstElementChild.src) return;
    show(place.firstElementChild, `place-${id}`);
    if (!ALIVE) return;
    const { haze = [], ray = [], lamp = [], wisp = [], star = [], fly = [] } = PLACES[id];
    haze.forEach((name) => make('i', `haze ${name}`, place));
    ray.forEach(([x, y, width, height], i) => {
      const el = make('i', `ray ray--${i}`, place);
      put(el, x, y, width);
      el.style.height = `${height / 16}em`;
    });
    Object.entries({ lamp, wisp, star }).forEach(([kind, list]) => list.forEach(([x, y, size, color], i) => {
      const el = make('i', `${kind} ${kind}--${i % 3}`, place);
      put(el, x - size / 2, y - size / 2, size);
      el.style.height = el.style.width;
      if (color) el.style.setProperty('--glow', color);
      el.style.animationDelay = `${-i * 1.7}s`;
    }));
    fly.forEach(([name, x, y, size, dx, dy, time, start]) => {
      const el = make('i', `fly fly--${name}`, place), img = picture(`fly-${name}`, el);
      img.className = `is-${FLAP[name]}`;
      put(el, x, y, size);
      el.style.animationDelay = `${start}s`;
      Object.entries({ '--dx': `${dx / 16}em`, '--dy': `${dy / 16}em`, '--beat': `${time}s` }).forEach((v) => el.style.setProperty(...v));
    });
  };
  addEventListener('load', () => setTimeout(() => { show($('water'), 'water'); Object.keys(POTS).forEach(showPlace); loadSheets(); }, 600));
  const flash = (el, name, ms = 520) => {
    el.classList.remove(name);
    void el.getBoundingClientRect();
    el.classList.add(name);
    clearTimeout(el.flashTimer);
    el.flashTimer = setTimeout(() => el.classList.remove(name), ms);
  };

  const flames = FIRES.map((_, i) => ['fire__logs', 'fire__flame'].map((part) => picture(`fire-${i}`, $('fire'), part)));
  const stones = Array.from({ length: BAR }, (_, i) => {
    const el = make('button', 'stone', $('stones'));
    el.style.setProperty('--i', i);
    el.dataset.step = i;
    make('i', 'stone__art', el);
    return el;
  });

  const middle = (el) => { const { left, top, width, height } = el.getBoundingClientRect(); return { x: left + width / 2, y: top + height / 2 }; };
  const STONE_ART = (i) => `stone-${[3, 2, 1][i % 3]}`;
  /* Точка макета 1440×900 в координатах окна */
  const onScreen = (x, y) => {
    const { left, top, width, height } = $('scene').getBoundingClientRect();
    return { x: left + x / 1440 * width, y: top + y / 900 * height };
  };
  const drops = [];
  const spray = (kind, x, y, count, [left, right], [up, down]) => {
    if (CALM.matches) return;
    for (let i = 0; i < count; i++) {
      const el = svg('circle', { class: `drop ${kind}`, r: rand(3, 8), cx: x, cy: y }, $('drops'));
      drops.push({ el, x: x + rand(-40, 40), y, vx: rand(left, right), vy: rand(up, down), left: rand(.5, .9) });
    }
  };
  const ghostOf = (name, className = 'ghost') => picture(name, document.body, className);
  const arc = (ghost, a, b, lift, turns, sizes, duration) => {
    const at = (x, y, k) => `translate(${x}px, ${y}px) rotate(${turns[k]}deg) scale(${sizes[k]})`;
    return ghost.animate([
      { transform: at(a.x, a.y, 0), easing: 'cubic-bezier(.2, .6, .5, 1)' },
      { transform: at((a.x + b.x) / 2, Math.min(a.y, b.y) - lift, 1), easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: at(b.x, b.y, 2) },
    ], { duration: CALM.matches ? 1 : duration, fill: 'forwards' }).finished.catch(() => {}).then(() => ghost.remove());
  };
  const fly = (herb, from) => {
    const button = document.querySelector(`[data-id="${herb.id}"]`);
    const a = from || middle(button);
    button.classList.add('is-held');
    return arc(ghostOf(`herb-${herb.id}`), a, onScreen(rand(690, 790), 420), 90, [0, -100, -200], [.8, 1, .4], 480)
      .then(() => button.classList.remove('is-held'));
  };
  const flyLog = (from) => (from
    ? arc(ghostOf('log', 'ghost ghost--log'), from, onScreen(743, 735), 20, [-12, 30, 80], [1, 1, .75], 260)
    : arc(ghostOf('log', 'ghost ghost--log'), onScreen(500, 470), onScreen(743, 735), 60, [0, 110, 200], [.8, 1, .75], 520));
  const flyStone = (a, b, i) => arc(ghostOf(STONE_ART(i), 'ghost ghost--stone'), a, b, 70, [0, 160, 360], [1, 1.1, 1], 420);
  /* Ведро поднимается к огню, наклоняется и возвращается на место */
  const pour = (splash) => {
    const bucket = $('bucket');
    bucket.classList.add('is-pouring');
    const tilted = 'translate(-4.5em, -5.5em) rotate(-48deg)';
    setTimeout(splash, CALM.matches ? 0 : 330);
    bucket.animate([
      { transform: 'none' }, { transform: 'translate(-3em, -6em) rotate(-8deg)', offset: .25 },
      { transform: tilted, offset: .42 }, { transform: tilted, offset: .65 }, { transform: 'none' },
    ], { duration: CALM.matches ? 1 : 900, easing: 'ease-in-out' }).finished.catch(() => {}).then(() => bucket.classList.remove('is-pouring'));
  };

  /* ---------- Плашки: верёвка с колокольчиками показывает, что станет с мелодией ---------- */

  const BEFORE = '0 2 1 . 4 3 . 5';
  const BELL = 'M-7 11C-4.5 8.500-5 5-4.500 3-3.800-1 3.800-1 4.500 3 5 5 4.500 8.500 7 11Z', FANG = 'M-4.500 0h9C5 7 2 12-3 16-1.500 10-4.500 6-4.500 0Z', CRYSTAL = 'M0 0 5 6 0 17-5 6Z';
  const CHARMS = {
    bell: { drop: 0, draw: (g) => { svg('path', { class: 'charm', d: BELL }, g); svg('ellipse', { cx: 0, cy: 14, rx: 2, ry: 1 }, g); } },
    fang: { drop: -1, draw: (g) => svg('path', { class: 'charm', d: FANG }, g) },
    crystal: { drop: -2, draw: (g) => { svg('path', { class: 'charm', d: CRYSTAL }, g); svg('path', { d: 'M-5 6H5' }, g); } },
  };
  const CHARM_OF = { copper: CHARMS.bell, iron: CHARMS.fang, glass: CHARMS.crystal };
  const drawRope = (art, x, y, row, kind, charm = CHARMS.bell) => {
    const g = svg('g', { class: kind, transform: `translate(${x} ${y})` }, art);
    svg('path', { class: 'rope', d: 'M2 5Q136 19 270 5' }, g);
    row.split(' ').forEach((word, i) => {
      const at = 22 + i * 32.5, t = (at - 2) / 268, sag = 5 + 28 * t * (1 - t);
      if (word === '_') return;
      if (word === '.') { svg('circle', { cx: at, cy: sag, r: 2.4 }, g); return; }
      const low = 66.6 - parseInt(word, 10) * 5.4;
      const place = svg('g', { class: word.endsWith('!') ? 'is-changed' : '', transform: `translate(${at} ${low})` }, g);
      svg('path', { d: `M0 ${sag - low}V0` }, place);
      charm.draw(svg('g', { transform: `translate(0 ${charm.drop})` }, place));
      if (word.endsWith(')')) svg('path', { class: 'is-changed', d: 'M12 1q4 5 0 10M18-3q7 9 0 18M24-7q10 13 0 26' }, place);
    });
  };
  const HERB_ART = (art, { row }) => {
    svg('path', { class: 'card__dash', d: 'M38 186h84M196 186h84' }, art);
    drawRope(art, 24, 64, BEFORE, 'is-before');
    drawRope(art, 24, 212, row, '');
  };
  /* Внизу плашки травы: с кем она вступает в реакцию */
  const addFriends = (el, id) => {
    make('p', 'card__with', el, 'Сочетается с');
    const list = make('ul', 'card__friends', el);
    for (const { pair, name } of REACTIONS.filter((x) => x.pair.includes(id))) {
      const friend = HERBS.find((h) => h.id === pair.find((x) => x !== id));
      const li = make('li', '', list);
      picture(`herb-${friend.id}`, li);
      const text = make('p', '', li, friend.name);
      make('small', '', text, name);
    }
  };
  const POT_ART = (art, { row }, id) => {
    drawRope(art, 26, 188, row, '', CHARM_OF[id]);
  };

  /* Плашка появляется над меню при наведении, фокусе с клавиатуры или долгом касании */
  let shown = null, waiting = null;
  const hideCard = () => {
    clearTimeout(waiting);
    if (!shown) return;
    shown.card.remove();
    shown.cell.classList.remove('is-shown');
    shown = null;
  };
  const showCard = (cell, host, { name, pic, card, className, height, draw: art, id }) => {
    hideCard();
    const el = make('div', `card ${className}`, host);
    el.setAttribute('role', 'tooltip');
    art(svg('svg', { class: 'card__art', viewBox: `0 0 324 ${height}`, 'aria-hidden': 'true' }, el), card, id);
    make('h3', 'title', el, name);
    picture(pic, el, 'card__pic');
    const props = make('ul', 'card__props', el);
    card.props.forEach((text) => make('li', '', props, text));
    make('p', 'card__note', el, card.note);
    if (art === HERB_ART) addFriends(el, id);
    cell.classList.add('is-shown');
    shown = { card: el, cell };
  };
  const withCard = (cell, host, info) => {
    const open = () => showCard(cell, host, info);
    cell.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !e.buttons) { clearTimeout(waiting); waiting = setTimeout(open, 90); } });
    cell.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideCard(); });
    cell.addEventListener('focus', () => { if (cell.matches(':focus-visible')) open(); });
    cell.addEventListener('blur', hideCard);
    cell.addEventListener('contextmenu', (e) => e.preventDefault());
    cell.addEventListener('pointerdown', (e) => {
      cell.peeked = false;
      if (e.pointerType !== 'mouse') waiting = setTimeout(() => { cell.peeked = true; open(); }, 350);
    });
    ['pointerup', 'pointercancel'].forEach((n) => cell.addEventListener(n, (e) => { if (e.pointerType !== 'mouse') hideCard(); }));
  };

  /* ---------- Верёвка с оберегами над котлом: секвенсор мелодии. Короче нитка, выше нота ---------- */

  const ROPE = { left: 72, width: 496, top: 104, low: 286 };       // координаты внутри рисунка верёвки 640×330
  const placeX = (i) => ROPE.left + (i + .5) * ROPE.width / brew.steps.length;
  const ropeY = (x) => { const t = clamp((x - ROPE.left) / ROPE.width, 0, 1); return 62 + 56 * t * (1 - t); };
  const rowY = (row) => ROPE.low - row * (ROPE.low - ROPE.top) / (ROWS - 1);
  const charms = Array.from({ length: Math.max(...LENGTHS) }, () => {
    return { row: null, y: 0, swing: 0, changed: 0 };
  });
  brew.steps.forEach((note, i) => { if (note) Object.assign(charms[i], { row: note.row, y: rowY(note.row) }); });
  const cursor = { at: -1 };
  /* Обереги рисуются на холсте: двадцать четыре качающиеся нитки в SVG браузер перерисовывал бы слишком долго.
     Формы те же, что на плашках: контур, точка под колокольчиком, грань кристалла */
  const CHARM_INK = {
    copper: { shape: new Path2D(BELL), dot: true, drop: 0 },
    iron: { shape: new Path2D(FANG), drop: -1 },
    glass: { shape: new Path2D(CRYSTAL), line: new Path2D('M-5 6H5'), drop: -2 },
  };
  const board = $('charms'), pen = board.getContext('2d');
  let hung = '';
  const drawCharms = (t, dt) => {
    const k = 1 - Math.exp(-dt * 11), heat = playing && !CALM.matches ? .8 + fire.glow * 5 : 0, count = brew.steps.length;
    let moving = heat > 0;
    charms.forEach((c, i) => {
      const note = i < count ? brew.steps[i] : null, row = note ? note.row : null;
      if (row !== c.row) {
        if (c.row === null) c.y = ropeY(placeX(i));                   // новый оберег опускается с верёвки
        if (row !== null) c.changed = 1.6;
        c.row = row;
      }
      c.changed = Math.max(0, c.changed - dt);
      c.swing *= Math.exp(-dt * 2.6);
      if (note) c.y += (rowY(row) - c.y) * k;
      if (c.changed || c.swing > .01 || (note && Math.abs(rowY(row) - c.y) > .1)) moving = true;
    });
    const w = Math.round(board.offsetWidth * Math.min(2, devicePixelRatio)), look = [w, count, cursor.at, brew.pot, brew.steps.map((n) => (n ? n.split : 0))].join();
    if (!moving && look === hung) return;                             // всё висит спокойно, перерисовывать нечего
    hung = moving ? '' : look;
    if (board.width !== w) { board.width = w; board.height = Math.round(w * 330 / 640); }
    const scale = w / 640, art = CHARM_INK[brew.pot], css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--ink'), seal = css.getPropertyValue('--seal'), metal = css.getPropertyValue('--charm');
    const size = count > 12 ? 1.35 : 2;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, board.width, board.height);
    pen.lineCap = pen.lineJoin = 'round';
    for (let i = 0; i < count; i++) {
      const c = charms[i], note = brew.steps[i], x = placeX(i), top = ropeY(x), hot = c.changed > 0 || c.swing > .5;
      pen.setTransform(scale, 0, 0, scale, x * scale, top * scale);
      pen.fillStyle = hot || i === cursor.at ? seal : ink;
      pen.beginPath(); pen.arc(0, 0, i === cursor.at ? 8 : note ? 4 : 5, 0, 7); pen.fill();
      if (!note) continue;
      pen.rotate((c.swing * Math.sin(t * 13) * 11 + Math.sin(t * 1.7 + i * 1.3) * heat) * Math.PI / 180);
      pen.strokeStyle = hot ? seal : ink;
      pen.lineWidth = 1.75;
      pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(0, c.y - top); pen.stroke();
      for (let n = 0; n < note.split; n++) {
        const zoom = size * .8 ** n;
        pen.save();
        pen.translate(0, c.y - top + n * 11 * size); pen.scale(zoom, zoom); pen.translate(0, art.drop);
        pen.lineWidth = 1.25;
        pen.fillStyle = hot ? seal : metal;
        pen.fill(art.shape); pen.stroke(art.shape);
        if (art.line) pen.stroke(art.line);
        if (art.dot) { pen.fillStyle = hot ? seal : ink; pen.beginPath(); pen.ellipse(0, 14, 2, 1, 0, 0, 7); pen.fill(); }
        pen.restore();
      }
    }
  };

  /* ---------- Кадр ---------- */

  /* Кружки растворяющихся трав: янтарная дуга показывает, сколько осталось */
  const RING = 2 * Math.PI * 30;
  const badges = new Map();
  /* Подсказка у кружка: у травы название, у реакции ещё и травы, из которых она получилась */
  const tip = $('tip');
  let told = null;
  const hideTip = () => { clearTimeout(told?.timer); told = null; tip.classList.remove('is-shown'); };
  const showTip = (badge, { herbs, name }) => {
    hideTip();
    tip.replaceChildren();
    make('b', '', tip, name || herbs[0].name);
    if (name) {
      const recipe = make('p', '', tip);
      herbs.forEach((h, i) => {
        if (i) make('i', '', recipe, '+');
        const herb = make('span', '', recipe);
        picture(`herb-${h.id}`, herb);
        herb.append(h.name);
      });
    }
    told = { badge };
    const { left, right, bottom } = badge.getBoundingClientRect();
    placeTip((left + right) / 2, bottom + 6);
  };
  const placeTip = (x, y) => {
    tip.classList.add('is-shown');
    const half = tip.offsetWidth / 2;
    tip.style.left = `${clamp(x, half + 8, innerWidth - half - 8)}px`;
    tip.style.top = `${Math.min(y, innerHeight - tip.offsetHeight - 8)}px`;
  };
  const makeBadge = (effect) => {
    const { herbs, color } = effect;
    const badge = make('div', herbs.length > 1 ? 'badge badge--pair' : 'badge');
    if (color) badge.style.setProperty('--amber', color);
    const ring = svg('svg', { viewBox: '0 0 72 72' }, badge);
    svg('circle', { class: 'badge__edge', cx: 36, cy: 36, r: 30 }, ring);
    svg('circle', { cx: 36, cy: 36, r: 30 }, ring);
    badge.left = svg('circle', { class: 'badge__left', cx: 36, cy: 36, r: 30, transform: 'rotate(-90 36 36)', 'stroke-dasharray': RING }, ring);
    herbs.forEach((h) => picture(`herb-${h.id}`, badge));
    badge.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showTip(badge, effect); });
    badge.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
    badge.addEventListener('click', () => {                 // на телефоне подсказка открывается касанием и сама уходит
      showTip(badge, effect);
      told.timer = setTimeout(hideTip, 3000);
    });
    return badge;
  };
  const drawDissolving = () => {
    /* Видно всё, что ещё действует. Пара, которая вступила в реакцию, лежит в одном кружке */
    const paired = new Set(brews.flatMap((b) => b.herbs));
    const list = [
      ...dissolving.filter((d) => !paired.has(d.herb)).map((d) => ({ key: d.herb.id, herbs: [d.herb], age: d.age })),
      ...brews.map((b) => ({ key: b.reaction.id, herbs: b.herbs, age: b.age, color: b.reaction.color, name: b.reaction.name })),
    ];
    const keys = list.map((d) => d.key), box = $('dissolving');
    if (keys.length !== badges.size || keys.some((key) => !badges.has(key))) {
      for (const [key, badge] of badges) if (!keys.includes(key)) { if (told?.badge === badge) hideTip(); badge.remove(); badges.delete(key); }
      list.forEach((d) => { if (!badges.has(d.key)) { badges.set(d.key, makeBadge(d)); box.append(badges.get(d.key)); } });
      box.classList.toggle('is-full', list.length > 4);
      markFriends();
    }
    list.forEach((d) => badges.get(d.key).left.setAttribute('stroke-dashoffset', RING * clamp(d.age / DISSOLVE, 0, 1)));
    const root = document.documentElement, last = brews[brews.length - 1];
    if (root.dataset.reaction !== (last ? last.reaction.id : '')) {
      root.dataset.reaction = last ? last.reaction.id : '';
      if (last) root.style.setProperty('--react', last.reaction.color);
    }
  };
  /* Пока трава растворяется, в меню подсвечены те, с кем она вступит в реакцию */
  const markFriends = () => {
    const inside = dissolving.map((d) => d.herb);
    for (const h of HERBS) document.querySelector(`[data-id="${h.id}"]`).classList.toggle('is-friend', !inside.includes(h) && inside.some((x) => reactionOf(x, h)));
  };
  /* Травы всплывают из котла, кружатся друг вокруг друга всё быстрее и сливаются во вспышке */
  const merge = ({ reaction, herbs }) => {
    $('reaction').classList.remove('is-shown');
    const center = onScreen(743, 300), start = onScreen(743, 410), em = $('scene').offsetWidth / 90;
    const flights = CALM.matches ? [] : herbs.map((herb, k) => {
      const ghost = ghostOf(`herb-${herb.id}`, 'ghost ghost--merge');
      const frames = Array.from({ length: 33 }, (_, n) => {
        const t = n / 32, angle = k * Math.PI + t ** 1.7 * Math.PI * 5, far = 7.5 * em * Math.sin(Math.PI * Math.min(1, t * .62 + .38)) * (t < .2 ? t / .2 : 1);
        const x = center.x + Math.cos(angle) * far, y = mix(start.y, center.y, easeOut(Math.min(1, t * 2.2))) + Math.sin(angle) * far * .38;
        return { transform: `translate(${x}px, ${y}px) rotate(${Math.sin(angle) * 25}deg) scale(${mix(.5, .95, Math.min(1, t * 3)) * (.86 + .14 * Math.sin(angle)) * (t > .9 ? 1 - (t - .9) * 5 : 1)})`, zIndex: Math.sin(angle) > 0 ? 9 : 8 };
      });
      return ghost.animate(frames, { duration: 1300, fill: 'forwards' }).finished.catch(() => {}).then(() => ghost.remove());
    });
    Promise.all(flights).then(() => {
      const scroll = $('reaction');
      $('burst').style.setProperty('--react', reaction.color);
      flash($('burst'), 'is-lit', 900);
      spray('drop--react', 743, 300, 26, [-330, 330], [-420, 120]);
      scroll.replaceChildren();
      picture(`herb-${herbs[0].id}`, scroll);
      const text = make('p', '', scroll);
      make('b', '', text, reaction.name);
      make('span', '', text, reaction.say);
      picture(`herb-${herbs[1].id}`, scroll);
      flash(scroll, 'is-shown', 4200);
    });
  };



  /* ---------- Пар ----------
     Объёмный шум поднимается от зелья, закручивается сам в себя и тает. Свет падает сверху слева,
     поэтому у клубов есть светлая и теневая сторона, и белый пар виден на светлом лесу */

  /* Шум считается один раз, при запуске, и ложится в плитку 256×256: четыре независимых облака в четырёх каналах */
  const TILE = `
    precision highp float;
    vec3 hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float noise(vec2 p, float size, float seed) {
      vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
      vec4 c;
      for (int k = 0; k < 4; k++) {
        vec2 o = vec2(k == 1 || k == 3, k > 1);
        float v = dot(hash(vec3(mod(i + o, size), seed)).xy * 2. - 1., f - o);
        if (k == 0) c.x = v; else if (k == 1) c.y = v; else if (k == 2) c.z = v; else c.w = v;
      }
      return mix(mix(c.x, c.y, u.x), mix(c.z, c.w, u.x), u.y);
    }
    float cloud(vec2 p, float seed) {
      float sum = 0., k = .62, size = 8.;
      for (int i = 0; i < 4; i++) { sum += noise(p * size, size, seed + float(i)) * k; size *= 2.; k *= .5; }
      return .5 + sum * .8;
    }
    void main() { vec2 p = gl_FragCoord.xy / 256.; gl_FragColor = vec4(cloud(p, 3.), cloud(p, 13.), cloud(p, 23.), cloud(p, 33.)); }`;
  const STEAM = `
    precision highp float;
    uniform sampler2D tile;
    uniform vec2 size;
    uniform float rise, time, dense, lid, puff, glow;
    uniform vec3 tint;
    /* два облака плывут друг сквозь друга, поэтому клубы меняют форму */
    vec2 clouds(vec2 p, float t) {
      vec4 a = texture2D(tile, p / 8. + vec2(t, -t * .6)), b = texture2D(tile, p / 8. + vec2(.37 - t, .61 + t * .5));
      return ((a.xy + b.zw) - 1.) * .9;
    }
    float body(vec2 p, vec2 curl) { return clouds(p * 1.15 + curl * 1.7, time * .011).x; }
    void main() {
      vec2 p = (gl_FragCoord.xy / size * vec2(45., 31.) - vec2(22.5, 2.72)) / 7.9;
      gl_FragColor = vec4(0);
      /* у самого зелья пар не заходит на передний край котла */
      float rim = sqrt(max(0., 1. - p.x * p.x * .98)) * .13;
      float base = smoothstep(-rim - .02, -rim + .19, p.y) * mix(smoothstep(1.05, .85, abs(p.x)), 1., smoothstep(-.02, .28, p.y));
      float h = max(p.y, 0.), fade = smoothstep(2.95 + puff * .3, .35, h);
      if (base * fade <= 0. || abs(p.x) > 1.7 + h * .5) return;
      /* столб гуляет тем сильнее, чем выше */
      p.x += (clouds(vec2(h * .55 - rise * .35, 3.1), time * .012).y * 1.1 + sin(time * .37 + h * .9) * .1) * smoothstep(0., 2.6, h);
      vec2 q = vec2(p.x * 1.25, p.y * .8 - rise);
      /* завитки отстают от столба, поэтому клубы сворачиваются, а не едут вверх картинкой */
      vec2 curl = clouds(q * .9 + vec2(0., rise * .34), time * .013);
      float width = mix(.82, 1.12, lid) + h * .2 - .16 * exp(-h * 2.) + puff * .12;
      float column = exp(-pow(abs(p.x + curl.x * (.35 + h * .5)) / width, 2.4) * 1.5);
      column *= mix(1., smoothstep(.45, 1., abs(p.x) + h * .16), lid);
      float edge = mix(.02, -.27, column * fade) + h * .045 - puff * .06, soft = edge + .42 + h * .05;
      float d = smoothstep(edge, soft, body(q, curl) + .06) * column * fade;
      float shade = smoothstep(edge, soft, body(q + vec2(-.125, .104), curl) + .06) * column * fade;
      float lit = clamp(.62 + (d - shade) * 1.35, 0., 1.);
      vec3 color = mix(vec3(.50, .57, .55), vec3(1., .995, .965), lit);
      color = mix(color, tint, mix(.34 * exp(-h * 2.6), .62 * exp(-h * .8), glow));
      float a = (1. - exp(-d * dense * 2.7)) * base * .9;
      gl_FragColor = vec4(color * a, a);
    }`;
  const steam = (() => {
    const canvas = $('steam'), gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return { draw() {}, puff() {}, rest() {} };
    const build = (source) => {
      const program = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, 'attribute vec2 at; void main() { gl_Position = vec4(at, 0, 1); }'], [gl.FRAGMENT_SHADER, source]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader);
      }
      gl.bindAttribLocation(program, 0, 'at');
      gl.linkProgram(program); gl.useProgram(program);
      return program;
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
    build(TILE);
    gl.viewport(0, 0, 256, 256); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const program = build(STEAM);
    const u = Object.fromEntries(['size', 'rise', 'time', 'dense', 'lid', 'puff', 'glow', 'tint'].map((name) => [name, gl.getUniformLocation(program, name)]));
    const now = { rise: 0, time: 20, dense: .3, lid: 1, puff: 0, heat: 0, tint: [1, 1, 1], glow: 0, sharp: 1, width: 0 };
    addEventListener('resize', () => { now.width = 0; });
    let still = '';
    return {
      rest() { now.sharp = .5; pace.every = 65; },
      puff(force) { now.puff = Math.min(1, now.puff + force); },
      draw(dt) {
        const k = 1 - Math.exp(-dt * 1.5);
        now.heat += (FIRES[brew.fire].heat - now.heat) * k;                    // огонь сильнее: пар гуще и быстрее
        now.lid += ((open ? 0 : 1) - now.lid) * k;
        now.dense += ((open ? .5 + now.heat * .75 : .3 + now.heat * .4) - now.dense) * k;
        now.puff *= Math.exp(-dt * .9);
        now.rise += dt * (.34 + now.heat * .5 + now.puff * .5);
        now.time += dt * (1 + now.heat);
        /* пока идёт реакция, пар светится её цветом */
        const last = brews[brews.length - 1], color = last ? last.light ||= [1, 3, 5].map((i) => parseInt(last.reaction.color.slice(i, i + 2), 16) / 255) : POTS[brew.pot].steam;
        now.glow += ((last ? 1 : 0) - now.glow) * k;
        now.tint = now.tint.map((v, i) => v + (color[i] - v) * k);
        /* пар мягкий, поэтому половины точек экрана хватает, а на медленном устройстве четверти */
        if (pace.lag > 24 && now.sharp > .5) { now.sharp -= .25; pace.lag = 16; } else if (pace.lag > 24) { pace.every = 65; document.body.classList.add('is-tired'); }
        now.width ||= canvas.offsetWidth;
        const w = Math.round(Math.min(400, now.width * .5) * now.sharp), h = Math.round(w * 31 / 45);
        if (CALM.matches) {                                                     // без движения: один спокойный кадр
          const state = [w, open, brew.pot, brew.fire].join();
          if (state === still) return;
          still = state;
          Object.assign(now, { lid: open ? 0 : 1, dense: open ? .6 : .3, puff: 0, tint: POTS[brew.pot].steam, glow: 0 });
        }
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        gl.uniform2f(u.size, w, h);
        gl.uniform3fv(u.tint, now.tint);
        for (const name of ['rise', 'time', 'dense', 'lid', 'puff', 'glow']) gl.uniform1f(u[name], now[name]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  })();

  let before = performance.now();
  const pace = { rope: 0, steam: 0, badges: 0, every: 30, lag: 16 };
  const frame = (now) => {
    const gap = now - before, dt = Math.min(.05, gap / 1000);
    before = now;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.left -= dt;
      d.el.setAttribute('cx', d.x); d.el.setAttribute('cy', d.y);
      if (d.left < 0) { d.el.remove(); drops.splice(i, 1); }
    }
    if (!CALM.matches) $('pot').style.transform = playing && brew.fire === HOT ? `translate(${rand(-.06, .06)}em, ${rand(-.06, .06)}em)` : '';
    /* Верёвка и пар рисуются по очереди, каждый тридцать раз в секунду. Кружкам хватает пяти */
    pace.lag += (Math.min(100, gap) - pace.lag) * .03;
    if (now - pace.badges > 200) { pace.badges = now; drawDissolving(); if (reader.on) readCharm(); }
    if (now - pace.rope > 30) { drawCharms(now / 1000, Math.min(.1, (now - pace.rope) / 1000)); pace.rope = now; }
    else if (now - pace.steam > pace.every) { steam.draw(Math.min(.1, (now - pace.steam) / 1000)); pace.steam = now; }
    requestAnimationFrame(frame);
  };

  /* То, что меняется только от действий */
  const refresh = () => {
    applyTimbre();
    if (told?.thing) explain(told.thing);                              // предмет сменил состояние, подсказка тоже
    document.documentElement.dataset.pot = brew.pot;
    showPlace(brew.pot);
    show($('pot').firstElementChild, `pot-${brew.pot}`);
    show($('pot').lastElementChild, `boil-${brew.pot}`);
    show($('lid').firstElementChild, `lid-${brew.pot}`);
    flames.forEach((parts, i) => parts.forEach((el) => el.classList.toggle('is-lit', i === brew.fire)));
    $('fire').setAttribute('aria-label', `Костёр: ${FIRES[brew.fire].name}`);
    for (const li of $('pot-list').children) {
      const picked = li.dataset.pot === brew.pot;
      li.classList.toggle('is-picked', picked);
      li.firstElementChild.setAttribute('aria-pressed', picked);
    }
    stones.forEach((el, i) => {
      const coal = coalAt(i);
      el.classList.toggle('stone--k', coal === 'k');
      el.classList.toggle('stone--s', coal === 's');
      el.setAttribute('aria-label', `Шаг ${i + 1}: ${{ '.': 'пустая лунка', k: 'барабан', s: 'ложка' }[coal]}`);
    });
  };

  /* ==========================================================================
     Управление
     ========================================================================== */

  /* Что угодно можно взять и перетащить: за указателем летит рисунок, drop решает, куда он упал */
  const draggable = (el, { art, className = 'ghost', can = () => true, lift = () => {}, over = () => {}, drop }) => {
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button || !can()) return;
      el.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, ghost: null };
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
        drag.ghost = ghostOf(art(), className);
        el.classList.add('is-held');
        lift();
      }
      if (!drag.ghost) return;
      drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(-12deg)`;
      over({ x: e.clientX, y: e.clientY });
    });
    const release = (e) => {
      if (!drag) return;
      const { ghost } = drag;
      drag = null;
      if (!ghost) return;
      ghost.remove();
      el.classList.remove('is-held');
      el.dragged = true;
      setTimeout(() => { el.dragged = false; }, 0);
      drop({ x: e.clientX, y: e.clientY }, e.type === 'pointerup');
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  };

  /* Крышку тянут рукой. Чуть сдвинулась с котла, и зелье звучит, вернулась на котёл, и пауза */
  const lid = $('lid');
  const REST = { x: -16.22, y: 16.97, turn: -65.2, size: .984 }, OFF = 4.5;       // где лежит снятая крышка и насколько её надо сдвинуть, в em сцены
  let pull = null;
  lid.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    lid.setPointerCapture(e.pointerId);
    pull = { x: e.clientX, y: e.clientY, base: open ? REST : { x: 0, y: 0 }, at: null };
  });
  lid.addEventListener('pointermove', (e) => {
    if (!pull) return;
    const em = parseFloat(getComputedStyle(lid).fontSize), dx = (e.clientX - pull.x) / em, dy = (e.clientY - pull.y) / em;
    if (!pull.at && Math.hypot(dx, dy) < .4) return;
    lid.held = true;
    lid.classList.add('is-held');
    pull.at = { x: pull.base.x + dx, y: pull.base.y + dy };
    pull.far = Math.hypot(pull.at.x, pull.at.y);
    const away = clamp((pull.far - OFF) / 19, 0, 1);
    lid.style.transform = `translate(${pull.at.x}em, ${pull.at.y}em) rotate(${REST.turn * away}deg) scale(${1 - (1 - REST.size) * away})`;
    /* Пальцу браузер разрешает включить звук, только когда он отпущен */
    if (pull.far > OFF && !open && (e.pointerType === 'mouse' || ready)) ignite();
  });
  const letLid = () => {
    if (!pull) return;
    const { at, far } = pull;
    pull = null;
    if (!at) return;
    const from = getComputedStyle(lid).transform;
    setPlaying(far > OFF).catch(() => {});
    lid.held = false;
    lid.classList.remove('is-held');
    lid.style.transform = '';
    landLid(from);
    lid.dragged = true;
    setTimeout(() => { lid.dragged = false; }, 0);
  };
  lid.addEventListener('pointerup', letLid);
  lid.addEventListener('pointercancel', letLid);
  lid.addEventListener('click', (e) => {
    if (lid.dragged) return;
    if (e.detail === 0) { setPlaying(!open).catch(() => {}); return; }   // detail 0 = нажали с клавиатуры
    flash(lid, 'is-nudged', 450);
    if (!open) say('Потяни крышку в сторону', true);
  });

  /* Камни: взять из кучи, положить в лунку у костра, переложить или унести прочь */
  const placeNear = ({ x, y }, fits = () => true) => {
    const reach = stones[0].offsetWidth * 1.7;
    const far = stones.map((el) => { const m = middle(el); return fits(+el.dataset.step) ? Math.hypot(m.x - x, m.y - y) : Infinity; });
    const i = far.indexOf(Math.min(...far));
    return far[i] < reach ? i : -1;
  };
  const isFree = (i) => coalAt(i) === '.' && !flying.has(i);
  const aim = (point, fits) => { const i = point ? placeNear(point, fits) : -1; stones.forEach((el, k) => el.classList.toggle('is-target', k === i)); };
  const heap = $('heap');
  draggable(heap, {
    art: () => STONE_ART(1), className: 'ghost ghost--stone', over: (point) => aim(point, isFree),
    drop: (point, done) => {
      aim(null);
      const i = placeNear(point, isFree);
      if (done && i >= 0) layStone(i); else flyStone(point, middle(heap), 1);
    },
  });
  heap.addEventListener('click', () => { if (!heap.dragged) addStone(); });
  stones.forEach((el, i) => {
    draggable(el, {
      art: () => STONE_ART(i), className: 'ghost ghost--stone', can: () => coalAt(i) !== '.', over: aim,
      drop: (point, done) => {
        aim(null);
        const to = placeNear(point);
        if (!done || to === i) return;
        if (to >= 0) moveStone(i, to); else takeStone(i, point);
      },
    });
    el.addEventListener('click', () => {
      if (el.dragged) return;
      const kind = coalAt(i);
      if (kind === '.') addStone(i); else if (kind === 'k') layStone(i, 's'); else takeStone(i);
    });
    el.addEventListener('keydown', (e) => { if (e.code === 'Delete' && coalAt(i) !== '.') takeStone(i); });
  });

  /* Точка окна в координатах макета 1440×900 */
  const onStage = ({ x, y }) => {
    const { left, top, width, height } = $('scene').getBoundingClientRect();
    return { x: (x - left) / width * 1440, y: (y - top) / height * 900 };
  };
  /* Рука над костром: пламя вспыхивает ярче и показывает, что сюда можно бросать и лить */
  const overFire = (point, top) => {
    const { x, y } = point ? onStage(point) : { x: 0, y: 0 }, on = Math.abs(x - 743) < 170 && y > top && y < 860;
    $('fire').classList.toggle('is-target', on);
    return on;
  };

  const logs = $('logs');
  draggable(logs, {
    art: () => 'log', className: 'ghost ghost--log', over: (point) => overFire(point, 520),
    drop: (point, done) => {
      const hit = done && overFire(point, 520);
      overFire(null);
      if (hit) feed(point);
      else arc(ghostOf('log', 'ghost ghost--log'), point, onScreen(400, 470), 50, [-12, -6, 0], [1, 1, .8], 320);
    },
  });
  logs.addEventListener('click', () => { if (!logs.dragged) feed(); });

  /* Ведро берут за ручку: в руке она поднята и ведро качается, на земле опущена.
     Над костром ведро само наклоняется и выливает воду, на место возвращается, когда его отпустят */
  const bucket = $('bucket'), HANDLE = { x: 997.6, y: 487.2 };        // где на поляне верх поднятой ручки
  let carry = null;
  const swing = (to) => { bucket.style.transform = `translate(${to.x}px, ${to.y}px) rotate(${to.turn}deg)`; };
  bucket.addEventListener('pointerdown', (e) => {
    if (e.button || bucket.classList.contains('is-pouring') || bucket.classList.contains('is-held')) return;
    bucket.setPointerCapture(e.pointerId);
    carry = { x: e.clientX, y: e.clientY, last: e.clientX, turn: 0, up: false, tilted: 0, slip: 1 };
  });
  bucket.addEventListener('pointermove', (e) => {
    if (!carry) return;
    if (!carry.up) {
      if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) <= 8) return;
      carry.up = true;
      bucket.classList.add('is-held');
      if (voices.live) voices.live.drums.hit(out.props, soon(), HIT.rim, 1, db(LEVEL.thump - 8), .7);
    }
    const point = { x: e.clientX, y: e.clientY }, home = onScreen(HANDLE.x, HANDLE.y);
    carry.turn += (clamp((e.clientX - carry.last) * -1.4, -22, 22) - carry.turn) * .25;
    carry.last = e.clientX;
    carry.point = point;
    const side = onStage(point).x < 690 ? 1 : -1;
    if (overFire(point, 330)) {
      if (!carry.tilted) { carry.tilted = side; carry.wait = setTimeout(spill, 260); }
    } else { carry.tilted = 0; clearTimeout(carry.wait); }
    /* ведро взяли не за ручку: оно не прыгает к руке, а перевисает на ручку, пока рука проходит первые 160 пикселей */
    carry.slip = Math.min(carry.slip, Math.max(0, 1 - Math.hypot(point.x - carry.x, point.y - carry.y) / 160));
    swing({ x: point.x - home.x + (home.x - carry.x) * carry.slip, y: point.y - home.y + (home.y - carry.y) * carry.slip, turn: carry.tilted ? carry.tilted * 62 : carry.turn });
  });
  const spill = () => {
    if (!carry?.tilted) return;
    const { x, y } = onStage(carry.point);
    quench(x - carry.tilted * 50, y + 135);                      // край наклонённого ведра
  };
  const putDown = () => {
    if (!carry) return;
    const { up, wait } = carry;
    carry = null;
    clearTimeout(wait);
    overFire(null);
    if (!up) return;
    bucket.dragged = true;
    setTimeout(() => { bucket.dragged = false; }, 0);
    const from = getComputedStyle(bucket).transform;
    bucket.style.transform = '';
    bucket.animate([{ transform: from }, { transform: 'translateY(-1.6em)', offset: .8 }, { transform: 'none' }], { duration: CALM.matches ? 1 : 420, easing: 'ease-in-out' })
      .finished.catch(() => {}).then(() => {
        bucket.classList.remove('is-held');
        if (voices.live) voices.live.drums.hit(out.props, soon(), HIT.rim, 1, db(LEVEL.thump - 4), .55);
      });
  };
  bucket.addEventListener('pointerup', putDown);
  bucket.addEventListener('pointercancel', putDown);
  bucket.addEventListener('click', () => { if (!bucket.dragged && !bucket.classList.contains('is-held')) douse(); });

  /* Подсказки у предметов на поляне: что предмет делает со звуком и как им пользоваться.
     side: с какой стороны от предмета висит плашка, at: над какой его частью (0 слева, 1 справа), by: у чего висит, если не у него самого */
  const fireNow = () => `Сейчас ${FIRES[brew.fire].name}, ${paceOf(FIRES[brew.fire])}`;
  const laid = () => [...Array(BAR).keys()].filter((i) => coalAt(i) !== '.').length;
  const PIT = {
    k: ['Барабан', 'Красный камень бьёт в барабан', 'Клик сменит его на ложку. Тяни, чтобы переложить или убрать'],
    s: ['Ложка', 'Жёлтый камень стучит ложкой по котлу', 'Клик вернёт его в кучу. Тяни, чтобы переложить'],
    '.': ['Пустая лунка', 'Здесь барабан и ложка молчат', 'Клик положит сюда камень из кучи'],
  };
  const POT_NAMES = { copper: 'Медный котёл', iron: 'Чугунный котёл', glass: 'Стеклянный котёл' };
  const aboutPot = () => [POT_NAMES[brew.pot], POTS[brew.pot].card.props[0], 'Брось траву, и мелодия изменится', ...(open ? ['Помешай зелье, и ноты сдвинутся'] : [])];
  const aboutFire = () => ['Костёр', 'Сильнее огонь, быстрее мелодия', fireNow(), brew.fire === HOT ? 'Зелье кипит и само меняет ноты' : brew.fire ? 'Дрова разжигают его, вода тушит' : 'Подбрось полено, чтобы разгорелся'];
  const explained = [
    /* котёл и зелье в нём это один предмет: плашка висит на боку котла */
    ...[$('pot'), $('liquid')].map((el) => ({ el, by: $('pot'), side: 'inside', at: .5, lines: aboutPot })),
    { el: $('fire'), side: 'top', at: .5, lines: aboutFire },
    { el: lid, get side() { return open ? 'top' : 'bottom'; }, at: .5, lines: () => ['Крышка', ...(open ? ['Котёл открыт, зелье звучит', 'Накрой котёл, и наступит тишина'] : ['Котёл накрыт, зелье молчит', 'Сдвинь её в сторону, и мелодия зазвучит'])] },
    { el: logs, side: 'top', at: .5, lines: () => ['Дрова', brew.fire < HOT ? 'Больше огня, быстрее мелодия' : 'Сильнее огонь уже не станет', fireNow(), 'Перетащи полено в костёр или кликни'] },
    { el: bucket, side: 'top', at: .4, lines: () => ['Ведро с водой', brew.fire > 0 ? 'Меньше огня, медленнее мелодия' : 'Слабее огонь уже не станет', fireNow(), 'Вылей на костёр или кликни'] },
    { el: heap, side: 'bottom', at: .78, lines: () => ['Куча камней', 'Камни у костра задают ритм', `У костра ${laid()} из ${BAR}`, laid() < BAR ? 'Перетащи камень к костру или кликни' : 'Лунок больше нет, сначала убери камень'] },
    ...stones.map((el, i) => ({ el, side: 'top', at: .5, lines: () => { const [name, sound, how] = PIT[coalAt(i)]; return [name, sound, `Доля ${i + 1} из ${BAR}`, how]; } })),
  ];
  const explain = (thing) => {
    hideTip();
    tip.replaceChildren();
    const lines = thing.lines();
    lines.forEach((line, k) => make(k ? 'p' : 'b', k === lines.length - 1 ? 'tip__how' : '', tip, line));
    told = { thing };
    const { left, top, width, height, bottom } = (thing.by || thing.el).getBoundingClientRect(), half = tip.offsetWidth / 2;
    const x = clamp(left + width * thing.at, half + 8, innerWidth - half - 8);
    /* камни лежат дугой: плашка встаёт над самым высоким из тех, что под ней */
    const row = stones.includes(thing.el) ? stones.map((s) => s.getBoundingClientRect()).filter((s) => s.right > x - half && s.left < x + half).map((s) => s.top) : [top];
    placeTip(x, { top: Math.max(8, Math.min(...row) - tip.offsetHeight - 8), bottom: bottom + 8, inside: top + height * .3 }[thing.side]);
  };
  let soonTip = null;
  const hush = () => { clearTimeout(soonTip); if (told?.thing) hideTip(); };
  explained.forEach((thing) => {
    const { el } = thing;
    const later = (wait, then = () => {}) => { clearTimeout(soonTip); soonTip = setTimeout(() => { if (!el.classList.contains('is-held')) { then(); explain(thing); } }, wait); };
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !e.buttons) later(120); });
    el.addEventListener('pointerleave', hush);
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) explain(thing); });
    el.addEventListener('blur', () => { if (told?.thing === thing) hush(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {             // на телефоне подсказка открывается долгим касанием
      el.peeked = false;
      if (e.pointerType !== 'mouse') later(350, () => { el.peeked = true; });
    });
    el.addEventListener('pointermove', () => { if (el.classList.contains('is-held')) hush(); });
    ['pointerup', 'pointercancel'].forEach((n) => el.addEventListener(n, (e) => {
      if (e.pointerType !== 'mouse') hush();
      else if (n === 'pointerup' && el.dragged && el.matches(':hover')) later(500);
    }));
    /* касание, которое открыло подсказку, предмет не трогает */
    el.addEventListener('click', (e) => { if (el.peeked) { el.peeked = false; e.stopImmediatePropagation(); } }, true);
  });

  /* Меню котлов: клик в любом месте раскрывает и сворачивает его, клик по другому котлу меняет котёл */
  const unfold = (on) => { hideCard(); $('pots').classList.toggle('is-wide', on); };
  $('pots').addEventListener('click', () => unfold(!$('pots').classList.contains('is-wide')));
  for (const [id, { name, card }] of Object.entries(POTS)) {
    const li = make('li', '', $('pot-list'));
    li.dataset.pot = id;
    const cell = make('button', 'cell', li);
    picture(`pot-${id}`, cell);
    make('span', '', cell, name);
    const seal = svg('svg', { class: 'seal', viewBox: '0 0 28 28', 'aria-hidden': 'true' }, cell);
    svg('path', { d: 'M14 1.500c3-.5 4 1.500 6.500 2.500s4.500 2 5 5-.5 4 0 6.500-1 5-3.500 6.500-3.500 4-6.500 4.500-4.500-1-7.500-1.500-4.500-2.500-5.500-5.500-1-4-.5-7 1-5 3.500-7 5-3.500 8.500-4Z' }, seal);
    svg('path', { d: 'm8.500 14 4 4 7-8' }, seal);
    withCard(cell, $('pots'), { name, card, id, pic: `pot-${id}`, className: `card--pot card--${id}`, height: 420, draw: POT_ART });
    cell.addEventListener('click', (e) => {
      if (!cell.peeked && brew.pot === id) return;                    // клик по выбранному котлу раскрывает и сворачивает меню
      e.stopPropagation();
      if (!cell.peeked) setPot(id);
    });
  }

  /* Траву можно нажать или перетащить в котёл */
  HERBS.forEach((herb, k) => {
    const cell = make('button', 'cell', make('li', '', $('herb-list')));
    picture(`herb-${herb.id}`, cell);
    cell.dataset.id = herb.id;
    cell.setAttribute('aria-label', `${herb.name}. ${herb.card.props.join('. ')}`);
    withCard(cell, $('herbs'), { name: herb.name, card: herb.card, pic: `herb-${herb.id}`, className: `card--herb card--${Math.floor(k / 3)}`, height: 532, id: herb.id, draw: HERB_ART });
    draggable(cell, {
      art: () => `herb-${herb.id}`, lift: hideCard,
      drop: (point, done) => {
        const menu = $('herbs').getBoundingClientRect();
        const outside = point.x < menu.left || point.x > menu.right || point.y < menu.top || point.y > menu.bottom;
        if (done && outside) toss(herb, point);
      },
    });
    cell.addEventListener('click', () => { if (!cell.dragged && !cell.peeked) { hideCard(); toss(herb); } });
  });

  /* Верёвка: тянуть оберег меняет ноту, клик снимает его, клик по пустому месту вешает новый */
  const rope = $('rope');
  const placeAt = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(rope.getScreenCTM().inverse());
    return {
      i: clamp(Math.floor((p.x - ROPE.left) / ROPE.width * brew.steps.length), 0, brew.steps.length - 1),
      row: clamp(Math.round((ROPE.low + 14 - p.y) / (ROPE.low - ROPE.top) * (ROWS - 1)), 0, ROWS - 1),
      y: p.y,
    };
  };
  /* Подсказка у оберега: какая это нота и что с ней делать. У пустого узелка: почему здесь тихо */
  let grab = null;
  const NOTE_NAMES = ['до', 'до-диез', 'ре', 'ми-бемоль', 'ми', 'фа', 'фа-диез', 'соль', 'соль-диез', 'ля', 'си-бемоль', 'си'];
  const CHARM_NAMES = { copper: 'Колокольчик', iron: 'Клык', glass: 'Кристалл' };
  const reader = { x: 0, y: 0, on: false, text: '' };
  const readCharm = () => {
    const at = reader.on && placeAt({ clientX: reader.x, clientY: reader.y }), i = at && (grab ? grab.i : at.i);
    const step = at && brew.steps[i], x = at && placeX(i), end = step ? charms[i].y + 14 : at && ropeY(x);
    const close = at && (grab || (step ? at.y > end - 26 && at.y < end + 22 : Math.abs(at.y - end) < 14));
    if (!close) {
      if (told?.charm) hideTip();
      reader.text = '';
      return;
    }
    const lines = step ? [
      CHARM_NAMES[brew.pot],
      `Нота мелодии: ${NOTE_NAMES[wrap(pitchOf(step.row), 12)]}${step.split > 1 ? `, звучит ${step.split} ${step.split < 5 ? 'раза' : 'раз'} подряд` : ''}`,
      'Чем короче нитка, тем выше звук',
      'Тяни вверх или вниз, чтобы сменить ноту. Клик снимет оберег',
    ] : ['Пустой узелок', 'Здесь пауза, мелодия молчит', 'Клик под верёвкой повесит оберег'];
    const text = lines.join() + i;
    if (text !== reader.text || !told?.charm) {
      hideTip();
      tip.replaceChildren();
      lines.forEach((line, k) => make(k ? 'p' : 'b', k === lines.length - 1 ? 'tip__how' : '', tip, line));
      reader.text = text;
      told = { charm: true };
    }
    // плашка висит сразу под оберегом, но не закрывает соседние, которые длиннее
    const m = rope.getScreenCTM(), half = tip.offsetWidth / 2;
    const mid = clamp(m.a * x + m.e, half + 8, innerWidth - half - 8);
    const under = brew.steps.map((s, k) => (s && Math.abs(m.a * placeX(k) + m.e - mid) < half + 8 ? charms[k].y + 14 : 0));
    placeTip(mid, m.d * (Math.max(end, ...under) + 9) + m.f);
  };
  rope.addEventListener('pointerleave', () => { if (!grab) { reader.on = false; readCharm(); } });
  const hang = (i, row) => {
    const old = brew.steps[i];
    if (old && old.row === row) return;
    brew.steps[i] = note(row, old ? old.split : 1);
    preview(row);
  };
  rope.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    rope.setPointerCapture(e.pointerId);
    cursor.at = -1;
    const { i, row, y } = placeAt(e);
    remember();
    grab = { i, y, was: brew.steps[i], moved: false };
    if (!grab.was) hang(i, row);
  });
  rope.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || grab) { Object.assign(reader, { x: e.clientX, y: e.clientY, on: true }); readCharm(); }
    if (!grab || grab.i >= brew.steps.length) return;
    const { row, y } = placeAt(e);
    if (!grab.moved && Math.abs(y - grab.y) < 7) return;
    if (!grab.moved) { grab.moved = true; grab.shift = brew.steps[grab.i] ? brew.steps[grab.i].row - row : 0; }
    hang(grab.i, clamp(row + grab.shift, 0, ROWS - 1));
  });
  rope.addEventListener('pointerup', (e) => {
    if (grab && grab.was && !grab.moved) { brew.steps[grab.i] = null; say('Оберег снят, здесь пауза'); }
    else if (grab) say('Нота изменилась');
    grab = null;
    if (e.pointerType !== 'mouse') reader.on = false;
    readCharm();
  });
  rope.addEventListener('pointercancel', () => { grab = null; reader.on = false; readCharm(); });
  rope.addEventListener('blur', () => { cursor.at = -1; });
  rope.addEventListener('keydown', (e) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.code], lift = { ArrowUp: 1, ArrowDown: -1 }[e.code];
    if (!way && !lift && e.code !== 'Delete') return;
    e.preventDefault();
    if (cursor.at < 0) { cursor.at = 0; return; }
    if (way) { cursor.at = wrap(cursor.at + way, brew.steps.length); return; }
    remember();
    const old = brew.steps[cursor.at];
    if (lift) hang(cursor.at, clamp(old ? old.row + lift : 7, 0, ROWS - 1)); else brew.steps[cursor.at] = null;
  });

  /* Зелье можно мешать по кругу: каждые 45° сдвигают мелодию на шаг */
  let twirl = null;
  const liquid = $('liquid');
  const angleAt = (e) => {
    const { left, top, width, height } = liquid.getBoundingClientRect();
    return Math.atan2((e.clientY - top - height / 2) * width / height, e.clientX - left - width / 2);
  };
  liquid.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    liquid.setPointerCapture(e.pointerId);
    twirl = { angle: angleAt(e), sum: 0, turned: false, x: e.clientX, y: e.clientY };
  });
  liquid.addEventListener('pointermove', (e) => {
    if (!twirl) return;
    if (Math.hypot(e.clientX - twirl.x, e.clientY - twirl.y) > 8) liquid.classList.add('is-held');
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
  const letGo = () => { twirl = null; liquid.classList.remove('is-held'); };
  liquid.addEventListener('pointerup', letGo);
  liquid.addEventListener('pointercancel', letGo);

  /* Клавиатура. Коды клавиш не зависят от раскладки, русская тоже подходит */
  const after = (list, value) => list[(list.indexOf(value) + 1) % list.length];
  const KEYS = {
    KeyF: () => feed(), KeyB: douse, KeyV: () => setPot(after(Object.keys(POTS), brew.pot)),
    KeyR: tossHandful, KeyN: pourOut, Backspace: undo,
    KeyG: () => setRate(after(RATES, brew.rate)), KeyT: () => setLength(after(LENGTHS, brew.steps.length)), KeyH: () => setEcho((brew.echo + 1) % ECHOES.length),
    KeyY: () => setWave(0, after(WAVE_ORDER, brew.waves[0])), KeyU: () => setWave(1, after(WAVE_ORDER, brew.waves[1])),
    Digit1: () => mute('melody'), Digit2: () => mute('bass'), Digit3: () => mute('drums'),
    Escape: () => unfold(false),
  };
  HERBS.forEach((h) => { KEYS[`Key${h.key}`] = () => toss(h); });

  const pointing = (on) => document.documentElement.classList.toggle('is-pointing', on);
  addEventListener('pointerdown', () => pointing(true), true);
  addEventListener('keydown', (e) => { if (e.code === 'Tab') pointing(false); }, true);

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); undo(); }
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); stir(e.shiftKey ? -1 : 1); return; }
    if (e.repeat) return;
    if (e.code === 'Enter' && !e.target.closest('button')) { setPlaying(!open).catch(() => {}); return; }
    if (KEYS[e.code]) { e.preventDefault(); KEYS[e.code](); }
  });
  /* Пробел на кнопке мешает зелье, а не нажимает её второй раз */
  addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });

  cover(true);
  prepare().catch(() => {});
  refresh();
  requestAnimationFrame(frame);
})();
