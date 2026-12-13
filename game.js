/* =========================================================
   Пуфик и его друзья 3D — игровая логика
   three.js r128 (локальный UMD-билд) + OrbitControls
   ========================================================= */
'use strict';

// ---------- Мелкие утилиты ----------
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
function normAngle(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
function dampAngle(cur, target, lambda, dt) { return cur + normAngle(target - cur) * (1 - Math.exp(-lambda * dt)); }
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const $ = sel => document.querySelector(sel);

// ---------- Константы мира ----------
const SAVE_KEY = 'tamagotchi3d_v1';
const DAY_LENGTH = 3600; // секунд игровых суток (60 минут реального времени)
const BED = { x: 3.4, z: -3.6 };
// Поза «лёжа на боку» (rotation.z = π/2): тело смещается на 0.9 по -x, голова — на 1.95.
// Верх матраса y = 0.62, радиус тела лёжа ≈ 0.8 → y = 1.40: тело мягко лежит на матрасе.
// x = BED.x + 1.2 → голова (x - 1.95 = 2.65) приходит точно на подушку (BED.x - 0.75).
const BED_LIE = { x: BED.x + 1.2, y: 1.4, z: BED.z };
const BALL_HOME = { x: -3.2, y: 0.28, z: 3.2 };
const DOOR_X = 2.2;                       // дверь на задней стене
const DOOR_WAIT = { x: 2.2, z: -5.2 };    // где Пуфик ждёт у двери
const DOOR_STEP = { x: 2.2, z: -5.8 };    // шаг в дверной проём

const STATS_DEF = [
  { key: 'hunger',    icon: '🍗', label: 'Сытость',    color: '#ff9f43' },
  { key: 'thirst',    icon: '💧', label: 'Жажда',      color: '#54a0ff' },
  { key: 'mood',      icon: '😊', label: 'Настроение', color: '#feca57' },
  { key: 'energy',    icon: '⚡', label: 'Энергия',    color: '#a3e635' },
  { key: 'intellect', icon: '🧠', label: 'Интеллект',  color: '#c084fc' },
  { key: 'clean',     icon: '🫧', label: 'Чистота',    color: '#7dd3fc' },
  { key: 'health',    icon: '❤️', label: 'Здоровье',  color: '#fb7185' },
];

const TRICKS = [
  { id: 'flip',  name: 'Сальто', emoji: '🤸', level: 2, desc: 'Переворот через себя' },
  { id: 'dance', name: 'Танец',  emoji: '💃', level: 3, desc: 'Танцует под музыку' },
];

// Магазин: аксессуары (цены в монетках 🪙).
// slot — слот экипировки: в каждом слоте можно надеть только один предмет.
const WORN_SLOTS = ['hat', 'glasses', 'beard', 'armor', 'weapon'];
const ACCESSORIES = [
  // 🎩 Головные уборы и причёски — крепятся к P.head (взаимоисключающие)
  { id: 'hat',     name: 'Цилиндр',          emoji: '🎩', price: 30, slot: 'hat' },
  { id: 'bow',     name: 'Бантик',           emoji: '🎀', price: 20, slot: 'hat' },
  { id: 'crown',   name: 'Корона',           emoji: '👑', price: 60, slot: 'hat' },
  { id: 'helm',    name: 'Рыцарский шлем',   emoji: '🪖', price: 55, slot: 'hat' },
  { id: 'santa',   name: 'Новогодний колпак', emoji: '🎅', price: 35, slot: 'hat' },
  { id: 'mohawk',  name: 'Ирокез',           emoji: '💇', price: 25, slot: 'hat' },
  { id: 'curls',   name: 'Кудрявая шевелюра', emoji: '🦱', price: 30, slot: 'hat' },
  // 🕶️ Очки — крепятся к P.head в районе глаз (взаимоисключающие)
  { id: 'glasses', name: 'Тёмные очки',      emoji: '🕶️', price: 25, slot: 'glasses' },
  { id: 'scholar', name: 'Очки учёного',     emoji: '🤓', price: 25, slot: 'glasses' },
  { id: 'visor',   name: 'Кибер-визор',      emoji: '🥽', price: 45, slot: 'glasses' },
  // 🧔 Борода и усы — крепятся к P.head у мордочки (взаимоисключающие)
  { id: 'stache',  name: 'Пышные усы',       emoji: '🥸', price: 20, slot: 'beard' },
  { id: 'sage',    name: 'Борода мудреца',   emoji: '🧔', price: 35, slot: 'beard' },
  { id: 'pirate',  name: 'Пиратская бородка', emoji: '🏴‍☠️', price: 30, slot: 'beard' },
  // 🛡️ Доспехи — крепятся к P.inner поверх тела (взаимоисключающие)
  { id: 'cuirass', name: 'Рыцарская кираса', emoji: '🛡️', price: 75, slot: 'armor' },
  { id: 'belt',    name: 'Пояс мастера',     emoji: '🥋', price: 40, slot: 'armor' },
  { id: 'cape',    name: 'Плащ героя',       emoji: '🦸', price: 50, slot: 'armor' },
  // ⚔️ Оружие — в правой лапке P.armR (взаимоисключающее)
  { id: 'sword',   name: 'Рыцарский меч',    emoji: '🗡️', price: 65, slot: 'weapon' },
  { id: 'spear',   name: 'Длинное копьё',    emoji: '🔱', price: 70, slot: 'weapon' },
  { id: 'staff',   name: 'Волшебный посох',  emoji: '🪄', price: 80, slot: 'weapon' },
];
// Вкладки магазина: слоты + окрас шерсти
const SHOP_TABS = [
  { id: 'hat',     label: '🎩 Голова' },
  { id: 'glasses', label: '🕶️ Очки' },
  { id: 'beard',   label: '🧔 Борода и усы' },
  { id: 'armor',   label: '🛡️ Доспехи' },
  { id: 'weapon',  label: '⚔️ Оружие' },
  { id: 'fur',     label: '🎨 Окрас' },
  { id: 'chars',   label: '🐾 Персонажи' },
  { id: 'food',    label: '🧺 Продукты' },
];
// Персонажи: Пуфик — первый и бесплатный, Зайка Попрыгайка — за 5000 🪙, Звёздик — за 3500 🪙, Дружок — за 2000 🪙, Пчёлка Жужа — за 4000 🪙
const CHARACTERS = [
  { id: 'pufik', name: 'Кот Пуфик',          emoji: '🐱', price: 0,    defName: 'Пуфик' },
  { id: 'buba',  name: 'Зайка Попрыгайка',   emoji: '🐰', price: 5000, defName: 'Попрыгайка' },
  { id: 'dns',   name: 'Пришелец Звёздик',   emoji: '👽', price: 3500, defName: 'Звёздик' },
  { id: 'dog',   name: 'Пёсик Дружок',       emoji: '🐶', price: 2000, defName: 'Дружок' },
  { id: 'bee',   name: 'Пчёлка Жужа',        emoji: '🐝', price: 4000, defName: 'Жужа' },
];
// Окрасы шерсти: мятный — бесплатно, остальные за монетки
const FUR_COLORS = [
  { id: 'mint',    name: 'Мятная',   css: '#9be8d8', color: 0x9be8d8, price: 0 },
  { id: 'rose',    name: 'Розовая',  css: '#f7b8d0', color: 0xf7b8d0, price: 15 },
  { id: 'sky',     name: 'Голубая',  css: '#a8d4f0', color: 0xa8d4f0, price: 15 },
  { id: 'lemon',   name: 'Лимонная', css: '#f5e6a0', color: 0xf5e6a0, price: 15 },
  { id: 'lav',     name: 'Лаванда',  css: '#cdb4f0', color: 0xcdb4f0, price: 15 },
  { id: 'caramel', name: 'Карамель', css: '#dba878', color: 0xdba878, price: 15 },
];

const PARK_BONUS = [
  { msg: '🍓 Ягодка! Сытость +10', hunger: 10 },
  { msg: '🥕 Морковка! Сытость +8, Настроение +4', hunger: 8, mood: 4 },
  { msg: '🪙 Монетка! +10 🪙', coins: 10 },
  { msg: '👛 Кошелёк с находками! +25 🪙', coins: 25 },
  { msg: '🌸 Красивый цветок! Настроение +8', mood: 8 },
  { msg: '✨ Блестящий камушек! Настроение +6', mood: 6 },
  { msg: '🍄 Странный гриб… лучше не трогать! Настроение +2', mood: 2 },
];

// ---------- Звук: всё генерируется через Web Audio API ----------
const AudioSys = {
  ctx: null,
  enabled: true,
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  tone(o) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.15;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.end && o.end !== o.freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.end), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  },
  click()    { this.tone({ freq: 700, end: 950, dur: 0.06, type: 'triangle', vol: 0.08 }); },
  pop()      { this.tone({ freq: 480, end: 900, dur: 0.07, type: 'triangle', vol: 0.12 }); },
  eat()      { this.tone({ freq: 220, end: 120, dur: 0.08, type: 'square', vol: 0.09 });
               this.tone({ freq: 180, end: 90, dur: 0.08, type: 'square', vol: 0.09, delay: 0.11 }); },
  drink()    { this.tone({ freq: 320, end: 170, dur: 0.09, type: 'sine', vol: 0.12 }); },
  buzz()     { this.tone({ freq: 150, end: 128, dur: 0.32, type: 'sawtooth', vol: 0.022 });
               this.tone({ freq: 205, end: 185, dur: 0.26, type: 'triangle', vol: 0.018, delay: 0.07 }); },
  happy()    { [523, 659, 784].forEach((f, i) => this.tone({ freq: f, dur: 0.12, type: 'triangle', vol: 0.1, delay: i * 0.09 })); },
  sad()      { this.tone({ freq: 380, end: 280, dur: 0.2, type: 'sine', vol: 0.1 });
               this.tone({ freq: 280, end: 180, dur: 0.25, type: 'sine', vol: 0.1, delay: 0.2 }); },
  err()      { this.tone({ freq: 120, dur: 0.22, type: 'sawtooth', vol: 0.08 }); },
  sparkle()  { for (let i = 0; i < 3; i++) this.tone({ freq: rand(1300, 2100), dur: 0.09, type: 'sine', vol: 0.06, delay: i * 0.06 }); },
  boing()    { this.tone({ freq: 150, end: 420, dur: 0.22, type: 'sine', vol: 0.14 }); },
  levelup()  { [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.16, type: 'triangle', vol: 0.12, delay: i * 0.12 })); },
  sleepTune(){ [392, 330, 262].forEach((f, i) => this.tone({ freq: f, dur: 0.5, type: 'sine', vol: 0.08, delay: i * 0.5 })); },
  music()    { [523, 659, 784, 1047, 784, 659, 880, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.1, delay: i * 0.22 })); },
  door()     { this.tone({ freq: 130, end: 70, dur: 0.3, type: 'sawtooth', vol: 0.045 });
               this.tone({ freq: 95, end: 55, dur: 0.35, type: 'triangle', vol: 0.06, delay: 0.08 }); },
  coin()     { this.tone({ freq: 988, dur: 0.07, type: 'square', vol: 0.05 });
               this.tone({ freq: 1319, dur: 0.12, type: 'square', vol: 0.05, delay: 0.07 }); },
};
// ---------- Состояние игры ----------
const state = {
  name: 'Пуфик',
  stats: { hunger: 80, thirst: 75, mood: 90, energy: 85, intellect: 20, clean: 85, health: 100 },
  xp: 0,
  ageMs: 0,
  worldTime: 0.32, // игровые сутки: 0 — полночь
  sleeping: false,
  created: Date.now(),
  lastSave: Date.now(),
  sound: true,
  coins: 0,        // кошелёк: монетки 🪙
  owned: [],       // купленные товары ('hat', 'fur_rose', …)
  worn: { hat: null, glasses: null, beard: null, armor: null, weapon: null }, // надето по слотам: id предмета или null
  fur: 'mint',     // текущий окрас шерсти
  sick: false,     // болезнь: появляется при критическом падении показателей
  kidsAge: 'baby', // возрастная группа развивающего центра: 'baby' (малышам) | 'school' (школьникам)
  fishHunger: 80,  // сытость рыбок в аквариуме (0–100): 100 — сыты, 0 — голодны
  ownedChars: ['pufik'], // купленные персонажи: 'pufik' (с самого начала), 'buba' Зайка Попрыгайка за 5000 🪙, 'dns' Звёздик за 3500 🪙, 'dog' за 2000 🪙, 'bee' Пчёлка Жужа за 4000 🪙
  activeChar: 'pufik',   // текущий персонаж, которого показываем в комнате
  readStories: [],       // читалка: id рассказов, которые дочитаны до конца (см. stories.js)
  readHistory: [],       // «🏛️ История»: id исторических уроков, изученных до конца (см. history.js)
  unlockedAch: [],       // достижения: id открытых (см. ACHIEVEMENTS)
  achSeen: [],           // достижения, которые игрок уже смотрел в окне «Достижения» (для счётчика-бейджа)
  // счётчики прогресса для достижений: сколько всего сделано за игру
  counters: { fishCaught: 0, rareCatch: 0, mathSolved: 0, geoBestStreak: 0, shopBuys: 0, cleanCount: 0, feedFishCount: 0, petCount: 0, englishSolved: 0, gardenHarvests: 0, treeGrown: 0, dishesCooked: 0, honeyCollected: 0, histSolved: 0 },
  // 🌱 сад и огород: три лунки в грядке и одно плодовое дерево в клумбе
  garden: [
    { crop: null, stage: 0, watered: false, progress: 0 },
    { crop: null, stage: 0, watered: false, progress: 0 },
    { crop: null, stage: 0, watered: false, progress: 0 },
  ],
  tree: { type: null, stage: 0, watered: false, progress: 0 },
  // 🧺 кладовая: продукты для кухни — { id продукта: количество } (каталог PANTRY_ITEMS).
  // Продукты туда попадают автоматически: урожай огорода, плоды дерева и улов рыбалки.
  pantry: {},
  // 📋 дела на день: { date: 'YYYY-MM-DD', tasks: [{ id, progress, done }], bonusClaimed, seen }
  // Три случайных задания на календарный день (по одному из категорий учёба/ хозяйство/ игры).
  daily: null,
  // 🍯 пасека на солнечной поляне в парке: прогресс мёда (0–100), политые ли цветы
  // (пчёлки тогда работают в 2 раза быстрее) и сколько мёда собрано всего за игру.
  apiary: { honeyProgress: 30, flowersWatered: false, totalCollected: 0 },
};

// ---------- Сад и огород: каталоги культур и деревьев ----------
// две интерактивные зоны в парке: деревянный огород с тремя лунками и
// круглая клумба для одного плодового дерева (клик мышкой в 3D)
const GARDEN_POS = { x: -6.0, z: -4.0 };   // деревянный огород (грядка с лунками)
const TREEBED_POS = { x: 5.5, z: 4.2 };    // солнечная лужайка (клумба с деревом)
const APIARY_POS = { x: -5.5, z: 4.8 };    // 🍯 пасека: ульи, медоносные цветы и пчёлы
const GARDEN_CLEARING = { x: 0, z: 1.5 };  // полянка в парке, куда питомец подходит за садом

// 6 культур для грядки: цена семян, время роста (сек.), награда и эффект после сбора
const GARDEN_CROPS = [
  { id: 'carrot',     emoji: '🥕', name: 'Морковка',      price: 0,  grow: 90,  coins: 8,  xp: 8,  effects: { hunger: 20 } },
  { id: 'strawberry', emoji: '🍓', name: 'Клубничка',     price: 5,  grow: 110, coins: 12, xp: 9,  effects: { hunger: 15, mood: 8 } },
  { id: 'tomato',     emoji: '🍅', name: 'Помидорка',     price: 8,  grow: 130, coins: 15, xp: 10, effects: { hunger: 22, health: 5 } },
  { id: 'sunflower',  emoji: '🌻', name: 'Подсолнух',     price: 10, grow: 140, coins: 18, xp: 10, effects: { mood: 15 } },
  { id: 'watermelon', emoji: '🍉', name: 'Арбуз',         price: 15, grow: 160, coins: 22, xp: 12, effects: { hunger: 30, thirst: 20 } },
  { id: 'pumpkin',    emoji: '🎃', name: 'Золотая тыква', price: 20, grow: 180, coins: 30, xp: 14, effects: { hunger: 35 } },
];

// 6 видов деревьев для клумбы (растёт только одно за раз): после сбора урожая
// дерево сбрасывается до stage 2 и снова отращивает плоды
const TREE_TYPES = [
  { id: 'apple',    emoji: '🍎', name: 'Яблоня',           price: 25, grow: 180, coins: 25, xp: 14, effects: { hunger: 25 } },
  { id: 'cherry',   emoji: '🍒', name: 'Вишня',            price: 30, grow: 200, coins: 30, xp: 15, effects: { hunger: 18, mood: 12 } },
  { id: 'peach',    emoji: '🍑', name: 'Персиковое дерево', price: 40, grow: 220, coins: 38, xp: 17, effects: { hunger: 28, health: 10 } },
  { id: 'palm',     emoji: '🥥', name: 'Кокосовая пальма', price: 50, grow: 240, coins: 45, xp: 19, effects: { hunger: 20, thirst: 30 } },
  { id: 'mulberry', emoji: '🫐', name: 'Тутовник / Шелковица', price: 55, grow: 250, coins: 50, xp: 21, effects: { hunger: 22, mood: 15 } },
  { id: 'walnut',   emoji: '🌰', name: 'Грецкий орех',     price: 65, grow: 270, coins: 60, xp: 23, effects: { hunger: 20, intellect: 12 } },
];

const CROP_BY_ID = {}; for (const c of GARDEN_CROPS) CROP_BY_ID[c.id] = c;
const TREE_BY_ID = {}; for (const t of TREE_TYPES) TREE_BY_ID[t.id] = t;

// ---------- 🧺 Кладовая и кухня: каталоги продуктов и рецептов ----------
// Продукты для готовки. Сами попадают в кладовую автоматически: урожай грядки
// (id культур GARDEN_CROPS), плоды дерева (id деревьев TREE_TYPES) и улов
// рыбалки ('fish', 'golden'). Остальное можно докупить в магазине,
// во вкладке «🧺 Продукты» (цены 1–4 🪙).
const PANTRY_ITEMS = [
  // овощи и зелень
  { id: 'potato',     emoji: '🥔', name: 'Картофель',               price: 1 },
  { id: 'onion',      emoji: '🧅', name: 'Лук',                     price: 1 },
  { id: 'carrot',     emoji: '🥕', name: 'Морковка',                price: 1 },
  { id: 'cucumber',   emoji: '🥒', name: 'Огурец',                  price: 1 },
  { id: 'tomato',     emoji: '🍅', name: 'Помидорка',               price: 2 },
  { id: 'radish',     emoji: '🥬', name: 'Редиска и листовой салат', price: 1 },
  { id: 'greens',     emoji: '🌿', name: 'Зелень: укроп и петрушка', price: 1 },
  { id: 'pumpkin',    emoji: '🎃', name: 'Золотая тыква',           price: 4 },
  // фрукты, ягоды и орехи
  { id: 'apple',      emoji: '🍎', name: 'Яблоко',                  price: 1 },
  { id: 'banana',     emoji: '🍌', name: 'Банан',                   price: 2 },
  { id: 'strawberry', emoji: '🍓', name: 'Клубничка',               price: 2 },
  { id: 'cherry',     emoji: '🍒', name: 'Вишня',                   price: 2 },
  { id: 'peach',      emoji: '🍑', name: 'Персик',                  price: 3 },
  { id: 'watermelon', emoji: '🍉', name: 'Арбуз',                   price: 3 },
  { id: 'palm',       emoji: '🥥', name: 'Кокос',                   price: 3 },
  { id: 'mulberry',   emoji: '🫐', name: 'Шелковица',               price: 3 },
  { id: 'walnut',     emoji: '🌰', name: 'Грецкий орех',            price: 3 },
  // бакалея, молочное, мясо и рыба
  { id: 'flour',      emoji: '🌾', name: 'Мука',                    price: 1 },
  { id: 'milk',       emoji: '🥛', name: 'Молоко',                  price: 1 },
  { id: 'egg',        emoji: '🥚', name: 'Яйцо',                    price: 1 },
  { id: 'butter',     emoji: '🧈', name: 'Сливочное масло',         price: 2 },
  { id: 'cheese',     emoji: '🧀', name: 'Сыр',                     price: 2 },
  { id: 'honey',      emoji: '🍯', name: 'Цветочный мёд',           price: 2 },
  { id: 'rice',       emoji: '🍚', name: 'Рис и крупа',             price: 1 },
  { id: 'chicken',    emoji: '🍗', name: 'Куриное филе',            price: 3 },
  { id: 'fish',       emoji: '🐟', name: 'Свежая рыбка',            price: 3 },
  { id: 'golden',     emoji: '🐠', name: 'Золотая рыбка',           price: 4 },
];
const PANTRY_BY_ID = {}; for (const p of PANTRY_ITEMS) PANTRY_BY_ID[p.id] = p;

// 14 рецептов домашней кухни: у каждого 4–5 ингредиентов из кладовой.
// effects — бонусы питомцу после готовки, xp — опыт за блюдо.
const RECIPES = [
  { id: 'ukha',       emoji: '🍲', name: 'Наваристая уха',
    ing: { fish: 1, potato: 1, carrot: 1, onion: 1, greens: 1 },
    effects: { hunger: 55, energy: 20, health: 18 }, xp: 22 },
  { id: 'chickensoup', emoji: '🍜', name: 'Домашний куриный суп',
    ing: { chicken: 1, potato: 1, carrot: 1, onion: 1, greens: 1 },
    effects: { hunger: 55, health: 22, energy: 18 }, xp: 22 },
  { id: 'vegSalad',   emoji: '🥗', name: 'Летний овощной салат',
    ing: { tomato: 1, cucumber: 1, radish: 1, onion: 1, greens: 1 },
    effects: { hunger: 35, health: 20, mood: 15 }, xp: 18 },
  { id: 'fruitSalad', emoji: '🍓', name: 'Фруктовый салат',
    ing: { apple: 1, banana: 1, strawberry: 1, peach: 1 },
    effects: { hunger: 40, mood: 25, health: 15 }, xp: 20 },
  { id: 'blini',      emoji: '🥞', name: 'Румяные блинчики с мёдом',
    ing: { flour: 1, milk: 1, egg: 1, butter: 1, honey: 1 },
    effects: { hunger: 45, mood: 22, energy: 12 }, xp: 18 },
  { id: 'omelet',     emoji: '🍳', name: 'Деревенский омлет с зеленью',
    ing: { egg: 2, milk: 1, cheese: 1, tomato: 1, greens: 1 },
    effects: { hunger: 48, health: 18, energy: 10 }, xp: 18 },
  { id: 'pizza',      emoji: '🍕', name: 'Домашняя пицца с курицей',
    ing: { flour: 1, chicken: 1, cheese: 1, tomato: 1, greens: 1 },
    effects: { hunger: 60, mood: 28 }, xp: 24 },
  { id: 'cherryPie',  emoji: '🥧', name: 'Вишнёвый пирог',
    ing: { flour: 1, egg: 1, butter: 1, cherry: 1 },
    effects: { hunger: 50, mood: 28 }, xp: 20 },
  { id: 'pumpkinSoup', emoji: '🎃', name: 'Тыквенный крем-суп',
    ing: { pumpkin: 1, potato: 1, carrot: 1, milk: 1, greens: 1 },
    effects: { hunger: 52, health: 24 }, xp: 20 },
  { id: 'smoothie',   emoji: '🍹', name: 'Тропический смузи',
    ing: { watermelon: 1, palm: 1, banana: 1, strawberry: 1 },
    effects: { hunger: 35, thirst: 55, mood: 25 }, xp: 20 },
  { id: 'nutDessert', emoji: '🍰', name: 'Орехово-медовый десерт',
    ing: { walnut: 1, honey: 1, butter: 1, flour: 1, mulberry: 1 },
    effects: { hunger: 48, intellect: 25, mood: 28 }, xp: 25 },
  { id: 'plov',       emoji: '🍛', name: 'Плов с курицей и овощами',
    ing: { rice: 1, chicken: 1, carrot: 1, onion: 1, greens: 1 },
    effects: { hunger: 65, energy: 25 }, xp: 24 },
  { id: 'icecream',   emoji: '🍨', name: 'Ягодное мороженое',
    ing: { milk: 1, strawberry: 1, cherry: 1, mulberry: 1 },
    effects: { hunger: 38, thirst: 30, mood: 30 }, xp: 22 },
  { id: 'royalFeast', emoji: '👑', name: 'Царское угощение',
    ing: { golden: 1, peach: 1, walnut: 1, honey: 1, tomato: 1 },
    effects: { hunger: 80, mood: 40, health: 35 }, xp: 45 },
];
const RECIPE_BY_ID = {}; for (const r of RECIPES) RECIPE_BY_ID[r.id] = r;

// положить продукт в кладовую; возвращает true, если продукт существует
function pantryAdd(id, n = 1) {
  if (!PANTRY_BY_ID[id]) return false;
  state.pantry[id] = (state.pantry[id] || 0) + n;
  return true;
}
// сколько продукта лежит в кладовой
function pantryCount(id) { return state.pantry[id] || 0; }

// подписи эффектов для карточек выбора семян
const EFFECT_LABELS = { hunger: '🍗 сытость', mood: '😊 настроение', health: '💚 здоровье', thirst: '💧 жажда', intellect: '🧠 интеллект' };
function gardenRewardsText(item) {
  const parts = Object.keys(item.effects).map(k => `${EFFECT_LABELS[k] || k} +${item.effects[k]}`);
  parts.push(`🪙 +${item.coins}`);
  return parts.join(' · ');
}

function level() { return Math.floor(state.xp / 100) + 1; }

function addStat(key, delta) {
  state.stats[key] = clamp(state.stats[key] + delta, 0, 100);
  updateUI();
}

function addXp(n) {
  const before = level();
  state.xp += n;
  const after = level();
  if (after > before) {
    AudioSys.levelup();
    confettiBurst(headWorldPos());
    toast(`🎉 Новый уровень! Ур. ${after}`);
    if (after === 2) setTimeout(() => toast('🔓 Открыт трюк: Сальто! Кнопка «Учить»'), 2800);
    if (after === 3) setTimeout(() => toast('🔓 Открыт трюк: Танец! Кнопка «Учить»'), 2800);
  }
}

function formatAge(ms) {
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'младенец';
  if (min < 60) return min + ' мин';
  const h = Math.floor(min / 60);
  if (h < 48) return h + ' ч ' + (min % 60) + ' мин';
  return Math.floor(h / 24) + ' дн ' + (h % 24) + ' ч';
}

// ---------- Твины: мини-движок анимаций на промисах ----------
const tweens = [];
function tween(dur, fn, ease, delay) {
  return new Promise(res => {
    tweens.push({ t: -(delay || 0), dur, fn, ease: ease || easeInOut, res });
  });
}
function wait(sec) { return tween(sec, null); }
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    if (tw.t < 0) continue;
    const k = clamp(tw.t / tw.dur, 0, 1);
    if (tw.fn) tw.fn(tw.ease(k), k);
    if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
}

// ---------- Сохранения (localStorage) ----------
let resetInProgress = false; // при сбросе не сохраняемся: beforeunload перезаписал бы старые данные
function saveGame() {
  if (resetInProgress) return;
  state.lastSave = Date.now();
  const data = {
    v: 1, name: state.name, stats: state.stats, xp: state.xp, ageMs: state.ageMs,
    worldTime: state.worldTime, sleeping: state.sleeping, created: state.created,
    lastSave: state.lastSave, sound: state.sound,
    coins: state.coins, owned: state.owned, worn: state.worn, fur: state.fur,
    sick: state.sick, fishHunger: state.fishHunger, kidsAge: state.kidsAge,
    ownedChars: state.ownedChars, activeChar: state.activeChar,
    readStories: state.readStories,
    readHistory: state.readHistory,
    unlockedAch: state.unlockedAch, achSeen: state.achSeen, counters: state.counters,
    garden: state.garden, tree: state.tree,
    pantry: state.pantry,
    apiary: state.apiary,
    daily: state.daily,
    tvChannel: tvChannel,
    trash: trashPiles.map(p => ({ x: p.position.x, z: p.position.z, type: p.userData.type })),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* нет доступа — играем без сохранения */ }
}

function loadGame() {
  let isNew = true;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      isNew = false;
      const d = JSON.parse(raw);
      state.name = d.name || state.name;
      // персонажи изменили имена: технические id прежние (для совместимости
      // сохранений), но стандартные имена в старых сохранениях заменяем на новые
      if (state.name === 'Буба') state.name = 'Попрыгайка';
      if (state.name === 'Майя') state.name = 'Жужа';
      if (state.name === 'Дэни') state.name = 'Звёздик';
      Object.assign(state.stats, d.stats || {});
      state.xp = d.xp || 0;
      state.ageMs = d.ageMs || 0;
      state.worldTime = typeof d.worldTime === 'number' ? d.worldTime : 0.32;
      state.sleeping = !!d.sleeping;
      state.created = d.created || Date.now();
      state.sound = d.sound !== false;
      state.lastSave = d.lastSave || Date.now();
      state.coins = Math.max(0, Math.floor(d.coins) || 0);
      state.owned = Array.isArray(d.owned) ? d.owned : [];
      state.worn = (d.worn && typeof d.worn === 'object') ? d.worn : {};
      migrateWorn(); // старые сохранения: { hat: true, … } → новые слоты { hat: 'id'|null, … }
      state.fur = FUR_COLORS.some(f => f.id === d.fur) ? d.fur : 'mint';
      state.sick = !!d.sick;
      state.kidsAge = (d.kidsAge === 'school') ? 'school' : 'baby';
      state.fishHunger = (typeof d.fishHunger === 'number') ? clamp(d.fishHunger, 0, 100) : 80;
      // персонажи: старые сохранения не знают про ownedChars/activeChar — лечим дефолтами
      const CHAR_IDS = ['pufik', 'buba', 'dns', 'dog', 'bee'];
      state.ownedChars = Array.isArray(d.ownedChars) ? d.ownedChars.filter(c => CHAR_IDS.includes(c)) : ['pufik'];
      if (!state.ownedChars.includes('pufik')) state.ownedChars.unshift('pufik');
      state.activeChar = (CHAR_IDS.includes(d.activeChar) && state.ownedChars.includes(d.activeChar)) ? d.activeChar : 'pufik';
      // читалка: старые сохранения не знают про readStories — лечим дефолтом и чистим неизвестные id
      const STORY_IDS = (window.STORIES || []).map(s => s.id);
      state.readStories = Array.isArray(d.readStories) ? d.readStories.filter(id => STORY_IDS.includes(id)) : [];
      // история: старые сохранения не знают про readHistory — лечим дефолтом и чистим неизвестные id уроков
      const HIST_IDS = ((window.HISTORY_DATA && window.HISTORY_DATA.lessons) || []).map(l => l.id);
      state.readHistory = Array.isArray(d.readHistory) ? d.readHistory.filter(id => HIST_IDS.includes(id)) : [];
      // достижения: старые сохранения не знают про unlockedAch/achSeen/counters — лечим дефолтами
      const ACH_IDS = ACHIEVEMENTS.map(a => a.id);
      state.unlockedAch = Array.isArray(d.unlockedAch) ? d.unlockedAch.filter(id => ACH_IDS.includes(id)) : [];
      state.achSeen = Array.isArray(d.achSeen) ? d.achSeen.filter(id => state.unlockedAch.includes(id)) : [];
      const DEF_COUNTERS = { fishCaught: 0, rareCatch: 0, mathSolved: 0, geoBestStreak: 0, shopBuys: 0, cleanCount: 0, feedFishCount: 0, petCount: 0, englishSolved: 0, gardenHarvests: 0, treeGrown: 0, dishesCooked: 0, honeyCollected: 0, histSolved: 0 };
      state.counters = Object.assign({}, DEF_COUNTERS);
      if (d.counters && typeof d.counters === 'object') {
        for (const k of Object.keys(DEF_COUNTERS)) {
          const v = d.counters[k];
          if (typeof v === 'number' && isFinite(v) && v >= 0) state.counters[k] = Math.floor(v);
        }
      }
      // сад и огород: старые сохранения не знают про garden/tree — лечим дефолтами и
      // валидируем id культур/деревьев, чтобы не сломаться на битых данных
      state.garden = [0, 1, 2].map(i => {
        const h = (Array.isArray(d.garden) && d.garden[i] && typeof d.garden[i] === 'object') ? d.garden[i] : {};
        const crop = CROP_BY_ID[h.crop] ? h.crop : null;
        return {
          crop,
          stage: crop ? clamp(Math.floor(h.stage) || 1, 1, 3) : 0,
          watered: crop ? !!h.watered : false,
          progress: crop ? clamp(Number(h.progress) || 0, 0, 100) : 0,
        };
      });
      const dtree = (d.tree && typeof d.tree === 'object') ? d.tree : {};
      const ttype = TREE_BY_ID[dtree.type] ? dtree.type : null;
      state.tree = {
        type: ttype,
        stage: ttype ? clamp(Math.floor(dtree.stage) || 1, 1, 3) : 0,
        watered: ttype ? !!dtree.watered : false,
        progress: ttype ? clamp(Number(dtree.progress) || 0, 0, 100) : 0,
      };
      // кладовая: старые сохранения не знают про pantry — лечим дефолтом {} и
      // отбрасываем неизвестные id и битые количества, чтобы не сломать рецепты
      state.pantry = {};
      if (d.pantry && typeof d.pantry === 'object') {
        for (const k of Object.keys(d.pantry)) {
          const v = d.pantry[k];
          if (PANTRY_BY_ID[k] && typeof v === 'number' && isFinite(v) && v > 0) {
            state.pantry[k] = Math.floor(v);
          }
        }
      }
      // 🍯 пасека: старые сохранения не знают про apiary — лечим дефолтами и чистим числа
      const api = (d.apiary && typeof d.apiary === 'object') ? d.apiary : {};
      state.apiary = {
        honeyProgress: (typeof api.honeyProgress === 'number' && isFinite(api.honeyProgress)) ? clamp(api.honeyProgress, 0, 100) : 30,
        flowersWatered: !!api.flowersWatered,
        totalCollected: Math.max(0, Math.floor(Number(api.totalCollected)) || 0),
      };
      // 📋 дела на день: валидируем сохранённые задания; если день сменился или данные
      // битые — state.daily останется null, и ensureDaily() сгенерирует новые задания
      state.daily = sanitizeDaily(d.daily);
      // пока игрока не было, растения растут (максимум 6 часов, как и «постороннее» увядание)
      gardenTick(clamp((Date.now() - state.lastSave) / 1000, 0, 6 * 3600), { fx: false });
      // 🍯 пчёлки копят мёд, пока игрока не было (максимум 6 часов; политые цветы — в 2 раза быстрее)
      apiaryTick(clamp((Date.now() - state.lastSave) / 1000, 0, 6 * 3600), { fx: false });
      tvChannel = (d.tvChannel === 0 || d.tvChannel === 1 || d.tvChannel === 2) ? d.tvChannel : 1;
      if (Array.isArray(d.trash)) restoreTrash(d.trash);
      // «постороннее» увядание, пока игрока не было (мягко, максимум 6 часов реальных).
      // Темп привязан к игровым суткам: away минут → awayDays суток, коэффициенты прежние.
      // За максимальные 6 ч (= 6 суток) сытость теряет ~10, жажда ~20 — до нуля не доходит.
      const away = clamp((Date.now() - state.lastSave) / 60000, 0, 360);
      const awayDays = away * 60 / DAY_LENGTH;
      if (away > 2) {
        const s = state.stats;
        s.hunger = clamp(s.hunger - RATES.hunger * awayDays * 0.025, 0, 100);
        s.thirst = clamp(s.thirst - RATES.thirst * awayDays * 0.025, 0, 100);
        s.mood = clamp(s.mood - RATES.mood * awayDays * 0.4, 0, 100);
        s.energy = clamp(s.energy - RATES.energy * awayDays * 0.4, 0, 100);
        s.clean = clamp(s.clean - (RATES.clean + 4.8 * trashPiles.length) * awayDays * 0.4, 0, 100);
        state.fishHunger = clamp(state.fishHunger - RATES.fish * awayDays * 0.025, 0, 100);
      }
    }
  } catch (e) { console.warn('Не удалось загрузить сохранение', e); }
  AudioSys.enabled = state.sound;
  return isNew;
}
// ---------- Переменные сцены ----------
let scene, camera, renderer, controls;
let hemiLight, sunLight, lampLight, LAMP_SHADE_MAT;
let roomGroup, parkGroup;
let tvGroup = null, tvScreen = null; // группа телевизора и меш экрана (для клика)
let ball, waterBowl;
let WIN_SKY, WIN_STARS_MAT, WIN_SUN, WIN_MOON;
let PARK_STARS_MAT;
let sunMesh, moonMesh;
const CLOUDS = [];
let currentLocation = 'room';
let busy = false;
let elapsed = 0;

const cursorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5);
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2(0, 0);
const cursorWorld = new THREE.Vector3();
let pointerActive = false;

// ---------- Процедурные текстуры ----------
function makeCanvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return new THREE.CanvasTexture(c);
}

function makeWoodTexture() {
  const t = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#b5885a'; ctx.fillRect(0, 0, s, s);
    const plank = s / 4;
    for (let i = 0; i < 4; i++) {
      const y = i * plank;
      ctx.fillStyle = `rgba(${120 + randInt(0, 30)}, ${80 + randInt(0, 20)}, ${45 + randInt(0, 15)}, 0.25)`;
      ctx.fillRect(0, y, s, plank);
      ctx.fillStyle = 'rgba(70, 45, 25, 0.55)';
      ctx.fillRect(0, y, s, 3);
      ctx.strokeStyle = 'rgba(90, 60, 35, 0.25)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 5; g++) {
        const gy = y + rand(6, plank - 6);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.3, gy + rand(-4, 4), s * 0.6, gy + rand(-4, 4), s, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(70, 45, 25, 0.5)';
      ctx.fillRect((i * 97) % s, y, 3, plank);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makeGrassTexture() {
  const t = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#6fae55'; ctx.fillRect(0, 0, s, s);
    const cols = ['rgba(90,150,70,0.5)', 'rgba(120,180,90,0.5)', 'rgba(70,130,55,0.4)', 'rgba(150,200,110,0.35)'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = pick(cols);
      ctx.fillRect(rand(0, s), rand(0, s), rand(1, 3), rand(2, 5));
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 10);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makeRugTexture() {
  const t = makeCanvasTex(256, (ctx, s) => {
    const cx = s / 2;
    const rings = ['#e1777c', '#f4e7d3', '#e1777c', '#f0c987', '#f4e7d3'];
    for (let i = rings.length - 1; i >= 0; i--) {
      ctx.fillStyle = rings[i];
      ctx.beginPath();
      ctx.arc(cx, cx, (s / 2) * ((i + 1) / rings.length), 0, TAU);
      ctx.fill();
    }
  });
  t.encoding = THREE.sRGBEncoding;
  return t;
}

// Картинка для экрана телевизора: «мультфильм» — холмы, домик и Пуфик.
// drawTVCartoon(ctx, t) перерисовывает кадр за момент времени t (t = 0 — исходный статичный кадр).
let tvCanvases = null; // { 1: {c, ctx}, 2: {c, ctx} } — канвасы для живой анимации экрана

function makeTVTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const ctx = c.getContext('2d');
  drawTVCartoon(ctx, 0);
  if (!tvCanvases) tvCanvases = {};
  tvCanvases[1] = { c, ctx };
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function drawTVCartoon(ctx, t) {
  // небо
  const sky = ctx.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, '#6fc7f5');
  sky.addColorStop(1, '#ddf3ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 288);
  // солнце: лучи плавно пульсируют и медленно покачиваются
  const sunR = 32 * (1 + 0.05 * Math.sin(t * 1.7));
  ctx.fillStyle = '#ffe066';
  ctx.beginPath(); ctx.arc(420, 64, sunR, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,102,0.85)'; ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + t * 0.12;
    const len = 54 + 5 * Math.sin(t * 2.3 + i * 0.9);
    ctx.beginPath();
    ctx.moveTo(420 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
    ctx.lineTo(420 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    ctx.stroke();
  }
  // облака
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const cloud = (x, y, s) => {
    ctx.beginPath();
    ctx.arc(x, y, 19 * s, 0, TAU);
    ctx.arc(x + 21 * s, y + 4 * s, 14 * s, 0, TAU);
    ctx.arc(x - 21 * s, y + 5 * s, 13 * s, 0, TAU);
    ctx.fill();
  };
  const wrapX = x => ((x % 592) + 592) % 592 - 40; // облака медленно проплывают по небу
  cloud(wrapX(120 + t * 7), 62, 1);
  cloud(wrapX(298 + t * 4.5), 100, 0.65);
  // холмы
  ctx.fillStyle = '#8fc46b';
  ctx.beginPath(); ctx.ellipse(100, 335, 265, 155, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6faf52';
  ctx.beginPath(); ctx.ellipse(440, 365, 320, 175, 0, 0, TAU); ctx.fill();
  // домик
  ctx.fillStyle = '#e8b26a'; ctx.fillRect(96, 198, 62, 46);
  ctx.fillStyle = '#b3543f';
  ctx.beginPath(); ctx.moveTo(88, 200); ctx.lineTo(127, 170); ctx.lineTo(166, 200); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a2e'; ctx.fillRect(118, 214, 17, 30);
  ctx.fillStyle = '#bde3f7'; ctx.fillRect(104, 206, 12, 12);
  // деревце
  ctx.fillStyle = '#7a4a2e'; ctx.fillRect(300, 212, 10, 32);
  ctx.fillStyle = '#4f8f3a';
  ctx.beginPath(); ctx.arc(305, 198, 25, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5f9e46';
  ctx.beginPath(); ctx.arc(291, 212, 15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(319, 212, 15, 0, TAU); ctx.fill();
  // цветочки на лугу
  const flower = (x, y, col) => {
    ctx.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
  };
  flower(60, 260, '#ff8fa3'); flower(230, 275, '#f4a9b8'); flower(370, 262, '#ffb3c1');
  // Пуфик на холме: слегка подпрыгивает
  const hop = Math.abs(Math.sin(t * 2.6)) * 7;
  ctx.save();
  ctx.translate(0, -hop);
  ctx.fillStyle = '#57c8b2';
  ctx.beginPath(); ctx.ellipse(195, 180, 16, 13, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(209, 167, 10, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(203, 159); ctx.lineTo(205, 149); ctx.lineTo(209, 158); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(211, 158); ctx.lineTo(215, 149); ctx.lineTo(217, 159); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d5c50';
  ctx.beginPath(); ctx.arc(212, 165, 1.6, 0, TAU); ctx.fill();
  ctx.restore();
}

// Картинка для экрана телевизора: «космос» — звёздное небо, планета с кольцами и ракета.
// drawTVSpace(ctx, t) перерисовывает кадр за момент времени t.
function makeTVSpaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const ctx = c.getContext('2d');
  drawTVSpace(ctx, 0);
  if (!tvCanvases) tvCanvases = {};
  tvCanvases[2] = { c, ctx };
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function drawTVSpace(ctx, t) {
  // глубокий космос
  const sky = ctx.createLinearGradient(0, 0, 0, 288);
  sky.addColorStop(0, '#090d2a');
  sky.addColorStop(0.6, '#141238');
  sky.addColorStop(1, '#251043');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 288);
  // детерминированный «рандом», чтобы картинка была стабильной
  let seed = 20261206;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // туманности
  const nebula = (x, y, r, col) => {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  };
  nebula(110, 235, 130, 'rgba(126,84,214,0.30)');
  nebula(452, 48, 110, 'rgba(74,132,222,0.26)');
  nebula(300, 258, 90, 'rgba(214,84,150,0.16)');
  // звёзды: плавно мерцают (rnd() вызывается в том же порядке — позиции стабильны)
  for (let i = 0; i < 110; i++) {
    const x = rnd() * 512, y = rnd() * 288, r = 0.6 + rnd() * 1.4;
    const base = 0.4 + rnd() * 0.6;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
    ctx.fillStyle = 'rgba(255,255,255,' + (base * tw).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  // крупные звёзды: «блик» плавно пульсирует по размеру и яркости
  const twinkle = (x, y, s, ph) => {
    const k = 0.7 + 0.4 * Math.sin(t * 2.2 + ph);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.45 * k).toFixed(2) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - s * k, y); ctx.lineTo(x + s * k, y);
    ctx.moveTo(x, y - s * k); ctx.lineTo(x, y + s * k);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 1.6 + 0.8 * k, 0, TAU); ctx.fill();
  };
  twinkle(80, 60, 7, 0); twinkle(250, 38, 5, 1.6); twinkle(486, 208, 6, 3.1); twinkle(180, 252, 4, 4.6);
  // планета с кольцами
  const px = 352, py = 104, pr = 42;
  ctx.strokeStyle = 'rgba(230,190,120,0.85)'; // задняя половина кольца
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(px, py, pr * 1.9, pr * 0.55, -0.35, 0, TAU); ctx.stroke();
  const pg = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
  pg.addColorStop(0, '#ffb35c');
  pg.addColorStop(1, '#d96b3f');
  ctx.fillStyle = pg; // тело планеты
  ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,0.35)'; // полоски
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(px, py - 12, pr * 0.82, 7, -0.12, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(px, py + 8, pr * 0.9, 6, -0.08, 0, Math.PI); ctx.stroke();
  ctx.strokeStyle = '#e6be78'; // передняя половина кольца
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(px, py, pr * 1.9, pr * 0.55, -0.35, 0.1, Math.PI - 0.1); ctx.stroke();
  // маленькая луна
  ctx.fillStyle = '#cfd6e6';
  ctx.beginPath(); ctx.arc(470, 62, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(150,160,185,0.6)';
  ctx.beginPath(); ctx.arc(466, 58, 3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(474, 66, 2.2, 0, TAU); ctx.fill();
  // ракета: слегка покачиваются в полёте, пламя из сопла пульсирует
  ctx.save();
  ctx.translate(120 + Math.sin(t * 0.7) * 4, 190 + Math.sin(t * 1.1) * 3);
  ctx.rotate(-0.6 + Math.sin(t * 0.9) * 0.06);
  const flame = 1 + 0.3 * Math.sin(t * 9);
  ctx.fillStyle = '#ff9d3d'; // пламя
  ctx.beginPath(); ctx.moveTo(-7, 32); ctx.quadraticCurveTo(0, 32 + 30 * flame, 7, 32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath(); ctx.moveTo(-3.5, 32); ctx.quadraticCurveTo(0, 32 + 16 * flame, 3.5, 32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e5533d'; // fins
  ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-24, 32); ctx.lineTo(-12, 26); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, 8); ctx.lineTo(24, 32); ctx.lineTo(12, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2f4f8'; // корпус
  ctx.beginPath();
  ctx.moveTo(-12, 26);
  ctx.lineTo(-12, -10);
  ctx.quadraticCurveTo(-12, -34, 0, -40);
  ctx.quadraticCurveTo(12, -34, 12, -10);
  ctx.lineTo(12, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e5533d'; // красный нос
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.quadraticCurveTo(-12, -34, 0, -40);
  ctx.quadraticCurveTo(12, -34, 12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9ad7f5'; // иллюминатор
  ctx.beginPath(); ctx.arc(0, -2, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#f2f4f8'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -2, 6, 0, TAU); ctx.stroke();
  ctx.restore();
  // хвост выхлопа: облачка медленно уплывают от сопла и тают
  for (let i = 0; i < 4; i++) {
    const d = (t * 26 + i * 20) % 80;
    const puffX = 138 + 0.565 * d, puffY = 216 + 0.825 * d;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.45 * (1 - d / 80)).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(puffX, puffY, 3.5 + d * 0.05, 0, TAU); ctx.fill();
  }
}

// ---------- Телевизор: переключение каналов по клику ----------
let tvChannel = 1;         // 0 = выключен, 1 = мультфильм, 2 = космос
let tvMoodCooldown = 0;    // кулдаун «награды» настроением, чтобы не накрутить спамом
let tvTextures = null;     // кэш текстур обоих каналов

function applyTVChannel() {
  if (!tvScreen) return;
  const mat = tvScreen.material;
  if (tvChannel === 0) { // выключен: тёмный экран без свечения
    mat.map = null;
    mat.emissiveMap = null;
    mat.color.setHex(0x101218);
    mat.emissiveIntensity = 0;
  } else {
    if (!tvTextures) tvTextures = { 1: makeTVTexture(), 2: makeTVSpaceTexture() };
    const tex = tvTextures[tvChannel];
    mat.map = tex;
    mat.emissiveMap = tex;
    mat.color.setHex(0xffffff);
    mat.emissiveIntensity = 0.6;
  }
  mat.needsUpdate = true;
}

function switchTVChannel() {
  tvChannel = (tvChannel + 1) % 3; // 1 → 2 → выключен → 1
  applyTVChannel();
  saveGame(); // запоминаем канал, даже если страницу закроют сразу
  AudioSys.click();
  if (tvChannel === 1) {
    toast('📺 Канал 1: Мультфильм');
  } else if (tvChannel === 2) {
    toast('📺 Канал 2: Космос');
  } else {
    toast('📺 Телевизор выключен');
    return;
  }
  // включён канал — питомцу немного настроения (+1.5, с кулдауном)
  if (tvMoodCooldown <= 0) {
    tvMoodCooldown = 4;
    addStat('mood', 1.5);
  }
}

// ---------- Живая картинка на экране ТВ: перерисовка ~11 раз в секунду ----------
let tvAnimTimer = 0;
function updateTV(dt) {
  if (currentLocation !== 'room' || tvChannel === 0) return;
  if (!tvCanvases || !tvTextures || !tvTextures[tvChannel]) return;
  tvAnimTimer -= dt;
  if (tvAnimTimer > 0) return;
  tvAnimTimer = 0.09; // 10–12 FPS для экрана достаточно и не нагружает процессор
  if (tvChannel === 1) drawTVCartoon(tvCanvases[1].ctx, elapsed);
  else drawTVSpace(tvCanvases[2].ctx, elapsed);
  tvTextures[tvChannel].needsUpdate = true;
}

// Текстуры частиц (сердечки, искры, Zzz, ноты)
const TEX = {};
function buildParticleTextures() {
  TEX.heart = makeCanvasTex(64, (ctx, s) => {
    ctx.fillStyle = '#ff5d7a';
    const x = s / 2, y = s / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.28);
    ctx.bezierCurveTo(x - s * 0.5, y - s * 0.05, x - s * 0.22, y - s * 0.42, x, y - s * 0.12);
    ctx.bezierCurveTo(x + s * 0.22, y - s * 0.42, x + s * 0.5, y - s * 0.05, x, y + s * 0.28);
    ctx.fill();
  });
  TEX.sparkle = makeCanvasTex(64, (ctx, s) => {
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    const cx = s / 2, cy = s / 2;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s * 0.45 : s * 0.13;
      const a = i * Math.PI / 4 - Math.PI / 2;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  });
  TEX.zzz = makeCanvasTex(64, (ctx, s) => {
    ctx.font = `bold ${Math.round(s * 0.6)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#3a5f8a'; ctx.lineWidth = 4;
    ctx.strokeText('Z', s / 2, s / 2);
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText('Z', s / 2, s / 2);
  });
  TEX.note = makeCanvasTex(64, (ctx, s) => {
    ctx.font = `bold ${Math.round(s * 0.7)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b39dff';
    ctx.fillText('♪', s / 2, s / 2);
  });
  // мягкое белое облачко — пар над котелком при готовке
  TEX.steam = makeCanvasTex(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2, 0, TAU); ctx.fill();
  });
}

// ---------- Сцена, камера, свет ----------
function buildScene() {
  // Мобильные устройства: ограничиваем пиксель-рейт и размер карты теней,
  // чтобы игра держала стабильные FPS и не грела смартфон (на ПК — без изменений)
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 920;
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  $('#sceneWrap').appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ecdf5);
  scene.fog = new THREE.Fog(0x8ecdf5, 20, 75);

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 250);
  camera.position.set(0, 3.4, 8);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.3, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 4;
  controls.maxDistance = 15;
  controls.minAzimuthAngle = -1.35;
  controls.maxAzimuthAngle = 1.35;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.5;

  hemiLight = new THREE.HemisphereLight(0xbfe3ff, 0x9a7d5a, 0.6);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xffffff, 1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sunLight.shadow.camera.left = -11;
  sunLight.shadow.camera.right = 11;
  sunLight.shadow.camera.top = 11;
  sunLight.shadow.camera.bottom = -11;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 80;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);
  scene.add(sunLight.target);

  sunMesh = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffd75e, fog: false }));
  moonMesh = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xe8eeff, fog: false }));
  scene.add(sunMesh, moonMesh);
}
// ---------- Комната ----------
let doorPivot = null;
let treeStar = null;                    // звезда на макушке ёлки (свечется)
const TREE_BULBS = [];                  // огоньки гирлянды на ёлке: { mat, phase, speed }
const WALL_GARLAND = [];                // огоньки гирлянды на стене: { mat, phase }
const TREE_POS = { x: -4.8, z: 3.8 };   // новогодняя ёлка: левый ближний угол

// Открыть/закрыть дверь (dur — длительность в секундах)
function setDoor(open, dur = 0.7) {
  if (!doorPivot) return;
  const from = doorPivot.rotation.y;
  const to = open ? 1.9 : 0;
  if (Math.abs(from - to) < 0.001) return;
  AudioSys.door();
  tween(dur, k => { doorPivot.rotation.y = lerp(from, to, k); });
}

function buildRoom() {
  roomGroup = new THREE.Group();
  scene.add(roomGroup);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3e7d3, roughness: 0.95 });

  // пол
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 13),
    new THREE.MeshStandardMaterial({ map: makeWoodTexture(), roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // стены (задняя и левая) + плинтусы
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.5), wallMat);
  backWall.position.set(0, 2.75, -6.2);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.5), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-6.2, 2.75, 0);
  leftWall.receiveShadow = true;
  roomGroup.add(leftWall);

  const bbMat = new THREE.MeshStandardMaterial({ color: 0xd9c6a8, roughness: 0.9 });
  const bb1 = new THREE.Mesh(new THREE.BoxGeometry(13, 0.25, 0.12), bbMat);
  bb1.position.set(0, 0.125, -6.14);
  roomGroup.add(bb1);
  const bb2 = bb1.clone();
  bb2.rotation.y = Math.PI / 2;
  bb2.position.set(-6.14, 0.125, 0);
  roomGroup.add(bb2);

  // правая стена + плинтус. Плоскость односторонняя (как и остальные стены):
  // при облёте камеры снаружи она исчезает и не перекрывает вид на питомца.
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.5), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(6.2, 2.75, 0);
  rightWall.receiveShadow = true;
  roomGroup.add(rightWall);

  const bb3 = bb1.clone();
  bb3.rotation.y = Math.PI / 2;
  bb3.position.set(6.14, 0.125, 0);
  roomGroup.add(bb3);

  // ----- телевизор на правой стене -----
  const tv = new THREE.Group();
  tv.position.set(6.2, 2.6, 0);
  const tvMountMat = new THREE.MeshStandardMaterial({ color: 0x3c3c46, roughness: 0.5, metalness: 0.4 });
  const tvPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, 0.5), tvMountMat);
  tvPlate.position.set(-0.02, 0, 0); // настенная пластина
  const tvArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), tvMountMat);
  tvArm.position.set(-0.1, 0, 0); // кронштейн-ручка
  const tvBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x16161e, roughness: 0.4, metalness: 0.3 }));
  tvBody.position.set(-0.22, 0, 0); // тонкий корпус
  tvBody.castShadow = true;
  const tvTex = makeTVTexture();
  tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.22),
    new THREE.MeshStandardMaterial({
      map: tvTex, emissive: 0xffffff, emissiveMap: tvTex,
      emissiveIntensity: 0.6, roughness: 0.3,
    }));
  tvScreen.rotation.y = -Math.PI / 2; // экраном в комнату
  tvScreen.position.set(-0.27, 0, 0);
  tv.add(tvPlate, tvArm, tvBody, tvScreen);
  roomGroup.add(tv);
  tvGroup = tv;

  // ----- входная дверь (задняя стена, справа от окна) -----
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.7),
    new THREE.MeshBasicMaterial({ color: 0x191009 }));
  hall.position.set(DOOR_X, 1.35, -6.06);
  roomGroup.add(hall);

  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x7a4a2e, roughness: 0.8 });
  const postGeo = new THREE.BoxGeometry(0.14, 2.6, 0.16);
  const postL = new THREE.Mesh(postGeo, doorFrameMat);
  postL.position.set(DOOR_X - 0.62, 1.3, -6.02);
  const postR = new THREE.Mesh(postGeo, doorFrameMat);
  postR.position.set(DOOR_X + 0.62, 1.3, -6.02);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 0.16), doorFrameMat);
  lintel.position.set(DOOR_X, 2.66, -6.02);
  postL.castShadow = postR.castShadow = lintel.castShadow = true;
  roomGroup.add(postL, postR, lintel);

  doorPivot = new THREE.Group();
  doorPivot.position.set(DOOR_X + 0.55, 0, -5.95);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.3, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xa06a42, roughness: 0.75 }));
  panel.position.set(-0.55, 1.15, 0);
  panel.castShadow = true;
  const paneGeo = new THREE.BoxGeometry(0.78, 0.82, 0.02);
  const paneMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.85 });
  const pane1 = new THREE.Mesh(paneGeo, paneMat); pane1.position.set(-0.55, 1.68, 0.045);
  const pane2 = new THREE.Mesh(paneGeo, paneMat); pane2.position.set(-0.55, 0.68, 0.045);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf0c060, roughness: 0.35, metalness: 0.4 }));
  knob.position.set(-0.98, 1.12, 0.07);
  doorPivot.add(panel, pane1, pane2, knob);
  roomGroup.add(doorPivot);

  // ----- окно с «небом», солнцем, луной и звёздами -----
  const win = new THREE.Group();
  win.position.set(0, 2.8, -6.05);
  roomGroup.add(win);

  WIN_SKY = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4),
    new THREE.MeshBasicMaterial({ color: 0x8ecdf5 }));
  WIN_SKY.position.z = -0.03;
  win.add(WIN_SKY);

  // звёзды в окне
  const starPts = [];
  for (let i = 0; i < 40; i++) starPts.push(rand(-0.95, 0.95), rand(-0.62, 0.62), -0.015);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  WIN_STARS_MAT = new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0, fog: false });
  win.add(new THREE.Points(starGeo, WIN_STARS_MAT));

  WIN_SUN = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd75e, fog: false }));
  WIN_SUN.position.z = -0.02;
  win.add(WIN_SUN);
  WIN_MOON = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16),
    new THREE.MeshBasicMaterial({ color: 0xe8eeff, fog: false }));
  WIN_MOON.position.z = -0.02;
  win.add(WIN_MOON);

  // рама и переплёт
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.1), frameMat); fTop.position.set(0, 0.76, 0);
  const fBot = fTop.clone(); fBot.position.y = -0.76;
  const fLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.64, 0.1), frameMat); fLeft.position.set(-1.09, 0, 0);
  const fRight = fLeft.clone(); fRight.position.x = 1.09;
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.06), frameMat);
  const barH = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.06), frameMat);
  win.add(fTop, fBot, fLeft, fRight, barV, barH);

  // ковёр
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40),
    new THREE.MeshStandardMaterial({ map: makeRugTexture(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.02, 0.8);
  rug.receiveShadow = true;
  roomGroup.add(rug);

  // ----- кровать -----
  const bed = new THREE.Group();
  bed.position.set(BED.x, 0, BED.z);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 1.5), woodMat);
  frame.position.y = 0.2; frame.castShadow = true; frame.receiveShadow = true;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xf5f0fa, roughness: 0.9 }));
  mattress.position.y = 0.51; mattress.castShadow = true; mattress.receiveShadow = true;
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
  pillow.position.set(-0.75, 0.68, 0);
  pillow.scale.set(1.2, 0.55, 1.4);
  pillow.castShadow = true;
  // одеяло — плоским слоем поверх матраса (верх 0.63), чтобы спящий питомец не тонул в нём
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.9 }));
  blanket.position.set(0.45, 0.58, 0);
  blanket.castShadow = true;
  bed.add(frame, mattress, pillow, blanket);
  roomGroup.add(bed);

  // ----- торшер -----
  const lamp = new THREE.Group();
  lamp.position.set(-4.7, 0, -4.5);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 16), woodMat);
  lampBase.position.y = 0.04;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.8, 10), woodMat);
  pole.position.y = 0.95; pole.castShadow = true;
  LAMP_SHADE_MAT = new THREE.MeshStandardMaterial({
    color: 0xffe0b0, emissive: 0xffb347, emissiveIntensity: 0, roughness: 0.6, side: THREE.DoubleSide,
  });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.45, 20, 1, true), LAMP_SHADE_MAT);
  shade.position.y = 1.95;
  lamp.add(lampBase, pole, shade);
  lampLight = new THREE.PointLight(0xffc078, 0, 9, 2);
  lampLight.position.set(0, 1.8, 0);
  lamp.add(lampLight);
  roomGroup.add(lamp);

  // ----- полки с книгами -----
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.8 });
  const bookCols = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12, 0x9b59b6];
  for (const y of [1.5, 2.1]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 1.8), boardMat);
    board.position.set(-5.95, y, -1.2);
    board.castShadow = true;
    roomGroup.add(board);
    let z = -1.95;
    while (z < -0.55) {
      const w = rand(0.08, 0.14), h = rand(0.3, 0.45);
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, w),
        new THREE.MeshStandardMaterial({ color: pick(bookCols), roughness: 0.8 }));
      book.position.set(-5.95, y + 0.03 + h / 2, z + w / 2);
      book.castShadow = true;
      roomGroup.add(book);
      z += w + 0.02;
    }
  }

  // ----- растение в углу -----
  const plant = new THREE.Group();
  plant.position.set(5.2, 0, -5.2);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: 0.8 }));
  pot.position.y = 0.2; pot.castShadow = true;
  plant.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca65e, roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(rand(0.22, 0.32), 12, 10), leafMat);
    leaf.position.set(rand(-0.15, 0.15), rand(0.6, 0.95), rand(-0.15, 0.15));
    leaf.castShadow = true;
    plant.add(leaf);
  }
  roomGroup.add(plant);

  // ----- картина -----
  const posterTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#aee1f9'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(s * 0.7, s * 0.3, s * 0.15, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7bb45a';
    ctx.beginPath(); ctx.ellipse(s * 0.3, s * 1.05, s * 0.55, s * 0.45, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5f9e46';
    ctx.beginPath(); ctx.ellipse(s * 0.85, s * 1.15, s * 0.6, s * 0.5, 0, 0, TAU); ctx.fill();
  });
  posterTex.encoding = THREE.sRGBEncoding;
  const posterFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.05), woodMat);
  posterFrame.position.set(-2.8, 3.0, -6.17);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.25),
    new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.9 }));
  poster.position.set(-2.8, 3.0, -6.13);
  roomGroup.add(posterFrame, poster);

  // ----- миска для корма (декор) -----
  const dbowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.2, 18),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.5 }));
  dbowl.position.set(4.4, 0.1, 2.6);
  dbowl.castShadow = true;
  roomGroup.add(dbowl);
  const kibbleMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.9 });
  for (let i = 0; i < 5; i++) {
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), kibbleMat);
    k.position.set(4.4 + rand(-0.12, 0.12), 0.22, 2.6 + rand(-0.12, 0.12));
    roomGroup.add(k);
  }

  // ===== 🐠 Аквариум с рыбками и улитками =====
  buildAquarium();

  // ===== 🎄 Новогоднее настроение: ёлка, подарки, гирлянды, венок, носки =====
  buildChristmasTree();
  buildWallGarland();
  buildDoorWreath();
  buildStockings();
}

// ---------- 🐠 Аквариум: общие переменные ----------
const AQUA_POS = { x: -5.4, z: 1.6 };    // центр аквариума на полу (у левой стены, перед полками)
const AQUA_W = 0.95;                      // глубина бака (вдоль x)
const AQUA_L = 1.6;                       // длина бака (вдоль z)
const AQUA_H = 0.75;                      // высота бака
const AQUA_TANK_Y = 0.9;                  // уровень днища бака (верх подставки)
const AQUA_WATER_TOP = 0.6;               // уровень воды внутри бака (локально, от дна бака)
let aquariumGroup = null;
let FISHES = [];                          // рыбки
let SNAILS = [];                          // улитки
let AQUA_PLANTS = [];                     // покачивающиеся растения
let AQUA_BUBBLES = [];                    // пузырьки
let AQUA_WATER_LIGHT = null;
let feedActive = false;                   // идёт кормёжка: рыбки носятся к поверхности
let feedBlend = 0;                        // 0..1 — плавный переход к кормёжке и обратно
const feedTarget = new THREE.Vector3(0, AQUA_WATER_TOP - 0.06, 0); // цель кормёжки (локально бака)

// ----- Собрать аквариум: подставка, бак, вода, декор, рыбки, улитки -----
function buildAquarium() {
  aquariumGroup = new THREE.Group();
  aquariumGroup.position.set(AQUA_POS.x, 0, AQUA_POS.z);
  roomGroup.add(aquariumGroup);

  // ----- Деревянная подставка -----
  const standMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.85 });
  const cabH = AQUA_TANK_Y - 0.06;
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(AQUA_W + 0.18, cabH, AQUA_L + 0.18), standMat);
  cabinet.position.y = cabH / 2;
  cabinet.castShadow = true; cabinet.receiveShadow = true;
  aquariumGroup.add(cabinet);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(AQUA_W + 0.26, 0.06, AQUA_L + 0.26), standMat);
  plank.position.y = AQUA_TANK_Y - 0.03;
  plank.castShadow = true; plank.receiveShadow = true;
  aquariumGroup.add(plank);

  // ----- Бак (локальные координаты: дно на y=0) -----
  const tank = new THREE.Group();
  tank.position.y = AQUA_TANK_Y;
  aquariumGroup.add(tank);

  // Стекло
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfeef7, transparent: true, opacity: 0.25, roughness: 0.1,
    metalness: 0, side: THREE.DoubleSide, depthWrite: false,
  });
  const gt = 0.025;
  const wallFB = new THREE.BoxGeometry(gt, AQUA_H, AQUA_L);
  const wallLR = new THREE.BoxGeometry(AQUA_W, AQUA_H, gt);
  const wF = new THREE.Mesh(wallFB, glassMat); wF.position.set(AQUA_W / 2, AQUA_H / 2, 0);
  const wB = new THREE.Mesh(wallFB, glassMat); wB.position.set(-AQUA_W / 2, AQUA_H / 2, 0);
  const wL = new THREE.Mesh(wallLR, glassMat); wL.position.set(0, AQUA_H / 2, -AQUA_L / 2);
  const wR = new THREE.Mesh(wallLR, glassMat); wR.position.set(0, AQUA_H / 2, AQUA_L / 2);
  tank.add(wF, wB, wL, wR);

  // Тёмная рамка: угловые стойки + верхний и нижний ободки
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x23232b, roughness: 0.5, metalness: 0.4 });
  const postGeo = new THREE.BoxGeometry(0.05, AQUA_H, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(sx * AQUA_W / 2, AQUA_H / 2, sz * AQUA_L / 2);
    post.castShadow = true;
    tank.add(post);
  }
  const rimX = new THREE.BoxGeometry(0.05, 0.05, AQUA_L + 0.05);
  const rimZ = new THREE.BoxGeometry(AQUA_W + 0.05, 0.05, 0.05);
  for (const y of [0.025, AQUA_H - 0.025]) {
    for (const sx of [-1, 1]) { const r = new THREE.Mesh(rimX, frameMat); r.position.set(sx * AQUA_W / 2, y, 0); tank.add(r); }
    for (const sz of [-1, 1]) { const r = new THREE.Mesh(rimZ, frameMat); r.position.set(0, y, sz * AQUA_L / 2); tank.add(r); }
  }
  // Крышка — рамка-ободок сверху, центр открыт, чтобы можно было бросить корм
  const lidY = AQUA_H + 0.02, over = 0.05;
  const lidX = new THREE.BoxGeometry(0.06, 0.03, AQUA_L + over * 2);
  const lidZ = new THREE.BoxGeometry(AQUA_W + over * 2, 0.03, 0.06);
  for (const sx of [-1, 1]) { const l = new THREE.Mesh(lidX, frameMat); l.position.set(sx * (AQUA_W / 2 + over - 0.03), lidY, 0); tank.add(l); }
  for (const sz of [-1, 1]) { const l = new THREE.Mesh(lidZ, frameMat); l.position.set(0, lidY, sz * (AQUA_L / 2 + over - 0.03)); tank.add(l); }

  // Песяное дно
  const sand = new THREE.Mesh(new THREE.BoxGeometry(AQUA_W - 0.04, 0.08, AQUA_L - 0.04),
    new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 1 }));
  sand.position.y = 0.04;
  sand.receiveShadow = true;
  tank.add(sand);

  // Вода: голубоватый объём + более светлая поверхность
  const waterH = AQUA_WATER_TOP - 0.06;
  const water = new THREE.Mesh(new THREE.BoxGeometry(AQUA_W - 0.05, waterH, AQUA_L - 0.05),
    new THREE.MeshStandardMaterial({ color: 0x2f9fd8, transparent: true, opacity: 0.32, roughness: 0.25, depthWrite: false }));
  water.position.y = 0.06 + waterH / 2;
  tank.add(water);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(AQUA_W - 0.05, AQUA_L - 0.05),
    new THREE.MeshStandardMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.45, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
  surf.rotation.x = -Math.PI / 2;
  surf.position.y = AQUA_WATER_TOP;
  tank.add(surf);

  // Мягкая подсветка воды: точечный свет + светящаяся полоска под крышкой
  AQUA_WATER_LIGHT = new THREE.PointLight(0x7fd4ff, 0.9, 3.5, 2);
  AQUA_WATER_LIGHT.position.set(0, AQUA_H - 0.12, 0);
  tank.add(AQUA_WATER_LIGHT);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(AQUA_W - 0.12, 0.02, AQUA_L - 0.12),
    new THREE.MeshStandardMaterial({ color: 0xbfefff, emissive: 0x66d9ff, emissiveIntensity: 0.9, roughness: 0.4 }));
  strip.position.y = AQUA_H - 0.03;
  tank.add(strip);

  // ----- Декор: камни и коряга -----
  const stoneMats = [
    new THREE.MeshStandardMaterial({ color: 0x8d8d96, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0xc9b79a, roughness: 0.95 }),
  ];
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.SphereGeometry(rand(0.05, 0.1), 8, 6), pick(stoneMats));
    st.scale.set(rand(0.8, 1.4), rand(0.5, 0.8), rand(0.8, 1.4));
    st.rotation.y = rand(0, TAU);
    st.position.set(rand(-0.3, 0.3), 0.09, rand(-0.6, 0.6));
    st.castShadow = true;
    tank.add(st);
  }
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95 });
  const drift = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.5, 7), woodMat);
  trunk.rotation.z = Math.PI / 2.3;
  trunk.position.y = 0.13;
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.3, 6), woodMat);
  branch.rotation.z = Math.PI / 3.1;
  branch.position.set(0.09, 0.17, 0.05);
  drift.add(trunk, branch);
  drift.position.set(rand(-0.15, 0.15), 0, rand(-0.35, 0.35));
  drift.rotation.y = rand(0, TAU);
  tank.add(drift);

  // ----- Растения (покачиваются в animate) -----
  const plantMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f9e5a, roughness: 0.7, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x3fbf6e, roughness: 0.7, side: THREE.DoubleSide }),
  ];
  const plantSpots = [[-0.28, -0.45], [0.24, 0.4], [-0.05, -0.6], [0.2, -0.25], [-0.22, 0.55]];
  for (const [px, pz] of plantSpots) {
    const pg = new THREE.Group();
    pg.position.set(px, 0.08, pz);
    const nBlades = randInt(3, 4);
    for (let i = 0; i < nBlades; i++) {
      const h = rand(0.26, 0.48);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.028, h, 5), pick(plantMats));
      blade.scale.z = 0.4;
      blade.position.set(rand(-0.04, 0.04), h / 2, rand(-0.04, 0.04));
      blade.rotation.z = rand(-0.25, 0.25);
      blade.rotation.x = rand(-0.2, 0.2);
      pg.add(blade);
    }
    tank.add(pg);
    AQUA_PLANTS.push({ group: pg, phase: rand(0, TAU), speed: rand(1.2, 2.2), amp: rand(0.08, 0.16) });
  }

  // ----- Рыбки -----
  const fishDefs = [
    { body: 0xff8c42, fin: 0xffb37d, size: 1.0,  striped: false }, // оранжевая
    { body: 0xffc93c, fin: 0xffe08a, size: 0.85, striped: false }, // золотая
    { body: 0x4aa3ff, fin: 0x9ccfff, size: 1.1,  striped: false }, // голубая
    { body: 0xffffff, fin: 0xff8c42, size: 0.9,  striped: true },  // полосатая
    { body: 0x39d0b8, fin: 0x8fffe9, size: 0.8,  striped: false }, // бирюзовая
  ];
  for (const fd of fishDefs) {
    const g = makeFish(fd.body, fd.fin, fd.size, fd.striped);
    tank.add(g);
    FISHES.push({
      group: g, tail: g.userData.tail,
      cx: rand(-0.08, 0.08), cz: rand(-0.1, 0.1),
      ra: rand(0.12, 0.2), rb: rand(0.38, 0.52),
      yBase: rand(0.2, 0.42), yAmp: rand(0.03, 0.07),
      speed: rand(0.35, 0.7), phase: rand(0, TAU), wagPhase: rand(0, TAU),
      dirSign: Math.random() < 0.5 ? 1 : -1,
      offX: rand(-0.16, 0.16), offZ: rand(-0.25, 0.25),
      lastX: 0, lastY: 0, lastZ: 0,
    });
  }

  // ----- Улитки -----
  const snailShells = [0xb0793f, 0x8a5a3b, 0xc9a86b];
  for (let i = 0; i < 3; i++) {
    const g = makeSnail(snailShells[i]);
    tank.add(g);
    SNAILS.push({
      group: g,
      cx: rand(-0.2, 0.2), cz: rand(-0.45, 0.45),
      r: rand(0.08, 0.16), y: 0.09,
      speed: rand(0.05, 0.12), phase: rand(0, TAU),
    });
  }

  // ----- Пузырьки -----
  const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.012, 0.024), 8, 6), bubbleMat);
    const x0 = rand(-0.3, 0.3);
    b.position.set(x0, rand(0.1, 0.55), rand(-0.6, 0.6));
    tank.add(b);
    AQUA_BUBBLES.push({ mesh: b, speed: rand(0.08, 0.18), phase: rand(0, TAU), x0 });
  }
}

// Рыбка: плоское овальное тело + треугольный хвост + плавники + глазки
function makeFish(bodyColor, finColor, size, striped) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.05 });
  if (striped) {
    bodyMat.map = makeCanvasTex(64, (ctx, s) => {
      ctx.fillStyle = '#fff7ee'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#ff6b6b';
      for (let i = 0; i < 5; i++) ctx.fillRect(Math.floor(i * s / 5) + 2, 0, Math.floor(s / 10), s);
    });
    bodyMat.color.set(0xffffff);
  }
  const finMat = new THREE.MeshStandardMaterial({ color: finColor, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  // тело — вытянутый овал вдоль +z
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), bodyMat);
  body.scale.set(0.6, 0.75, 1.35);
  g.add(body);
  // хвост — конус-«плавник», растопырен назад (-z); крепление в начале координат, машет через pivot
  const tailGeo = new THREE.ConeGeometry(0.085, 0.2, 4);
  tailGeo.translate(0, -0.1, 0);
  const tailMesh = new THREE.Mesh(tailGeo, finMat);
  tailMesh.rotation.x = Math.PI / 2;
  tailMesh.scale.x = 0.4;
  const tailPivot = new THREE.Group();
  tailPivot.position.z = -0.09;
  tailPivot.add(tailMesh);
  g.add(tailPivot);
  // спинной плавник
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), finMat);
  dorsal.scale.set(0.35, 1, 1);
  dorsal.position.set(0, 0.09, -0.01);
  g.add(dorsal);
  // глазки
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.3 });
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), eyeMat);
  eL.position.set(-0.042, 0.025, 0.095);
  const eR = eL.clone(); eR.position.x = 0.042;
  g.add(eL, eR);
  g.scale.setScalar(size);
  g.userData.tail = tailPivot;
  return g;
}

// Улитка: спиральная раковина (сферы) + тельце + щупальца
function makeSnail(shellColor) {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: shellColor, roughness: 0.55, metalness: 0.1 });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), shellMat);
  s1.position.set(0, 0.05, 0);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), shellMat);
  s2.position.set(0.032, 0.075, 0.012);
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), shellMat);
  s3.position.set(0.052, 0.088, 0.02);
  g.add(s1, s2, s3);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcfc0a8, roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), bodyMat);
  body.scale.set(1.7, 0.6, 0.75);
  body.position.set(-0.055, 0.018, 0);
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), bodyMat);
  head.position.set(-0.115, 0.03, 0);
  g.add(head);
  const antMat = new THREE.MeshStandardMaterial({ color: 0xbfb098, roughness: 0.8 });
  const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 5), antMat);
  a1.position.set(-0.125, 0.065, -0.012); a1.rotation.z = 0.3;
  const a2 = a1.clone(); a2.position.z = 0.012;
  g.add(a1, a2);
  return g;
}

// ----- Аквариум в animate(): растения, рыбки, улитки, пузырьки, подсветка -----
function updateAquarium(dt) {
  if (!aquariumGroup) return;

  // Плавный переход к кормёжке и обратно
  feedBlend = damp(feedBlend, feedActive ? 1 : 0, 4, dt);

  // Растения покачиваются, как на течении
  for (const p of AQUA_PLANTS) {
    p.group.rotation.z = Math.sin(elapsed * p.speed + p.phase) * p.amp;
    p.group.rotation.x = Math.cos(elapsed * p.speed * 0.8 + p.phase) * p.amp * 0.6;
  }

  // Пузырьки всплывают и снова появляются внизу
  for (const b of AQUA_BUBBLES) {
    b.mesh.position.y += b.speed * dt;
    b.mesh.position.x = b.x0 + Math.sin(elapsed * 2 + b.phase) * 0.02;
    if (b.mesh.position.y > AQUA_WATER_TOP - 0.02) {
      b.mesh.position.y = 0.1;
      b.x0 = rand(-0.3, 0.3);
    }
  }

  // Рыбки: эллиптический патрульный путь + порыв к поверхности при кормёжке
  for (const f of FISHES) {
    f.phase += dt * f.speed * f.dirSign;
    const px = f.cx + Math.cos(f.phase) * f.ra;
    const pz = f.cz + Math.sin(f.phase) * f.rb;
    const py = f.yBase + Math.sin(elapsed * 1.3 + f.wagPhase) * f.yAmp;
    const fx = feedTarget.x + f.offX;
    const fy = feedTarget.y + Math.sin(elapsed * 3 + f.wagPhase) * 0.03;
    const fz = feedTarget.z + f.offZ;
    const x = lerp(px, fx, feedBlend);
    const y = lerp(py, fy, feedBlend);
    const z = lerp(pz, fz, feedBlend);
    // Разворачиваемся в сторону движения
    const dx = x - f.lastX, dz = z - f.lastZ;
    if (dx * dx + dz * dz > 1e-8) {
      const targetYaw = Math.atan2(dx, dz);
      f.group.rotation.y = dampAngle(f.group.rotation.y, targetYaw, 8, dt);
    }
    f.group.position.set(x, y, z);
    f.lastX = x; f.lastY = y; f.lastZ = z;
    // Хвост машет быстрее, когда рыбки носятся за кормом
    const wagSpeed = feedBlend > 0.5 ? 14 : 8;
    f.tail.rotation.y = Math.sin(elapsed * wagSpeed + f.wagPhase) * (0.5 + feedBlend * 0.3);
  }

  // Улитки очень медленно ползают по дну
  for (const s of SNAILS) {
    s.phase += dt * s.speed;
    const x = s.cx + Math.cos(s.phase) * s.r;
    const z = s.cz + Math.sin(s.phase) * s.r * 0.6;
    s.group.position.set(x, s.y, z);
    s.group.rotation.y = Math.atan2(-Math.sin(s.phase), Math.cos(s.phase) * 0.6);
  }

  // Мягкое мерцание подсветки воды
  if (AQUA_WATER_LIGHT) AQUA_WATER_LIGHT.intensity = 0.85 + 0.15 * Math.sin(elapsed * 1.7);
}

// ----- 🎄 Пушистая ёлка с подарками и мерцающей гирляндой -----
function buildChristmasTree() {
  const tree = new THREE.Group();
  tree.position.set(TREE_POS.x, 0, TREE_POS.z);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9 });
  // подставка и ствол
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.1, 18), trunkMat);
  base.position.y = 0.05; base.receiveShadow = true;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.55, 10), trunkMat);
  trunk.position.y = 0.32;
  tree.add(base, trunk);
  // 4 яруса «пушистых» конусов
  const greens = [0x2f7d3f, 0x37904b, 0x2f7d3f, 0x3a9a52];
  const TIERS = [
    { y0: 0.12, h: 1.10, R: 0.95 },
    { y0: 1.05, h: 0.95, R: 0.72 },
    { y0: 1.85, h: 0.85, R: 0.52 },
    { y0: 2.55, h: 0.75, R: 0.34 },
  ];
  TIERS.forEach((tier, i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.R, tier.h, 9),
      new THREE.MeshStandardMaterial({ color: greens[i], roughness: 0.95, flatShading: true }));
    cone.position.y = tier.y0 + tier.h / 2;
    cone.castShadow = true;
    tree.add(cone);
  });
  // золотая звезда на макушке (лёгкое свечение)
  treeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffd75e, emissive: 0xffc94a, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.5,
    }));
  treeStar.scale.set(1, 1.45, 1);
  treeStar.position.y = 3.48;
  tree.add(treeStar);
  // разноцветные блестящие шары
  const ballCols = [0xe74c3c, 0xf1c40f, 0x3498db, 0xe67ce6, 0xff8fa3];
  const ballGeo = new THREE.SphereGeometry(0.075, 10, 8);
  for (let i = 0; i < 16; i++) {
    const tier = TIERS[i % TIERS.length];
    const f = rand(0.18, 0.8); // доля высоты яруса
    const y = tier.y0 + f * tier.h;
    const a = rand(0, TAU);
    const r = tier.R * (1 - f) + 0.03;
    const b = new THREE.Mesh(ballGeo,
      new THREE.MeshStandardMaterial({ color: pick(ballCols), roughness: 0.25, metalness: 0.55 }));
    b.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(b);
  }
  // гирлянда-спираль из огоньков (мерцает в animate())
  const bulbCols = [0xffe9a8, 0xff6b6b, 0xffd75e, 0x7fd8ff];
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const treeR = y => { // радиус силуэта ёлки на высоте y
    let r = 0.1;
    for (const tr of TIERS) if (y >= tr.y0 && y <= tr.y0 + tr.h) r = Math.max(r, tr.R * (1 - (y - tr.y0) / tr.h));
    return r;
  };
  for (let i = 0; i < 22; i++) {
    const y = 0.45 + (2.9 - 0.45) * i / 21;
    const a = i * 2.4; // «золотой угол» — лампочки ровно по спирали
    const col = bulbCols[i % bulbCols.length];
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.4 });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    const r = treeR(y) + 0.05;
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(bulb);
    TREE_BULBS.push({ mat, phase: rand(0, TAU), speed: rand(1.6, 2.6) });
  }
  // подарочные коробки у основания
  const gifts = [
    { x: 0.75, z: 0.55, s: 0.46, h: 0.34, col: 0xe74c3c, rib: 0xf1c40f, rot: 0.4 },
    { x: -0.55, z: -0.7, s: 0.38, h: 0.44, col: 0x3498db, rib: 0xff8fa3, rot: -0.3 },
    { x: -0.5, z: 0.6, s: 0.34, h: 0.28, col: 0x9b59b6, rib: 0xf1c40f, rot: 0.9 },
  ];
  for (const g of gifts) {
    const box = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(g.s, g.h, g.s),
      new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.6 }));
    body.position.y = g.h / 2; body.castShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(g.s + 0.05, 0.07, g.s + 0.05),
      new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.55 }));
    lid.position.y = g.h + 0.03;
    const ribMat = new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.4, metalness: 0.3 });
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(g.s + 0.06, 0.02, 0.07), ribMat);
    rib1.position.y = g.h + 0.075;
    const rib2 = rib1.clone(); rib2.rotation.y = Math.PI / 2;
    box.add(body, lid, rib1, rib2);
    box.position.set(g.x, 0, g.z);
    box.rotation.y = g.rot;
    tree.add(box);
  }
  roomGroup.add(tree);
}

// ----- 🎄 Гирлянда вдоль верхнего края задней стены -----
function buildWallGarland() {
  const cols = [0xff6b6b, 0xffd75e, 0x7dff9e, 0x7fd8ff, 0xffe9a8];
  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const pts = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const x = -6 + 12 * i / (N - 1);
    const y = 5.15 + 0.16 * Math.sin(x * 1.9); // лёгкая волна
    pts.push(new THREE.Vector3(x, y, -6.08));
    const col = cols[i % cols.length];
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.4 });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(x, y, -6.08);
    roomGroup.add(bulb);
    WALL_GARLAND.push({ mat, phase: i * 0.55 }); // «бегущая» волна вдоль стены
  }
  // проволочка между лампочками
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x3a3a44 }));
  roomGroup.add(wire);
}

// ----- 🎄 Венок с красным бантом на входной двери (открывается вместе с ней) -----
function buildDoorWreath() {
  const wreath = new THREE.Group();
  wreath.position.set(-0.55, 1.78, 0.1); // центр дверного полотна (локальные координаты doorPivot)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.08, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0x2f7d3f, roughness: 0.95 }));
  wreath.add(ring);
  // ягоды
  const berryGeo = new THREE.SphereGeometry(0.032, 8, 6);
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd63b3b, roughness: 0.4 });
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + 0.3;
    const berry = new THREE.Mesh(berryGeo, berryMat);
    berry.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, rand(-0.04, 0.04));
    wreath.add(berry);
  }
  // красный бант сверху венка
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xd63b3b, roughness: 0.5 });
  const loopGeo = new THREE.BoxGeometry(0.14, 0.07, 0.035);
  const loop1 = new THREE.Mesh(loopGeo, bowMat);
  loop1.position.set(-0.06, 0.3, 0.05); loop1.rotation.z = 0.5;
  const loop2 = new THREE.Mesh(loopGeo, bowMat);
  loop2.position.set(0.06, 0.3, 0.05); loop2.rotation.z = -0.5;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), bowMat);
  knot.position.set(0, 0.29, 0.06);
  wreath.add(loop1, loop2, knot);
  doorPivot.add(wreath);
}

// ----- 🎄 Пара красных носков у кровати -----
function buildStockings() {
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd63b3b, roughness: 0.7 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  for (const [sx, rot] of [[3.05, 0.25], [3.78, -0.3]]) {
    const st = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 10), cuffMat);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.062, 0.26, 10), redMat);
    leg.position.y = -0.17;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), redMat);
    foot.scale.set(0.95, 0.72, 1.5);
    foot.position.set(0, -0.3, 0.07);
    st.add(cuff, leg, foot);
    st.position.set(sx, 0.42, -2.8); // у переднего края кровати
    st.rotation.y = rot;
    st.rotation.x = 0.08;
    roomGroup.add(st);
  }
}

// ----- мячик и миска с водой -----
function buildProps() {
  const ballTex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#c8e04a'; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-s * 0.3, s / 2, s * 0.75, -Math.PI / 3, Math.PI / 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(s * 1.3, s / 2, s * 0.75, Math.PI * 2 / 3, Math.PI * 4 / 3); ctx.stroke();
  });
  ballTex.encoding = THREE.sRGBEncoding;
  ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16),
    new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.7 }));
  ball.position.set(BALL_HOME.x, BALL_HOME.y, BALL_HOME.z);
  ball.castShadow = true;
  roomGroup.add(ball);

  waterBowl = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.22, 20),
    new THREE.MeshStandardMaterial({ color: 0x7fb7ff, roughness: 0.35 }));
  bowl.position.y = 0.11; bowl.castShadow = true;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20),
    new THREE.MeshStandardMaterial({ color: 0x3fa9f5, roughness: 0.1, metalness: 0.2 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.2;
  waterBowl.add(bowl, water);
  waterBowl.visible = false;
  roomGroup.add(waterBowl);
}
// ---------- Парк (локация для выгула) ----------
function buildPark() {
  parkGroup = new THREE.Group();
  parkGroup.visible = false;
  scene.add(parkGroup);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(26, 48),
    new THREE.MeshStandardMaterial({ map: makeGrassTexture(), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  parkGroup.add(ground);

  // тропинка
  const path = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.6, 40),
    new THREE.MeshStandardMaterial({ color: 0xe8d5a3, roughness: 1 }));
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.015;
  path.receiveShadow = true;
  parkGroup.add(path);

  // деревья (дубы и ели)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.9 });
  for (let i = 0; i < 16; i++) {
    const a = rand(0, TAU);
    const r = rand(9, 21);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // случайные деревья не растут в огороде, у клумбы с плотовым деревом и на пасеке
    if (Math.hypot(x - GARDEN_POS.x, z - GARDEN_POS.z) < 3.2) continue;
    if (Math.hypot(x - TREEBED_POS.x, z - TREEBED_POS.z) < 2.8) continue;
    if (Math.hypot(x - APIARY_POS.x, z - APIARY_POS.z) < 3.4) continue;
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.4, 8), trunkMat);
    trunk.position.y = 0.7;
    trunk.castShadow = true;
    tree.add(trunk);
    if (Math.random() < 0.5) {
      // ёлка
      for (let k = 0; k < 3; k++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1 - k * 0.28, 1.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x3e7d3a, roughness: 0.9 }));
        cone.position.y = 1.6 + k * 0.8;
        cone.castShadow = true;
        tree.add(cone);
      }
    } else {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(rand(0.9, 1.3), 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x5f9e46, roughness: 0.9 }));
      crown.position.y = 2.0;
      crown.castShadow = true;
      tree.add(crown);
    }
    parkGroup.add(tree);
  }

  // цветы
  const petalCols = [0xff6b81, 0xffd93d, 0xffffff, 0xc084fc];
  for (let i = 0; i < 40; i++) {
    const a = rand(0, TAU);
    const r = rand(4, 18);
    const f = new THREE.Group();
    const fx = Math.cos(a) * r, fz = Math.sin(a) * r;
    // цветы не сажаем в огороде, вокруг клумбы и на поляне пасеки
    if (Math.hypot(fx - GARDEN_POS.x, fz - GARDEN_POS.z) < 2.4) continue;
    if (Math.hypot(fx - TREEBED_POS.x, fz - TREEBED_POS.z) < 2.0) continue;
    if (Math.hypot(fx - APIARY_POS.x, fz - APIARY_POS.z) < 2.6) continue;
    f.position.set(fx, 0, fz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 6),
      new THREE.MeshStandardMaterial({ color: 0x4ca65e }));
    stem.position.y = 0.125;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshStandardMaterial({ color: pick(petalCols), roughness: 0.7 }));
    head.position.y = 0.28;
    f.add(stem, head);
    parkGroup.add(f);
  }

  // пруд
  const pond = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24),
    new THREE.MeshStandardMaterial({ color: 0x4aa3d8, roughness: 0.15, metalness: 0.3 }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(8, 0.03, -6);
  parkGroup.add(pond);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.14, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xb0a08a, roughness: 1 }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(8, 0.05, -6);
  parkGroup.add(rim);

  // облака
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 4; i++) {
    const cloud = new THREE.Group();
    const n = randInt(2, 3);
    for (let k = 0; k < n; k++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rand(0.6, 1.1), 10, 8), cloudMat);
      puff.position.set(k * rand(0.7, 1.0), rand(-0.1, 0.2), rand(-0.2, 0.2));
      puff.scale.y = 0.6;
      cloud.add(puff);
    }
    cloud.position.set(rand(-20, 20), rand(8, 13), rand(-20, 20));
    cloud.userData.speed = rand(0.15, 0.5);
    CLOUDS.push(cloud);
    parkGroup.add(cloud);
  }

  // звёзды (ночью)
  const pts = [];
  for (let i = 0; i < 400; i++) {
    const a = rand(0, TAU);
    const el = rand(0.15, 1.4);
    pts.push(Math.cos(a) * Math.cos(el) * 55, Math.sin(el) * 55, Math.sin(a) * Math.cos(el) * 55);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  PARK_STARS_MAT = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0, fog: false });
  parkGroup.add(new THREE.Points(starGeo, PARK_STARS_MAT));

  // 🌱 интерактивные садовые зоны: деревянный огород и клумба с плодовым деревом
  buildGardenZones();

  // 🍯 пасека: ульи, клумба медоносных цветов, бочонок мёда и живые пчёлы
  buildApiary();
}

// ---------- Точки появления и размещения ----------
function clampToRoom(v) {
  v.x = clamp(v.x, -5.2, 5.2);
  v.z = clamp(v.z, -5.2, 5.2);
  // не ставим питомца внутрь кровати
  if (Math.abs(v.x - BED.x) < 1.45 && Math.abs(v.z - BED.z) < 1.0) v.z = BED.z + 1.1;
  return v;
}

function randomRoomSpot(minR = 1.0, maxR = 4.2) {
  for (let i = 0; i < 30; i++) {
    const a = rand(0, TAU);
    const r = rand(minR, maxR);
    const v = clampToRoom(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r + 0.5));
    // не в кровати, не в торшере и не под новогодней ёлкой (с подарками)
    if (Math.abs(v.x - BED.x) < 1.6 && Math.abs(v.z - BED.z) < 1.15) continue;
    if (Math.hypot(v.x + 4.7, v.z + 4.5) < 0.9) continue;
    if (Math.hypot(v.x - TREE_POS.x, v.z - TREE_POS.z) < 1.5) continue;
    if (Math.hypot(v.x - AQUA_POS.x, v.z - AQUA_POS.z) < 1.4) continue; // обходим аквариум
    return v;
  }
  return new THREE.Vector3(0, 0, 1);
}

function ringSpot(from, minD, maxD) {
  for (let i = 0; i < 20; i++) {
    const a = rand(0, TAU);
    const d = rand(minD, maxD);
    const v = clampToRoom(new THREE.Vector3(from.x + Math.cos(a) * d, 0, from.z + Math.sin(a) * d));
    if (v.distanceTo(from) > minD * 0.7) return v;
  }
  return clampToRoom(new THREE.Vector3(from.x + 1, 0, from.z + 1));
}

function randomParkSpot() {
  for (let i = 0; i < 30; i++) {
    const a = rand(0, TAU);
    const r = rand(3.5, 14);
    const v = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (Math.hypot(v.x - 8, v.z + 6) < 3.6) continue; // обходим пруд
    if (Math.hypot(v.x - GARDEN_POS.x, v.z - GARDEN_POS.z) < 2.8) continue; // обходим огород
    if (Math.hypot(v.x - TREEBED_POS.x, v.z - TREEBED_POS.z) < 2.2) continue; // обходим клумбу
    if (Math.hypot(v.x - APIARY_POS.x, v.z - APIARY_POS.z) < 3.0) continue; // обходим пасеку
    return v;
  }
  return new THREE.Vector3(5, 0, 0);
}

// ---------- Мусор (появляется со временем) ----------
const trashPiles = [];

function buildTrash(type) {
  const g = new THREE.Group();
  if (type === 'paper') {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.95, flatShading: true }));
    m.position.y = 0.18;
    m.scale.set(1, 0.7, 1);
    m.castShadow = true;
    g.add(m);
  } else if (type === 'banana') {
    const peelMat = new THREE.MeshStandardMaterial({ color: 0xf5d547, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const peel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.1), peelMat);
      peel.position.y = 0.04;
      peel.rotation.y = i * (TAU / 3);
      peel.rotation.z = 0.25;
      peel.castShadow = true;
      g.add(peel);
    }
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xb08850, roughness: 0.9 }));
    box.position.y = 0.16;
    box.rotation.y = rand(0, TAU);
    box.castShadow = true;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xd9c6a8, roughness: 0.7 }));
    tape.position.y = 0.16;
    tape.rotation.y = box.rotation.y;
    g.add(box, tape);
  }
  g.userData.type = type;
  return g;
}

function spawnTrash() {
  if (trashPiles.length >= 6) return;
  const spot = randomRoomSpot(1.2, 4.6);
  if (P.group.position.distanceTo(spot) < 1.2) return;
  const type = pick(['paper', 'banana', 'box']);
  const pile = buildTrash(type);
  pile.position.copy(spot);
  roomGroup.add(pile);
  trashPiles.push(pile);
  if (currentLocation === 'room') {
    sparkleBurst(spot.clone().add(new THREE.Vector3(0, 0.3, 0)));
    toast('🗑️ Появился мусор…');
  }
}

function restoreTrash(list) {
  for (const t of list) {
    const pile = buildTrash(t.type || 'paper');
    pile.position.set(t.x || 0, 0, t.z || 0);
    roomGroup.add(pile);
    trashPiles.push(pile);
  }
}
// ---------- Питомец ----------
const P = {
  group: null, inner: null, head: null, body: null,
  earL: null, earR: null, earBaseL: 0.25, earBaseR: -0.25,
  earTw: 0, earDroop: 0,
  eyeL: null, eyeR: null, mouth: null, pupilL: null, pupilR: null,
  armL: null, armR: null, footL: null, footR: null, legL: null, legR: null, tail: null,
  wingL: null, wingR: null, // крылышки Пчёлки Жужи (хлопанье в updatePet)
  vest: null, // космический скафандр Звёздика (прячется при надевании кирасы)
  collar: null, // красный ошейник Дружка (прячется при надевании кирасы)
  tailBoost: 0, // таймер особенно задорного хвоста Дружка (когда его гладят или кормят)
  bodyBase: null, // базовый масштаб тела (дыхание в updatePet отсчитывает от него)
  headYaw: 0, headPitch: 0, headYawTarget: 0, headPitchTarget: 0,
  targetYaw: 0, forceHead: false, scaleLock: false,
  blinkT: 0, zzzT: 0, idleT: rand(4, 8), sickT: rand(2, 5),
};

// Полная пересборка модели питомца под state.activeChar
// (Пуфик ↔ Зайка Попрыгайка ↔ Звёздик ↔ Дружок ↔ Пчёлка Жужа).
// Все купленные аксессуары и надетые вещи при этом не теряются:
// после построения заново вызываются buildAccessories() и applyWardrobe().
function rebuildPetModel() {
  if (!P.inner) return;
  // убираем старые меши (тело, голова, лапки + все accessories-дети) и освобожаем память
  for (const c of [...P.inner.children]) {
    P.inner.remove(c);
    c.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.dispose();
      }
    });
  }
  P.furMat = null;
  P.pupilL = P.pupilR = null;
  P.legL = P.legR = null;
  P.wingL = P.wingR = null;
  P.vest = null;
  P.collar = null;
  if (state.activeChar === 'buba') buildBubaModel();
  else if (state.activeChar === 'dns') buildDnsModel();
  else if (state.activeChar === 'dog') buildDogModel();
  else if (state.activeChar === 'bee') buildBeeModel();
  else buildPufikModel();
  buildAccessories(); // шляпы/очки/доспехи строятся заново под новую мордочку
  applyWardrobe();    // …и сразу возвращаются на питомца + применяется окрас
  setMouthMood(state.sick); // больной питомец сразу с грустной мордочкой
  if (state.sleeping) applySleepPose(); // не теряем позу сна при переключении
}

function buildPet() {
  P.group = new THREE.Group();
  P.inner = new THREE.Group();
  P.group.add(P.inner);
  scene.add(P.group);
  P.group.position.set(0, 0, 0.5);
  rebuildPetModel();
}

function buildPufikModel() {
  const mat = new THREE.MeshStandardMaterial({ color: 0x9be8d8, roughness: 0.65 });
  const matCream = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.7 });
  const matPink = new THREE.MeshStandardMaterial({ color: 0xffb3c1, roughness: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2b2b35, roughness: 0.35 });
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  P.furMat = mat; // материал шерсти — перекрашивается в гардеробе
  P.bodyBase = new THREE.Vector3(1, 1.08, 0.92);
  P.earBaseL = 0.25; P.earBaseR = -0.25;

  // тело
  P.body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 18), mat);
  P.body.position.y = 0.9;
  P.body.scale.set(1, 1.08, 0.92);
  P.body.castShadow = true;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), matCream);
  belly.position.set(0, 0.75, 0.38);
  belly.scale.set(0.9, 1.0, 0.55);
  P.inner.add(P.body, belly);

  // голова
  P.head = new THREE.Group();
  P.head.position.y = 1.95;
  P.inner.add(P.head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 18), mat);
  skull.scale.set(1.05, 0.95, 0.95);
  skull.castShadow = true;
  P.head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), matCream);
  muzzle.position.set(0, -0.12, 0.5);
  muzzle.scale.set(1.15, 0.8, 0.9);
  P.head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), matPink);
  nose.position.set(0, -0.06, 0.66);
  P.head.add(nose);

  // ушки
  const earGeo = new THREE.ConeGeometry(0.16, 0.45, 12);
  P.earL = new THREE.Mesh(earGeo, mat);
  P.earL.position.set(-0.32, 0.55, 0);
  P.earL.rotation.z = P.earBaseL;
  P.earL.castShadow = true;
  const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 10), matPink);
  earIn.position.set(0, -0.03, 0.06);
  P.earL.add(earIn);
  P.earR = new THREE.Mesh(earGeo, mat);
  P.earR.position.set(0.32, 0.55, 0);
  P.earR.rotation.z = P.earBaseR;
  P.earR.castShadow = true;
  const earIn2 = earIn.clone();
  P.earR.add(earIn2);
  P.head.add(P.earL, P.earR);

  // глаза
  const eyeGeo = new THREE.SphereGeometry(0.09, 12, 10);
  P.eyeL = new THREE.Group();
  P.eyeL.position.set(-0.22, 0.12, 0.5);
  const eL = new THREE.Mesh(eyeGeo, matDark);
  const gL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), matWhite);
  gL.position.set(0.03, 0.03, 0.07);
  P.eyeL.add(eL, gL);
  P.eyeR = new THREE.Group();
  P.eyeR.position.set(0.22, 0.12, 0.5);
  const eR = new THREE.Mesh(eyeGeo, matDark);
  const gR = gL.clone();
  P.eyeR.add(eR, gR);
  P.head.add(P.eyeL, P.eyeR);

  // щёчки
  const cheekGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const chL = new THREE.Mesh(cheekGeo, matPink); chL.position.set(-0.36, -0.08, 0.42); chL.scale.z = 0.5;
  const chR = chL.clone(); chR.position.x = 0.36;
  P.head.add(chL, chR);

  // ротик: полуторус, улыбка (rotation.z = π) или грусть (0)
  P.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 10, 20, Math.PI), matDark);
  P.mouth.position.set(0, -0.2, 0.55);
  P.mouth.rotation.z = Math.PI;
  P.head.add(P.mouth);

  // лапки
  const armGeo = new THREE.SphereGeometry(0.17, 12, 10);
  P.armL = new THREE.Mesh(armGeo, mat);
  P.armL.position.set(-0.78, 1.05, 0.1);
  P.armL.scale.set(0.85, 1.15, 0.85);
  P.armL.castShadow = true;
  P.armR = new THREE.Mesh(armGeo, mat);
  P.armR.position.set(0.78, 1.05, 0.1);
  P.armR.scale.set(0.85, 1.15, 0.85);
  P.armR.castShadow = true;
  P.inner.add(P.armL, P.armR);

  // ножки
  const footGeo = new THREE.SphereGeometry(0.2, 12, 10);
  P.footL = new THREE.Mesh(footGeo, mat);
  P.footL.position.set(-0.34, 0.22, 0.1);
  P.footL.scale.set(1, 0.65, 1.2);
  P.footL.castShadow = true;
  P.footR = new THREE.Mesh(footGeo, mat);
  P.footR.position.set(0.34, 0.22, 0.1);
  P.footR.scale.set(1, 0.65, 1.2);
  P.footR.castShadow = true;
  P.inner.add(P.footL, P.footR);

  // хвостик
  P.tail = new THREE.Group();
  P.tail.position.set(0, 0.8, -0.7);
  const tailBall = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matCream);
  tailBall.position.set(0, 0.05, -0.12);
  tailBall.castShadow = true;
  P.tail.add(tailBall);
  P.inner.add(P.tail);
}

// Зайка Попрыгайка — очаровательный пушистый заячик в стиле «чиби»: белоснежное
// тельце с кремовым животиком, пухлая голова с мягкими щёчками и хохолком на лбу,
// большие добрые глаза с ярко-синими радужками и бликами, розовый носик-сердечко,
// румяные щёчки, приветливая улыбка с передними зубками, высокие заячьи ушки
// с нежно-розовой серединкой (правое — чуть игриво согнуто на кончике), мягкие
// лапки с розовыми подушечками на пяточках и круглый хвостик-помпон.
// Технический id персонажа — 'buba' (сохранён для совместимости со старыми
// сохранениями). Все узлы анимаций (armL/R, footL/R, earL/R, eyeL/R, mouth,
// tail, furMat, bodyBase) заполняются так же, как у Пуфика, — ходьба, сон,
// рыбалка и оружие работают без правок.
function buildBubaModel() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }); // белоснежная шерсть (furMat — перекрашивается окрасом)
  const matCream = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.75 }); // кремовое пятнышко на животике
  const matInner = new THREE.MeshStandardMaterial({ color: 0xffb8ca, roughness: 0.6 }); // нежно-розовая серединка ушей
  const matNose = new THREE.MeshStandardMaterial({ color: 0xff9ebb, roughness: 0.45 }); // носик-сердечко и подушечки на пяточках
  const matBlush = new THREE.MeshStandardMaterial({ color: 0xffc1cc, roughness: 0.7 }); // румяные щёчки
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const matBlue = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.25 }); // ярко-синие радужки
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2b2b35, roughness: 0.35 });
  P.furMat = mat;
  P.bodyBase = new THREE.Vector3(1, 1.06, 0.94);
  P.earBaseL = 0.16; P.earBaseR = -0.16;

  // тело: округлый пушистый животик
  P.body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 18), mat);
  P.body.position.y = 0.9;
  P.body.scale.set(1, 1.06, 0.94);
  P.body.castShadow = true;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), matCream);
  belly.position.set(0, 0.74, 0.4);
  belly.scale.set(0.9, 1.0, 0.55);
  P.inner.add(P.body, belly);

  // голова: пухлая, чуть шире живота, с мягкими щёчками
  P.head = new THREE.Group();
  P.head.position.y = 1.95;
  P.inner.add(P.head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 18), mat);
  skull.scale.set(1.05, 0.98, 0.95);
  skull.castShadow = true;
  P.head.add(skull);
  // щёчки-пушинки
  const cheekGeo = new THREE.SphereGeometry(0.13, 12, 10);
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(cheekGeo, mat);
    c.position.set(0.46 * s, -0.16, 0.16);
    c.scale.set(1, 0.9, 0.85);
    P.head.add(c);
  }
  // хохолок на лбу: три мягких пучка
  const tuftGeo = new THREE.SphereGeometry(0.09, 10, 8);
  const tf1 = new THREE.Mesh(tuftGeo, mat);
  tf1.position.set(0, 0.56, 0.12);
  tf1.scale.set(1, 1.25, 0.9);
  const tf2 = new THREE.Mesh(tuftGeo, mat);
  tf2.position.set(-0.13, 0.52, 0.1);
  tf2.scale.setScalar(0.8);
  const tf3 = tf2.clone();
  tf3.position.x = 0.13;
  P.head.add(tf1, tf2, tf3);

  // глаза: большие и добрые — белые, с ярко-синими радужками и двумя бликами в каждом
  function makeEye(s) {
    const eye = new THREE.Group();
    eye.position.set(0.22 * s, 0.12, 0.48);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), matWhite);
    white.scale.set(0.95, 1.12, 0.55);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), matBlue);
    iris.position.set(0, -0.005, 0.06);
    iris.scale.set(1, 1.15, 0.5);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), matDark);
    pupil.position.set(0, -0.005, 0.095);
    pupil.scale.set(1, 1.2, 0.5);
    const spark1 = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), matWhite);
    spark1.position.set(0.035, 0.05, 0.11);
    const spark2 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), matWhite);
    spark2.position.set(-0.03, -0.03, 0.11);
    eye.add(white, iris, pupil, spark1, spark2);
    return { eye, pupil };
  }
  const eL = makeEye(-1);
  P.eyeL = eL.eye; P.pupilL = eL.pupil;
  const eR = makeEye(1);
  P.eyeR = eR.eye; P.pupilR = eR.pupil;
  P.head.add(P.eyeL, P.eyeR);

  // носик-сердечко: две мягкие дольки и остриё-капелька
  const nose = new THREE.Group();
  nose.position.set(0, -0.03, 0.56);
  const lobeGeo = new THREE.SphereGeometry(0.035, 10, 8);
  const lobeL = new THREE.Mesh(lobeGeo, matNose);
  lobeL.position.set(-0.026, 0.018, 0);
  const lobeR = lobeL.clone();
  lobeR.position.x = 0.026;
  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.07, 12), matNose);
  noseTip.rotation.x = Math.PI; // остриём вниз
  noseTip.position.set(0, -0.02, 0);
  nose.add(lobeL, lobeR, noseTip);
  P.head.add(nose);

  // румяные щёчки
  const blushGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const blL = new THREE.Mesh(blushGeo, matBlush);
  blL.position.set(-0.38, -0.08, 0.42);
  blL.scale.set(1, 0.8, 0.5);
  const blR = blL.clone();
  blR.position.x = 0.38;
  P.head.add(blL, blR);

  // ротик: приветливая улыбка — полуторус, повёрнутый на π (грусть/болезнь — 0).
  // Два закруглённых передних зубка закреплены на P.head, а не на рту: они
  // остаются на месте, когда рот переворачивается при грусти.
  P.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 10, 20, Math.PI), matDark);
  P.mouth.position.set(0, -0.18, 0.55);
  P.mouth.rotation.z = Math.PI;
  P.head.add(P.mouth);
  const toothGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const tL = new THREE.Mesh(toothGeo, matWhite);
  tL.position.set(-0.034, -0.145, 0.565);
  tL.scale.set(0.85, 1.25, 0.6);
  const tR = tL.clone();
  tR.position.x = 0.034;
  P.head.add(tL, tR);

  // ушки: высокие мягкие заячьи ушки с нежно-розовой серединкой. Группа —
  // в основании ушка, поэтому updatePet может «ронять» их через rotation.z
  // (грусть/болезнь), а на бегу ушки забавно покачиваются. Левое — прямое,
  // правое — чуть игриво согнуто на кончике.
  function makeEar(s, bent) {
    const ear = new THREE.Group();
    ear.position.set(0.24 * s, 0.5, -0.02);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), mat);
    outer.scale.set(0.62, 2.9, 0.42);
    outer.position.set(0, 0.44, 0);
    outer.castShadow = true;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), matInner);
    inner.scale.set(0.5, 2.5, 0.3);
    inner.position.set(0, 0.44, 0.05);
    ear.add(outer, inner);
    if (bent) {
      // игривый загнутый кончик: второй сегмент, повёрнутый в сторону
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat);
      tip.scale.set(0.6, 1.5, 0.4);
      tip.position.set(0.16 * s, 0.82, 0);
      tip.rotation.z = -0.7 * s;
      const tipIn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), matInner);
      tipIn.scale.set(0.5, 1.3, 0.3);
      tipIn.position.set(0.18 * s, 0.82, 0.045);
      tipIn.rotation.z = -0.7 * s;
      ear.add(tip, tipIn);
    }
    return ear;
  }
  P.earL = makeEar(-1, false);
  P.earL.rotation.z = P.earBaseL;
  P.earR = makeEar(1, true);
  P.earR.rotation.z = P.earBaseR;
  P.head.add(P.earL, P.earR);

  // ручки: мягые белые. Группа — в «плечевом» узле (±0.72, 1.05, 0.1), как у
  // других персонажей: ходьба и прыжок двигают именно эти координаты, а к
  // P.armR крепятся меч/удочка/копьё через weaponHolder. Лапка — группа без
  // масштаба, поэтому оружие не требует компенсации.
  function makeArm(s) {
    const arm = new THREE.Group();
    arm.position.set(0.72 * s, 1.05, 0.1);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat);
    shoulder.position.set(0, 0.08, -0.02);
    shoulder.scale.set(1, 0.9, 0.9);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.22, 10), mat);
    limb.position.set(0, 0.06, 0.08);
    limb.rotation.x = -1.0; // от плеча вперёд-вниз к лапке
    limb.castShadow = true;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), mat);
    paw.position.set(0, 0, 0.17);
    paw.scale.set(1, 0.9, 1.1);
    arm.add(shoulder, limb, paw);
    return arm;
  }
  P.armL = makeArm(-1);
  P.armR = makeArm(1);
  P.inner.add(P.armL, P.armR);

  // задние лапки: крупные мягкие ступни с розовыми подушечками на пяточках.
  // Группа стопы — в узле (±0.34, 0.22, 0.1): ходьба двигает именно footL/footR,
  // поэтому legL/legR — это те же группы
  function makeFoot(s) {
    const foot = new THREE.Group();
    foot.position.set(0.34 * s, 0.22, 0.1);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 10), mat);
    leg.position.set(0, 0.18, -0.02);
    leg.castShadow = true;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mat);
    paw.position.set(0, -0.04, 0.14);
    paw.scale.set(0.9, 0.5, 1.7);
    paw.castShadow = true;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), matNose);
    pad.position.set(0, -0.06, -0.21);
    pad.scale.set(1, 0.55, 0.8);
    foot.add(leg, paw, pad);
    return foot;
  }
  P.footL = makeFoot(-1);
  P.footR = makeFoot(1);
  P.legL = P.footL; P.legR = P.footR;
  P.inner.add(P.footL, P.footR);

  // хвостик: круглый пушистый помпон сзади
  P.tail = new THREE.Group();
  P.tail.position.set(0, 0.78, -0.68);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mat);
  pom.position.set(0, 0.04, -0.1);
  pom.scale.set(1, 0.95, 0.9);
  pom.castShadow = true;
  const fluffGeo = new THREE.SphereGeometry(0.09, 10, 8);
  const fl1 = new THREE.Mesh(fluffGeo, mat);
  fl1.position.set(0.06, 0.12, -0.16);
  const fl2 = new THREE.Mesh(fluffGeo, mat);
  fl2.position.set(-0.05, -0.02, -0.18);
  fl2.scale.setScalar(0.85);
  P.tail.add(pom, fl1, fl2);
  P.inner.add(P.tail);
}

// Пчёлка Жужа — весёлая пушистая пчёлка: жёлтое тельце с тёмными полосками,
// круглая голова с большими добрыми глазами и румяными щёчками, кучерявый
// золотистый хохолок, усики-антенны со золотыми шариками (служат ушками),
// полупрозрачные жемчужно-голубые крылышки (хлопочут в updatePet), тёмные
// ботиночки и жал-игла сзади. Пропорции мордочки — как у Пуфика, поэтому
// шапки, очки и кираса садятся без подгонок. Все узлы анимаций заполняются
// так же, как у остальных персонажей, — ходьба, сон, рыбалка и оружие работают.
function buildBeeModel() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }); // жёлтая шерсть (furMat — перекрашивается окрасом)
  const matStripe = new THREE.MeshStandardMaterial({ color: 0x271e1b, roughness: 0.5 }); // тёмные полоски, усики, ботиночки
  const matFluff = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.9 }); // пушистый воротничок
  const matGold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 }); // хохолок и шарики на усиках
  const matPink = new THREE.MeshStandardMaterial({ color: 0xffc1cc, roughness: 0.7 }); // румяные щёчки
  const matNose = new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.5 }); // маленький тёмно-коричневый носик
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2b2b35, roughness: 0.35 });
  const matWing = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, transparent: true, opacity: 0.55, roughness: 0.15, side: THREE.DoubleSide,
  }); // жемчужно-голубые полупрозрачные крылышки
  P.furMat = mat;
  P.bodyBase = new THREE.Vector3(1, 1.08, 0.92);
  P.earBaseL = 0.35; P.earBaseR = -0.35;

  // тело: округлое жёлтое тельце с тёмными полосками-кольцами. Полоски —
  // дети P.body, поэтому дышат вместе с телом и не отклеиваются при анимации
  P.body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 18), mat);
  P.body.position.y = 0.9;
  P.body.scale.set(1, 1.08, 0.92);
  P.body.castShadow = true;
  const stripeGeo = (r, t) => new THREE.TorusGeometry(r, t, 10, 28);
  const stripeMid = new THREE.Mesh(stripeGeo(0.79, 0.06), matStripe);
  stripeMid.rotation.x = Math.PI / 2;
  const stripeUp = new THREE.Mesh(stripeGeo(0.72, 0.052), matStripe);
  stripeUp.rotation.x = Math.PI / 2;
  stripeUp.position.y = 0.34;
  const stripeLow = stripeUp.clone();
  stripeLow.position.y = -0.34;
  P.body.add(stripeMid, stripeUp, stripeLow);
  P.inner.add(P.body);

  // пушистый белый воротничок на стыке головы и тела
  const collarGeo = new THREE.SphereGeometry(0.095, 10, 8);
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    const f = new THREE.Mesh(collarGeo, matFluff);
    f.position.set(0.44 * Math.sin(a), 1.58 + 0.02 * Math.sin(a * 3), 0.44 * Math.cos(a));
    f.scale.setScalar(0.9 + 0.15 * Math.sin(a * 2 + 1));
    P.inner.add(f);
  }

  // голова: круглая, как у Пуфика — аксессуары садятся штатно
  P.head = new THREE.Group();
  P.head.position.y = 1.95;
  P.inner.add(P.head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 18), mat);
  skull.scale.set(1.05, 0.95, 0.95);
  skull.castShadow = true;
  P.head.add(skull);

  // кучерявый золотистый хохолок на макушке
  const curlGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const cu1 = new THREE.Mesh(curlGeo, matGold);
  cu1.position.set(0, 0.6, 0.08);
  const cu2 = new THREE.Mesh(curlGeo, matGold);
  cu2.position.set(0.09, 0.64, 0.02);
  cu2.scale.setScalar(0.85);
  const cu3 = new THREE.Mesh(curlGeo, matGold);
  cu3.position.set(-0.07, 0.63, -0.03);
  cu3.scale.setScalar(0.75);
  P.head.add(cu1, cu2, cu3);

  // глаза: большие добрые — тёмные, с белым бликом, как у Пуфика. Группы —
  // моргание через scale.y работает штатно
  function makeEye(s) {
    const eye = new THREE.Group();
    eye.position.set(0.22 * s, 0.12, 0.5);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), matDark);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), matWhite);
    spark.position.set(0.03 * s, 0.03, 0.07);
    eye.add(ball, spark);
    return eye;
  }
  P.eyeL = makeEye(-1);
  P.eyeR = makeEye(1);
  P.head.add(P.eyeL, P.eyeR);

  // носик и румяные щёчки
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), matNose);
  nose.position.set(0, -0.06, 0.66);
  P.head.add(nose);
  const blushGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const blL = new THREE.Mesh(blushGeo, matPink);
  blL.position.set(-0.36, -0.08, 0.42);
  blL.scale.z = 0.5;
  const blR = blL.clone();
  blR.position.x = 0.36;
  P.head.add(blL, blR);

  // улыбка: полуторус, как у Пуфика (π — улыбка, 0 — грусть/болезнь)
  P.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 10, 20, Math.PI), matDark);
  P.mouth.position.set(0, -0.2, 0.55);
  P.mouth.rotation.z = Math.PI;
  P.head.add(P.mouth);

  // усики-антенны со золотыми шариками — они же ушки: покачиваются при ходьбе
  // и «роняются» при грусти/болезни (rotation.z от earBaseL/R в updatePet)
  function makeAntenna(s) {
    const ant = new THREE.Group();
    ant.position.set(0.16 * s, 0.56, 0.02);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.04 * s, 0.18, 0.02),
      new THREE.Vector3(0.12 * s, 0.32, 0),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.018, 8), matStripe);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), matGold);
    ball.position.set(0.13 * s, 0.36, 0);
    ant.add(stem, ball);
    return ant;
  }
  P.earL = makeAntenna(-1);
  P.earL.rotation.z = P.earBaseL;
  P.earR = makeAntenna(1);
  P.earR.rotation.z = P.earBaseR;
  P.head.add(P.earL, P.earR);

  // крылышки: полупрозрачные жемчужно-голубые, сидят на P.inner чуть выше
  // плаща героя и за его пределами — с плащом не пересекаются. Хлопанье —
  // через rotation.y в updatePet (только для activeChar === 'bee')
  function makeWing(s) {
    const wing = new THREE.Group();
    wing.position.set(0.48 * s, 1.45, -0.5);
    const lobeUp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), matWing);
    lobeUp.scale.set(0.75, 1.5, 0.12);
    lobeUp.position.set(0.2 * s, 0.42, -0.04);
    lobeUp.rotation.z = -0.5 * s;
    const lobeLow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), matWing);
    lobeLow.scale.set(0.6, 1.05, 0.1);
    lobeLow.position.set(0.26 * s, 0.08, -0.08);
    lobeLow.rotation.z = -0.95 * s;
    wing.add(lobeUp, lobeLow);
    return wing;
  }
  P.wingL = makeWing(-1);
  P.wingR = makeWing(1);
  P.inner.add(P.wingL, P.wingR);

  // ручки: тонкие жёлтые с тёмными помпонами-лапками. Группа — в «плечевом» узле
  // (±0.78, 1.05, 0.1), как у Пуфика: к P.armR крепятся оружие и удочка
  function makeArm(s) {
    const arm = new THREE.Group();
    arm.position.set(0.78 * s, 1.05, 0.1);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat);
    shoulder.position.set(0, 0.08, -0.02);
    shoulder.scale.set(1, 0.9, 0.9);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.24, 10), mat);
    limb.position.set(0, 0.06, 0.08);
    limb.rotation.x = -1.0;
    limb.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), matStripe);
    hand.position.set(0, 0, 0.17);
    arm.add(shoulder, limb, hand);
    return arm;
  }
  P.armL = makeArm(-1);
  P.armR = makeArm(1);
  P.inner.add(P.armL, P.armR);

  // ботиночки: тёмные, как у пчёлки-«модницы». Группа стопы — в узле
  // (±0.34, 0.22, 0.1), legL/legR — те же группы
  function makeFoot(s) {
    const foot = new THREE.Group();
    foot.position.set(0.34 * s, 0.22, 0.1);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), matStripe);
    shoe.position.set(0, -0.02, 0.12);
    shoe.scale.set(0.95, 0.6, 1.45);
    shoe.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 16), matFluff);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0.1, -0.02);
    foot.add(shoe, cuff);
    return foot;
  }
  P.footL = makeFoot(-1);
  P.footR = makeFoot(1);
  P.legL = P.footL; P.legR = P.footR;
  P.inner.add(P.footL, P.footR);

  // жало-игла: тёмный кончик, направлен назад-вниз от попы
  P.tail = new THREE.Group();
  P.tail.position.set(0, 0.62, -0.7);
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 12), matStripe);
  stinger.rotation.x = Math.PI / 2 + 0.35; // остриём назад-вниз
  stinger.position.set(0, -0.02, -0.16);
  stinger.castShadow = true;
  const stingerBase = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat);
  stingerBase.position.set(0, 0, -0.02);
  P.tail.add(stingerBase, stinger);
  P.inner.add(P.tail);
}

// Звёздик — добрый пришелец из далёкой галактики: крупная фиолетовая
// голова «грушевидной» формы (широкая в районе глаз, сужается к подбородку и
// макушке), две антенны-рожки со светящимися шариками, огромные чуть раскосые
// глаза, стройное тельце в бирюзово-синем космическом скафандре с серебристым
// поясом и жёлтой звёздочкой на груди, тонкие конечности с трёхпалыми
// ладошками и крупными серебристыми ботинками, хвостик со светящимся кончиком.
// Все узлы анимаций (armL/R, footL/R, earL/R, eyeL/R, mouth, tail, furMat,
// bodyBase) заполняются так же, как у Пуфика и Зайки, — ходьба, сон, рыбалка
// и оружие работают без правок.
function buildDnsModel() {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.55 }); // фиолетовая кожа (furMat — перекрашивается окрасом)
  const matSuit = new THREE.MeshStandardMaterial({ color: 0x22b8cf, roughness: 0.55 }); // бирюзово-синий космический скафандр
  const matBoot = new THREE.MeshStandardMaterial({ color: 0xc3ccd9, roughness: 0.45 }); // серебристые ботинки скафандра
  const matSilver = new THREE.MeshStandardMaterial({ color: 0xcdd6e4, metalness: 0.6, roughness: 0.35 }); // серебристый пояс
  const matStar = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xd9a104, emissiveIntensity: 0.35, roughness: 0.35 }); // жёлтая звёздочка на груди
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1c1c26, roughness: 0.35 });
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const matIris = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.25 }); // яркая изумрудная радужка
  const matGlow = new THREE.MeshStandardMaterial({ color: 0xffb054, emissive: 0xff8c1a, emissiveIntensity: 0.9, roughness: 0.3 }); // светящиеся шарики антенн и хвоста
  P.furMat = mat;
  P.bodyBase = new THREE.Vector3(0.95, 1.18, 0.9);
  P.earBaseL = 0.4; P.earBaseR = -0.4;

  // тело: стройное тельце (основа под скафандр)
  P.body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 22, 16), mat);
  P.body.position.y = 0.92;
  P.body.scale.set(0.95, 1.18, 0.9);
  P.body.castShadow = true;
  P.inner.add(P.body);

  // скафандр: бирюзово-синяя оболочка поверх тела + серебристый пояс
  // и жёлтая пятиконечная звёздочка на груди
  P.vest = new THREE.Group();
  const vestShell = new THREE.Mesh(new THREE.SphereGeometry(0.6, 22, 16), matSuit);
  vestShell.scale.set(0.97, 1.16, 0.92);
  vestShell.position.y = 0.92;
  vestShell.castShadow = true;
  const suitBelt = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.05, 10, 26), matSilver);
  suitBelt.rotation.x = Math.PI / 2;
  suitBelt.position.y = 0.62;
  suitBelt.scale.set(1, 0.94, 1);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.115 : 0.05;
    const a = Math.PI / 2 + i * Math.PI / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
  }
  starShape.closePath();
  const chestStar = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.03, bevelEnabled: false }), matStar);
  chestStar.position.set(0, 1.04, 0.53);
  chestStar.rotation.x = -0.12;
  P.vest.add(vestShell, suitBelt, chestStar);
  P.inner.add(P.vest);

  // голова: крупная грушевидно-вытянутая — профиль через LatheGeometry:
  // широка в районе глаз (самая широкая точка y ≈ 0.06), сужается к подбородку и макушке
  P.head = new THREE.Group();
  P.head.position.y = 1.95;
  P.inner.add(P.head);
  const headProfile = [
    [0.001, -0.60], [0.16, -0.52], [0.30, -0.38], [0.42, -0.18],
    [0.485, 0.06], [0.47, 0.26], [0.38, 0.44], [0.24, 0.58], [0.10, 0.66], [0.001, 0.69],
  ].map(p => new THREE.Vector2(p[0], p[1]));
  const skull = new THREE.Mesh(new THREE.LatheGeometry(headProfile, 26), mat);
  skull.scale.set(1, 1, 0.92);
  skull.castShadow = true;
  P.head.add(skull);

  // антенны-рожки: гибкий изогнутый стебель + светящийся оранжевый шарик.
  // Служат ушками: покачиваются при ходьбе и «роняются», когда питомец грустит или болеет
  function makeAntenna(s) {
    const ant = new THREE.Group();
    ant.position.set(0.13 * s, 0.6, 0.02);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05 * s, 0.22, 0.02),
      new THREE.Vector3(0.15 * s, 0.4, 0),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.02, 8), mat);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), matGlow);
    ball.position.set(0.16 * s, 0.44, 0);
    ant.add(stem, ball);
    return ant;
  }
  P.earL = makeAntenna(-1);
  P.earL.rotation.z = P.earBaseL;
  P.earR = makeAntenna(1);
  P.earR.rotation.z = P.earBaseR;
  P.head.add(P.earL, P.earR);

  // глаза: огромные выразительные овалы, чуть раскосые к вискам; белые склеры,
  // изумрудные радужки, зрачки и белые блики. Моргание — через scale.y групп глаз
  function makeEye(s) {
    const eye = new THREE.Group();
    eye.position.set(0.2 * s, 0.1, 0.37);
    eye.rotation.z = -0.12 * s; // лёгкий косой разрез — добрый пришелец
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), matWhite);
    white.scale.set(0.82, 1.25, 0.5);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), matIris);
    iris.position.set(0, -0.01, 0.07);
    iris.scale.set(1, 1.12, 0.5);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), matDark);
    pupil.position.set(0, -0.01, 0.105);
    pupil.scale.set(1, 1.15, 0.5);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), matWhite);
    spark.position.set(0.035 * s, 0.06, 0.12);
    eye.add(white, iris, pupil, spark);
    return { eye, pupil };
  }
  const eL = makeEye(-1);
  P.eyeL = eL.eye; P.pupilL = eL.pupil;
  const eR = makeEye(1);
  P.eyeR = eR.eye; P.pupilR = eR.pupil;
  P.head.add(P.eyeL, P.eyeR);

  // улыбка: широкая приветливая — полуторус, как у Пуфика
  // (rotation.z = π — улыбка, 0 — грусть при болезни)
  P.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.034, 10, 24, Math.PI), matDark);
  P.mouth.position.set(0, -0.24, 0.33);
  P.mouth.rotation.z = Math.PI;
  P.head.add(P.mouth);

  // ручки: тонкие фиолетовые с трёхпалыми ладошками. Группа — в «плечевом» узле
  // (±0.56, 1.15, 0.08): ходьба и прыжок с птицей двигают именно эти координаты,
  // к P.armR крепятся меч/удочка/копьё через weaponHolder
  function makeArm(s) {
    const arm = new THREE.Group();
    arm.position.set(0.56 * s, 1.15, 0.08);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mat);
    shoulder.position.set(0, 0.06, -0.02);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.28, 10), mat);
    limb.position.set(0, 0.04, 0.1);
    limb.rotation.x = -0.95; // от плеча вперёд-вниз к ладошке
    limb.castShadow = true;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), mat);
    palm.position.set(0, 0, 0.22);
    palm.scale.set(1, 0.9, 1.05);
    const fingerGeo = new THREE.SphereGeometry(0.032, 8, 6);
    for (const fx of [-0.05, 0, 0.05]) {
      const f = new THREE.Mesh(fingerGeo, mat);
      f.position.set(fx, 0.01, 0.3);
      f.scale.set(0.9, 0.8, 1.25);
      arm.add(f);
    }
    arm.add(shoulder, limb, palm);
    return arm;
  }
  P.armL = makeArm(-1);
  P.armR = makeArm(1);
  P.inner.add(P.armL, P.armR);

  // ножки: тонкие фиолетовые + крупные серебристые ботинки. Группа стопы —
  // в узле (±0.26, 0.24, 0.1): ходьба двигает именно footL/footR, поэтому
  // legL/legR — это те же группы
  function makeFoot(s) {
    const foot = new THREE.Group();
    foot.position.set(0.26 * s, 0.24, 0.1);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.34, 10), mat);
    leg.position.set(0, 0.18, -0.02);
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), matBoot);
    boot.position.set(0, -0.09, 0.08);
    boot.scale.set(1.05, 0.66, 1.5);
    boot.castShadow = true;
    foot.add(leg, boot);
    return foot;
  }
  P.footL = makeFoot(-1);
  P.footR = makeFoot(1);
  P.legL = P.footL; P.legR = P.footR;
  P.inner.add(P.footL, P.footR);

  // хвостик: тонкий изогнутый стебель со светящимся оранжевым кончиком
  P.tail = new THREE.Group();
  P.tail.position.set(0, 0.85, -0.48);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.12, -0.16),
    new THREE.Vector3(0, 0.3, -0.24),
  ]);
  const tailStem = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.024, 8), mat);
  tailStem.castShadow = true;
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), matGlow);
  tailTip.position.set(0, 0.32, -0.26);
  P.tail.add(tailStem, tailTip);
  P.inner.add(P.tail);
}

// Дружок — весёлый пёсик: круглая голова с вытянутой вперёд светлой мордочкой,
// большой блестящий чёрный нос, добрые большие глаза с бровками, висячие
// тёмно-рыжие ушки, упитанное тельце с белой грудкой, красный ошейник с золотой
// табочкой, четыре мультяшные лапки с белыми «носочками» и подушечками и пушистый
// закрученный вверх хвост с белым кончиком. Все узлы анимации (armL/R, footL/R,
// legL/R, earL/R, eyeL/R, mouth, tail, furMat, bodyBase) заполняются так же, как
// у Пуфика/Зайки/Звёздика, — ходьба, сон, рыбалка, глажка и оружие работают без правок.
function buildDogModel() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }); // тёплый золотисто-рыжий мех (furMat — перекрашивается окрасом)
  const matCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }); // светлая мордочка и щёчки
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }); // грудка, «носочки» лап, кончик хвоста
  const matEar = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 }); // висячие тёмно-рыжие ушки и брови
  const matNose = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 }); // большой блестящий нос
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2b2b35, roughness: 0.35 }); // радужки и улыбка
  const matTongue = new THREE.MeshStandardMaterial({ color: 0xf87f96, roughness: 0.45 }); // язычок и подушечки лап
  const matCollar = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }); // ошейник
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf0b429, metalness: 0.8, roughness: 0.3 }); // золотая табочка
  P.furMat = mat;
  P.bodyBase = new THREE.Vector3(1, 1.06, 0.95);
  P.earBaseL = -0.2; P.earBaseR = 0.2; // висячие ушки чуть отведены в стороны

  // тело: упитанное тельце с белой грудкой
  P.body = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 18), mat);
  P.body.position.y = 0.88;
  P.body.scale.set(1, 1.06, 0.95);
  P.body.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), matWhite);
  chest.position.set(0, 0.7, 0.48);
  chest.scale.set(0.85, 1.05, 0.55);
  P.inner.add(P.body, chest);

  // голова: круглая, чуть шире тельца
  P.head = new THREE.Group();
  P.head.position.y = 1.95;
  P.inner.add(P.head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 18), mat);
  skull.scale.set(1.02, 0.96, 0.95);
  skull.castShadow = true;
  P.head.add(skull);

  // мордочка: светлая, вытянутая вперёд, со щёчками
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), matCream);
  muzzle.position.set(0, -0.16, 0.44);
  muzzle.scale.set(1.15, 0.8, 1.25);
  P.head.add(muzzle);
  const cheekGeo = new THREE.SphereGeometry(0.13, 12, 10);
  const cheekL = new THREE.Mesh(cheekGeo, matCream);
  cheekL.position.set(-0.17, -0.2, 0.38);
  cheekL.scale.set(1, 0.85, 0.9);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.17;
  P.head.add(cheekL, cheekR);

  // нос: большой, блестящий, чёрный, у самого кончика мордочки + блик
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), matNose);
  nose.position.set(0, -0.02, 0.72);
  nose.scale.set(1.15, 0.9, 0.95);
  const noseSpark = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), matWhite);
  noseSpark.position.set(0.035, 0.03, 0.79);
  P.head.add(nose, noseSpark);

  // глаза: большие и добрые — белки, тёмные радужки, зрачки (P.pupilL/R) и блики;
  // брови — дети глаза, поэтому моргают вместе с ним
  function makeEye(s) {
    const eye = new THREE.Group();
    eye.position.set(0.23 * s, 0.12, 0.46);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), matWhite);
    white.scale.set(0.95, 1.12, 0.55);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), matDark);
    iris.position.set(0, -0.005, 0.06);
    iris.scale.set(1, 1.15, 0.5);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), matNose);
    pupil.position.set(0, -0.005, 0.095);
    pupil.scale.set(1, 1.2, 0.5);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), matWhite);
    spark.position.set(0.032, 0.05, 0.11);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.038, 0.05), matEar);
    brow.position.set(0.01 * s, 0.21, 0.06);
    brow.rotation.z = -0.18 * s;
    eye.add(white, iris, pupil, spark, brow);
    return { eye, pupil };
  }
  const eL = makeEye(-1);
  P.eyeL = eL.eye; P.pupilL = eL.pupil;
  const eR = makeEye(1);
  P.eyeR = eR.eye; P.pupilR = eR.pupil;
  P.head.add(P.eyeL, P.eyeR);

  // улыбка: полуторус (настроение переключает rotation.z, как у Пуфика) и
  // розовый язычок, слегка высунутый сбоку
  P.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 10, 20, Math.PI), matDark);
  P.mouth.position.set(0, -0.26, 0.62);
  P.mouth.rotation.z = Math.PI;
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), matTongue);
  tongue.position.set(0.09, -0.34, 0.64);
  tongue.scale.set(0.85, 0.45, 1.15);
  tongue.rotation.z = -0.25;
  P.head.add(P.mouth, tongue);

  // ушки: длинные мягкие «висячки» тёмно-рыжего цвета. Группа — в основании у
  // виска, поэтому updatePet роняет кончики через rotation.z (грусть/болезнь),
  // а на бегу ушки забавно подпрыгивают
  function makeEar(s) {
    const ear = new THREE.Group();
    ear.position.set(0.5 * s, 0.3, 0.02);
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matEar);
    lobe.position.set(0, -0.26, 0);
    lobe.scale.set(0.7, 1.6, 0.45);
    lobe.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), matEar);
    tip.position.set(0, -0.5, 0.01);
    tip.scale.set(0.8, 1.1, 0.6);
    ear.add(lobe, tip);
    return ear;
  }
  P.earL = makeEar(-1);
  P.earL.rotation.z = P.earBaseL;
  P.earR = makeEar(1);
  P.earR.rotation.z = P.earBaseR;
  P.head.add(P.earL, P.earR);

  // ошейник: яркий красный с круглой золотой табочкой. Прячется при кирасе
  P.collar = new THREE.Group();
  const collarBand = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.058, 12, 26), matCollar);
  collarBand.rotation.x = Math.PI / 2;
  collarBand.castShadow = true;
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.035, 16), matGold);
  tag.rotation.x = Math.PI / 2;
  tag.position.set(0, -0.16, 0.52);
  const tagDot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), matWhite);
  tagDot.position.set(0, -0.16, 0.55);
  P.collar.add(collarBand, tag, tagDot);
  P.collar.position.set(0, 1.56, 0);
  P.inner.add(P.collar);

  // передние лапки: группа — «плечевой» узел (±0.68, 0.98, 0.15): ходьба и
  // прыжок двигают именно её, а удочка/меч/копьё крепятся к P.armR через
  // weaponHolder. Белые «носочки» и розовые подушечки — как у настоящего пёса
  function makeArm(s) {
    const arm = new THREE.Group();
    arm.position.set(0.68 * s, 0.98, 0.15);
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat);
    upper.position.set(0, -0.05, 0);
    upper.scale.set(0.85, 1.3, 0.85);
    upper.castShadow = true;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), matWhite);
    paw.position.set(0, -0.32, 0.06);
    paw.scale.set(1, 0.8, 1.15);
    paw.castShadow = true;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), matTongue);
    pad.position.set(0, -0.34, 0.19);
    pad.scale.set(1, 0.7, 0.6);
    arm.add(upper, paw, pad);
    return arm;
  }
  P.armL = makeArm(-1);
  P.armR = makeArm(1);
  P.inner.add(P.armL, P.armR);

  // задние лапки: группа стопы — в узле (±0.3, 0.24, 0.1): ходьба двигает
  // именно footL/footR, поэтому legL/legR — это те же группы
  function makeFoot(s) {
    const foot = new THREE.Group();
    foot.position.set(0.3 * s, 0.24, 0.1);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.34, 10), mat);
    leg.position.set(0, 0.2, -0.02);
    leg.castShadow = true;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), matWhite);
    paw.position.set(0, -0.02, 0.1);
    paw.scale.set(1.05, 0.62, 1.4);
    paw.castShadow = true;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), matTongue);
    pad.position.set(0, -0.04, 0.3);
    pad.scale.set(1, 0.6, 0.7);
    foot.add(leg, paw, pad);
    return foot;
  }
  P.footL = makeFoot(-1);
  P.footR = makeFoot(1);
  P.legL = P.footL; P.legR = P.footR;
  P.inner.add(P.footL, P.footR);

  // хвост: пушистый, весело закрученный вверх, с белым кончиком. виляет
  // особенно задорно, когда Дружка гладят или кормят (P.tailBoost в updatePet)
  P.tail = new THREE.Group();
  P.tail.position.set(0, 0.95, -0.62);
  const tBase = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat);
  tBase.position.set(0, 0.05, -0.06);
  const tMid = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat);
  tMid.position.set(0, 0.22, -0.16);
  tMid.scale.setScalar(0.95);
  const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), matWhite);
  tTip.position.set(0, 0.36, -0.22);
  tTip.castShadow = true;
  P.tail.add(tBase, tMid, tTip);
  P.inner.add(P.tail);
}

// Настроение рта: у всех персонажей улыбка — полуторус, повёрнутый на π, грусть — 0.
function setMouthMood(sick) {
  if (!P.mouth) return;
  P.mouth.rotation.z = sick ? 0 : Math.PI;
}

// ---------- Аксессуары и гардероб ----------
function buildAccessories() {
  // Общие материалы: металл — для стали/золота, матовые — для ткани и волос
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf0b429, metalness: 0.85, roughness: 0.25 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xc9d6e4, metalness: 0.9, roughness: 0.2 });
  const matSilver = new THREE.MeshStandardMaterial({ color: 0xc9d6e4, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
  const matBlade = new THREE.MeshStandardMaterial({ color: 0xdde6f2, metalness: 0.95, roughness: 0.12 });
  const matRedCloth = new THREE.MeshStandardMaterial({ color: 0xd94b5a, roughness: 0.65 });
  const matWhiteFur = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.85 });
  const matBlackHair = new THREE.MeshStandardMaterial({ color: 0x1c1c26, roughness: 0.65 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.75 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7 });
  // компенсация масштаба лапки: у Пуфика лапка растянута (0.85, 1.15, 0.85),
  // у Зайки, Пчёлки, Звёздика и Дружка лапка — группа без масштаба, компенсация не нужна
  const isBuba = state.activeChar === 'buba';
  const isBee = state.activeChar === 'bee';
  const isDns = state.activeChar === 'dns';
  const isDog = state.activeChar === 'dog';
  const armComp = (isBuba || isBee || isDns || isDog)
    ? new THREE.Vector3(1, 1, 1)
    : new THREE.Vector3(1 / 0.85, 1 / 1.15, 1 / 0.85);
  // У Зайки и Пчёлки мордочка пропорционально как у Пуфика — очки и брови-усы
  // саваются по общим координатам. Звёздик — крупная голова и огромные глаза: очки
  // шире, сажаются выше и дальше от лица. Дружку — вытянутая светлая мордочка с
  // большим носом: очки и брови-усы выносим вперёд по Z, чтобы не тонули в морде
  const glsX = isDns ? 0.2 : isDog ? 0.23 : 0.22;  // межглазное расстояние (кольца/линзы)
  const glsY = isDns ? 0.1 : 0.12;  // высота глаз
  const glsZ = isDns ? 0.5 : isDog ? 0.56 : 0.6;   // вынос очков от морды
  const temX = isDns ? 0.42 : isDog ? 0.44 : 0.415; // дужки очков: от колец к вискам
  const glsArmLen = isDns ? 0.52 : isDog ? 0.46 : 0.4; // длина дужок: у Дружка голова пошире (висячие ушки)
  const glsArmZ = isDns ? 0.46 : isDog ? 0.42 : 0.39;  // вынос дужок по Z

  // 🎩 цилиндр (сидит между ушками)
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x23232e, roughness: 0.55 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xd94b5a, roughness: 0.5 });
  P.hat = new THREE.Group();
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.045, 22), hatMat);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.34, 22), hatMat);
  crown.position.y = 0.19;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.08, 22), bandMat);
  band.position.y = 0.06;
  brim.castShadow = crown.castShadow = true;
  P.hat.add(brim, crown, band);
  P.hat.position.set(0, 0.56, -0.02);
  P.hat.rotation.z = 0.15;
  P.hat.visible = false;
  P.head.add(P.hat);

  // 🎀 бантик (сбоку головы)
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xf76fa0, roughness: 0.45 });
  P.bow = new THREE.Group();
  const loopGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const loopL = new THREE.Mesh(loopGeo, bowMat);
  loopL.position.set(-0.16, 0, 0);
  loopL.scale.set(1.25, 0.8, 0.55);
  loopL.rotation.z = 0.3;
  const loopR = loopL.clone();
  loopR.position.x = 0.16;
  loopR.rotation.z = -0.3;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), bowMat);
  knot.position.z = 0.03;
  P.bow.add(loopL, loopR, knot);
  P.bow.position.set(0.5, 0.45, 0.16);
  P.bow.rotation.set(0, -0.5, -0.45);
  P.bow.visible = false;
  P.head.add(P.bow);

  // 🕶️ очки
  const glsMat = new THREE.MeshStandardMaterial({ color: 0x23232e, roughness: 0.4 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.15, transparent: true, opacity: 0.4 });
  P.glasses = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(isDns ? 0.21 : 0.15, isDns ? 0.03 : 0.026, 10, 24);
  const ringL = new THREE.Mesh(ringGeo, glsMat); ringL.position.set(-glsX, glsY, glsZ);
  const ringR = new THREE.Mesh(ringGeo, glsMat); ringR.position.set(glsX, glsY, glsZ);
  const lensGeo = new THREE.CircleGeometry(isDns ? 0.2 : 0.14, 20);
  const lensL = new THREE.Mesh(lensGeo, lensMat); lensL.position.set(-glsX, glsY, glsZ + 0.005);
  const lensR = new THREE.Mesh(lensGeo, lensMat); lensR.position.set(glsX, glsY, glsZ + 0.005);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(isDns ? 0.1 : 0.17, 0.035, 0.035), glsMat);
  bridge.position.set(0, glsY + 0.08, glsZ);
  const armGeo = new THREE.BoxGeometry(0.028, 0.028, glsArmLen);
  const armR = new THREE.Mesh(armGeo, glsMat);
  armR.position.set(temX, glsY + 0.02, glsArmZ);
  armR.rotation.y = 2.91;
  const armL = new THREE.Mesh(armGeo, glsMat);
  armL.position.set(-temX, glsY + 0.02, glsArmZ);
  armL.rotation.y = -2.91;
  P.glasses.add(ringL, ringR, lensL, lensR, bridge, armL, armR);
  P.glasses.visible = false;
  P.head.add(P.glasses);

  // 👑 корона: золотое кольцо, зубцы и самоцветы
  P.crown = new THREE.Group();
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.038, 10, 26), matGold);
  crownRing.rotation.x = Math.PI / 2;
  P.crown.add(crownRing);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), matGold);
    spike.position.set(0.25 * Math.sin(a), 0.1, 0.25 * Math.cos(a));
    P.crown.add(spike);
  }
  [0xe04545, 0x3f7fe0, 0x3fbf6f].forEach((gc, i) => {
    const a = (i - 1) * 0.5;
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8),
      new THREE.MeshStandardMaterial({ color: gc, emissive: gc, emissiveIntensity: 0.35, roughness: 0.2 }));
    gem.position.set(0.25 * Math.sin(a), 0.02, 0.25 * Math.cos(a));
    P.crown.add(gem);
  });
  P.crown.position.set(0, 0.5, 0.02);
  P.crown.visible = false;
  P.head.add(P.crown);

  // 🪖 рыцарский шлем: стальной купол, нашлемник, красный гребень
  P.helm = new THREE.Group();
  const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 14, 0, TAU, 0, Math.PI / 2), matSteel);
  helmDome.scale.set(1, 0.88, 1.05);
  const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 10, 26), matSteel);
  helmRim.rotation.x = Math.PI / 2;
  const helmNose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.045), matSteel);
  helmNose.position.set(0, -0.16, 0.46);
  const helmPlume = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 10), matRedCloth);
  helmPlume.position.set(0, 0.48, 0);
  const helmBall = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), matGold);
  helmBall.position.set(0, 0.38, 0);
  P.helm.add(helmDome, helmRim, helmNose, helmPlume, helmBall);
  P.helm.position.set(0, 0.46, -0.02);
  P.helm.visible = false;
  P.head.add(P.helm);

  // 🎅 новогодний колпак: красный конус, белый мех, помпон
  P.santa = new THREE.Group();
  const santaCone = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.62, 18), matRedCloth);
  santaCone.position.y = 0.31;
  const santaBrim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.075, 12, 24), matWhiteFur);
  santaBrim.rotation.x = Math.PI / 2;
  santaBrim.position.y = 0.02;
  const santaPom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), matWhiteFur);
  santaPom.position.y = 0.64;
  P.santa.add(santaCone, santaBrim, santaPom);
  P.santa.position.set(0, 0.47, -0.04);
  P.santa.rotation.z = -0.16;
  P.santa.visible = false;
  P.head.add(P.santa);

  // 💇 ирокез: ряд розовых игл вдоль темени
  P.mohawk = new THREE.Group();
  const matMohawk = new THREE.MeshStandardMaterial({ color: 0xff4fa3, roughness: 0.45 });
  const mohawkSpikes = [[0.36, 0.2], [0.2, 0.28], [0.04, 0.34], [-0.12, 0.32], [-0.28, 0.24], [-0.42, 0.16]];
  for (const [z, h] of mohawkSpikes) {
    // вершины «садятся» на череп: у Звёздика голова выше — считаем по её профилю
    const yb = (isDns ? 0.66 : 0.551) * Math.sqrt(Math.max(0.05, 1 - (z / (isDns ? 0.48 : 0.551)) * (z / (isDns ? 0.48 : 0.551))));
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, h, 8), matMohawk);
    spike.position.set(0, yb + h / 2 - 0.05, z);
    spike.rotation.x = z * 0.45; // веером: вперёд — к морде, назад — к затылку
    P.mohawk.add(spike);
  }
  P.mohawk.visible = false;
  P.head.add(P.mohawk);

  // 🦱 кудрявая шевелюра: кольцо из шаров-кудрей
  P.curls = new THREE.Group();
  const matCurl = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.9 });
  const curlGeo = new THREE.SphereGeometry(1, 12, 10); // единичная сфера, кудри масштабируются
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    const c = new THREE.Mesh(curlGeo, matCurl);
    c.scale.setScalar(0.15 * (0.9 + 0.12 * Math.sin(i * 2.4)));
    c.position.set(0.3 * Math.sin(a), 0.4 + 0.03 * Math.sin(a * 3), 0.3 * Math.cos(a));
    P.curls.add(c);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + 0.4;
    const c = new THREE.Mesh(curlGeo, matCurl);
    c.scale.setScalar(0.135);
    c.position.set(0.15 * Math.sin(a), 0.52, 0.15 * Math.cos(a));
    P.curls.add(c);
  }
  const curlTop = new THREE.Mesh(curlGeo, matCurl);
  curlTop.scale.setScalar(0.15);
  curlTop.position.set(0, 0.58, 0);
  P.curls.add(curlTop);
  const bangL = new THREE.Mesh(curlGeo, matCurl);
  bangL.scale.setScalar(0.11);
  bangL.position.set(-0.18, 0.32, 0.44);
  const bangR = bangL.clone();
  bangR.position.x = 0.18;
  P.curls.add(bangL, bangR);
  P.curls.visible = false;
  P.head.add(P.curls);

  // Крупная голова Звёздика: головные уборы сажаем выше и делаем крупнее,
  // чтобы сидели «по головке», а не топорщились на макушке
  if (isDns) {
    P.hat.position.y = 0.66; P.hat.scale.setScalar(1.25);
    P.bow.position.set(0.52, 0.52, 0.1); P.bow.scale.setScalar(1.15);
    P.crown.position.y = 0.58; P.crown.scale.setScalar(1.35);
    P.helm.position.y = 0.54; P.helm.scale.setScalar(1.2);
    P.santa.position.y = 0.56; P.santa.scale.setScalar(1.2);
    P.curls.position.y = 0.13;
  }

  // 🤓 очки учёного: тонкая золотая оправа и прозрачные линзы
  P.scholar = new THREE.Group();
  const sRingGeo = new THREE.TorusGeometry(isDns ? 0.2 : 0.14, isDns ? 0.018 : 0.015, 8, 26);
  const sRingL = new THREE.Mesh(sRingGeo, matGold); sRingL.position.set(-glsX, glsY, glsZ);
  const sRingR = new THREE.Mesh(sRingGeo, matGold); sRingR.position.set(glsX, glsY, glsZ);
  const sLensMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide });
  const sLensGeo = new THREE.CircleGeometry(isDns ? 0.19 : 0.132, 22);
  const sLensL = new THREE.Mesh(sLensGeo, sLensMat); sLensL.position.set(-glsX, glsY, glsZ + 0.005);
  const sLensR = new THREE.Mesh(sLensGeo, sLensMat); sLensR.position.set(glsX, glsY, glsZ + 0.005);
  const sBridge = new THREE.Mesh(new THREE.BoxGeometry(isDns ? 0.09 : 0.15, 0.028, 0.028), matGold);
  sBridge.position.set(0, glsY + 0.09, glsZ);
  const sArmGeo = new THREE.BoxGeometry(0.022, 0.022, glsArmLen);
  const sArmR = new THREE.Mesh(sArmGeo, matGold);
  sArmR.position.set(temX, glsY + 0.02, glsArmZ);
  sArmR.rotation.y = 2.91;
  const sArmL = new THREE.Mesh(sArmGeo, matGold);
  sArmL.position.set(-temX, glsY + 0.02, glsArmZ);
  sArmL.rotation.y = -2.91;
  P.scholar.add(sRingL, sRingR, sLensL, sLensR, sBridge, sArmL, sArmR);
  P.scholar.visible = false;
  P.head.add(P.scholar);

  // 🥽 кибер-визор: широкий неоновый козырёк
  P.visor = new THREE.Group();
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x2ad4ff, transparent: true, opacity: 0.42, emissive: 0x0d86b0, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.1 });
  const visorFrameMat = new THREE.MeshStandardMaterial({ color: 0x23232e, roughness: 0.4 });
  // Звёздик — визор шире под крупную голову; Дружку — впереди вытянутой мордочки,
  // чтобы большой нос не торчал
  const visorY = 0.12;
  const visorZ = isDns ? 0.58 : isDog ? 0.84 : 0.63;
  const visorMain = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.06), visorMat);
  visorMain.position.set(0, visorY, visorZ);
  const vFrameT = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.03, 0.065), visorFrameMat);
  vFrameT.position.set(0, visorY + 0.105, visorZ);
  const vFrameB = vFrameT.clone();
  vFrameB.position.y = visorY - 0.105;
  const vPodL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.16), visorFrameMat);
  vPodL.position.set(-0.33, visorY, visorZ - 0.1);
  const vPodR = vPodL.clone();
  vPodR.position.x = 0.33;
  P.visor.add(visorMain, vFrameT, vFrameB, vPodL, vPodR);
  if (isDns) P.visor.scale.set(1.4, 1.15, 1);
  P.visor.visible = false;
  P.head.add(P.visor);

  // 🥸 пышные усы: два завитка под носом
  P.stache = new THREE.Group();
  const mRollGeo = new THREE.SphereGeometry(0.09, 12, 10);
  const mRollL = new THREE.Mesh(mRollGeo, matWoodDark);
  mRollL.position.set(-0.13, -0.13, 0.6);
  mRollL.scale.set(1.7, 0.72, 0.8);
  mRollL.rotation.z = 0.5;
  const mRollR = mRollL.clone();
  mRollR.position.x = 0.13;
  mRollR.rotation.z = -0.5;
  const mCurlGeo = new THREE.SphereGeometry(0.06, 10, 8);
  const mCurlL = new THREE.Mesh(mCurlGeo, matWoodDark);
  mCurlL.position.set(-0.26, -0.19, 0.56);
  const mCurlR = mCurlL.clone();
  mCurlR.position.x = 0.26;
  const mCenter = new THREE.Mesh(mRollGeo, matWoodDark);
  mCenter.position.set(0, -0.1, 0.63);
  mCenter.scale.set(1.3, 0.65, 0.75);
  P.stache.add(mRollL, mRollR, mCurlL, mCurlR, mCenter);
  // Звёздик — крупная голова: усы сажаем ниже и ближе к лицу
  if (isDns) P.stache.position.set(0, -0.14, -0.22);
  if (isDog) P.stache.position.set(0, -0.08, 0.18); // вытянутая мордочка — усы вперёд и ниже носа
  P.stache.visible = false;
  P.head.add(P.stache);

  // 🧔 борода мудреца: белая борода-клин и усы
  P.sage = new THREE.Group();
  const matBeard = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.92 });
  const sageBeard = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 14), matBeard);
  sageBeard.rotation.x = Math.PI - 0.12; // остриём вниз, чуть вперёд
  sageBeard.position.set(0, -0.42, 0.42);
  const sageCheekL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), matBeard);
  sageCheekL.position.set(-0.19, -0.24, 0.4);
  sageCheekL.scale.set(1, 1, 0.8);
  const sageCheekR = sageCheekL.clone();
  sageCheekR.position.x = 0.19;
  const sageStacheL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), matBeard);
  sageStacheL.position.set(-0.12, -0.13, 0.6);
  sageStacheL.scale.set(1.6, 0.7, 0.75);
  sageStacheL.rotation.z = 0.45;
  const sageStacheR = sageStacheL.clone();
  sageStacheR.position.x = 0.12;
  sageStacheR.rotation.z = -0.45;
  P.sage.add(sageBeard, sageCheekL, sageCheekR, sageStacheL, sageStacheR);
  if (isDns) P.sage.position.set(0, -0.06, -0.12); // крупная голова — борода ниже и ближе
  if (isDog) P.sage.position.set(0, -0.1, 0.2);    // борода свисает с вытянутой мордочки
  P.sage.visible = false;
  P.head.add(P.sage);

  // 🏴‍☠️ пиратская бородка: острая чёрная бородка и усы
  P.pirate = new THREE.Group();
  const pirateGoatee = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 10), matBlackHair);
  pirateGoatee.rotation.x = Math.PI - 0.25;
  pirateGoatee.position.set(0, -0.38, 0.48);
  const pirateStacheL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.04), matBlackHair);
  pirateStacheL.position.set(-0.12, -0.11, 0.6);
  pirateStacheL.rotation.z = 0.55;
  const pirateStacheR = pirateStacheL.clone();
  pirateStacheR.position.x = 0.12;
  pirateStacheR.rotation.z = -0.55;
  P.pirate.add(pirateGoatee, pirateStacheL, pirateStacheR);
  if (isDns) P.pirate.position.set(0, -0.08, -0.16); // крупная голова — бородка ниже и ближе
  if (isDog) P.pirate.position.set(0, -0.1, 0.2);    // бородка — с вытянутой мордочки
  P.pirate.visible = false;
  P.head.add(P.pirate);

  // 🛡️ рыцарская кираса: серебряный нагрудник на теле + наплечники на лапах
  P.cuirass = new THREE.Group();
  const cuirassShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.845, 26, 20, -0.2 * Math.PI, 1.4 * Math.PI, 0.15 * Math.PI, 0.55 * Math.PI),
    matSilver);
  cuirassShell.scale.set(1.02, 1.08, 0.95);
  const cuirassEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 20), matGold);
  cuirassEmblem.rotation.x = Math.PI / 2;
  cuirassEmblem.position.set(0, 0.08, 0.8);
  P.cuirass.add(cuirassShell, cuirassEmblem);
  // золотые заклёпки вдоль верхнего края
  for (const a of [-1.0, -0.35, 0.35, 1.0]) {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), matGold);
    stud.position.set(0.862 * 0.454 * Math.sin(a), 0.813, 0.803 * 0.454 * Math.cos(a));
    P.cuirass.add(stud);
  }
  P.cuirass.position.set(0, 0.9, 0);
  if (isDns) P.cuirass.scale.setScalar(0.72); // стройное тельце — кираса поменьше
  if (isDog) P.cuirass.scale.setScalar(0.9);  // упитанное тельце — кираса чуть поменьше
  P.cuirass.visible = false;
  P.inner.add(P.cuirass);
  // наплечники — дети лап, чтобы двигаться вместе с ними
  const padGeo = new THREE.SphereGeometry(0.21, 16, 10, 0, TAU, 0, Math.PI / 2);
  const padL = new THREE.Mesh(padGeo, matSilver);
  padL.scale.copy(armComp);
  padL.position.set(0, 0.08, 0);
  // поворот кольца запечён в геометрии: поворот меша + неравномерный масштаб исказили бы его
  const padRimL = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 20).rotateX(Math.PI / 2), matGold);
  padRimL.scale.copy(armComp);
  padRimL.position.set(0, 0.08, 0);
  P.armL.add(padL, padRimL);
  const padR = padL.clone();
  const padRimR = padRimL.clone();
  P.armR.add(padR, padRimR);
  if (isDns) { // тонкие ручки Звёздика — наплечники поменьше
    for (const p of [padL, padRimL, padR, padRimR]) p.scale.setScalar(0.65);
  }
  P.cuirass.userData.pads = [padL, padRimL, padR, padRimR];

  // 🥋 пояс мастера: чёрный ремень с золотой пряжкой
  P.belt = new THREE.Group();
  const beltStrap = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.085, 12, 30),
    new THREE.MeshStandardMaterial({ color: 0x26262e, roughness: 0.55 }));
  beltStrap.rotation.x = Math.PI / 2;
  beltStrap.position.set(0, 0.62, 0);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.05), matGold);
  beltBuckle.position.set(0, 0.62, 0.84);
  P.belt.add(beltStrap, beltBuckle);
  if (isDns) { P.belt.scale.set(0.75, 0.75, 0.63); P.belt.position.y = 0.235; } // пояс по стройному тельцу
  if (isDog) P.belt.scale.setScalar(0.95); // пояс по упитанному тельцу
  P.belt.visible = false;
  P.inner.add(P.belt);

  // 🦸 плащ героя: красная полуцилиндрическая накидка за спиной
  P.cape = new THREE.Group();
  const matCape = new THREE.MeshStandardMaterial({ color: 0xe04848, roughness: 0.75, side: THREE.DoubleSide });
  const capeShell = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.6, 1.0, 20, 1, true, Math.PI / 2, Math.PI), matCape);
  const capeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 10, 22), matGold);
  capeCollar.rotation.x = Math.PI / 2;
  capeCollar.position.set(0, 0.5, 0);
  P.cape.add(capeShell, capeCollar);
  P.cape.position.set(0, 0.9, -0.3);
  P.cape.rotation.x = 0.18; // верх — к телу, низ — развевается назад
  P.cape.visible = false;
  P.inner.add(P.cape);

  // ⚔️ оружие — в правой лапке: holder компенсирует масштаб лапки,
  // а поворот задаётся оружию отдельно — иначе клинок бы исказился
  const weaponHolder = new THREE.Group();
  weaponHolder.scale.copy(armComp);
  P.armR.add(weaponHolder);
  // 🗡️ рыцарский меч: рукоять, золотая гарда, стальной клинок
  P.sword = new THREE.Group();
  const swordGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.18, 10), matWoodDark);
  const swordPommel = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), matGold);
  swordPommel.position.y = -0.1;
  const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.05), matGold);
  swordGuard.position.y = 0.11;
  const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.72, 0.02), matBlade);
  swordBlade.position.y = 0.49;
  const swordTip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 4), matBlade);
  swordTip.rotation.y = Math.PI / 4;
  swordTip.position.y = 0.925;
  P.sword.add(swordGrip, swordPommel, swordGuard, swordBlade, swordTip);
  P.sword.position.set(0, 0.1, 0.16);
  P.sword.rotation.set(0.95, 0, -0.1); // клинок смотрит вперёд-вверх
  P.sword.visible = false;
  weaponHolder.add(P.sword);

  // 🔱 длинное копьё: деревянное древко и металлический наконечник
  P.spear = new THREE.Group();
  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.5, 10), matWood);
  spearShaft.position.y = 0.5;
  const spearGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 10), matWoodDark);
  spearGrip.position.y = 0.05;
  const spearRing = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), matGold);
  spearRing.rotation.x = Math.PI / 2;
  spearRing.position.y = 1.25;
  const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.26, 10), matBlade);
  spearHead.position.y = 1.38;
  P.spear.add(spearShaft, spearGrip, spearRing, spearHead);
  P.spear.position.set(0, 0.06, 0.14);
  P.spear.rotation.set(0.45, 0, -0.08);
  P.spear.visible = false;
  weaponHolder.add(P.spear);

  // 🪄 волшебный посох: деревянный посох и светящийся кристалл
  P.staff = new THREE.Group();
  const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 1.2, 10), matWood);
  staffShaft.position.y = 0.45;
  const staffCup = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 8), matGold);
  staffCup.rotation.x = Math.PI; // чаша для кристалла
  staffCup.position.y = 1.08;
  const staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.1),
    new THREE.MeshStandardMaterial({ color: 0xb9a0ff, emissive: 0x8a5cff, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.2 }));
  staffCrystal.position.y = 1.22;
  P.staff.add(staffShaft, staffCup, staffCrystal);
  P.staff.position.set(0, 0.06, 0.14);
  P.staff.rotation.set(0.35, 0, -0.06);
  P.staff.visible = false;
  weaponHolder.add(P.staff);
}

function applyFurColor() {
  const f = FUR_COLORS.find(c => c.id === state.fur) || FUR_COLORS[0];
  if (!P.furMat) return;
  // «Мятная» — бесплатный окрас по умолчанию (натуральный цвет Пуфика).
  // Натуральные цвета: Зайка — белая, Пчёлка — жёлтая, Звёздик — фиолетовый,
  // Дружок — золотисто-рыжий, поэтому при мятном окрасе они остаются в своих
  // натуральных цветах; купленный окрас перекрашивает всех.
  if (state.activeChar === 'buba' && state.fur === 'mint') P.furMat.color.setHex(0xf8fafc);
  else if (state.activeChar === 'bee' && state.fur === 'mint') P.furMat.color.setHex(0xfacc15);
  else if (state.activeChar === 'dns' && state.fur === 'mint') P.furMat.color.setHex(0x8b5cf6);
  else if (state.activeChar === 'dog' && state.fur === 'mint') P.furMat.color.setHex(0xd97706);
  else P.furMat.color.setHex(f.color);
}

function applyWardrobe() {
  applyFurColor();
  for (const a of ACCESSORIES) {
    const g = P[a.id];
    if (!g) continue;
    // предмет виден, только если он стоит в своём слоте и куплен
    const vis = state.worn[a.slot] === a.id && state.owned.includes(a.id);
    g.visible = vis;
    // детали предмета, привязанные к другим узлам (наплечники кирасы на лапах)
    if (g.userData.pads) for (const p of g.userData.pads) p.visible = vis;
  }
  // Звёздик в кирасе: прячем скафандр, чтобы металл и ткань не спорили
  if (P.vest) P.vest.visible = !(state.activeChar === 'dns' && state.worn.armor);
  // Дружок в кирасе: прячем красный ошейник, чтобы не торчал из-под металла
  if (P.collar) P.collar.visible = !state.worn.armor;
}

// Совместимость со старыми сохранениями: state.worn хранился как { hat: true, glasses: true, bow: true }
// — булевы ключи переводятся в новые слоты { hat: 'id'|null, glasses: …, beard: …, armor: …, weapon: … },
// затем значения проверяются по каталогу (куплен ли предмет и свой ли слот).
function migrateWorn() {
  const w = state.worn;
  let hasLegacy = false;
  for (const k of Object.keys(w)) {
    if (typeof w[k] === 'boolean') { hasLegacy = true; break; }
  }
  if (hasLegacy) {
    const fresh = {};
    for (const s of WORN_SLOTS) fresh[s] = null;
    for (const k of Object.keys(w)) {
      if (!w[k]) continue;
      const item = ACCESSORIES.find(a => a.id === k);
      if (!item || fresh[item.slot]) continue; // слот уже занят другим старым предметом
      fresh[item.slot] = item.id;
    }
    state.worn = fresh;
  }
  for (const s of WORN_SLOTS) {
    const v = state.worn[s];
    if (v !== null && v !== undefined
        && !ACCESSORIES.some(a => a.id === v && a.slot === s && state.owned.includes(v))) {
      state.worn[s] = null;
    }
  }
}

// ---------- День и ночь ----------
const _cNight = new THREE.Color(0x0d1233);
const _cDusk = new THREE.Color(0xff9e6d);
const _cDay = new THREE.Color(0x8ecdf5);
const _cWhite = new THREE.Color(0xffffff);
const _skyCol = new THREE.Color();

function skyColorFor(alt, out) {
  if (alt > 0.3) out.copy(_cDay);
  else if (alt > 0.05) out.lerpColors(_cDusk, _cDay, (alt - 0.05) / 0.25);
  else if (alt > -0.15) out.lerpColors(_cNight, _cDusk, (alt + 0.15) / 0.2);
  else out.copy(_cNight);
  return out;
}

let lampCur = 0;

function updateWorld(dt) {
  // Время идёт и во сне — ночь проходит, пока питомец спит (раньше во время сна время замирало).
  if (!worldSkip) state.worldTime = (state.worldTime + dt / DAY_LENGTH) % 1;
  const wt = state.worldTime;
  const alt = Math.sin((wt - 0.25) * TAU); // высота солнца

  skyColorFor(alt, _skyCol);
  scene.background.copy(_skyCol);
  scene.fog.color.copy(_skyCol);

  // солнце и луна по небу
  const sa = (wt - 0.25) * TAU;
  sunMesh.position.set(Math.cos(sa) * 50, Math.sin(sa) * 50, -18);
  moonMesh.position.set(-Math.cos(sa) * 50, -Math.sin(sa) * 50, -18);
  sunMesh.visible = alt > -0.12;
  moonMesh.visible = alt < 0.12;
  sunMesh.lookAt(camera.position);
  moonMesh.lookAt(camera.position);

  // световой поток
  const dayK = clamp(alt * 1.6 + 0.15, 0, 1);
  sunLight.intensity = 0.2 + dayK * 1.0;
  sunLight.color.setHSL(0.12, 0.6, 0.5 + dayK * 0.35);
  sunLight.position.set(Math.cos(sa) * 18, Math.max(3, Math.sin(sa) * 22), 10);
  hemiLight.intensity = 0.22 + dayK * 0.5;

  // ночь в комнате и в парке
  const nightK = clamp(1 - alt * 3, 0, 1);
  if (WIN_STARS_MAT) WIN_STARS_MAT.opacity = nightK;
  if (PARK_STARS_MAT) PARK_STARS_MAT.opacity = nightK * 0.9;

  // окно: цвет неба + солнце/луна в окне
  if (WIN_SKY) {
    skyColorFor(alt, _skyCol);
    _skyCol.lerp(_cWhite, 0.15);
    WIN_SKY.material.color.copy(_skyCol);
    const winR = 0.85;
    const sx = Math.cos(sa) * winR, sy = Math.sin(sa) * winR * 0.75;
    if (WIN_SUN.visible) {
      WIN_SUN.position.set(clamp(sx, -0.9, 0.9), clamp(sy, -0.6, 0.6), -0.02);
      WIN_SUN.visible = sy > -0.5;
    }
    if (WIN_MOON.visible) {
      WIN_MOON.position.set(clamp(-sx, -0.9, 0.9), clamp(-sy, -0.6, 0.6), -0.02);
      WIN_MOON.visible = -sy > -0.5;
    }
  }

  // лампа: включается ночью, гаснет во время сна
  const lampWant = (alt < 0.06 && !state.sleeping) ? 1 : 0;
  lampCur = damp(lampCur, lampWant, 3, dt);
  lampLight.intensity = lampCur * 1.4;
  if (LAMP_SHADE_MAT) LAMP_SHADE_MAT.emissiveIntensity = lampCur * 0.9;
}

// ---------- Локации и переходы ----------
// ---------- Перемотка времени: клик по часам ----------
let worldSkip = false;
async function skipTime() {
  // Перемотка доступна в любом состоянии, включая сон (клик по часам больше не «молчит» ночью).
  if (worldSkip || busy) return;
  const cur = state.worldTime;
  let target;
  if (cur < 0.62) target = 0.78;      // утро/день → вечер
  else if (cur < 0.88) target = 0.96; // вечер → ночь
  else target = 0.3;                  // ночь → утро
  const delta = ((target - cur) % 1 + 1) % 1;
  worldSkip = true;
  AudioSys.sparkle();
  toast('⏩ Перематываем время…');
  const from = cur;
  await tween(2.6, k => { state.worldTime = (from + delta * k) % 1; });
  worldSkip = false;
  saveGame();
}

function setLocation(loc) {
  currentLocation = loc;
  roomGroup.visible = loc === 'room';
  parkGroup.visible = loc === 'park';
  scene.fog.near = loc === 'room' ? 20 : 20;
  scene.fog.far = loc === 'room' ? 75 : 90;
  if (loc === 'park') {
    controls.minDistance = 5;
    controls.maxDistance = 22;
  } else {
    controls.minDistance = 4;
    controls.maxDistance = 15;
  }
  // Нижняя панель: в парке кнопка «Выгул» превращается в «Домой»
  const walkBtn = document.querySelector('.abtn[data-action="walk"]');
  if (walkBtn) {
    walkBtn.innerHTML = loc === 'park' ? '<span>🏠</span>Домой' : '<span>🌳</span>Выгул';
  }
}

let fadeBusy = false;
async function fadeSwap(fn) {
  if (fadeBusy) return;
  fadeBusy = true;
  $('#fade').classList.add('on');
  await wait(0.5);
  fn();
  await wait(0.15);
  $('#fade').classList.remove('on');
  await wait(0.5);
  fadeBusy = false;
}

// ---------- Уведомления ----------
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function setGameInfo(text) {
  const el = $('#gameInfo');
  if (text) {
    el.textContent = text;
    el.classList.remove('hidden');
  } else {
    el.classList.add('hidden');
  }
}
// ---------- Анимации питомца ----------
function updatePet(dt) {
  const sleeping = state.sleeping;

  // дыхание (базовый масштаб тела — у текущей модели: у Пуфика 1/1.08/0.92,
  // у Зайки, Пчёлки, Звёздика и Дружка — свой)
  if (!P.scaleLock && P.bodyBase) {
    const br = sleeping ? Math.sin(elapsed * 1.8) * 0.02 : Math.sin(elapsed * 3.2) * 0.025;
    P.body.scale.set(P.bodyBase.x + br * 0.5, P.bodyBase.y + br, P.bodyBase.z + br * 0.5);
  }

  // моргание
  P.blinkT -= dt;
  if (P.blinkT <= 0 && !sleeping) {
    P.blinkT = rand(2.2, 5.5);
    tween(0.16, k => {
      const s = 1 - Math.sin(k * Math.PI) * 0.9;
      P.eyeL.scale.y = s;
      P.eyeR.scale.y = s;
    }).then(() => { P.eyeL.scale.y = 1; P.eyeR.scale.y = 1; });
  }

  // ушки: подрагивание и опущение при плохом настроении или болезни
  P.earTw = Math.max(0, P.earTw - dt * 3);
  const droopWant = state.sick ? 0.4 : (state.stats.mood < 30 ? 0.55 : 0);
  P.earDroop = damp(P.earDroop, droopWant, 4, dt);
  const tw = Math.sin(elapsed * 30) * P.earTw * 0.3;
  P.earL.rotation.z = P.earBaseL - P.earDroop + tw;
  P.earR.rotation.z = P.earBaseR + P.earDroop - tw;
  // Дружок: висячие ушки забавно подпрыгивают на бегу и покачиваются в покое
  if (state.activeChar === 'dog') {
    const flop = Math.sin(elapsed * 11) * (busy ? 0.13 : 0.045);
    P.earL.rotation.z += flop;
    P.earR.rotation.z -= flop;
  }

  // хвостик: темп махания зависит от настроения; у Дружка есть «буст» —
  // когда его гладят или кормят, хвост виляет особенно задорно
  P.tailBoost = Math.max(0, P.tailBoost - dt);
  const wagBoost = P.tailBoost > 0 ? 1 : 0;
  const wagSpeed = state.sleeping ? 1 : 2 + (state.stats.mood / 100) * 8 + wagBoost * 9;
  P.tail.rotation.y = Math.sin(elapsed * wagSpeed) * (0.2 + state.stats.mood / 300 + wagBoost * 0.28);

  // Пчёлка Жужа: крылышки постоянно забавно хлопочут (rotation.y вокруг
  // крепёжной точки); во сне складываются и замирают
  if (state.activeChar === 'bee' && P.wingL && P.wingR) {
    if (sleeping) {
      P.wingL.rotation.y = damp(P.wingL.rotation.y, -0.12, 5, dt);
      P.wingR.rotation.y = damp(P.wingR.rotation.y, 0.12, 5, dt);
    } else {
      const flap = 0.5 + Math.sin(elapsed * 30) * 0.32;
      P.wingL.rotation.y = -flap;
      P.wingR.rotation.y = flap;
    }
  }

  // голова следует за курсором (кроме принудительных поз)
  if (!P.forceHead && pointerActive && !sleeping) {
    P.headYawTarget = clamp(P.headYawTarget, -0.75, 0.75);
    P.headYaw = damp(P.headYaw, P.headYawTarget, 6, dt);
    P.headPitch = damp(P.headPitch, P.headPitchTarget, 6, dt);
  } else if (!P.forceHead) {
    P.headYaw = damp(P.headYaw, 0, 4, dt);
    P.headPitch = damp(P.headPitch, 0, 4, dt);
  }
  P.head.rotation.y = P.headYaw;
  P.head.rotation.x = P.headPitch;

  // разворот корпуса
  P.group.rotation.y = dampAngle(P.group.rotation.y, P.targetYaw, 8, dt);

  // сон: закрытые глаза и Zzz
  if (sleeping) {
    P.eyeL.scale.y = 0.08;
    P.eyeR.scale.y = 0.08;
    P.zzzT -= dt;
    if (P.zzzT <= 0) {
      P.zzzT = 1.6;
      const hp = headWorldPos();
      spawnMeshParticle(TEX.zzz, hp.clone().add(new THREE.Vector3(rand(-0.1, 0.25), 0.35, 0)), {
        vel: new THREE.Vector3(rand(0.05, 0.2), rand(0.5, 0.7), 0),
        gravity: 0, ttl: 2.2, grow: 0.25,
      });
    }
  }

  // болезнь: грустный рот и периодические вздрагивания/чихи
  if (state.sick) {
    P.mouth.rotation.z = 0;
    if (!sleeping && !busy) {
      P.sickT -= dt;
      if (P.sickT <= 0) {
        P.sickT = rand(3.5, 7.5);
        if (Math.random() < 0.5) {
          // вздрагивание: лёгкое покачивание корпуса
          tween(0.7, k => {
            P.inner.rotation.z = Math.sin(k * Math.PI * 7) * 0.055 * (1 - k);
          }, t => t).then(() => { P.inner.rotation.z = 0; });
        } else {
          // чих: быстрый наклон головы + искорки
          AudioSys.pop();
          sparkleBurst(headWorldPos(), 3);
          P.forceHead = true;
          tween(0.4, k => {
            P.headPitch = 0.5 * Math.sin(k * Math.PI);
          }, t => t).then(() => { P.forceHead = false; });
        }
      }
    }
  }

  // мелкие прыски в простое
  if (!sleeping && !busy && !state.sick) {
    P.idleT -= dt;
    if (P.idleT <= 0) {
      P.idleT = rand(7, 14);
      if (Math.random() < 0.5) smallHop();
      else earTwitch();
    }
  }
}

// обновление позиции курсора на «плоскости головы»
function updateCursorWorld() {
  if (!pointerActive) return;
  raycaster.setFromCamera(pointerNdc, camera);
  raycaster.ray.intersectPlane(cursorPlane, cursorWorld);
  if (!P.group) return;
  const dx = cursorWorld.x - P.group.position.x;
  const dz = cursorWorld.z - P.group.position.z;
  const dy = cursorWorld.y - 2.0;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.2) {
    P.headYawTarget = clamp(Math.atan2(dx, dz) - P.targetYaw, -0.75, 0.75);
    P.headPitchTarget = clamp(-Math.atan2(dy, dist) * 0.8, -0.45, 0.45);
  }
}

function headWorldPos() {
  const v = new THREE.Vector3();
  P.head.getWorldPosition(v);
  return v;
}

function setEyesClosed(closed) {
  P.eyeL.scale.y = closed ? 0.08 : 1;
  P.eyeR.scale.y = closed ? 0.08 : 1;
}

function earTwitch() { P.earTw = 1; }

function smallHop() {
  tween(0.45, k => {
    P.group.position.y = Math.sin(k * Math.PI) * 0.28;
  }, t => t);
  earTwitch();
}

function happyHop() {
  tween(0.5, k => {
    const h = Math.sin(k * Math.PI) * 0.5;
    P.group.position.y = h;
    const s = 1 + Math.sin(k * Math.PI) * 0.08;
    P.inner.scale.set(s, s, s);
  }, t => t).then(() => { P.inner.scale.set(1, 1, 1); });
  AudioSys.happy();
}

// ---------- Поглаживание (клик по питомцу) ----------
let petCooldown = 0;
function petThePet() {
  if (busy || state.sleeping || petCooldown > 0) return;
  petCooldown = 1.2;
  addStat('mood', 2.5);
  addXp(1);
  state.counters.petCount++; // достижение «Лучший друг»
  advanceDaily('pet_love');  // 📋 дело дня: погладить питомца 5 раз
  checkAchievements();
  const v = new THREE.Vector3();
  P.head.getWorldPosition(v);
  heartBurst(v, 6);
  AudioSys.happy();
  earTwitch();
  if (state.activeChar === 'dog') P.tailBoost = 2.6; // Дружок виляет хвостом особенно радостно
  // счастливое «squish»: чуть расплющивается и наклоняет головку
  tween(0.55, k => {
    const s = Math.sin(k * Math.PI);
    P.inner.scale.set(1 + 0.09 * s, 1 - 0.1 * s, 1 + 0.09 * s);
    P.head.rotation.z = 0.18 * s;
  }, t => t).then(() => {
    P.inner.scale.set(1, 1, 1);
    P.head.rotation.z = 0;
  });
}
// ---------- Частицы ----------
const particles = [];
const CRUMB_GEO = new THREE.SphereGeometry(0.045, 6, 5);
const CONF_GEO = new THREE.BoxGeometry(0.08, 0.08, 0.02);
const CONF_COLORS = [0xff6b81, 0xffd93d, 0x6bcB77, 0x54a0ff, 0xc084fc];

function spawnMeshParticle(texture, pos, opts = {}) {
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 1, depthWrite: false });
  const spr = new THREE.Sprite(mat);
  const s = opts.size || 0.3;
  spr.scale.set(s, s, s);
  spr.position.copy(pos);
  scene.add(spr);
  particles.push({
    spr,
    vel: opts.vel || new THREE.Vector3(rand(-0.5, 0.5), rand(0.8, 1.4), rand(-0.5, 0.5)),
    gravity: opts.gravity !== undefined ? opts.gravity : -2.2,
    spin: opts.spin || 0,
    grow: opts.grow || 0,
    ttl: opts.ttl || 1.2,
    life: 0,
  });
}

function spawnMeshMesh(geo, color, pos, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(pos);
  scene.add(m);
  particles.push({
    spr: m, isMesh: true,
    vel: opts.vel || new THREE.Vector3(rand(-1.5, 1.5), rand(1.5, 3), rand(-1.5, 1.5)),
    gravity: opts.gravity !== undefined ? opts.gravity : -6,
    spin: rand(-6, 6),
    grow: 0,
    ttl: opts.ttl || 1.6,
    life: 0,
  });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.ttl) {
      scene.remove(p.spr);
      p.spr.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.vel.y += p.gravity * dt;
    p.spr.position.addScaledVector(p.vel, dt);
    if (p.spin) {
      p.spr.rotation.z += p.spin * dt;
      p.spr.rotation.x += p.spin * 0.7 * dt;
    }
    if (p.grow) p.spr.scale.multiplyScalar(1 + p.grow * dt);
    const k = p.life / p.ttl;
    p.spr.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
  }
}

function heartBurst(pos, n = 5) {
  for (let i = 0; i < n; i++) {
    spawnMeshParticle(TEX.heart, pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.1, 0.3), rand(-0.2, 0.2))), {
      vel: new THREE.Vector3(rand(-0.4, 0.4), rand(0.9, 1.5), rand(-0.3, 0.3)),
      gravity: -0.4, ttl: rand(1.0, 1.6), size: rand(0.2, 0.34),
    });
  }
}

function sparkleBurst(pos, n = 8) {
  for (let i = 0; i < n; i++) {
    spawnMeshParticle(TEX.sparkle, pos.clone().add(new THREE.Vector3(rand(-0.35, 0.35), rand(-0.2, 0.4), rand(-0.35, 0.35))), {
      vel: new THREE.Vector3(rand(-0.7, 0.7), rand(0.4, 1.2), rand(-0.7, 0.7)),
      gravity: -1.2, spin: rand(-4, 4), ttl: rand(0.7, 1.2), size: rand(0.16, 0.3),
    });
  }
  AudioSys.sparkle();
}

function crumbBurst(pos, n = 5) {
  for (let i = 0; i < n; i++) {
    spawnMeshMesh(CRUMB_GEO, pick([0xd98f4e, 0xb5651d, 0xf4e7d3]), pos.clone(), {
      vel: new THREE.Vector3(rand(-0.8, 0.8), rand(0.8, 1.8), rand(-0.8, 0.8)),
      ttl: rand(0.6, 1.0),
    });
  }
}

function noteBurst(pos, n = 4) {
  for (let i = 0; i < n; i++) {
    spawnMeshParticle(TEX.note, pos.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(0, 0.4), rand(-0.3, 0.3))), {
      vel: new THREE.Vector3(rand(-0.3, 0.3), rand(0.7, 1.1), 0),
      gravity: -0.2, ttl: rand(1.2, 1.8), size: rand(0.22, 0.34),
    });
  }
}

function confettiBurst(pos) {
  for (let i = 0; i < 24; i++) {
    spawnMeshMesh(CONF_GEO, pick(CONF_COLORS), pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), rand(0, 0.3), rand(-0.3, 0.3))), {
      vel: new THREE.Vector3(rand(-2, 2), rand(2, 4.5), rand(-2, 2)),
      ttl: rand(1.2, 2.0),
    });
  }
}
// ---------- Перемещение ----------
async function walkTo(target, opts = {}) {
  const speed = opts.speed || 2.0;
  const hopH = opts.hopH !== undefined ? opts.hopH : 0.12;
  const from = P.group.position.clone();
  const to = target.clone();
  to.y = 0;
  const dir = new THREE.Vector3().subVectors(to, from);
  const dist = dir.length();
  if (dist < 0.05) return;
  dir.normalize();
  P.targetYaw = Math.atan2(dir.x, dir.z);
  const dur = dist / speed;
  const hopPhase = rand(0, TAU);
  await tween(dur, k => {
    P.group.position.x = lerp(from.x, to.x, k);
    P.group.position.z = lerp(from.z, to.z, k);
    P.group.position.y = Math.abs(Math.sin(k * dist * 4 + hopPhase)) * hopH;
    const sw = Math.sin(k * dist * 4) * 0.5;
    P.armL.rotation.x = sw;
    P.armR.rotation.x = -sw;
    P.footL.position.z = 0.1 + Math.max(0, sw) * 0.12;
    P.footR.position.z = 0.1 + Math.max(0, -sw) * 0.12;
  }, t => t);
  P.group.position.y = 0;
  P.armL.rotation.x = 0;
  P.armR.rotation.x = 0;
  P.footL.position.z = 0.1;
  P.footR.position.z = 0.1;
}

async function throwBall(target, dur = 0.8) {
  AudioSys.pop();
  const from = ball.position.clone();
  const to = target.clone();
  await tween(dur, k => {
    ball.position.x = lerp(from.x, to.x, k);
    ball.position.z = lerp(from.z, to.z, k);
    ball.position.y = lerp(from.y, 0.28, k) + Math.sin(k * Math.PI) * 1.6;
    ball.rotation.x += 0.25;
    ball.rotation.z += 0.15;
  }, t => t);
  // лёгкий отскок
  await tween(0.25, k => {
    ball.position.y = 0.28 + Math.sin(k * Math.PI) * 0.25;
  }, t => t);
  ball.position.y = 0.28;
}
// ---------- Действие: покормить ----------
const FOODS = {
  apple: { hunger: 18, mood: 2, build: buildApple },
  cake: { hunger: 26, mood: 8, energy: 4, clean: -4, build: buildCake },
  meat: { hunger: 32, mood: 4, energy: 6, build: buildMeat },
};

function buildApple() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.4 }));
  body.position.y = 0.22;
  body.scale.y = 0.95;
  body.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 6),
    new THREE.MeshStandardMaterial({ color: 0x6d4c2f }));
  stem.position.y = 0.46;
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x4ca65e }));
  leaf.position.set(0.07, 0.48, 0);
  leaf.scale.set(1.4, 0.4, 0.8);
  g.add(body, stem, leaf);
  return g;
}

function buildCake() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0xf7c873, roughness: 0.6 }));
  base.position.y = 0.09;
  base.castShadow = true;
  const cream = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.5 }));
  cream.position.y = 0.2;
  const berry = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.3 }));
  berry.position.y = 0.29;
  g.add(base, cream, berry);
  return g;
}

function buildMeat() {
  const g = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.5 });
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 10), boneMat);
  bone.rotation.z = Math.PI / 2;
  bone.position.y = 0.12;
  bone.castShadow = true;
  g.add(bone);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), boneMat);
      knob.position.set(sx * 0.25, 0.12, sz * 0.05);
      g.add(knob);
    }
  }
  const meat = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xb5651d, roughness: 0.55 }));
  meat.position.y = 0.14;
  meat.scale.set(1.5, 0.9, 0.9);
  meat.castShadow = true;
  g.add(meat);
  return g;
}

async function eatFood(type) {
  if (busy || state.sleeping) return;
  busy = true;
  closeMenus();
  const food = FOODS[type];
  if (!food) { busy = false; return; }
  AudioSys.click();

  // еда появляется рядом
  const spot = ringSpot(P.group.position, 0.85, 1.1);
  const mesh = food.build();
  mesh.position.copy(spot);
  mesh.scale.set(0.01, 0.01, 0.01);
  roomGroup.add(mesh);
  AudioSys.pop();
  await tween(0.3, k => mesh.scale.setScalar(0.01 + k * 0.99));

  // питомец подходит и ест
  await walkTo(spot, { speed: 1.8, hopH: 0.1 });
  P.forceHead = true;
  const headStart = P.head.rotation.x;
  for (let i = 0; i < 3; i++) {
    AudioSys.eat();
    crumbBurst(mesh.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 4);
    await tween(0.22, k => { P.head.rotation.x = headStart + 0.45 * Math.sin(k * Math.PI); });
    // жуём
    await tween(0.18, k => {
      P.mouth.scale.x = 1 - Math.sin(k * Math.PI * 2) * 0.3;
    });
  }
  P.mouth.scale.x = 1;
  P.head.rotation.x = headStart;
  P.forceHead = false;

  // еда исчезает
  await tween(0.25, k => mesh.scale.setScalar(Math.max(0.001, 1 - k)));
  roomGroup.remove(mesh);

  addStat('hunger', food.hunger);
  if (food.mood) addStat('mood', food.mood);
  if (food.energy) addStat('energy', food.energy);
  if (food.clean) addStat('clean', food.clean);
  addXp(6);
  heartBurst(headWorldPos(), 4);
  toast('Ням-ням! Вкусно! 😋');
  if (state.activeChar === 'dog') P.tailBoost = 2.6; // Дружок виляет хвостом, пока ест
  happyHop();
  await wait(0.6);
  busy = false;
}

// ---------- Действие: поить ----------
async function actionDrink() {
  if (busy || state.sleeping) return;
  busy = true;
  AudioSys.click();

  const spot = ringSpot(P.group.position, 0.8, 1.0);
  waterBowl.position.copy(spot);
  waterBowl.visible = true;
  waterBowl.scale.set(0.01, 0.01, 0.01);
  await tween(0.3, k => waterBowl.scale.setScalar(0.01 + k * 0.99));

  await walkTo(spot, { speed: 1.8, hopH: 0.1 });
  P.forceHead = true;
  for (let i = 0; i < 3; i++) {
    AudioSys.drink();
    await tween(0.3, k => { P.head.rotation.x = 0.5 * Math.sin(k * Math.PI); });
  }
  P.head.rotation.x = 0;
  P.forceHead = false;

  addStat('thirst', 30);
  addXp(5);
  sparkleBurst(headWorldPos(), 5);
  toast('Глу-глу… Как вкусно! 💧');
  happyHop();
  await wait(0.5);

  await tween(0.25, k => waterBowl.scale.setScalar(Math.max(0.001, 1 - k)));
  waterBowl.visible = false;
  waterBowl.scale.set(1, 1, 1);
  busy = false;
}

// ---------- Действие: играть в мяч ----------
async function actionPlayBall() {
  if (busy || state.sleeping) return;
  busy = true;
  AudioSys.click();
  const total = 3;
  for (let i = 0; i < total; i++) {
    setGameInfo(`🎾 Бросок ${i + 1} из ${total}!`);
    // куда кидаем — перед питомцем, в комнате
    const a = rand(0, TAU);
    const spot = clampToRoom(new THREE.Vector3(
      P.group.position.x + Math.cos(a) * rand(2.2, 3.4), 0.28,
      P.group.position.z + Math.sin(a) * rand(2.2, 3.4)));
    throwBall(spot, 0.8);
    await wait(0.25);
    await walkTo(new THREE.Vector3(spot.x, 0, spot.z), { speed: 3.2, hopH: 0.24 });
    // поймал!
    AudioSys.boing();
    smallHop();
    sparkleBurst(ball.position.clone(), 6);
    await wait(0.55);
    addStat('mood', 7);
    addXp(5);
  }
  setGameInfo('');
  addStat('energy', -6);
  addStat('mood', 4);
  // мячик возвращается домой
  const home = new THREE.Vector3(BALL_HOME.x, 0.28, BALL_HOME.z);
  await tween(0.7, k => {
    ball.position.x = lerp(ball.position.x, home.x, k);
    ball.position.z = lerp(ball.position.z, home.z, k);
    ball.position.y = lerp(ball.position.y, home.y, k) + Math.sin(k * Math.PI) * 0.6;
  });
  ball.position.copy(home);
  advanceDaily('play_mini'); // 📋 дело дня: сыграть в любую весёлую игру
  toast('Какая классная игра! 🎾');
  heartBurst(headWorldPos(), 5);
  busy = false;
}

// ---------- Игра: охота на мышку ----------
function mouseSqueak() {
  AudioSys.tone({ freq: rand(1700, 2100), end: rand(2300, 2700), dur: 0.05, type: 'triangle', vol: 0.045 });
}

// процедурная мышка: серое овальное тельце, розовые ушки, носик и длинный хвост. Смотрит в +X
function buildMouse() {
  const g = new THREE.Group();
  const matGray = new THREE.MeshStandardMaterial({ color: 0x9a9aa8, roughness: 0.7 });
  const matPink = new THREE.MeshStandardMaterial({ color: 0xffb3c1, roughness: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2b2b35, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), matGray);
  body.scale.set(1.5, 0.9, 0.9);
  body.position.y = 0.15;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), matGray);
  head.scale.set(1.15, 0.95, 0.9);
  head.position.set(0.21, 0.17, 0);
  const earGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const earL = new THREE.Mesh(earGeo, matPink);
  earL.scale.set(1, 1, 0.4);
  earL.position.set(0.14, 0.28, 0.075);
  const earR = earL.clone();
  earR.position.z = -0.075;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), matPink);
  nose.position.set(0.33, 0.15, 0);
  const eyeGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, matDark);
  eyeL.position.set(0.27, 0.2, 0.055);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.055;
  // длинный изогнутый хвостик
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.13, 0),
    new THREE.Vector3(-0.36, 0.17, 0.06),
    new THREE.Vector3(-0.47, 0.1, -0.05),
    new THREE.Vector3(-0.57, 0.17, 0.04),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.014, 6), matPink);
  g.add(body, head, earL, earR, nose, eyeL, eyeR, tail);
  return g;
}

// перебежка мышки к точке с прыжками и извиваниями
async function mouseDash(mouse, to, dur) {
  const from = mouse.position.clone();
  const dx = to.x - from.x, dz = to.z - from.z;
  mouse.rotation.y = Math.atan2(-dz, dx);
  mouseSqueak();
  const hopPhase = rand(0, TAU);
  await tween(dur, k => {
    mouse.position.x = lerp(from.x, to.x, k);
    mouse.position.z = lerp(from.z, to.z, k);
    mouse.position.y = Math.abs(Math.sin(k * dur * 15 + hopPhase)) * 0.09;
    mouse.rotation.z = Math.sin(k * dur * 22) * 0.12;
  }, t => t);
  mouse.position.y = 0;
  mouse.rotation.z = 0;
}

// прижжать ушки на охоте назад (updatePet пишет только rotation.z, поэтому x свободен)
function pinEars(pinned) {
  const fromL = P.earL.rotation.x;
  const fromR = P.earR.rotation.x;
  const to = pinned ? -1.2 : 0;
  tween(0.25, k => {
    P.earL.rotation.x = lerp(fromL, to, k);
    P.earR.rotation.x = lerp(fromR, to, k);
  }, t => t);
}

async function actionHuntMouse() {
  if (busy || state.sleeping) return;
  busy = true;
  AudioSys.click();
  const mouse = buildMouse();
  roomGroup.add(mouse);
  mouse.position.copy(ringSpot(P.group.position, 2.4, 4.0));
  mouse.position.y = 0;
  setGameInfo('🐭 Мышка проскользнула по полу!');
  pinEars(true);
  await wait(0.6);
  for (let i = 0; i < 4; i++) {
    setGameInfo(`🐭 Перебежка ${i + 1} из 4!`);
    // случайная точка комнаты: не в кровати, не у стен (randomRoomSpot + clampToRoom)
    let spot;
    for (let tries = 0; tries < 12; tries++) {
      spot = randomRoomSpot(1.2, 4.4);
      if (Math.hypot(spot.x - P.group.position.x, spot.z - P.group.position.z) > 1.6) break;
    }
    const dist = Math.hypot(spot.x - P.group.position.x, spot.z - P.group.position.z);
    // мышка бежит чуть медленнее погони (3.4) — Пуфик успевает её догнать
    const dashDur = dist / rand(2.5, 3.0);
    await Promise.all([
      mouseDash(mouse, spot, dashDur),
      walkTo(spot, { speed: 3.4, hopH: 0.2 }),
    ]);
    // поймал! блёстки и звук радости — и мышка убегает дальше
    AudioSys.happy();
    sparkleBurst(mouse.position.clone().add(new THREE.Vector3(0, 0.2, 0)), 8);
    await wait(0.4);
  }
  setGameInfo('');
  // мышка убежала — убираем временную модель
  await tween(0.3, k => mouse.scale.setScalar(Math.max(0.001, 1 - k)));
  roomGroup.remove(mouse);
  pinEars(false);
  addStat('mood', 22);
  addStat('energy', -8);
  addXp(15);
  state.coins += 3;
  AudioSys.coin();
  advanceDaily('play_mini'); // 📋 дело дня: сыграть в любую весёлую игру
  toast('🐭 ' + state.name + ' — отменный охотник! +3 🪙');
  heartBurst(headWorldPos(), 5);
  happyHop();
  await wait(0.6);
  busy = false;
}

// ---------- Игра: охота на птичку ----------
function birdChirp() {
  AudioSys.tone({ freq: rand(2100, 2500), end: 2900, dur: 0.05, type: 'sine', vol: 0.05 });
  AudioSys.tone({ freq: rand(2300, 2600), end: 3000, dur: 0.05, type: 'sine', vol: 0.04, delay: 0.09 });
}

// процедурная яркая птичка: тело, головка, клювик, машущие крылышки, хвост. Смотрит в +X
function buildBird() {
  const g = new THREE.Group();
  const matBlue = new THREE.MeshStandardMaterial({ color: 0x54b0ff, roughness: 0.55 });
  const matLight = new THREE.MeshStandardMaterial({ color: 0xcde9ff, roughness: 0.6 });
  const matBeak = new THREE.MeshStandardMaterial({ color: 0xffa726, roughness: 0.5 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2b2b35, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), matBlue);
  body.scale.set(1.3, 0.95, 0.95);
  body.castShadow = true;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), matLight);
  belly.scale.set(1.15, 0.8, 0.8);
  belly.position.set(0.04, -0.05, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), matBlue);
  head.position.set(0.17, 0.1, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8), matBeak);
  beak.rotation.z = -Math.PI / 2; // клювик вперёд, по +X
  beak.position.set(0.29, 0.09, 0);
  const eyeGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, matDark);
  eyeL.position.set(0.22, 0.13, 0.06);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.06;
  // крылышки на pivot-группах у плеч — машут во время полёта
  const wingGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const wingPivotL = new THREE.Group();
  wingPivotL.position.set(-0.02, 0.08, 0.07);
  const wingL = new THREE.Mesh(wingGeo, matLight);
  wingL.scale.set(1.3, 0.22, 0.85);
  wingL.position.set(0, 0, 0.1);
  wingPivotL.add(wingL);
  const wingPivotR = new THREE.Group();
  wingPivotR.position.set(-0.02, 0.08, -0.07);
  const wingR = wingL.clone();
  wingR.position.z = -0.1;
  wingPivotR.add(wingR);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.17, 8), matBlue);
  tail.rotation.z = Math.PI / 2; // хвост назад, по -X
  tail.position.set(-0.22, 0.04, 0);
  g.add(body, belly, head, beak, eyeL, eyeR, wingPivotL, wingPivotR, tail);
  g.userData.wingL = wingPivotL;
  g.userData.wingR = wingPivotR;
  return g;
}

// перелёт по дуге с хлопаящими крыльями
function birdFlyTo(bird, target, dur) {
  const from = bird.position.clone();
  const dx = target.x - from.x, dz = target.z - from.z;
  bird.rotation.y = Math.atan2(-dz, dx);
  birdChirp();
  return tween(dur, k => {
    bird.position.x = lerp(from.x, target.x, k);
    bird.position.z = lerp(from.z, target.z, k);
    bird.position.y = lerp(from.y, target.y, k) + Math.sin(k * Math.PI) * 0.45;
    const f = Math.sin(k * dur * 26);
    bird.userData.wingL.rotation.x = 0.2 + f * 0.85;
    bird.userData.wingR.rotation.x = -0.2 - f * 0.85;
    bird.rotation.z = Math.sin(k * Math.PI * 2) * 0.12;
  }, t => t).then(() => { bird.rotation.z = 0; });
}

// зависание на месте: покачивание в воздухе и хлопанье крыльями, пока Пуфик подбегает
function birdHover(bird, dur) {
  const baseY = bird.position.y;
  bird.rotation.y = Math.atan2(-(P.group.position.z - bird.position.z), P.group.position.x - bird.position.x);
  return tween(dur, k => {
    bird.position.y = baseY + Math.sin(k * dur * 5.5) * 0.12;
    const f = Math.sin(k * dur * 22);
    bird.userData.wingL.rotation.x = 0.15 + f * 0.7;
    bird.userData.wingR.rotation.x = -0.15 - f * 0.7;
  }, t => t).then(() => { bird.position.y = baseY; });
}

async function actionHuntBird() {
  if (busy || state.sleeping) return;
  busy = true;
  AudioSys.click();
  const bird = buildBird();
  roomGroup.add(bird);
  const spawn = randomRoomSpot(1.5, 4.0);
  bird.position.set(spawn.x, 1.9, spawn.z);
  setGameInfo('🐦 Птичка порхает над комнатой!');
  await wait(0.7);
  for (let i = 0; i < 4; i++) {
    setGameInfo(`🐦 Прыжок ${i + 1} из 4!`);
    const spot = randomRoomSpot(1.2, 4.2);
    // птичка перелетает на новую точку на высоте 1.6–2.3
    await birdFlyTo(bird, new THREE.Vector3(spot.x, rand(1.6, 2.3), spot.z), rand(0.9, 1.2));
    // Пуфик подбегает под птичку, а она покачивается в воздухе
    const dist = Math.hypot(spot.x - P.group.position.x, spot.z - P.group.position.z);
    const walkDur = Math.max(0.4, dist / 2.8);
    await Promise.all([
      walkTo(spot, { speed: 2.8, hopH: 0.14 }),
      birdHover(bird, walkDur + 0.15),
    ]);
    // смотрит вверх и совершает высокий прыжок с вытянутыми вверх лапками
    P.forceHead = true;
    await tween(0.25, k => { P.headPitch = lerp(0, -0.6, k); }, t => t);
    AudioSys.boing();
    // на самой вершине прыжка — поймал!
    tween(0.31, null).then(() => {
      sparkleBurst(bird.position.clone(), 8);
      AudioSys.happy();
      birdChirp();
    });
    await tween(0.62, k => {
      const h = Math.sin(k * Math.PI);
      P.group.position.y = h * 1.05;
      P.armL.position.y = P.armR.position.y = 1.05 + h * 0.62;
      P.armL.position.x = -0.78 - h * 0.12;
      P.armR.position.x = 0.78 + h * 0.12;
      P.footL.position.y = P.footR.position.y = 0.22 - h * 0.07;
    }, t => t);
    // приземление: лапки и голова возвращаются в норму
    P.armL.position.set(-0.78, 1.05, 0.1);
    P.armR.position.set(0.78, 1.05, 0.1);
    P.footL.position.y = P.footR.position.y = 0.22;
    await tween(0.3, k => { P.headPitch = lerp(-0.6, 0, k); }, t => t);
    P.forceHead = false;
    await wait(0.25);
  }
  setGameInfo('');
  // птичка улетает в окно и исчезает
  await birdFlyTo(bird, new THREE.Vector3(0, 2.8, -5.6), 1.1);
  await tween(0.45, k => {
    bird.position.z -= k * 1.2;
    bird.position.y += k * 0.7;
    bird.scale.setScalar(Math.max(0.001, 1 - k));
    const f = Math.sin(k * 12);
    bird.userData.wingL.rotation.x = 0.2 + f * 0.8;
    bird.userData.wingR.rotation.x = -0.2 - f * 0.8;
  }, t => t);
  roomGroup.remove(bird);
  addStat('mood', 25);
  addStat('energy', -10);
  addXp(18);
  state.coins += 4;
  AudioSys.coin();
  advanceDaily('play_mini'); // 📋 дело дня: сыграть в любую весёлую игру
  toast('🐦 ' + state.name + ' — крылатый ловеч! +4 🪙');
  heartBurst(headWorldPos(), 5);
  happyHop();
  await wait(0.6);
  busy = false;
}

// ---------- Действие: выгул ----------
async function actionWalk() {
  if (busy || state.sleeping) return;
  if (currentLocation === 'park') { toast('Мы уже на прогулке! 🌳'); return; }
  busy = true;
  AudioSys.click();
  setGameInfo('🚪 Идём к двери…');

  // подходим к двери и открываем её
  await walkTo(new THREE.Vector3(DOOR_WAIT.x, 0, DOOR_WAIT.z), { speed: 2.4 });
  P.targetYaw = Math.PI; // разворачиваемся к двери
  await wait(0.6);
  setDoor(true, 0.8);
  await wait(0.9);

  setGameInfo('🌳 Идём гулять в парк…');
  await fadeSwap(() => {
    setLocation('park');
    P.group.position.set(0, 0, 0.5);
    P.group.rotation.y = 0;
    P.targetYaw = 0;
    ball.position.set(BALL_HOME.x, 0.28, BALL_HOME.z);
  });
  if (doorPivot) doorPivot.rotation.y = 0; // дома дверь закрыли

  setGameInfo('🌳 Гуляем в парке!');
  const finds = randInt(2, 3);
  let found = 0;
  let coinTotal = 0;
  for (let i = 0; i < finds; i++) {
    const spot = randomParkSpot();
    await walkTo(spot, { speed: 2.6, hopH: 0.2 });
    // копаем лапками
    P.forceHead = true;
    for (let k = 0; k < 2; k++) {
      await tween(0.2, kk => { P.head.rotation.x = 0.4 * Math.sin(kk * Math.PI); });
    }
    P.head.rotation.x = 0;
    P.forceHead = false;

    const bonus = pick(PARK_BONUS);
    sparkleBurst(P.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 8);
    AudioSys.happy();
    toast(bonus.msg);
    if (bonus.hunger) addStat('hunger', bonus.hunger);
    if (bonus.mood) addStat('mood', bonus.mood);
    if (bonus.xp) addXp(bonus.xp);
    if (bonus.coins) { state.coins += bonus.coins; coinTotal += bonus.coins; AudioSys.coin(); updateUI(); }
    found++;
    await wait(0.6);
  }

  setGameInfo('');
  addStat('mood', 10);
  addStat('energy', -8);
  addXp(15);
  state.coins += 2; coinTotal += 2; // плюс чаевые за прогулку
  updateUI();
  toast(`Прогулка удалась! Находок: ${found} ✨, монеток: +${coinTotal} 🪙`);

  await wait(0.8);
  setGameInfo('🏠 Возвращаемся домой…');
  await fadeSwap(() => {
    setLocation('room');
    P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
    P.group.rotation.y = 0;
    P.targetYaw = 0;
    if (doorPivot) doorPivot.rotation.y = 1.9; // дверь распахнута — заходим
  });
  setGameInfo('');
  // выходим в гостиную и притворваем дверь за собой
  await walkTo(new THREE.Vector3(0, 0, 0.5), { speed: 2.2 });
  setDoor(false, 0.8);
  happyHop();
  busy = false;
}

// ---------- Действие: домой из парка ----------
// Кнопка «🏠 Домой» на нижней панели, когда питомец уже в парке:
// плавный переход в комнату, заход через дверь, шаг на ковёр,
// закрытие двери и радостный подпрыгив.
async function actionGoHome() {
  if (busy || state.sleeping) return;
  if (currentLocation !== 'park') return;
  busy = true;
  AudioSys.click();
  setGameInfo('🏠 Возвращаемся домой…');
  await fadeSwap(() => {
    setLocation('room');
    P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
    P.group.rotation.y = 0;
    P.targetYaw = 0;
    if (doorPivot) doorPivot.rotation.y = 1.9; // дверь распахнута — заходим
  });
  setGameInfo('');
  // выходим в гостиную на ковёр и притворняем дверь за собой
  await walkTo(new THREE.Vector3(0, 0, 0.5), { speed: 2.2 });
  setDoor(false, 0.8);
  happyHop();
  busy = false;
}

// ---------- Действие: рыбалка в парке ----------
const POND_CENTER = { x: 8, z: -6 };                 // центр пруда
const FISH_SPOT = new THREE.Vector3(5.0, 0, -6.0);   // место у берега
const FISH_SPOT_YAW = Math.PI / 2;                   // лицом к центру пруда

// Улов: id, шанс (вес), награды
const CATCH_TYPES = [
  { id: 'fish',   emoji: '🐟', name: 'Обычная рыбка',        w: 50, coins: 8,  xp: 8,  mood: 0 },
  { id: 'golden', emoji: '🐠', name: 'Золотая рыбка',        w: 25, coins: 20, xp: 15, mood: 8 },
  { id: 'boot',   emoji: '👢', name: 'Старый башмак',        w: 15, coins: 1,  xp: 0,  mood: 0 },
  { id: 'chest',  emoji: '💎', name: 'Сундучок с монетами',  w: 10, coins: 35, xp: 20, mood: 0 },
];

function rollCatch() {
  let r = rand(0, 100), acc = 0;
  for (const c of CATCH_TYPES) { acc += c.w; if (r < acc) return c; }
  return CATCH_TYPES[0];
}

// 3D-удочка: длинное деревянное удилище, ручка, катушка и «кончик» для лески
function buildFishingRod() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.042, 2.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.75 }));
  stick.position.y = 1.15;
  stick.castShadow = true;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x4f3117, roughness: 0.9 }));
  grip.position.y = 0.2;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.35, metalness: 0.7 }));
  reel.rotation.x = Math.PI / 2;
  reel.position.set(0, 0.46, 0.085);
  const tip = new THREE.Object3D(); // точка привязки лески
  tip.position.set(0, 2.3, 0);
  g.add(stick, grip, reel, tip);
  g.userData.tip = tip;
  return g;
}

// красно-белый поплавок
function buildBobber() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.35 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe23b3b, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), whiteMat);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 8, 0, TAU, 0, Math.PI / 2), redMat);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 6), redMat);
  stick.position.y = 0.12;
  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.3 }));
  tipBall.position.y = 0.18;
  g.add(body, cap, stick, tipBall);
  return g;
}

// леска: тонкая линия между кончиком удилища и поплавком
function makeFishingLine() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(geo,
    new THREE.LineBasicMaterial({ color: 0xe8e8e8, transparent: true, opacity: 0.75 }));
  line.frustumCulled = false;
  return line;
}

function setLinePoints(line, a, b) {
  const pos = line.geometry.attributes.position;
  pos.setXYZ(0, a.x, a.y, a.z);
  pos.setXYZ(1, b.x, b.y, b.z);
  pos.needsUpdate = true;
}

function rodTipWorld(rod, out) {
  return rod.userData.tip.getWorldPosition(out);
}

// звук поклёвки: всплеск + сигналы
function splashSound() {
  AudioSys.tone({ freq: 950, dur: 0.05, type: 'square', vol: 0.06 });
  AudioSys.tone({ freq: 1250, dur: 0.05, type: 'square', vol: 0.06, delay: 0.09 });
  AudioSys.tone({ freq: 650, end: 160, dur: 0.18, type: 'sine', vol: 0.11, delay: 0.16 });
  AudioSys.pop();
}

// 3D-модель улова: рыбка (сплюснутая сфера + треугольный хвост), башмак или сундук
function buildCatchModel(catchType) {
  const g = new THREE.Group();
  if (catchType.id === 'fish' || catchType.id === 'golden') {
    const golden = catchType.id === 'golden';
    const mat = new THREE.MeshStandardMaterial({
      color: golden ? 0xffc93c : 0xff8a4c,
      roughness: golden ? 0.25 : 0.6,
      metalness: golden ? 0.55 : 0.1,
      emissive: golden ? 0x8a6a00 : 0x000000,
      emissiveIntensity: golden ? 0.4 : 0,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), mat);
    body.scale.set(1.45, 0.75, 0.55); // сплюснутая сфера
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 3), mat);
    tail.position.x = -0.3;
    tail.rotation.z = -Math.PI / 2; // вершина внутрь тела, широкий край назад
    tail.scale.z = 0.35;
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 3), mat);
    fin.position.set(0.02, 0.15, 0);
    fin.scale.z = 0.35;
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x22242c, roughness: 0.3 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat);
    eyeL.position.set(0.15, 0.045, 0.085);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.085;
    g.add(body, tail, fin, eyeL, eyeR);
  } else if (catchType.id === 'boot') {
    const leather = new THREE.MeshStandardMaterial({ color: 0x6d4a2f, roughness: 0.95 });
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.105, 0.28, 10), leather);
    leg.position.y = 0.22;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.16), leather);
    foot.position.set(0.09, 0.07, 0);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 }));
    sole.position.set(0.09, 0.02, 0);
    g.add(leg, foot, sole);
    g.rotation.z = 0.35; // башмак валяется на боку
  } else {
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.8 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.24), wood);
    base.position.y = 0.1;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.26), wood);
    lid.position.y = 0.245;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.035, 0.27),
      new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.3, metalness: 0.7 }));
    trim.position.y = 0.2;
    g.add(base, lid, trim);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.25, metalness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.016, 12), coinMat);
      coin.position.set(rand(-0.09, 0.09), 0.3 + i * 0.014, rand(-0.05, 0.05));
      coin.rotation.set(rand(-0.4, 0.4), 0, rand(-0.4, 0.4));
      g.add(coin);
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

async function actionFish() {
  if (busy || state.sleeping) return;
  const cameFromRoom = currentLocation === 'room';
  busy = true;

  // если дома — сначала выходим через дверь в парк (как в actionWalk)
  if (cameFromRoom) {
    setGameInfo('🚪 Идём к двери…');
    await walkTo(new THREE.Vector3(DOOR_WAIT.x, 0, DOOR_WAIT.z), { speed: 2.4 });
    P.targetYaw = Math.PI; // разворачиваемся к двери
    await wait(0.5);
    setDoor(true, 0.8);
    await wait(0.9);
    setGameInfo('🌳 Идём на рыбалку…');
    await fadeSwap(() => {
      setLocation('park');
      P.group.position.set(0, 0, 0.5);
      P.group.rotation.y = 0;
      P.targetYaw = 0;
      ball.position.set(BALL_HOME.x, 0.28, BALL_HOME.z);
    });
    if (doorPivot) doorPivot.rotation.y = 0; // дома дверь закрыли
  }

  setGameInfo('🎣 Идём к пруду…');
  await walkTo(FISH_SPOT, { speed: 2.6, hopH: 0.16 });
  P.targetYaw = FISH_SPOT_YAW; // разворачиваемся лицом к центру пруда
  await wait(0.45);

  // прячем экипированное оружие, чтобы удочка не пересекалась с ним
  const hidWeaponId = state.worn.weapon;
  if (hidWeaponId && P[hidWeaponId]) P[hidWeaponId].visible = false;

  // удочка в правой лапке (масштаб лапки Пуфика компенсируем; у Зайки лапка без масштаба)
  const rod = buildFishingRod();
  rod.position.set(0, 0.02, 0.12);
  rod.rotation.set(0.62, 0, -0.12);
  // компенсация масштаба лапки Пуфика (растянута); у Зайки и Звёздика лапка — группа без масштаба
  if (state.activeChar === 'pufik') rod.scale.set(1 / 0.85, 1 / 1.15, 1 / 0.85);
  P.armR.add(rod);

  const bobber = buildBobber();
  bobber.visible = false;
  parkGroup.add(bobber);
  const line = makeFishingLine();
  line.visible = false;
  parkGroup.add(line);

  const tipPos = new THREE.Vector3();
  const splashPos = new THREE.Vector3(POND_CENTER.x, 0.12, POND_CENTER.z);
  let coinTotal = 0;

  try {
    for (let i = 0; i < 3; i++) {
      setGameInfo(`🎣 Заброс ${i + 1} из 3…`);

      // замах удилищем
      await tween(0.26, k => { P.armR.rotation.x = -0.6 * Math.sin(k * Math.PI / 2); });

      // заброс: поплавок летит по дуге к центру пруда
      rodTipWorld(rod, tipPos);
      bobber.position.copy(tipPos);
      bobber.visible = true;
      line.visible = true;
      AudioSys.pop();
      const from = tipPos.clone();
      const to = new THREE.Vector3(POND_CENTER.x, 0.05, POND_CENTER.z);
      await tween(0.62, k => {
        P.armR.rotation.x = lerp(-0.6, 0.32, k);
        bobber.position.x = lerp(from.x, to.x, k);
        bobber.position.z = lerp(from.z, to.z, k);
        bobber.position.y = lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * 1.15;
        rodTipWorld(rod, tipPos);
        setLinePoints(line, tipPos, bobber.position);
      }, t => t);
      AudioSys.pop(); // поплавок бултыхнулся в воду

      // плавно опускаем удочку и ждём поклёвку
      await tween(0.3, k => {
        P.armR.rotation.x = lerp(0.32, 0.14, k);
        rodTipWorld(rod, tipPos);
        setLinePoints(line, tipPos, bobber.position);
      });

      // поплавок покачивается на воде 2–3 секунды
      const bobDur = rand(2.0, 2.8);
      const baseY = to.y;
      await tween(bobDur, k => {
        bobber.position.y = baseY + Math.sin(k * bobDur * 4.6) * 0.05;
        bobber.rotation.z = Math.sin(k * bobDur * 3.2) * 0.14;
        P.armR.rotation.x = 0.14 + Math.sin(k * bobDur * 2.2) * 0.02;
        rodTipWorld(rod, tipPos);
        setLinePoints(line, tipPos, bobber.position);
      }, t => t);
      bobber.rotation.z = 0;

      // поклёвка: поплавок резко уходит под воду со всплеском
      splashSound();
      await tween(0.15, k => {
        bobber.position.y = baseY - k * 0.34;
        rodTipWorld(rod, tipPos);
        setLinePoints(line, tipPos, bobber.position);
      }, t => t * t);
      sparkleBurst(splashPos, 12);
      setGameInfo(`🎣 Клюёт! Подсекаем! (${i + 1} из 3)`);
      await wait(0.28);

      // подсечка: резкий подъём удилища
      const catchType = rollCatch();
      await tween(0.13, k => { P.armR.rotation.x = lerp(0.14, -0.95, k); }, t => t);
      AudioSys.boing();

      // улов вылетает из воды по дуге к питомцу
      const catchModel = buildCatchModel(catchType);
      const startP = new THREE.Vector3(to.x, 0.15, to.z);
      const fwd = new THREE.Vector3(Math.sin(P.group.rotation.y), 0, Math.cos(P.group.rotation.y));
      const endP = P.group.position.clone().addScaledVector(fwd, 0.95);
      endP.y = 1.0;
      catchModel.position.copy(startP);
      parkGroup.add(catchModel);
      line.visible = false;
      bobber.visible = false;

      tween(0.38, k => { P.armR.rotation.x = lerp(-0.95, 0.14, k); }, t => t); // удочка плавно возвращается
      await tween(0.72, k => {
        catchModel.position.x = lerp(startP.x, endP.x, k);
        catchModel.position.z = lerp(startP.z, endP.z, k);
        catchModel.position.y = lerp(startP.y, endP.y, k) + Math.sin(k * Math.PI) * 1.45;
        catchModel.rotation.y = k * TAU;
        catchModel.rotation.z = Math.sin(k * Math.PI) * 0.35;
      }, t => t);
      // разворачиваем улов к питомцу
      const toPet = new THREE.Vector3().subVectors(P.group.position, catchModel.position);
      catchModel.rotation.set(0, Math.atan2(-toPet.z, toPet.x), catchType.id === 'boot' ? 0.35 : 0);

      // начисляем награду
      sparkleBurst(endP.clone().add(new THREE.Vector3(0, 0.3, 0)), 10);
      coinTotal += catchType.coins;
      state.coins += catchType.coins;
      if (catchType.xp) addXp(catchType.xp);
      if (catchType.mood) addStat('mood', catchType.mood);
      updateUI();
      AudioSys.coin();
      let msg;
      const gotFish = catchType.id === 'fish' || catchType.id === 'golden';
      if (gotFish) pantryAdd(catchType.id); // 🎒 улов-рыбка отправляется в кладовую
      if (catchType.id === 'boot') {
        AudioSys.sad();
        msg = `👢 ${state.name} вытащил старый башмак… Зато весело! +${catchType.coins} 🪙`;
      } else if (catchType.id === 'golden') {
        AudioSys.happy(); AudioSys.sparkle();
        msg = `🐠 Золотая рыбка! +${catchType.coins} 🪙 +${catchType.xp} ✨ +${catchType.mood} 😊 · 🎒 +1 в кладовую!`;
      } else if (catchType.id === 'chest') {
        AudioSys.happy(); AudioSys.sparkle();
        msg = `💎 Сундучок с монетами! +${catchType.coins} 🪙 +${catchType.xp} ✨`;
      } else {
        AudioSys.happy();
        msg = `🐟 ${state.name} поймал рыбку! +${catchType.coins} 🪙 +${catchType.xp} ✨ · 🎒 +1 в кладовую!`;
      }
      toast(msg);

      // достижения рыбалки: обычная/золотая рыбка и редкий улов (золотая рыбка или сундук)
      if (catchType.id === 'fish' || catchType.id === 'golden') state.counters.fishCaught++;
      if (catchType.id === 'fish' || catchType.id === 'golden') advanceDaily('catch_fish'); // 📋 дело дня: поймать 2 рыбки
      if (catchType.id === 'golden' || catchType.id === 'chest') state.counters.rareCatch++;
      checkAchievements();

      // коротко любуемся уловом и убираем его
      await tween(0.6, k => {
        catchModel.position.y = endP.y + Math.sin(k * Math.PI * 2) * 0.07;
        catchModel.rotation.z += Math.sin(k * Math.PI * 4) * 0.002;
      });
      await tween(0.25, k => catchModel.scale.setScalar(Math.max(0.001, 1 - k)));
      parkGroup.remove(catchModel);
      if (i < 2) await wait(0.35);
    }
  } finally {
    // возвращаем экипированное оружие на лапу, даже если рыбалку прервали
    applyWardrobe();
  }

  // убираем снасти
  parkGroup.remove(line);
  parkGroup.remove(bobber);
  P.armR.remove(rod);
  P.armR.rotation.x = 0;
  setGameInfo('');

  addStat('mood', 10);
  addStat('energy', -6);
  updateUI();
  toast(`🎣 Рыбалка окончена! Улов: +${coinTotal} 🪙`);
  happyHop();

  // если приходили из комнаты — возвращаемся домой
  if (cameFromRoom) {
    setGameInfo('🏠 Возвращаемся домой…');
    await fadeSwap(() => {
      setLocation('room');
      P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
      P.group.rotation.y = 0;
      P.targetYaw = 0;
      if (doorPivot) doorPivot.rotation.y = 1.9; // дверь распахнута — заходим
    });
    setGameInfo('');
    await walkTo(new THREE.Vector3(0, 0, 0.5), { speed: 2.2 });
    setDoor(false, 0.8);
  }
  saveGame();
  busy = false;
}

// ---------- Действие: покормить рыбок в аквариуме ----------
async function actionFeedFish() {
  if (busy || state.sleeping) return;
  if (currentLocation !== 'room') { toast('Покормить рыбок можно дома! 🏠'); return; }
  busy = true;
  closeMenus();
  AudioSys.click();

  // Пуфик подходит к аквариуму и разворачивается к нему
  const feedSpot = new THREE.Vector3(-4.0, 0, AQUA_POS.z);
  await walkTo(feedSpot, { speed: 1.8, hopH: 0.08 });
  P.targetYaw = Math.atan2(AQUA_POS.x - feedSpot.x, AQUA_POS.z - feedSpot.z); // лицом к аквариуму

  // Поднимает правую лапу и машет ей
  await tween(0.25, k => { P.armR.position.y = 1.05 + k * 0.55; });
  for (let i = 0; i < 3; i++) {
    await tween(0.2, k => { P.armR.rotation.z = Math.sin(k * TAU) * 0.5; });
  }
  await tween(0.25, k => { P.armR.position.y = 1.6 - k * 0.55; P.armR.rotation.z = 0; });

  // Рыбки носятся к поверхности
  feedActive = true;
  feedTarget.set(rand(-0.15, 0.15), AQUA_WATER_TOP - 0.06, rand(-0.35, 0.35));

  // Корм падает на воду
  const flakeMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.9 });
  const flakes = [];
  const waterY = AQUA_TANK_Y + AQUA_WATER_TOP - 0.02;
  for (let i = 0; i < 8; i++) {
    const flake = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.032), flakeMat);
    flake.userData.y0 = rand(1.95, 2.15);
    flake.position.set(AQUA_POS.x + rand(-0.3, 0.3), flake.userData.y0, AQUA_POS.z + rand(-0.55, 0.55));
    flake.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    roomGroup.add(flake);
    flakes.push(flake);
  }
  AudioSys.pop();
  await tween(1.0, k => {
    for (const flake of flakes) {
      flake.position.y = lerp(flake.userData.y0, waterY, k);
      flake.rotation.x = k * 4;
    }
  }, t => t);

  // Рыбки склёвывают корм
  AudioSys.eat();
  sparkleBurst(new THREE.Vector3(AQUA_POS.x, waterY + 0.1, AQUA_POS.z), 6);
  await wait(1.6);

  // Корм исчезает, рыбки возвращаются на свой путь
  feedActive = false;
  for (const flake of flakes) roomGroup.remove(flake);

  // Награда: рыбки сыты, Пуфику приятно, опыт
  state.fishHunger = clamp(state.fishHunger + 75, 0, 100);
  fishHungryWarned = false;
  addStat('mood', 4);
  addXp(5);
  AudioSys.sparkle();
  toast('🐠 Рыбки вкусно поели!');
  happyHop();
  state.counters.feedFishCount++; // достижение «Заботливый аквариумист»
  advanceDaily('feed_fish');      // 📋 дело дня: покормить рыбок
  checkAchievements();
  updateUI();
  saveGame();
  await wait(0.4);
  busy = false;
}

// ---------- Действие: обучать (20 уровней задач) ----------
let quiz = null;
let quizLock = false;

// Уровень обучения привязан к уровню питомца (1…20)
const studyLevel = () => clamp(level(), 1, 20);

function learnTheme(l) {
  if (l <= 2) return 'Счёт в пределах 10–20';
  if (l <= 4) return 'Двузначные числа';
  if (l <= 6) return 'Таблица умножения';
  if (l <= 8) return 'Выражения в два действия';
  if (l <= 10) return 'Умножение и деление крупных чисел';
  if (l <= 12) return 'Простые уравнения';
  if (l <= 14) return 'Квадраты и степени';
  if (l <= 16) return 'Обыкновенные дроби';
  if (l <= 18) return 'Десятичные дроби';
  return '5 класс: проценты, геометрия и задачи';
}

// Аккуратное числовое форматирование: 6.1000000000000005 → "6.1", 6 → "6"
const fmtQuizNum = n => String(Math.round(n * 100) / 100);

// Генераторы уровней 1–2 … 19–20; каждый возвращает { q, val, kind[, ans] }
const QUIZ_TIERS = [
  l => { // Уровни 1–2: сложение и вычитание в пределах 10 и 20
    const max = l <= 1 ? 10 : 20;
    if (Math.random() < 0.5) {
      const a = randInt(1, max - 1), b = randInt(1, max - a);
      return { q: `${a} + ${b} = ?`, val: a + b, kind: 'int' };
    }
    const a = randInt(2, max), b = randInt(1, a - 1);
    return { q: `${a} − ${b} = ?`, val: a - b, kind: 'int' };
  },
  l => { // Уровни 3–4: двузначные, с переходом через десяток и без
    const carry = Math.random() < 0.5;
    if (Math.random() < 0.5) {
      let a, b, guard = 0;
      do { a = randInt(11, 88); b = randInt(11, 99 - a); }
      while (((a % 10) + (b % 10) >= 10) !== carry && guard++ < 50);
      return { q: `${a} + ${b} = ?`, val: a + b, kind: 'int' };
    }
    let a, b, guard = 0;
    do { a = randInt(21, 98); b = randInt(11, a - 1); }
    while (((a % 10) < (b % 10)) !== carry && guard++ < 50);
    return { q: `${a} − ${b} = ?`, val: a - b, kind: 'int' };
  },
  l => { // Уровни 5–6: таблица умножения и простое деление нацело
    if (Math.random() < 0.5) {
      const a = randInt(2, 9), b = randInt(2, 9);
      return { q: `${a} × ${b} = ?`, val: a * b, kind: 'int' };
    }
    const b = randInt(2, 9), q = randInt(2, 9);
    return { q: `${b * q} ÷ ${b} = ?`, val: q, kind: 'int' };
  },
  l => { // Уровни 7–8: примеры в два действия со скобками и без
    if (Math.random() < 0.5) {
      const a = randInt(2, 9), b = randInt(2, 9);
      if (Math.random() < 0.5) {
        const c = randInt(5, 30);
        return { q: `${a} × ${b} + ${c} = ?`, val: a * b + c, kind: 'int' };
      }
      const c = randInt(5, a * b);
      return { q: `${a} × ${b} − ${c} = ?`, val: a * b - c, kind: 'int' };
    }
    if (Math.random() < 0.5) {
      const c = randInt(2, 6), r = randInt(2, 9), b = randInt(2, 19);
      return { q: `(${b + c * r} − ${b}) ÷ ${c} = ?`, val: r, kind: 'int' };
    }
    const a = randInt(11, 40), b = randInt(5, 30), c = randInt(2, 5);
    return { q: `(${a} + ${b}) × ${c} = ?`, val: (a + b) * c, kind: 'int' };
  },
  l => { // Уровни 9–10: двузначные (и трёхзначные) × однозначное, деление
    if (Math.random() < 0.5) {
      const b = randInt(2, 9);
      const a = Math.random() < 0.5 ? randInt(11, 49) : randInt(101, 249);
      return { q: `${a} × ${b} = ?`, val: a * b, kind: 'int' };
    }
    const b = randInt(2, 9), q = randInt(11, 30);
    return { q: `${b * q} ÷ ${b} = ?`, val: q, kind: 'int' };
  },
  l => { // Уровни 11–12: простые линейные уравнения
    const t = pick(['add', 'mul', 'sub', 'div']);
    if (t === 'add') {
      const a = randInt(11, 60), x = randInt(5, 40);
      return { q: `Реши: x + ${a} = ${a + x}`, val: x, kind: 'int' };
    }
    if (t === 'mul') {
      const a = randInt(2, 9), x = randInt(3, 12);
      return { q: `Реши: ${a} · x = ${a * x}`, val: x, kind: 'int' };
    }
    if (t === 'sub') {
      const a = randInt(30, 99), x = randInt(5, a - 5);
      return { q: `Реши: ${a} − x = ${a - x}`, val: x, kind: 'int' };
    }
    const a = randInt(2, 9), c = randInt(3, 9);
    return { q: `Реши: x ÷ ${a} = ${c}`, val: a * c, kind: 'int' };
  },
  l => { // Уровни 13–14: квадраты, кубы и степени
    const t = pick(['sq', 'sqPlus', 'cube', 'pow']);
    if (t === 'sq') {
      const n = randInt(3, 15);
      return { q: `Чему равно ${n}²?`, val: n * n, kind: 'int' };
    }
    if (t === 'sqPlus') {
      const n = randInt(3, 12), k = randInt(3, 20);
      return { q: `${n}² + ${k} = ?`, val: n * n + k, kind: 'int' };
    }
    if (t === 'cube') {
      const n = randInt(2, 5), k = randInt(2, 5);
      return { q: `${n}³ × ${k} = ?`, val: n * n * n * k, kind: 'int' };
    }
    const base = randInt(2, 4), e = randInt(3, 5);
    return { q: `${base} в степени ${e} = ?`, val: Math.pow(base, e), kind: 'int' };
  },
  l => { // Уровни 15–16: обыкновенные дроби и дробь от числа
    const t = pick(['add', 'minus', 'fromOne', 'ofNumber']);
    if (t === 'add') {
      const d = randInt(5, 12), a = randInt(1, d - 2), b = randInt(1, d - 1 - a);
      return { q: `${a}/${d} + ${b}/${d} = ?`, val: (a + b) / d, kind: 'frac', ans: `${a + b}/${d}` };
    }
    if (t === 'minus') {
      const d = randInt(5, 12), a = randInt(2, d - 1), b = randInt(1, a - 1);
      return { q: `${a}/${d} − ${b}/${d} = ?`, val: (a - b) / d, kind: 'frac', ans: `${a - b}/${d}` };
    }
    if (t === 'fromOne') {
      const d = randInt(4, 12), a = randInt(1, d - 1);
      return { q: `1 − ${a}/${d} = ?`, val: (d - a) / d, kind: 'frac', ans: `${d - a}/${d}` };
    }
    const d = randInt(2, 9), num = randInt(1, d - 1), k = randInt(2, 12);
    return { q: `Найди ${num}/${d} от ${d * k}`, val: num * k, kind: 'int' };
  },
  l => { // Уровни 17–18: десятичные дроби
    const t = pick(['add', 'sub', 'mul']);
    const d1 = n => { const v = n / 10; return v % 1 === 0 ? String(v) : v.toFixed(1); };
    if (t === 'add') {
      const a = randInt(11, 79), b = randInt(11, 99 - a);
      return { q: `${d1(a)} + ${d1(b)} = ?`, val: (a + b) / 10, kind: 'dec' };
    }
    if (t === 'sub') {
      const a = randInt(31, 99), b = randInt(11, a - 1);
      return { q: `${d1(a)} − ${d1(b)} = ?`, val: (a - b) / 10, kind: 'dec' };
    }
    const a = randInt(2, 9), k = randInt(2, 6);
    return { q: `${d1(a)} × ${k} = ?`, val: a * k / 10, kind: 'dec' };
  },
  l => { // Уровни 19–20: проценты, площадь/периметр, задачи на скорость и смешанные примеры
    const t = pick(['percent', 'area', 'perimeter', 'speed', 'mixed']);
    if (t === 'percent') {
      const p = pick([10, 20, 50, 25]);
      const n = p === 25 ? randInt(2, 15) * 20 : randInt(2, 30) * 10;
      return { q: `Найди ${p}% от ${n}`, val: n * p / 100, kind: 'int' };
    }
    if (t === 'area') {
      const a = randInt(3, 15), b = randInt(3, 15);
      return { q: `Площадь прямоугольника со сторонами ${a} см и ${b} см?`, val: a * b, kind: 'int' };
    }
    if (t === 'perimeter') {
      const a = randInt(3, 15), b = randInt(3, 15);
      return { q: `Периметр прямоугольника со сторонами ${a} см и ${b} см?`, val: 2 * (a + b), kind: 'int' };
    }
    if (t === 'speed') {
      const v = randInt(2, 9) * 10, tt = randInt(2, 6);
      return { q: `Скорость ${v} км/ч, время ${tt} ч. Какой путь?`, val: v * tt, kind: 'int' };
    }
    const s = randInt(2, 8);
    const a = randInt(1, s * 10 - 1), b = s * 10 - a; // a/10 + b/10 = s
    const c = randInt(2, 5), d = randInt(1, s * c - 1);
    const d1 = n => { const v = n / 10; return v % 1 === 0 ? String(v) : v.toFixed(1); };
    return { q: `(${d1(a)} + ${d1(b)}) × ${c} − ${d} = ?`, val: s * c - d, kind: 'int' };
  },
];

// Три правдоподобных варианта: 1 правильный и 2 близких по значению ложных
function makeQuizOptions(task) {
  const ansStr = task.ans || fmtQuizNum(task.val);
  const opts = [ansStr];
  const seen = new Set(opts);
  let guard = 0;
  while (opts.length < 3 && guard++ < 200) {
    let s = null;
    if (task.kind === 'frac') {
      const [num, den] = ansStr.split('/').map(Number);
      const n2 = num + pick([-2, -1, 1, 2]);
      if (n2 >= 1 && n2 <= den) s = `${n2}/${den}`;
    } else if (task.kind === 'dec') {
      const v = Math.round((task.val + pick([0.1, -0.1, 0.2, -0.2, 0.5, -0.5, 1, -1])) * 100) / 100;
      if (v >= 0) s = fmtQuizNum(v);
    } else {
      const v = task.val + pick([1, -1, 2, -2, 3, -3, 10, -10]);
      if (v >= 0) s = String(v);
    }
    if (s !== null && !seen.has(s)) { seen.add(s); opts.push(s); }
  }
  // Страховка (маловероятна): добираем варианты, гарантируя 3 кнопки
  if (task.kind === 'frac') {
    const [, den] = ansStr.split('/').map(Number);
    for (let n = 1; n <= den && opts.length < 3; n++) {
      const s = `${n}/${den}`;
      if (!seen.has(s)) { seen.add(s); opts.push(s); }
    }
  } else {
    for (let k = 1; opts.length < 3; k++) {
      const s = fmtQuizNum(task.val + k * 5);
      if (!seen.has(s)) { seen.add(s); opts.push(s); }
    }
  }
  return { ansStr, opts: opts.sort(() => Math.random() - 0.5) };
}

function renderQuiz() {
  quizLock = false;
  $('#quizFeedback').textContent = '';
  const lvl = studyLevel();
  $('#quizMeta').textContent = `Уровень обучения: ${lvl} / 20 · Тема: ${learnTheme(lvl)}`;
  const task = QUIZ_TIERS[clamp(Math.ceil(lvl / 2), 1, 10) - 1](lvl);
  const { ansStr, opts } = makeQuizOptions(task);
  quiz = { answer: ansStr, resolved: false };

  $('#quizQ').textContent = task.q;
  const box = $('#quizOpts');
  box.innerHTML = '';
  for (const v of opts) {
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.textContent = v;
    btn.addEventListener('click', () => answerQuiz(v, btn));
    box.appendChild(btn);
  }
}

async function answerQuiz(v, btn) {
  if (quizLock || !quiz || quiz.resolved) return;
  quiz.resolved = true;
  quizLock = true;
  const fb = $('#quizFeedback');
  if (v === quiz.answer) {
    const lvl = studyLevel();
    const coinReward = 3 + Math.round((lvl - 1) * 5 / 19); // +3…+8 🪙 по уровню обучения
    btn.classList.add('ok');
    fb.textContent = `Верно! +${coinReward} 🪙 🎉`;
    fb.style.color = '#7bed9f';
    AudioSys.happy();
    AudioSys.coin();
    state.coins += coinReward;
    updateUI();
    addStat('intellect', 8 + Math.round((lvl - 1) * 6 / 19)); // +8…+14 по уровню
    addStat('mood', 3);
    addXp(8 + Math.round((lvl - 1) * 10 / 19));               // +8…+18 XP по уровню
    heartBurst(headWorldPos(), 3);
    happyHop();
    state.counters.mathSolved++; // достижение «Юный математик»
    advanceDaily('solve_math');  // 📋 дело дня: 3 задачки по математике
    setTimeout(renderQuiz, 1300);
  } else {
    btn.classList.add('bad');
    // подсветим правильный
    for (const b of $('#quizOpts').children) {
      if (b.textContent === quiz.answer) b.classList.add('ok');
    }
    fb.textContent = `Не совсем… Правильный ответ: ${quiz.answer}`;
    fb.style.color = '#ff7675';
    AudioSys.err();
    addStat('intellect', 2);
    setTimeout(renderQuiz, 1800);
  }
  checkAchievements();
  saveGame();
}

// ---------- Вкладка «🌍 Кругозор»: вопросы лежат в geography.js (window.GEO_DATA) ----------
let geoCategory = null;  // выбранная категория: 'russia' | 'capitals' | 'flags' | 'nature'
let geoStreak = 0;       // серия правильных ответов подряд
let geoLock = false;     // защита от кликов во время показа ответа
let geoCurrent = null;   // текущий вопрос: { q, opts, ans, fact, flag, showFlag }
let geoTimer = null;     // таймер авто-перехода к следующему вопросу
let geoLastIdx = -1;     // индекс последнего заданного вопроса (чтобы не повторять его)

function geoData() {
  return (window.GEO_DATA && typeof window.GEO_DATA === 'object') ? window.GEO_DATA : {};
}

function geoPickIndex(len) {
  if (len <= 0) return -1;
  if (len === 1) return 0;
  let i = Math.floor(Math.random() * len);
  let guard = 0;
  while (i === geoLastIdx && guard++ < 12) i = Math.floor(Math.random() * len);
  return i;
}

// собрать новый вопрос для выбранной категории
function buildGeoQuestion(cat) {
  const GEO = geoData();
  if (cat === 'russia' || cat === 'nature') {
    const arr = cat === 'russia'
      ? (Array.isArray(GEO.russia) ? GEO.russia : [])
      : (Array.isArray(GEO.natureSpace) ? GEO.natureSpace : []);
    const i = geoPickIndex(arr.length);
    if (i < 0) return null;
    geoLastIdx = i;
    const r = arr[i];
    return {
      q: (r.emoji ? r.emoji + ' ' : '') + r.q,
      opts: r.opts.slice(),
      ans: r.ans,
      fact: r.fact,
      flag: null,
      showFlag: false,
    };
  }
  // «Столицы» и «Флаги» строятся из GEO.countries
  const cs = Array.isArray(GEO.countries) ? GEO.countries : [];
  const i = geoPickIndex(cs.length);
  if (i < 0) return null;
  geoLastIdx = i;
  const c = cs[i];
  const others = shuffleArr(cs.filter((_, j) => j !== i));
  if (cat === 'capitals') {
    // 1 верная столица + 2 случайные столицы других стран
    const opts = [c.capital];
    for (const x of others) {
      if (opts.length >= 3) break;
      if (!opts.includes(x.capital)) opts.push(x.capital);
    }
    return { q: 'Назови столицу страны: ' + c.country, opts: shuffleArr(opts), ans: c.capital, fact: c.fact, flag: c.flag, showFlag: false };
  }
  if (cat === 'flags') {
    // 1 верная страна + 2 случайных названия других стран
    const opts = [c.country];
    for (const x of others) {
      if (opts.length >= 3) break;
      if (!opts.includes(x.country)) opts.push(x.country);
    }
    return { q: 'Какой стране принадлежит этот флаг?', opts: shuffleArr(opts), ans: c.country, fact: c.fact, flag: c.flag, showFlag: true };
  }
  return null;
}

function updateGeoStreak() {
  const el = $('#geoStreak');
  if (el) el.textContent = `🔥 Серия: ${geoStreak}`;
}

// отрисовать карточку «Кругозора» с новым вопросом текущей категории
function renderGeo() {
  clearTimeout(geoTimer);
  geoLock = false;
  const flagEl = $('#geoFlag');
  const factEl = $('#geoFact');
  const box = $('#geoOpts');
  factEl.textContent = '';
  factEl.style.color = '';
  if (!geoCategory) {
    flagEl.classList.add('hidden');
    flagEl.innerHTML = '';
    $('#geoQ').textContent = '👆 Выбери категорию!';
    box.innerHTML = '';
    updateGeoStreak();
    return;
  }
  const qn = buildGeoQuestion(geoCategory);
  if (!qn) {
    flagEl.classList.add('hidden');
    flagEl.innerHTML = '';
    $('#geoQ').textContent = '🙈 Вопросов нет — добавь их в geography.js';
    box.innerHTML = '';
    updateGeoStreak();
    return;
  }
  geoCurrent = qn;
  const qEl = $('#geoQ');
  if (qn.showFlag && qn.flag) {
    // «Флаги»: крупный цветной SVG-флаг (в Windows эмодзи-флаги не рисуются)
    flagEl.innerHTML = window.renderFlagSVG ? window.renderFlagSVG(qn.flag, 'lg') : '';
    flagEl.classList.remove('hidden');
    qEl.textContent = qn.q;
  } else if (qn.flag) {
    // «Столицы»: компактный SVG-флаг слева от текста вопроса
    flagEl.innerHTML = '';
    flagEl.classList.add('hidden');
    qEl.innerHTML = (window.renderFlagSVG ? window.renderFlagSVG(qn.flag, 'sm') + ' ' : '') + qn.q;
  } else {
    // «Россия» и «Животные и Космос»: обычный текст вопроса
    flagEl.innerHTML = '';
    flagEl.classList.add('hidden');
    qEl.textContent = qn.q;
  }
  box.innerHTML = '';
  for (const v of qn.opts) {
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.textContent = v;
    btn.addEventListener('click', () => answerGeo(v, btn));
    box.appendChild(btn);
  }
  updateGeoStreak();
}

// ответ на вопрос «Кругозора»
function answerGeo(v, btn) {
  if (geoLock || !geoCurrent) return;
  geoLock = true;
  const factEl = $('#geoFact');
  const correct = (v === geoCurrent.ans);
  // подсветка: правильный — зелёным, неверный выбор — красным
  for (const b of $('#geoOpts').children) {
    if (b.textContent === geoCurrent.ans) b.classList.add('ok');
    else if (b === btn && !correct) b.classList.add('bad');
  }
  if (state.sound) speak(geoCurrent.ans); // озвучиваем правильный ответ
  if (correct) {
    geoStreak++;
    // достижению «Знаток кругозора» нужна лучшая серия за всё время — храним её в счётчиках
    state.counters.geoBestStreak = Math.max(state.counters.geoBestStreak, geoStreak);
    factEl.textContent = `✅ Верно! ${geoCurrent.fact}`;
    factEl.style.color = '#7bed9f';
    state.coins += 5;           // +5 🪙
    updateUI();
    addStat('intellect', 8);    // +8 интеллекта
    addStat('mood', 3);         // +3 настроения
    addXp(10);                  // +10 XP
    AudioSys.coin();
    heartBurst(headWorldPos(), 3);
    happyHop();
    advanceDaily('solve_geo'); // 📋 дело дня: 3 вопроса в Кругозоре
  } else {
    geoStreak = 0;
    factEl.textContent = `❌ Не угадал. Правильный ответ: ${geoCurrent.ans}. ${geoCurrent.fact}`;
    factEl.style.color = '#ff7675';
    AudioSys.err();
  }
  updateGeoStreak();
  checkAchievements();
  saveGame();
  geoTimer = setTimeout(renderGeo, 2200); // следующий вопрос через 2.2 секунды
}

// выбор категории «Кругозора» (повторный клик — новый вопрос)
function selectGeoCategory(cat) {
  clearTimeout(geoTimer);
  if (geoCategory === cat) { renderGeo(); return; }
  geoCategory = cat;
  geoLastIdx = -1;
  document.querySelectorAll('#geoCats .geo-cat').forEach(b =>
    b.classList.toggle('active', b.dataset.geo === cat));
  renderGeo();
}

// ---------- 🇬🇧 Английский ----------
// Словарь лежит в english.js (window.ENG_WORDS): en, ru, emoji, topic, level.
// Два режима: «🧸 Слова и картинки» — простые слова (level 1) для малышей;
// «🎒 Перевод и Собери слово» — слова level 2 для школьников, два типа заданий чередуются.

function engPool(level) {
  return (window.ENG_WORDS || []).filter(w => w.level === level);
}

function engRandom(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

// n случайных других слов из pool — варианты-«крючки» для ответа
function engDistractors(pool, word, n) {
  return shuffleArr(pool.filter(w => w.en !== word.en)).slice(0, n);
}

function updateEngStreak() {
  const el = $('#engStreak');
  if (el) el.textContent = `🔥 Серия: ${engStreak}`;
}

// отрисовать вкладку «Английский» по текущему режиму
function renderEnglish() {
  clearTimeout(engTimer);
  engLock = false;
  document.querySelectorAll('#engModes .eng-mode').forEach(b =>
    b.classList.toggle('active', b.dataset.eng === engMode));
  if (engMode === 'baby') renderEngBaby();
  else renderEngSchool();
  updateEngStreak();
}

// Защита от случайного двойного тапа на сенсорном экране:
// два нажатия с интервалом менее 250 мс считаются случайным двойным тапом
let lastTapTime = 0;
function engTapOk(minGap) {
  const now = Date.now();
  if (now - lastTapTime < (minGap || 250)) return false;
  lastTapTime = now;
  return true;
}

// ----- режим «🧸 Слова и картинки»: эмодзи + перевод + 3 варианта на английском -----
function renderEngBaby() {
  engLock = false; // следующее слово — кнопки снова активны
  const body = $('#engBody');
  body.innerHTML = '';
  const pool = engPool(1);
  if (!pool.length) {
    body.innerHTML = '<div class="geo-q">🙈 Словарь пуст — проверь english.js</div>';
    return;
  }
  const word = engRandom(pool);
  engCurrent = { type: 'baby', word };
  const opts = shuffleArr([word].concat(engDistractors(pool, word, 2)));
  const card = document.createElement('div');
  card.className = 'eng-card';
  card.innerHTML =
    `<div class="eng-emoji">${word.emoji}</div>` +
    `<div class="eng-ru">${word.ru}</div>`;
  const sayBtn = document.createElement('button');
  sayBtn.className = 'eng-say';
  sayBtn.textContent = '🔊 Произнести';
  sayBtn.addEventListener('click', () => { if (!engTapOk()) return; AudioSys.click(); speakEn(word.en); });
  card.appendChild(sayBtn);
  // клик по самой карточке тоже озвучивает слово — синхронно, внутри обработчика клика
  card.addEventListener('click', (e) => {
    if (e.target.closest('.eng-say')) return; // кнопку «🔊» уже обработал свой слушатель
    if (!engTapOk()) return;
    speakEn(word.en);
  });
  const box = document.createElement('div');
  box.className = 'geo-opts eng-opts';
  for (const o of opts) {
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.textContent = o.en;
    btn.addEventListener('click', () => answerEngBaby(o.en, btn));
    box.appendChild(btn);
  }
  body.appendChild(card);
  body.appendChild(box);
  if (state.sound) speakEn(word.en); // автоозвучка слова при появлении карточки
}

function answerEngBaby(en, btn) {
  if (!engTapOk()) return;
  if (engLock || !engCurrent) return;
  engLock = true;
  const correct = (en === engCurrent.word.en);
  for (const b of btn.parentNode.children) {
    if (b.textContent === engCurrent.word.en) b.classList.add('ok');
    else if (b === btn && !correct) b.classList.add('bad');
  }
  if (state.sound) speakEn(engCurrent.word.en); // произносим слово при верном ответе
  engReward(correct);
  engTimer = setTimeout(renderEngBaby, correct ? 1800 : 2400); // следующее слово
}

// ----- режим «🎒 Перевод и Собери слово»: задания чередуются -----
function renderEngSchool() {
  engLock = false; // следующее задание — кнопки снова активны
  engAlt = !engAlt;
  if (engAlt) renderEngTranslate();
  else renderEngBuild();
}

// задание 1 «Перевод»: английское слово + 🔊 + 3 варианта перевода
function renderEngTranslate() {
  const body = $('#engBody');
  body.innerHTML = '';
  const pool = engPool(2);
  if (!pool.length) {
    body.innerHTML = '<div class="geo-q">🙈 Словарь пуст — проверь english.js</div>';
    return;
  }
  const word = engRandom(pool);
  engCurrent = { type: 'pick', word };
  const opts = shuffleArr([word].concat(engDistractors(pool, word, 2)));
  const card = document.createElement('div');
  card.className = 'eng-card';
  card.innerHTML = `<div class="eng-word">${word.en}</div>`;
  // клик по самому английскому слову озвучивает его — синхронно, внутри обработчика клика
  card.querySelector('.eng-word').addEventListener('click', () => { if (!engTapOk()) return; speakEn(word.en); });
  const sayBtn = document.createElement('button');
  sayBtn.className = 'eng-say';
  sayBtn.textContent = '🔊';
  sayBtn.title = 'Произнести слово';
  sayBtn.addEventListener('click', () => { if (!engTapOk()) return; AudioSys.click(); speakEn(word.en); });
  card.appendChild(sayBtn);
  const box = document.createElement('div');
  box.className = 'geo-opts eng-opts';
  for (const o of opts) {
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.textContent = o.ru;
    btn.addEventListener('click', () => answerEngTranslate(o.ru, btn));
    box.appendChild(btn);
  }
  body.appendChild(card);
  body.appendChild(box);
}

function answerEngTranslate(ru, btn) {
  if (!engTapOk()) return;
  if (engLock || !engCurrent) return;
  engLock = true;
  const correct = (ru === engCurrent.word.ru);
  for (const b of btn.parentNode.children) {
    if (b.textContent === engCurrent.word.ru) b.classList.add('ok');
    else if (b === btn && !correct) b.classList.add('bad');
  }
  if (state.sound) speakEn(engCurrent.word.en);
  engReward(correct);
  engTimer = setTimeout(renderEngSchool, correct ? 1800 : 2400);
}

// задание 2 «Собери слово»: эмодзи + перевод + перемешанные буквы
function renderEngBuild() {
  const body = $('#engBody');
  body.innerHTML = '';
  const pool = engPool(2);
  if (!pool.length) {
    body.innerHTML = '<div class="geo-q">🙈 Словарь пуст — проверь english.js</div>';
    return;
  }
  const word = engRandom(pool);
  engCurrent = { type: 'build', word, picked: [] };
  engBuildLetters = shuffleArr(word.en.split('')).map(ch => ({ ch, used: false }));

  const head = document.createElement('div');
  head.className = 'eng-card';
  head.innerHTML =
    `<div class="eng-emoji eng-emoji-sm">${word.emoji}</div>` +
    `<div class="eng-ru">Собери слово: ${word.ru}</div>`;
  body.appendChild(head);

  const ansBox = document.createElement('div');
  ansBox.id = 'engAnswer';
  ansBox.className = 'eng-answer';
  ansBox.title = 'Нажми, чтобы удалить последнюю букву';
  // клик по уже набранному слову удаляет последнюю букву (ошибся — можно исправить)
  ansBox.addEventListener('click', () => {
    if (!engCurrent || engCurrent.type !== 'build' || !engCurrent.picked.length) return;
    if (!engTapOk()) return;
    AudioSys.click();
    engCurrent.picked.pop();
    // освобождаем последнюю использованную плитку буквы
    for (let i = engBuildLetters.length - 1; i >= 0; i--) {
      if (engBuildLetters[i].used) {
        engBuildLetters[i].used = false;
        const tile = document.querySelectorAll('#engBody .eng-letter')[i];
        if (tile) tile.classList.remove('used');
        break;
      }
    }
    ansBox.classList.remove('bad');
    ansBox.textContent = engCurrent.picked.join('');
  });
  body.appendChild(ansBox);

  const box = document.createElement('div');
  box.className = 'eng-letters';
  engBuildLetters.forEach((l, i) => {
    const btn = document.createElement('button');
    btn.className = 'eng-letter';
    btn.textContent = l.ch;
    btn.addEventListener('click', () => engPickLetter(i, btn));
    box.appendChild(btn);
  });
  body.appendChild(box);

  const actions = document.createElement('div');
  actions.className = 'eng-actions';
  const resetBtn = document.createElement('button');
  resetBtn.className = 'eng-reset';
  resetBtn.textContent = '🔄 Сброс';
  resetBtn.addEventListener('click', () => { if (!engTapOk()) return; AudioSys.click(); engResetBuild(); });
  actions.appendChild(resetBtn);
  body.appendChild(actions);
}

let engBuildLetters = []; // плитки букв текущего задания «Собери слово»

function engPickLetter(i, btn) {
  if (engLock || !engCurrent || engCurrent.type !== 'build') return;
  // защита от повторного тапа здесь не нужна: использованная плитка
  // уже отключена (класс .used), а быстрый набор букв должен работать
  if (engBuildLetters[i].used) return;
  engBuildLetters[i].used = true;
  btn.classList.add('used');
  engCurrent.picked.push(engBuildLetters[i].ch);
  const ansBox = $('#engAnswer');
  if (ansBox) { ansBox.classList.remove('bad'); ansBox.textContent = engCurrent.picked.join(''); }
  if (engCurrent.picked.length === engCurrent.word.en.length) engCheckBuild();
}

function engResetBuild() {
  if (!engCurrent || engCurrent.type !== 'build') return;
  engCurrent.picked = [];
  for (const l of engBuildLetters) l.used = false;
  document.querySelectorAll('#engBody .eng-letter').forEach(b => b.classList.remove('used'));
  const ansBox = $('#engAnswer');
  if (ansBox) { ansBox.classList.remove('bad', 'ok'); ansBox.textContent = ''; }
}

function engCheckBuild() {
  const built = engCurrent.picked.join('');
  const ansBox = $('#engAnswer');
  if (built === engCurrent.word.en) {
    engLock = true;
    if (ansBox) { ansBox.classList.add('ok'); ansBox.textContent = built + ' ✅'; }
    // озвучка СИНХРОННО в цепочке клика по букве — без setTimeout,
    // иначе браузер/WebView теряет жест пользователя и звук блокируется
    speakEn(engCurrent.word.en);
    engReward(true);
    engTimer = setTimeout(renderEngSchool, 1800);
  } else {
    // перепутал порядок — буквы возвращаются, можно попробовать ещё раз
    AudioSys.err();
    if (ansBox) ansBox.classList.add('bad');
    setTimeout(engResetBuild, 700);
  }
}

// награда за верный ответ: +5 🪙, +8 интеллекта, +3 настроения, +10 XP
function engReward(correct) {
  if (correct) {
    engStreak++;
    state.counters.englishSolved++; // прогресс достижения «Юный полиглот»
    advanceDaily('solve_eng');      // 📋 дело дня: выучить 3 английских слова
    state.coins += 5;
    updateUI();
    addStat('intellect', 8);
    addStat('mood', 3);
    addXp(10);
    AudioSys.coin();
    heartBurst(headWorldPos(), 3);
    happyHop();
  } else {
    engStreak = 0;
    AudioSys.err();
  }
  updateEngStreak();
  checkAchievements();
  saveGame();
}

function renderTricks() {
  const list = $('#trickList');
  list.innerHTML = '';
  for (const t of TRICKS) {
    const unlocked = level() >= t.level;
    const btn = document.createElement('button');
    btn.className = 'trick' + (unlocked ? '' : ' locked');
    btn.innerHTML = `<span>${unlocked ? t.emoji : '🔒'}</span><b>${t.name}</b><i>${unlocked ? t.desc : 'нужен Ур. ' + t.level}</i>`;
    if (unlocked) {
      btn.addEventListener('click', () => {
        closeMenus();
        doTrick(t.id);
      });
    }
    list.appendChild(btn);
  }
}

async function doTrick(id) {
  if (busy || state.sleeping) return;
  busy = true;
  AudioSys.click();
  if (id === 'flip') {
    toast('🤸 Сальто!');
    P.scaleLock = true;
    await tween(0.75, k => {
      P.inner.rotation.x = k * TAU;
      P.group.position.y = Math.sin(k * Math.PI) * 0.9;
    }, t => t);
    P.inner.rotation.x = 0;
    // приземление с пружинкой
    await tween(0.3, k => {
      const s = 1 - Math.sin(k * Math.PI) * 0.15;
      P.inner.scale.set(1 + (1 - s) * 0.5, s, 1 + (1 - s) * 0.5);
    });
    P.inner.scale.set(1, 1, 1);
    P.scaleLock = false;
    AudioSys.boing();
    sparkleBurst(headWorldPos(), 8);
  } else if (id === 'dance') {
    toast('💃 Танцуем!');
    AudioSys.music();
    const hp = headWorldPos();
    noteBurst(hp, 3);
    for (let i = 0; i < 4; i++) {
      await tween(0.4, k => {
        P.inner.rotation.y = k * TAU;
        P.group.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.22;
        P.armL.rotation.z = Math.sin(k * TAU * 2) * 0.8;
        P.armR.rotation.z = -Math.sin(k * TAU * 2) * 0.8;
      }, t => t);
      if (i % 2 === 0) noteBurst(headWorldPos(), 2);
    }
    P.inner.rotation.y = 0;
    P.group.position.y = 0;
    P.armL.rotation.z = 0;
    P.armR.rotation.z = 0;
    AudioSys.happy();
    heartBurst(headWorldPos(), 4);
  }
  addStat('mood', 6);
  addXp(10);
  await wait(0.4);
  busy = false;
  saveGame();
}

// ---------- Читалка: «Сказки и рассказы» ----------
// Книги лежат в stories.js (window.STORIES). Отметки «Прочитано» — в state.readStories
// (сохраняются в localStorage вместе с игрой).
let learnTab = 'quiz';    // вкладка окна «Обучение»: 'quiz' — задачки и трюки, 'stories' — сказки
// вкладка «🇬🇧 Английский»: режим, серия, текущее задание
let engMode = 'baby';     // 'baby' — слова и картинки (малыши), 'school' — перевод и сборка слова (школьники)
let engStreak = 0;        // серия правильных ответов в «Английском»
let engLock = false;      // блокировка кнопок во время подсветки ответа
let engCurrent = null;    // текущее задание: { type: 'baby'|'pick'|'build', word, picked? }
let engTimer = null;      // таймер перехода к следующему заданию
let engAlt = false;       // чередование типов заданий в режиме «школьник»
let storyFilter = 'all';  // рубрика списка книг: 'all' | 'moral' | 'funny' | 'nature' | 'poem'
let storyFontSize = 17;   // размер шрифта книги в px (кнопки А− / А+)
let currentStory = null;  // книга, открытая сейчас на экране чтения
let storySpeaking = false; // идёт ли озвучка книги

const STORY_CATS = { moral: '🌟 Поучительные', funny: '😄 Весёлые', nature: '🌿 О природе', poem: '🎵 Стихи' };
const STORY_FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'moral', label: '🌟 Поучительные' },
  { id: 'funny', label: '😄 Весёлые' },
  { id: 'nature', label: '🌿 О природе' },
  { id: 'poem', label: '🎵 Стихи' },
];

function getStories() { return Array.isArray(window.STORIES) ? window.STORIES : []; }

// показать нужную вкладку окна «Обучение» и отрисовать её содержимое
function syncLearnMenu() {
  clearTimeout(geoTimer);
  clearTimeout(engTimer);
  clearTimeout(histTimer);
  stopHistAudio(); // озвучка урока не должна звучать при смене вкладки
  document.querySelectorAll('#learnTabs .learn-tab').forEach(b =>
    b.classList.toggle('active', b.dataset.learn === learnTab));
  $('#learnQuiz').classList.toggle('hidden', learnTab !== 'quiz');
  $('#learnStories').classList.toggle('hidden', learnTab !== 'stories');
  $('#learnGeo').classList.toggle('hidden', learnTab !== 'geo');
  $('#learnEnglish').classList.toggle('hidden', learnTab !== 'english');
  $('#learnHistory').classList.toggle('hidden', learnTab !== 'history');
  if (learnTab === 'quiz') {
    renderQuiz();
    renderTricks();
  } else if (learnTab === 'stories') {
    closeStoryView();
    renderStoryList();
  } else if (learnTab === 'geo') {
    renderGeo();
  } else if (learnTab === 'english') {
    renderEnglish();
  } else if (learnTab === 'history') {
    renderHistory();
  }
}

function renderStoryList() {
  const filters = $('#storyFilters');
  filters.innerHTML = '';
  for (const f of STORY_FILTERS) {
    const btn = document.createElement('button');
    btn.className = 'story-filter' + (storyFilter === f.id ? ' active' : '');
    btn.textContent = f.label;
    btn.addEventListener('click', () => {
      if (storyFilter === f.id) return;
      storyFilter = f.id;
      AudioSys.click();
      renderStoryList();
    });
    filters.appendChild(btn);
  }
  const list = $('#storyList');
  list.innerHTML = '';
  const stories = getStories().filter(s => storyFilter === 'all' || s.category === storyFilter);
  if (!stories.length) {
    const empty = document.createElement('div');
    empty.className = 'qlabel';
    empty.textContent = 'В этой рубрике пока пусто — скоро появятся новые книги 📚';
    list.appendChild(empty);
    return;
  }
  for (const s of stories) {
    const read = state.readStories.includes(s.id);
    const ageBadge = s.age === 'school' ? '🎒 Школьникам' : '🧸 Малышам';
    const card = document.createElement('button');
    card.className = 'story-card';
    card.innerHTML =
      `<span class="se">${s.emoji}</span>` +
      `<span class="st"><b>${s.title}</b><i>${s.author} · ${STORY_CATS[s.category] || ''}</i></span>` +
      `<span class="side"><span class="badge">${ageBadge}</span>` +
      (read ? '<span class="read-mark">Прочитано ✓</span>' : '') +
      '</span>';
    card.addEventListener('click', () => openStory(s.id));
    list.appendChild(card);
  }
}

function openStory(id) {
  const s = getStories().find(x => x.id === id);
  if (!s) return;
  currentStory = s;
  stopStoryAudio();
  AudioSys.click();
  $('#storyListWrap').classList.add('hidden');
  $('#storyRead').classList.remove('hidden');
  $('#storyTitle').textContent = `${s.emoji} ${s.title}`;
  $('#storyAuthor').textContent = s.author;
  const box = $('#storyText');
  box.innerHTML = '';
  for (const para of s.text.split(/\n\s*\n/)) {
    const p = document.createElement('p');
    p.textContent = para.trim();
    box.appendChild(p);
  }
  box.scrollTop = 0;
  applyStoryFontSize();
}

function closeStoryView() {
  stopStoryAudio();
  currentStory = null;
  $('#storyRead').classList.add('hidden');
  $('#storyListWrap').classList.remove('hidden');
}

function applyStoryFontSize() {
  $('#storyText').style.fontSize = storyFontSize + 'px';
}

function setSpeakBtn() {
  const b = $('#storySpeak');
  if (!b) return;
  b.textContent = storySpeaking ? '⏹️ Стоп' : '🔊 Слушать';
  b.classList.toggle('speaking', storySpeaking);
}

function stopStoryAudio() {
  storySpeaking = false;
  try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* нет синтеза — ок */ }
  setSpeakBtn();
}

// озвучка: заголовок с автором, затем весь текст — по абзацу (синтез читает очередь подряд)
function toggleStoryAudio() {
  if (storySpeaking) { stopStoryAudio(); return; }
  if (!currentStory) return;
  if (!('speechSynthesis' in window)) { toast('🔇 В этом браузере нет голосовой озвучки'); return; }
  try { window.speechSynthesis.cancel(); } catch (e) { /* ок */ }
  const s = currentStory;
  const paras = s.text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const parts = [`«${s.title}». Автор: ${s.author}.`, ...paras];
  storySpeaking = true;
  setSpeakBtn();
  parts.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = 'ru-RU';
    u.rate = 0.95;
    u.pitch = 1.1;
    try {
      const voices = window.speechSynthesis.getVoices();
      const ru = voices.find(v => (v.lang || '').toLowerCase().startsWith('ru'));
      if (ru) u.voice = ru;
    } catch (e) { /* голоса недоступны — стандартный */ }
    if (i === parts.length - 1) {
      u.onend = () => { storySpeaking = false; setSpeakBtn(); };
      u.onerror = () => { storySpeaking = false; setSpeakBtn(); };
    }
    window.speechSynthesis.speak(u);
  });
}

// «✨ Я дочитал рассказ!»: +10 интеллекта, +5 настроения, +12 XP, +6 🪙
// при первом прочтении книги — бонус +10 🪙 и отметка «Прочитано ✓»
function finishStory() {
  if (!currentStory) return;
  const s = currentStory;
  const first = !state.readStories.includes(s.id);
  let coins = 6;
  if (first) { coins += 10; state.readStories.push(s.id); }
  state.coins += coins;
  addStat('intellect', 10);
  addStat('mood', 5);
  addXp(12);
  AudioSys.happy();
  AudioSys.coin();
  heartBurst(headWorldPos(), 6);
  updateUI();
  saveGame();
  checkAchievements(); // достижения читалки: «Юный читатель» и «Настоящий книголюб»
  advanceDaily('read_story'); // 📋 дело дня: прочитать сказку или рассказ
  toast(first ? `✨ «${s.title}» прочитан! +${coins} 🪙` : `📖 «${s.title}»: +${coins} 🪙`);
  // короткая защита от случайного двойного нажатия
  const btn = $('#storyDone');
  btn.disabled = true;
  setTimeout(() => { btn.disabled = false; }, 1200);
}

// ============================================================
// ---------- Вкладка «🏛️ История»: уроки и викторина ----------
// ============================================================
// База уроков и вопросов лежит в history.js (window.HISTORY_DATA).
// Изученные уроки — в state.readHistory; счётчик верных ответов — state.counters.histSolved.
let histMode = 'lessons';  // режим вкладки: 'lessons' — уроки по эпохам, 'quiz' — викторина
let histLesson = null;     // урок, открытая сейчас на экране чтения
let histSpeaking = false;  // идёт ли озвучка урока
let histFilter = 'all';    // фильтр викторины: 'all' | id эпохи
let histStreak = 0;        // серия правильных ответов подряд
let histLock = false;      // блокировка кнопок во время показа ответа
let histCurrent = null;    // текущий вопрос викторины
let histTimer = null;      // таймер перехода к следующему вопросу
let histLastIdx = -1;      // индекс последнего заданного вопроса (чтобы не повторять его)

function histData() {
  return (window.HISTORY_DATA && typeof window.HISTORY_DATA === 'object') ? window.HISTORY_DATA : {};
}
function histLessons() {
  return Array.isArray(histData().lessons) ? histData().lessons : [];
}
function histQuiz() {
  return Array.isArray(histData().quiz) ? histData().quiz : [];
}
// короткие подписи эпох для фильтров и карточек
const HIST_ERAS = [
  { id: 'all', label: '🕰️ Все эпохи' },
  { id: 'ancient_rus', label: '🛡️ Древняя Русь' },
  { id: 'moscow_tsardom', label: '🏰 Московское царство' },
  { id: 'russian_empire', label: '👑 Российская империя' },
  { id: 'early_20c', label: '🚂 Начало XX века и СССР' },
  { id: 'ww2_victory', label: '🎖️ Великая Отечественная война' },
  { id: 'space_modern', label: '🚀 Космос и современность' },
];

// отрисовать вкладку «🏛️ История» по текущему режиму
function renderHistory() {
  document.querySelectorAll('#histModes .hist-mode').forEach(b =>
    b.classList.toggle('active', b.dataset.hist === histMode));
  $('#histLessons').classList.toggle('hidden', histMode !== 'lessons');
  $('#histQuiz').classList.toggle('hidden', histMode !== 'quiz');
  if (histMode === 'lessons') renderHistLessonList();
  else renderHistQuiz();
}

// список карточек эпох
function renderHistLessonList() {
  stopHistAudio();
  histLesson = null;
  $('#histLessonList').classList.remove('hidden');
  $('#histLessonRead').classList.add('hidden');
  const list = $('#histLessonList');
  list.innerHTML = '';
  const lessons = histLessons();
  if (!lessons.length) {
    const empty = document.createElement('div');
    empty.className = 'qlabel';
    empty.textContent = 'Уроков пока нет — добавь их в history.js 📜';
    list.appendChild(empty);
    return;
  }
  for (const l of lessons) {
    const read = state.readHistory.includes(l.id);
    const card = document.createElement('button');
    card.className = 'hist-era-card';
    card.innerHTML =
      `<span class="he">${l.emoji}</span>` +
      `<span class="ht"><b>${l.era}</b><i>${l.title}</i></span>` +
      (read ? '<span class="hmark">Изучено ✓</span>' : '');
    card.addEventListener('click', () => openHistLesson(l.id));
    list.appendChild(card);
  }
}

// крупные даты внутри абзаца: экранируем HTML и подсвечиваем годы/века
function histDateHTML(text) {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // годы: «862 году», «1380 год», «1237–1241 годах»… и римские века: «IX век»
  return esc.replace(/(?:\d{3,4}(?:\s*[–—-]\s*\d{2,4})?\s*(?:го[ду]|г\.|вв?\.)|(?:VIII|IX|X|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX)\s*в(?:ек|е|в)?\.?)/g,
    m => `<span class="hist-date">${m}</span>`);
}

// открыть подробный урок-конспект
function openHistLesson(id) {
  const l = histLessons().find(x => x.id === id);
  if (!l) return;
  histLesson = l;
  stopHistAudio();
  AudioSys.click();
  $('#histLessonList').classList.add('hidden');
  $('#histLessonRead').classList.remove('hidden');
  $('#histLessonTitle').textContent = `${l.emoji} ${l.title}`;
  $('#histLessonEra').textContent = l.era;
  const box = $('#histLessonBody');
  box.innerHTML = '';
  for (const para of l.paras) {
    const p = document.createElement('p');
    p.innerHTML = histDateHTML(para); // даты внутри абзацев подсвечены крупно
    box.appendChild(p);
  }
  box.scrollTop = 0;
}

function closeHistView() {
  stopHistAudio();
  histLesson = null;
  $('#histLessonRead').classList.add('hidden');
  $('#histLessonList').classList.remove('hidden');
  renderHistLessonList();
}

function setHistSpeakBtn() {
  const b = $('#histSpeak');
  if (!b) return;
  b.textContent = histSpeaking ? '⏹️ Стоп' : '🔊 Прослушать урок';
  b.classList.toggle('speaking', histSpeaking);
}

function stopHistAudio() {
  histSpeaking = false;
  try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* нет синтеза — ок */ }
  setHistSpeakBtn();
}

// озвучка урока: заголовок с эпохой, затем абзацы (синтез читает очередь подряд)
function toggleHistAudio() {
  if (histSpeaking) { stopHistAudio(); return; }
  if (!histLesson) return;
  if (!('speechSynthesis' in window)) { toast('🔇 В этом браузере нет голосовой озвучки'); return; }
  try { window.speechSynthesis.cancel(); } catch (e) { /* ок */ }
  const l = histLesson;
  const parts = [`«${l.title}». Эпоха: ${l.era}.`, ...l.paras];
  histSpeaking = true;
  setHistSpeakBtn();
  parts.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = 'ru-RU';
    u.rate = 0.95;
    u.pitch = 1.1;
    try {
      const voices = window.speechSynthesis.getVoices();
      const ru = voices.find(v => (v.lang || '').toLowerCase().startsWith('ru'));
      if (ru) u.voice = ru;
    } catch (e) { /* голоса недоступны — стандартный */ }
    if (i === parts.length - 1) {
      u.onend = () => { histSpeaking = false; setHistSpeakBtn(); };
      u.onerror = () => { histSpeaking = false; setHistSpeakBtn(); };
    }
    window.speechSynthesis.speak(u);
  });
}

// «✨ Урок изучен!»: +12 интеллекта, +8 🪙; при первом изучении — отметка «Изучено ✓»
function finishHistLesson() {
  if (!histLesson) return;
  const l = histLesson;
  const first = !state.readHistory.includes(l.id);
  if (first) state.readHistory.push(l.id);
  state.coins += 8;
  addStat('intellect', 12);
  addXp(8);
  AudioSys.happy();
  AudioSys.coin();
  heartBurst(headWorldPos(), 6);
  updateUI();
  saveGame();
  checkAchievements(); // достижение «🏛️ Юный историк»
  toast(first ? `🏛️ Урок «${l.era}» изучен! +12 🧠, +8 🪙` : `📜 Повторение урока: +8 🪙`);
  const btn = $('#histDone');
  btn.disabled = true;
  setTimeout(() => { btn.disabled = false; }, 1200);
}

function updateHistStreak() {
  const el = $('#histStreak');
  if (el) el.textContent = `🔥 Серия: ${histStreak}`;
}

// отрисовать викторину: фильтры эпох + карточка с вопросом
function renderHistQuiz() {
  clearTimeout(histTimer);
  histLock = false;
  const filters = $('#histFilters');
  filters.innerHTML = '';
  for (const f of HIST_ERAS) {
    const btn = document.createElement('button');
    btn.className = 'story-filter' + (histFilter === f.id ? ' active' : '');
    btn.textContent = f.label;
    btn.addEventListener('click', () => {
      if (histFilter === f.id) return;
      histFilter = f.id;
      AudioSys.click();
      renderHistQuiz();
    });
    filters.appendChild(btn);
  }
  const factEl = $('#histFact');
  factEl.textContent = '';
  factEl.style.color = '';
  const pool = histQuiz().filter(q => histFilter === 'all' || q.era === histFilter);
  if (!pool.length) {
    $('#histQ').textContent = '🙈 Вопросов нет — добавь их в history.js';
    $('#histOpts').innerHTML = '';
    updateHistStreak();
    return;
  }
  let i = Math.floor(Math.random() * pool.length);
  let guard = 0;
  while (pool.length > 1 && i === histLastIdx && guard++ < 12) i = Math.floor(Math.random() * pool.length);
  histLastIdx = i;
  const q = pool[i];
  histCurrent = q;
  $('#histQ').textContent = `${q.emoji || ''} ${q.q}`.trim();
  const box = $('#histOpts');
  box.innerHTML = '';
  for (const v of shuffleArr(q.opts.slice())) {
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.textContent = v;
    btn.addEventListener('click', () => answerHist(v, btn));
    box.appendChild(btn);
  }
  updateHistStreak();
}

// ответ на вопрос викторины по истории
function answerHist(v, btn) {
  if (histLock || !histCurrent) return;
  histLock = true;
  const factEl = $('#histFact');
  const correct = (v === histCurrent.ans);
  for (const b of $('#histOpts').children) {
    if (b.textContent === histCurrent.ans) b.classList.add('ok');
    else if (b === btn && !correct) b.classList.add('bad');
  }
  if (state.sound) speak(histCurrent.ans); // озвучиваем правильный ответ
  if (correct) {
    histStreak++;
    state.counters.histSolved++;
    factEl.textContent = `✅ Верно! ${histCurrent.fact}`;
    factEl.style.color = '#7bed9f';
    state.coins += 5;           // +5 🪙
    updateUI();
    addStat('intellect', 8);    // +8 интеллекта
    addStat('mood', 3);         // +3 настроения
    addXp(10);                  // +10 XP
    AudioSys.coin();
    heartBurst(headWorldPos(), 3);
    happyHop();
    advanceDaily('solve_hist'); // 📋 дело дня: 3 вопроса по истории России
  } else {
    histStreak = 0;
    factEl.textContent = `❌ Не угадал. Правильный ответ: ${histCurrent.ans}. ${histCurrent.fact}`;
    factEl.style.color = '#ff7675';
    AudioSys.err();
  }
  updateHistStreak();
  checkAchievements();
  saveGame();
  histTimer = setTimeout(renderHistQuiz, 2400); // следующий вопрос через 2.4 секунды
}

// ---------- Всплывающие меню ----------
// вкладка окна «Кормить»: 'snack' — быстрый перекус, 'cook' — готовка рецептов
let foodTab = 'snack';
function syncFoodMenu() {
  document.querySelectorAll('#foodTabs .food-tab').forEach(b =>
    b.classList.toggle('active', b.dataset.ftab === foodTab));
  $('#foodSnack').classList.toggle('hidden', foodTab !== 'snack');
  $('#foodCook').classList.toggle('hidden', foodTab !== 'cook');
  $('#foodTitle').textContent = foodTab === 'cook' ? '🍳 Что приготовим?' : '🍎 Что перекусим?';
  if (foodTab === 'cook') renderRecipes();
}

function openFoodMenu() {
  foodTab = 'snack'; // каждое открытие начинается с быстрого перекуса
  $('#backdrop').classList.remove('hidden');
  $('#foodMenu').classList.remove('hidden');
  syncFoodMenu();
  AudioSys.click();
}

function openPlayMenu() {
  if (currentLocation === 'park') {
    toast('🌳 Поиграем дома! Сначала вернись с прогулки');
    return;
  }
  $('#backdrop').classList.remove('hidden');
  $('#playMenu').classList.remove('hidden');
  AudioSys.click();
}

function openLearnMenu() {
  $('#backdrop').classList.remove('hidden');
  $('#learnMenu').classList.remove('hidden');
  syncLearnMenu();
  AudioSys.click();
}

function closeMenus() {
  $('#backdrop').classList.add('hidden');
  $('#foodMenu').classList.add('hidden');
  $('#playMenu').classList.add('hidden');
  $('#learnMenu').classList.add('hidden');
  $('#kidsMenu').classList.add('hidden');
  $('#shopMenu').classList.add('hidden');
  $('#achMenu').classList.add('hidden');
  $('#dailyMenu').classList.add('hidden');
  $('#seedMenu').classList.add('hidden');
  $('#helpMenu').classList.add('hidden');
  closeDialogModal(false); // открытое окно prompt/confirm тоже закрывается (Escape, клик по фону)
  stopStoryAudio(); // озвучка сказок останавливается вместе с окном (внутри — speechSynthesis.cancel)
  stopHistAudio();   // озвучка исторического урока — тоже
}

// ============================================================
// ---------- Универсальное модальное окно: замены prompt()/confirm() ----------
// ============================================================
let dialogResolver = null; // resolve текущей промис-функции диалога (null — диалог закрыт)

function closeDialogModal(result) {
  $('#dialogModal').classList.add('hidden');
  if (dialogResolver) { const r = dialogResolver; dialogResolver = null; r(result); }
}

// Подтверждение: true — «Да»/«Отмена»-кнопка подтверждения, false — отмена.
// При danger === true кнопка подтверждения красная.
function showConfirmModal(title, text, okLabel = 'Да', danger = false) {
  return new Promise(resolve => {
    dialogResolver = resolve;
    $('#dialogTitle').textContent = title;
    $('#dialogText').textContent = text;
    $('#dialogInput').classList.add('hidden');
    const ok = $('#dialogOk');
    ok.textContent = okLabel;
    ok.classList.toggle('danger', !!danger);
    $('#dialogModal').classList.remove('hidden');
    AudioSys.click();
  });
}

// Ввод текста: Promise<string|null> — введённое значение или null при отмене/пустом вводе.
function showPromptModal(title, defaultValue = '', maxLen = 20) {
  return new Promise(resolve => {
    dialogResolver = resolve;
    $('#dialogTitle').textContent = title;
    $('#dialogText').textContent = '';
    const inp = $('#dialogInput');
    inp.classList.remove('hidden');
    inp.value = defaultValue;
    inp.maxLength = maxLen;
    const ok = $('#dialogOk');
    ok.textContent = 'Сохранить';
    ok.classList.remove('danger');
    $('#dialogModal').classList.remove('hidden');
    AudioSys.click();
    setTimeout(() => { inp.focus(); inp.select(); }, 60);
  });
}

// ============================================================
// ---------- Сад и огород: 🥕 грядка и 🌳 плодовое дерево ----------
// ============================================================
// Две интерактивные зоны в парке:
//  • деревянный огород на (-6, -4): грядка с тремя лунками (6 видов овощей);
//  • солнечная лужайка на (5.5, 4.2): круглая клумба с одним плодовым деревом (6 видов).
// Растения растут в реальном времени (полив ускоряет рост вдвое), на стадии 3
// дают урожай. Клики мышкой ловит обработчик pointerup — он ищет меши из
// gardenClickables и зовёт onGardenClick().

let gardenBedGroup = null;      // деревянный огород: грядка, земля, лунки
let gardenTreebedGroup = null;  // клумба: оградка, земля, табличка
const gardenHoleGroups = [];    // три группы-лунки (по одной на посадочное место)
const gardenClickables = [];    // невидимые зоны клика для raycaster'а
const gardenSlotVisual = [null, null, null]; // модели растений в лунках
const gardenSlotKey = ['', '', ''];          // что нарисовано последним (crop:stage)
let gardenTreeVisual = null;
let gardenTreeKey = '';
const ripePlants = [];          // спелые растения: плоды покачиваются, изредко искорки

// ----- мировые координаты зон -----
function gardenHoleWorldPos(i) {
  const v = new THREE.Vector3();
  gardenHoleGroups[i].getWorldPosition(v);
  v.y += 0.15;
  return v;
}
function gardenTreebedWorldPos() {
  return new THREE.Vector3(TREEBED_POS.x, 0.05, TREEBED_POS.z);
}

// ----- 3D-построение зон -----
// деревянная табличка с эмодзи и подписью
function makeGardenSign(emoji, text) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.7, 8), pMat(0x8a5a3b));
  post.position.y = 0.35;
  post.castShadow = true;
  const tex = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#a97c50'; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(70, 45, 25, 0.65)'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, s - 10, s - 10);
    ctx.font = '54px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, s / 2, s * 0.34);
    ctx.font = 'bold 27px sans-serif'; ctx.fillStyle = '#3d2a18';
    ctx.fillText(text, s / 2, s * 0.75);
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.05),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  board.position.y = 0.9;
  board.castShadow = true;
  g.add(post, board);
  return g;
}

// деревянный огород: грядка ~3.4×1.3 с брёвнышками, тёмной землёй и тремя лунками
function buildGardenBed() {
  const g = new THREE.Group();
  g.position.set(GARDEN_POS.x, 0, GARDEN_POS.z);
  // разворачиваем грядку так, чтобы длинной стороной смотреть на полянку
  g.rotation.y = Math.atan2(GARDEN_CLEARING.x - GARDEN_POS.x, GARDEN_CLEARING.z - GARDEN_POS.z);
  const W = 3.4, D = 1.3;
  const logMat = pMat(0x8a5a3b, { roughness: 0.95 });
  // бортики из брёвнышек: две длинные и две короткие стороны
  for (const sz of [-1, 1]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, W + 0.18, 8), logMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.09, sz * D / 2);
    log.castShadow = true;
    g.add(log);
  }
  for (const sx of [-1, 1]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, D + 0.18, 8), logMat);
    log.rotation.x = Math.PI / 2;
    log.position.set(sx * W / 2, 0.09, 0);
    log.castShadow = true;
    g.add(log);
  }
  // тёмная земля
  const soil = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.14, D - 0.12), pMat(0x4a3520, { roughness: 1 }));
  soil.position.y = 0.07;
  soil.receiveShadow = true;
  g.add(soil);
  // три лунки с шагами 1.05: видимая ямка + ободок + невидимый цилиндр-зона клика
  const holeMat = pMat(0x33241a, { roughness: 1 });
  const rimMat = pMat(0x5b4128, { roughness: 1 });
  for (let i = 0; i < 3; i++) {
    const hg = new THREE.Group();
    hg.position.set((i - 1) * 1.05, 0.14, 0);
    hg.userData.gardenHole = i;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), holeMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.005;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 20), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.02;
    hg.add(hole, rim);
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.15, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    proxy.position.y = 0.55;
    proxy.userData.gardenHole = i;
    hg.add(proxy);
    gardenHoleGroups.push(hg);
    gardenClickables.push(proxy);
    g.add(hg);
  }
  // садовая лейка рядом с грядкой
  const can = new THREE.Group();
  const canMat = pMat(0x5f8fb3, { roughness: 0.4, metalness: 0.5 });
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 12), canMat);
  canBody.position.y = 0.13;
  canBody.castShadow = true;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.32, 8), canMat);
  spout.rotation.z = -Math.PI / 3.2;
  spout.position.set(0.21, 0.22, 0);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 14, Math.PI), canMat);
  handle.position.set(0, 0.27, 0);
  can.add(canBody, spout, handle);
  can.position.set(W / 2 + 0.55, 0, 0.4);
  can.rotation.y = -0.6;
  g.add(can);
  // табличка «🥕 Огород»
  const sign = makeGardenSign('🥕', 'Огород');
  sign.position.set(-W / 2 - 0.5, 0, 0.5);
  sign.rotation.y = 0.35;
  g.add(sign);
  return g;
}

// солнечная лужайка: круглая клумба-оградка радиусом ~1.1 с мягким центром
function buildGardenTreebed() {
  const g = new THREE.Group();
  g.position.set(TREEBED_POS.x, 0, TREEBED_POS.z);
  g.userData.gardenTree = true;
  const postMat = pMat(0x9a6a42, { roughness: 0.95 });
  const R = 1.1;
  // столбики оградки по кругу
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.44, 8), postMat);
    post.position.set(Math.cos(a) * R, 0.22, Math.sin(a) * R);
    post.castShadow = true;
    g.add(post);
  }
  // два кольца-перекладины
  for (const y of [0.17, 0.36]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 32), postMat);
    rail.rotation.x = -Math.PI / 2;
    rail.position.y = y;
    rail.castShadow = true;
    g.add(rail);
  }
  // мягкая земля в центре
  const soil = new THREE.Mesh(new THREE.CircleGeometry(R - 0.08, 24), pMat(0x4a3520, { roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.02;
  soil.receiveShadow = true;
  g.add(soil);
  // невидимая зона клика — накрывает и дерево, когда оно вырастет
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.8, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  proxy.position.y = 1.4;
  proxy.userData.gardenTree = true;
  g.add(proxy);
  gardenClickables.push(proxy);
  // табличка садовода «🌳 Сад»
  const sign = makeGardenSign('🌳', 'Сад');
  sign.position.set(-1.35, 0, -0.65);
  sign.rotation.y = Math.atan2(GARDEN_CLEARING.x - TREEBED_POS.x, GARDEN_CLEARING.z - TREEBED_POS.z);
  g.add(sign);
  return g;
}

function buildGardenZones() {
  gardenBedGroup = buildGardenBed();
  parkGroup.add(gardenBedGroup);
  gardenTreebedGroup = buildGardenTreebed();
  parkGroup.add(gardenTreebedGroup);
  syncGardenVisuals(true); // нарисовать то, что сохранено в игре
}

// ----- модели растений -----
function pMat(color, opts) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, opts || {}));
}
function addSphere(parent, color, r, x, y, z, scale) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), pMat(color));
  m.position.set(x, y, z);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// стадия 1 — маленький росток / саженец (общий для грядок и деревьев)
function buildSproutModel() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.3, 6), pMat(0x4ca65e));
  stem.position.y = 0.15;
  const leafL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), pMat(0x5f9e46));
  leafL.position.set(-0.09, 0.3, 0);
  leafL.scale.set(1.35, 0.45, 0.8);
  const leafR = leafL.clone();
  leafR.position.x = 0.09;
  g.add(stem, leafL, leafR);
  return g;
}

function treeCanopyColor(tree) {
  switch (tree.id) {
    case 'cherry': return 0x4c9e46;
    case 'peach': return 0x8fbf6f;   // нежно-зелёная крона
    case 'mulberry': return 0x3e7d3a;
    case 'walnut': return 0x557d3a;
    default: return 0x5f9e46;        // яблоня — зелёная крона
  }
}
function treeFruitColor(tree) {
  switch (tree.id) {
    case 'apple': return 0xe74c3c;    // красные яблочки
    case 'cherry': return 0x8e1b2e;   // тёмно-красные вишенки
    case 'peach': return 0xf5a26d;    // румяные персики
    case 'mulberry': return 0x4a235a; // тёмно-фиолетовые ягоды
    case 'walnut': return 0x9a8a4a;   // орешки
    default: return 0x6d4c2f;         // пальма — кокосы
  }
}

// стадия 2 — подросший кустик (овощи)
function buildCropStage2(crop) {
  const g = new THREE.Group();
  if (crop.id === 'sunflower') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.6, 6), pMat(0x4ca65e));
    stem.position.y = 0.3;
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), pMat(0x7cb356));
    bud.position.y = 0.64;
    bud.scale.y = 0.75;
    g.add(stem, bud);
    return g;
  }
  addSphere(g, 0x4ca65e, 0.2, 0, 0.2, 0);
  addSphere(g, 0x5f9e46, 0.16, -0.16, 0.16, 0.08);
  addSphere(g, 0x5f9e46, 0.16, 0.16, 0.15, -0.07);
  addSphere(g, 0x4ca65e, 0.13, 0.02, 0.35, 0.05);
  if (crop.id === 'tomato') {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.6, 6), pMat(0x8a5a3b));
    stake.position.set(0.1, 0.3, -0.08);
    g.add(stake);
  }
  return g;
}

// стадия 3 — взрослое растение со спелыми плодами (плоды покачиваются)
function buildCropStage3(crop) {
  const g = new THREE.Group();
  const fruits = new THREE.Group(); // часть, которая качается на ветру
  g.userData.fruits = fruits;
  if (crop.id === 'carrot') {
    // перистая ботва + оранжевое плечо морковки из земли
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.44, 5), pMat(0x3e9e4f));
      leaf.position.set(Math.cos(a) * 0.07, 0.25, Math.sin(a) * 0.07);
      leaf.rotation.z = Math.cos(a) * 0.35;
      leaf.rotation.x = -Math.sin(a) * 0.35;
      g.add(leaf);
    }
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 10), pMat(0xe8842c));
    root.rotation.x = Math.PI;
    root.position.y = 0.1;
    fruits.add(root);
  } else if (crop.id === 'strawberry') {
    addSphere(g, 0x4ca65e, 0.19, 0, 0.15, 0, [1.25, 0.65, 1.25]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.5;
      const berry = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 8), pMat(0xe74c3c, { roughness: 0.4 }));
      berry.rotation.x = Math.PI;
      berry.position.set(Math.cos(a) * 0.17, 0.15, Math.sin(a) * 0.17);
      fruits.add(berry);
    }
  } else if (crop.id === 'tomato') {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.8, 6), pMat(0x8a5a3b));
    stake.position.y = 0.4;
    g.add(stake);
    addSphere(g, 0x4ca65e, 0.2, 0, 0.36, 0);
    addSphere(g, 0x5f9e46, 0.15, 0.14, 0.52, 0.06);
    addSphere(g, 0x5f9e46, 0.15, -0.13, 0.56, -0.06);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.8;
      addSphere(fruits, 0xe74c3c, 0.085, Math.cos(a) * 0.17, 0.3 + (i % 2) * 0.2, Math.sin(a) * 0.17);
    }
  } else if (crop.id === 'sunflower') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.95, 6), pMat(0x4ca65e));
    stem.position.y = 0.47;
    g.add(stem);
    const leafL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), pMat(0x5f9e46));
    leafL.position.set(-0.13, 0.45, 0);
    leafL.scale.set(1.4, 0.4, 0.8);
    const leafR = leafL.clone();
    leafR.position.x = 0.13;
    g.add(leafL, leafR);
    const head = new THREE.Group();
    head.position.y = 1.0;
    head.rotation.x = -0.15;
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 14), pMat(0x6d4c2f));
    center.rotation.x = Math.PI / 2;
    head.add(center);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), pMat(0xffd93d, { roughness: 0.6 }));
      petal.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0);
      petal.scale.set(1.5, 0.75, 0.35);
      petal.rotation.z = a;
      head.add(petal);
    }
    fruits.add(head);
  } else if (crop.id === 'watermelon') {
    // стелющиеся плети + большой полосатый арбуз
    addSphere(g, 0x4ca65e, 0.16, -0.3, 0.09, 0.12, [1.3, 0.5, 1.3]);
    addSphere(g, 0x4ca65e, 0.14, 0.28, 0.08, -0.14, [1.3, 0.5, 1.3]);
    const melon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), pMat(0x2e7d32, { roughness: 0.5 }));
    melon.position.y = 0.2;
    melon.scale.y = 0.85;
    melon.castShadow = true;
    fruits.add(melon);
    for (let i = 0; i < 3; i++) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 6, 20), pMat(0x1b5e20));
      stripe.position.y = 0.2;
      stripe.rotation.y = (i / 3) * Math.PI;
      stripe.scale.y = 0.85;
      fruits.add(stripe);
    }
  } else if (crop.id === 'pumpkin') {
    addSphere(g, 0x4ca65e, 0.15, -0.32, 0.08, 0.1, [1.3, 0.45, 1.3]);
    addSphere(g, 0x4ca65e, 0.13, 0.3, 0.07, -0.12, [1.3, 0.45, 1.3]);
    const pumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), pMat(0xe8842c, { roughness: 0.55 }));
    pumpkin.position.y = 0.22;
    pumpkin.scale.y = 0.78;
    pumpkin.castShadow = true;
    fruits.add(pumpkin);
    for (let i = 0; i < 4; i++) {
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.016, 6, 20), pMat(0xc96a1f));
      ridge.position.y = 0.22;
      ridge.rotation.y = (i / 4) * Math.PI;
      ridge.scale.y = 0.78;
      fruits.add(ridge);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.13, 6), pMat(0x6d4c2f));
    stem.position.y = 0.48;
    fruits.add(stem);
  }
  g.add(fruits);
  return g;
}

// стадия 2 — молодое деревце
function buildTreeStage2(tree) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.75, 8), pMat(0x8a5a3b));
  trunk.position.y = 0.37;
  trunk.castShadow = true;
  g.add(trunk);
  const cc = treeCanopyColor(tree);
  addSphere(g, cc, 0.42, 0, 0.95, 0);
  addSphere(g, cc, 0.3, 0.25, 0.8, 0.12);
  addSphere(g, cc, 0.28, -0.24, 0.82, -0.1);
  return g;
}

// стадия 3 — большое дерево со спелыми плодами
function buildTreeStage3(tree) {
  const g = new THREE.Group();
  const fruits = new THREE.Group();
  g.userData.fruits = fruits;
  if (tree.id === 'palm') {
    // кокосовая пальма: изогнутый ствол из сегментов, раскидистые листья, кокосы
    let px = 0, py = 0;
    const segMat = pMat(0x9a7248);
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.1 - i * 0.012, 0.125 - i * 0.012, 0.45, 8), segMat);
      const lean = i * 0.16;
      seg.position.set(px + Math.sin(lean) * 0.12, py + 0.22, 0);
      seg.rotation.z = -lean;
      seg.castShadow = true;
      g.add(seg);
      px += Math.sin(lean) * 0.22;
      py += 0.4;
    }
    const topX = px + 0.1, topY = py + 0.3;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const frond = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), pMat(0x3e9e4f, { roughness: 0.8 }));
      frond.scale.set(1.5, 0.1, 0.38);
      frond.position.set(topX + Math.cos(a) * 0.6, topY + 0.08, Math.sin(a) * 0.6);
      frond.rotation.y = -a;
      frond.rotation.z = -0.25; // кончики листьев поникают
      frond.castShadow = true;
      g.add(frond);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      addSphere(fruits, 0x6d4c2f, 0.09, topX + Math.cos(a) * 0.2, topY - 0.12, Math.sin(a) * 0.2);
    }
    g.add(fruits);
    return g;
  }
  // прочие деревья: крепкий ствол + пышная крона + плоды по кругу
  const big = tree.id === 'walnut';
  const trunkH = big ? 1.25 : 1.1;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(big ? 0.15 : 0.1, big ? 0.23 : 0.16, trunkH, 8), pMat(0x8a5a3b));
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  g.add(trunk);
  const cc = treeCanopyColor(tree);
  const crownY = trunkH + 0.55;
  const cs = big ? 1.25 : 1;
  addSphere(g, cc, 0.72 * cs, 0, crownY, 0);
  addSphere(g, cc, 0.5 * cs, 0.5 * cs, crownY - 0.18, 0.2 * cs);
  addSphere(g, cc, 0.48 * cs, -0.48 * cs, crownY - 0.12, -0.18 * cs);
  addSphere(g, cc, 0.42 * cs, 0.1 * cs, crownY + 0.42 * cs, -0.1 * cs);
  const fc = treeFruitColor(tree);
  const n = tree.id === 'cherry' ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.7;
    const r = (0.62 + (i % 2) * 0.14) * cs;
    const fy = crownY - 0.28 + (i % 3) * 0.3;
    const fr = tree.id === 'cherry' ? 0.06 : 0.1;
    addSphere(fruits, fc, fr, Math.cos(a) * r, fy, Math.sin(a) * r);
    if (tree.id === 'cherry') {
      // вишенки висят парами
      addSphere(fruits, fc, fr, Math.cos(a + 0.3) * (r + 0.06), fy - 0.11, Math.sin(a + 0.3) * (r + 0.06));
    }
  }
  g.add(fruits);
  return g;
}

function buildPlantModel(kind, item, stage) {
  if (stage <= 1) return buildSproutModel();
  if (kind === 'tree') return stage === 2 ? buildTreeStage2(item) : buildTreeStage3(item);
  return stage === 2 ? buildCropStage2(item) : buildCropStage3(item);
}

// перерисовать растения, если что-то изменилось (посадка/стадия/сбор)
function syncGardenVisuals(force) {
  for (let i = 0; i < 3; i++) {
    const h = state.garden[i];
    const key = h.crop ? h.crop + ':' + h.stage : 'empty';
    if (!force && key === gardenSlotKey[i]) continue;
    gardenSlotKey[i] = key;
    if (gardenSlotVisual[i]) {
      gardenHoleGroups[i].remove(gardenSlotVisual[i]);
      disposeMiniObject(gardenSlotVisual[i]);
      gardenSlotVisual[i] = null;
    }
    if (h.crop) {
      const model = buildPlantModel('crop', CROP_BY_ID[h.crop], h.stage);
      gardenHoleGroups[i].add(model);
      gardenSlotVisual[i] = model;
    }
  }
  const t = state.tree;
  const tkey = t.type ? t.type + ':' + t.stage : 'empty';
  if (force || tkey !== gardenTreeKey) {
    gardenTreeKey = tkey;
    if (gardenTreeVisual) {
      gardenTreebedGroup.remove(gardenTreeVisual);
      disposeMiniObject(gardenTreeVisual);
      gardenTreeVisual = null;
    }
    if (t.type) {
      const model = buildPlantModel('tree', TREE_BY_ID[t.type], t.stage);
      model.position.y = 0.02;
      gardenTreebedGroup.add(model);
      gardenTreeVisual = model;
    }
  }
  rebuildRipeList();
}

// список спелых растений для покачивания плодов и искорок
function rebuildRipeList() {
  ripePlants.length = 0;
  for (let i = 0; i < 3; i++) {
    const h = state.garden[i];
    if (h.crop && h.stage >= 3 && gardenSlotVisual[i] && gardenSlotVisual[i].userData.fruits) {
      ripePlants.push({ pos: gardenHoleWorldPos(i), fruits: gardenSlotVisual[i].userData.fruits, phase: rand(0, TAU), sparkT: rand(1.5, 5) });
    }
  }
  const t = state.tree;
  if (t.type && t.stage >= 3 && gardenTreeVisual && gardenTreeVisual.userData.fruits) {
    ripePlants.push({ pos: gardenTreebedWorldPos(), fruits: gardenTreeVisual.userData.fruits, phase: rand(0, TAU), sparkT: rand(1.5, 5) });
  }
}

// ----- рост растений -----
// прогресс 0→100: стадия 1 — росток/саженец, 2 — подросший куст/молодое деревце,
// 3 — взрослое растение/большое дерево со спелыми плодами. Полив ускоряет рост вдвое.
function gardenTick(seconds, opts) {
  if (!(seconds > 0)) return;
  const fx = !opts || opts.fx !== false;
  let treeBloomed = false;
  for (let i = 0; i < 3; i++) {
    const h = state.garden[i];
    if (!h.crop || h.stage >= 3) continue;
    const crop = CROP_BY_ID[h.crop];
    h.progress = clamp(h.progress + seconds * (100 / crop.grow) * (h.watered ? 2 : 1), 0, 100);
    if (h.stage === 1 && h.progress >= 50) h.stage = 2;
    if (h.stage === 2 && h.progress >= 100) h.stage = 3;
  }
  const t = state.tree;
  if (t.type && t.stage >= 1 && t.stage < 3) {
    const tree = TREE_BY_ID[t.type];
    t.progress = clamp(t.progress + seconds * (100 / tree.grow) * (t.watered ? 2 : 1), 0, 100);
    if (t.stage === 1 && t.progress >= 50) t.stage = 2;
    if (t.stage === 2 && t.progress >= 100) {
      t.stage = 3;
      if (!state.counters.treeGrown) {
        state.counters.treeGrown = 1; // ачивка «Садовод-волшебник»
        treeBloomed = true;
      }
    }
  }
  if (treeBloomed && fx) {
    const tree = TREE_BY_ID[t.type];
    toast(`🌳 Чудо! ${tree.name} опустила спелые плоды! Кликни по клумбе, чтобы собрать урожай.`);
    AudioSys.sparkle();
    sparkleBurst(gardenTreebedWorldPos().add(new THREE.Vector3(0, 1.7, 0)), 10);
    checkAchievements();
  }
}

// тихие искорки (без звука) — для спелых растений
function ambientSparkle(pos, n) {
  for (let i = 0; i < n; i++) {
    spawnMeshParticle(TEX.sparkle, pos.clone().add(new THREE.Vector3(rand(-0.25, 0.25), rand(-0.1, 0.3), rand(-0.25, 0.25))), {
      vel: new THREE.Vector3(rand(-0.4, 0.4), rand(0.3, 0.9), rand(-0.4, 0.4)),
      gravity: -0.8, spin: rand(-3, 3), ttl: rand(0.6, 1.0), size: rand(0.12, 0.2),
    });
  }
}

// каждый кадр: рост, перерисовка изменений, покачивание плодов и искорки
function updateGarden(dt) {
  gardenTick(dt, { fx: true });
  syncGardenVisuals(false);
  if (!parkGroup || !parkGroup.visible) return; // в комнате сад не виден
  for (const r of ripePlants) {
    r.fruits.rotation.z = Math.sin(elapsed * 2.2 + r.phase) * 0.06;
    r.fruits.position.y = Math.sin(elapsed * 2.2 + r.phase) * 0.02;
    r.sparkT -= dt;
    if (r.sparkT <= 0) {
      r.sparkT = rand(3.5, 7);
      ambientSparkle(r.pos.clone().add(new THREE.Vector3(rand(-0.4, 0.4), rand(0.4, 1.2), rand(-0.4, 0.4))), 3);
    }
  }
}

// ----- взаимодействие: клики, семена, полив, урожай -----
let seedMenuKind = 'crop'; // 'crop' — лунка грядки, 'tree' — клумба
let seedMenuHole = -1;

function onGardenClick(obj) {
  let node = obj;
  while (node) {
    if (node.userData.gardenTree) { onTreebedClick(); return; }
    if (node.userData.gardenHole !== undefined) { onHoleClick(node.userData.gardenHole); return; }
    node = node.parent;
  }
}

function onHoleClick(i) {
  const h = state.garden[i];
  if (!h.crop) { openSeedMenu('crop', i); return; }
  if (h.stage >= 3) { harvestCrop(i); return; }
  if (!h.watered) { waterPlant(i); return; }
  const crop = CROP_BY_ID[h.crop];
  toast(`🌱 ${crop.emoji} ${crop.name}: рост ${Math.floor(h.progress)}% · 💧 полито`);
}

function onTreebedClick() {
  const t = state.tree;
  if (!t.type) { openSeedMenu('tree', -1); return; }
  if (t.stage >= 3) { harvestTree(); return; }
  if (!t.watered) { waterTree(); return; }
  const tree = TREE_BY_ID[t.type];
  toast(`🌳 ${tree.emoji} ${tree.name}: рост ${Math.floor(t.progress)}% · 💧 полито`);
  // дерево растёт: открываем окно, где можно выкорчевать его и посадить другое
  openSeedMenu('tree', -1);
}

// подойти к растению и встать лицом к нему
async function walkToPlant(pos, standDist) {
  const dir = new THREE.Vector3(GARDEN_CLEARING.x - pos.x, 0, GARDEN_CLEARING.z - pos.z);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
  dir.normalize();
  const stand = pos.clone().addScaledVector(dir, standDist);
  await walkTo(stand, { speed: 2.2, hopH: 0.1 });
  P.targetYaw = Math.atan2(pos.x - P.group.position.x, pos.z - P.group.position.z);
}

// голубые капельки полива
const GARDEN_DROP_GEO = new THREE.SphereGeometry(0.05, 6, 5);
function waterDropsBurst(pos, n) {
  for (let i = 0; i < n; i++) {
    spawnMeshMesh(GARDEN_DROP_GEO, 0x6fc3ff,
      pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), rand(0.75, 1.05), rand(-0.3, 0.3))),
      { vel: new THREE.Vector3(rand(-0.2, 0.2), rand(-0.9, -0.4), rand(-0.2, 0.2)), gravity: -3.0, ttl: rand(0.4, 0.7) });
  }
}

// питомец поливает растение: наклоняет головку, льются капельки
async function performWatering(pos, standDist) {
  await walkToPlant(pos, standDist);
  P.forceHead = true;
  for (let k = 0; k < 2; k++) {
    AudioSys.drink();
    waterDropsBurst(pos, 8);
    await tween(0.3, kk => { P.head.rotation.x = 0.45 * Math.sin(kk * Math.PI); });
  }
  P.head.rotation.x = 0;
  P.forceHead = false;
  AudioSys.pop();
}

async function waterPlant(i) {
  if (busy) return;
  busy = true;
  closeMenus();
  await performWatering(gardenHoleWorldPos(i), 0.85);
  state.garden[i].watered = true;
  advanceDaily('water_garden'); // 📋 дело дня: полить растение или дерево
  toast('💧 Полито! Рост ускорен в 2 раза!');
  saveGame();
  busy = false;
}

async function waterTree() {
  if (busy) return;
  busy = true;
  closeMenus();
  await performWatering(gardenTreebedWorldPos(), 1.65);
  state.tree.watered = true;
  advanceDaily('water_garden'); // 📋 дело дня: полить растение или дерево
  toast('💧 Полито! Дерево растёт в 2 раза быстрее!');
  saveGame();
  busy = false;
}

function applyGardenRewards(item, xp) {
  for (const k of Object.keys(item.effects)) addStat(k, item.effects[k]);
  state.coins += item.coins;
  addXp(xp);
  updateUI();
}

// собрать урожай грядки: лунка очищается
async function harvestCrop(i) {
  if (busy) return;
  busy = true;
  closeMenus();
  const h = state.garden[i];
  const crop = CROP_BY_ID[h.crop];
  const pos = gardenHoleWorldPos(i);
  await walkToPlant(pos, 0.85);
  AudioSys.happy();
  happyHop();
  confettiBurst(pos.clone().add(new THREE.Vector3(0, 0.6, 0)));
  sparkleBurst(pos.clone().add(new THREE.Vector3(0, 0.5, 0)), 8);
  AudioSys.coin();
  applyGardenRewards(crop, crop.xp);
  const gotCrop = pantryAdd(crop.id); // 🎒 урожай уходит в кладовую (подсолнух — цветок, не продукт)
  state.counters.gardenHarvests++;
  toast(`🎉 Урожай! ${crop.emoji} ${crop.name}: ${gardenRewardsText(crop)}${gotCrop ? ' · 🎒 +1 в кладовую!' : ''}`);
  h.crop = null; h.stage = 0; h.progress = 0; h.watered = false;
  syncGardenVisuals(true);
  checkAchievements();
  saveGame();
  busy = false;
}

// собрать урожай дерева: дерево остаётся в клумбе и отращивает плоды заново
async function harvestTree() {
  if (busy) return;
  busy = true;
  closeMenus();
  const t = state.tree;
  const tree = TREE_BY_ID[t.type];
  const pos = gardenTreebedWorldPos();
  await walkToPlant(pos, 1.65);
  AudioSys.happy();
  happyHop();
  confettiBurst(pos.clone().add(new THREE.Vector3(0, 1.5, 0)));
  sparkleBurst(pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 10);
  AudioSys.coin();
  applyGardenRewards(tree, tree.xp);
  const gotTree = pantryAdd(tree.id); // 🎒 плоды дерева уходят в кладовую
  toast(`🎉 Урожай дерева! ${tree.emoji} ${tree.name}: ${gardenRewardsText(tree)}${gotTree ? ' · 🎒 +1 в кладовую!' : ''}`);
  t.stage = 2; t.progress = 0; t.watered = false; // дерево растит урожай снова
  syncGardenVisuals(true);
  checkAchievements();
  saveGame();
  busy = false;
}

// ----- окно выбора семян -----
function openSeedMenu(kind, hole) {
  if (busy || state.sleeping) return;
  seedMenuKind = kind;
  seedMenuHole = hole;
  $('#backdrop').classList.remove('hidden');
  $('#seedMenu').classList.remove('hidden');
  renderSeedMenu();
  AudioSys.click();
}

function renderSeedMenu() {
  const isTree = seedMenuKind === 'tree';
  $('#seedTitle').textContent = isTree ? '🌳 Выбери саженец дерева' : '🌱 Выбери семена для грядки';
  $('#seedCoins').textContent = state.coins;
  const actions = $('#seedActions');
  actions.innerHTML = '';
  if (isTree && state.tree.type) {
    // дерево уже растёт или выросло — можно выкорчевать и посадить другое
    const tree = TREE_BY_ID[state.tree.type];
    const btn = document.createElement('button');
    btn.className = 'seed-uproot';
    btn.innerHTML = '🪓 Выкорчевать «' + tree.name + '» и посадить другое';
    btn.title = state.tree.stage >= 3
      ? 'Дерево спелое — можно сначала собрать урожай, кликнув по клумбе'
      : 'Дерево растёт: ' + Math.floor(state.tree.progress) + '%';
    btn.addEventListener('click', uprootTree);
    actions.appendChild(btn);
  }
  const list = $('#seedList');
  list.innerHTML = '';
  const cat = isTree ? TREE_TYPES : GARDEN_CROPS;
  for (const item of cat) {
    const afford = state.coins >= item.price;
    const card = document.createElement('div');
    card.className = 'shop-item seed-card' + (afford ? '' : ' poor');
    card.innerHTML =
      '<span class="se">' + item.emoji + '</span><b>' + item.name + '</b>' +
      '<i>' + (item.price === 0 ? 'Бесплатно' : '🪙 ' + item.price) + ' · ⏱ ' + item.grow + ' с</i>' +
      '<i>' + gardenRewardsText(item) + '</i>';
    card.addEventListener('click', () => plantSeed(item.id));
    list.appendChild(card);
  }
}

function plantSeed(id) {
  const isTree = seedMenuKind === 'tree';
  const item = (isTree ? TREE_TYPES : GARDEN_CROPS).find(x => x.id === id);
  if (!item) return;
  if (isTree && state.tree.type) {
    AudioSys.err();
    toast('🪓 Сначала выкорчуй текущее дерево кнопкой выше!');
    return;
  }
  if (state.coins < item.price) {
    AudioSys.err();
    toast('Не хватает монеток! Ещё нужно ' + (item.price - state.coins) + ' 🪙');
    return;
  }
  state.coins -= item.price;
  if (isTree) {
    state.tree = { type: id, stage: 1, watered: false, progress: 0 };
  } else {
    const h = state.garden[seedMenuHole];
    h.crop = id; h.stage = 1; h.watered = false; h.progress = 0;
  }
  AudioSys.pop();
  AudioSys.sparkle();
  const pos = isTree ? gardenTreebedWorldPos() : gardenHoleWorldPos(seedMenuHole);
  sparkleBurst(pos.clone().add(new THREE.Vector3(0, 0.45, 0)), 8);
  toast(isTree
    ? `🌳 Саженец посажен: ${item.emoji} ${item.name}! Полей его 💧`
    : `🌱 Посажено: ${item.emoji} ${item.name}! Не забудь полить 💧`);
  closeMenus();
  syncGardenVisuals(true);
  updateUI();
  saveGame();
}

function uprootTree() {
  state.tree = { type: null, stage: 0, watered: false, progress: 0 };
  AudioSys.pop();
  toast('🪓 Дерево выкорчевано. выбери новый саженец!');
  syncGardenVisuals(true);
  renderSeedMenu();
  saveGame();
}

// ----- кнопка «🌱 Сад и огород»: вывести питомца в парк на полянку -----
async function actionGarden() {
  if (busy || state.sleeping) return;
  closeMenus();
  AudioSys.click();
  if (currentLocation === 'park') {
    // уже в парке — просто подводим питомца к полянке перед садом
    busy = true;
    setGameInfo('🌱 К огороду…');
    await walkTo(new THREE.Vector3(GARDEN_CLEARING.x, 0, GARDEN_CLEARING.z), { speed: 2.4, hopH: 0.15 });
    P.targetYaw = Math.atan2(GARDEN_POS.x - P.group.position.x, GARDEN_POS.z - P.group.position.z);
    setGameInfo('');
    toast('🌱 Кликни по лунке огорода или по клумбе для дерева!');
    busy = false;
    return;
  }
  busy = true;
  setGameInfo('🚪 Идём к двери…');
  await walkTo(new THREE.Vector3(DOOR_WAIT.x, 0, DOOR_WAIT.z), { speed: 2.4 });
  P.targetYaw = Math.PI;
  await wait(0.6);
  setDoor(true, 0.8);
  await wait(0.9);
  setGameInfo('🌱 Идём в парк, к огороду…');
  await fadeSwap(() => {
    setLocation('park');
    P.group.position.set(0, 0, 0.5);
    P.group.rotation.y = 0;
    P.targetYaw = 0;
    ball.position.set(BALL_HOME.x, 0.28, BALL_HOME.z);
  });
  if (doorPivot) doorPivot.rotation.y = 0; // дома дверь закрыли
  await walkTo(new THREE.Vector3(GARDEN_CLEARING.x, 0, GARDEN_CLEARING.z), { speed: 2.4, hopH: 0.15 });
  P.targetYaw = Math.atan2(GARDEN_POS.x - P.group.position.x, GARDEN_POS.z - P.group.position.z);
  setGameInfo('');
  toast('🌱 Кликни по лунке огорода или по клумбе для дерева!');
  busy = false;
}

// ============================================================
// ---------- 🍯 Пасека: ульи, жужжащие пчёлы и мёд ----------
// ============================================================
// На солнечной поляне стоят два деревянных улья, перед ними — клумба
// медоносных цветов (ромашки, васильки, клевер), рядом — бочонок мёда,
// а между ульями и цветами кружат «восьмёрками» шесть живых пчёл.
// Клик по ульям (или кнопка «🍯 Пасека») отправляет питомца ухаживать
// за пасекой: полить медоносные цветы, чтобы пчёлы работали в 2 раза
// быстрее, а затем собрать свежий мёд в кладовую.

const APIARY_BEES = [];        // пчёлы: параметры полёта и ссылки на крылья
const APIARY_FLOWERS = [];     // медоносные цветы клумбы
let apiaryGroup = null;        // вся пасека одной группой в парке
let apiaryClickables = [];     // невидимая зона клика для raycaster'а
const apiaryDrops = [];        // золотые капельки мёда на прилётных дощечках
const apiarySparkPoints = [];  // точки над ульями: тёплые искры, когда мёд готов
let apiarySparkT = 0;          // таймер золотых искр
let apiaryBuzzT = 0;           // таймер тихого жужжания, когда питомец рядом

// Мёд медленно наполняет соты: 0→100 примерно за 150 секунд;
// политые цветы — в 2 раза быстрее. Вызывается каждый кадр и при загрузке.
function apiaryTick(seconds) {
  const a = state.apiary;
  if (seconds <= 0 || a.honeyProgress >= 100) return;
  const rate = (100 / 150) * (a.flowersWatered ? 2 : 1);
  a.honeyProgress = clamp(a.honeyProgress + seconds * rate, 0, 100);
}

// один улей: два ящика на ножках, двускатная крыша, леток и прилётная дощечка
function buildHive(bodyColor, roofColor) {
  const g = new THREE.Group();
  const woodMat = pMat(0x8a5a3b, { roughness: 0.9 });
  // четыре ножки
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.3, 8), woodMat);
    leg.position.set(sx * 0.3, 0.15, sz * 0.24);
    leg.castShadow = true;
    g.add(leg);
  }
  // корпус: два ящика, как у настоящего улья
  const bodyMat = pMat(bodyColor, { roughness: 0.65 });
  const box1 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.42, 0.66), bodyMat);
  box1.position.y = 0.51;
  box1.castShadow = true;
  const box2 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.36, 0.66), bodyMat);
  box2.position.y = 0.9;
  box2.castShadow = true;
  g.add(box1, box2);
  // двускатная крыша: две наклонные плоскости и конёк
  const roofMat = pMat(roofColor, { roughness: 0.55 });
  for (const s of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.48), roofMat);
    slope.position.set(0, 1.2, s * 0.185);
    slope.rotation.x = s * 0.66; // внутреннему краю вверх — получается конёк
    slope.castShadow = true;
    g.add(slope);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.09), pMat(0x6d4c2f, { roughness: 0.7 }));
  ridge.position.y = 1.33;
  g.add(ridge);
  // прилётная дощечка и тёмный леток под ней
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.24), woodMat);
  board.position.set(0, 0.32, 0.45);
  board.castShadow = true;
  g.add(board);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.03), pMat(0x2a1c10, { roughness: 1 }));
  slit.position.set(0, 0.36, 0.335);
  g.add(slit);
  return g;
}

// один медоносный цветок: стебелёк и головка (ромашка / василёк / клевер)
function buildNectarFlower(kind) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.34, 6), pMat(0x4ca65e));
  stem.position.y = 0.17;
  g.add(stem);
  if (kind === 'daisy') {
    // ромашка: белые лепестки вокруг жёлтой сердцевины
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), pMat(0xffd93d, { roughness: 0.6 }));
    heart.position.y = 0.36;
    g.add(heart);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), pMat(0xffffff, { roughness: 0.7 }));
      petal.position.set(Math.cos(a) * 0.075, 0.36, Math.sin(a) * 0.075);
      petal.scale.set(1.4, 0.5, 1);
      petal.rotation.y = -a;
      g.add(petal);
    }
  } else if (kind === 'cornflower') {
    // василёк: пушистая синяя головка с иголочками
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), pMat(0x6b7fd7, { roughness: 0.6 }));
    head.position.y = 0.37;
    head.scale.y = 1.25;
    g.add(head);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 5), pMat(0x8fa2e8));
      spike.position.set(Math.cos(a) * 0.06, 0.45, Math.sin(a) * 0.06);
      g.add(spike);
    }
  } else {
    // клевер: розово-сиреневый пушистый шарик
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), pMat(0xc86bca, { roughness: 0.6 }));
    head.position.y = 0.36;
    head.scale.y = 1.3;
    g.add(head);
  }
  return g;
}

// одна пчёлка: полосатое тельце и полупрозрачные трепещущие крылья
function buildBee() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), pMat(0xf5b301, { roughness: 0.5 }));
  body.scale.set(1.4, 1, 1);
  g.add(body);
  // две чёрные полоски поперёк тельца
  for (const dx of [-0.045, 0.05]) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.016, 6, 14), pMat(0x2a1c10, { roughness: 0.8 }));
    stripe.rotation.y = Math.PI / 2;
    stripe.position.x = dx;
    g.add(stripe);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), pMat(0x2a1c10, { roughness: 0.8 }));
  head.position.x = 0.15;
  g.add(head);
  // крылья: полупрозрачные, взмахивают в updateApiary
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xdcefff, transparent: true, opacity: 0.45, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false,
  });
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), wingMat);
    wing.scale.set(1.5, 0.12, 0.75);
    wing.position.set(-0.02, 0.08, s * 0.06);
    g.add(wing);
    wings.push(wing);
  }
  g.userData.wings = wings;
  return g;
}

// декоративный деревянный бочонок с золотым значком мёда (шестиугольник-соты)
function buildHoneyBarrel() {
  const g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.5, 12), pMat(0x9a6a42, { roughness: 0.9 }));
  barrel.position.y = 0.25;
  barrel.castShadow = true;
  g.add(barrel);
  // два металлических обруча
  for (const hoop of [[0.235, 0.11], [0.252, 0.39]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(hoop[0], 0.018, 6, 18), pMat(0x777777, { roughness: 0.35, metalness: 0.6 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = hoop[1];
    g.add(ring);
  }
  // значок мёда: золотой шестиугольник на фасаде бочонка
  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 6),
    pMat(0xf5b301, { roughness: 0.35, emissive: 0x7a4d00, emissiveIntensity: 0.35 }));
  hex.rotation.x = Math.PI / 2;
  hex.position.set(0, 0.27, 0.235);
  g.add(hex);
  return g;
}

// вся пасека целиком: ульи, клумба, бочонок, табличка, пчёлы и зона клика
function buildApiary() {
  apiaryGroup = new THREE.Group();
  apiaryGroup.position.set(APIARY_POS.x, 0, APIARY_POS.z);
  // разворачиваем пасеку лицом к полянке, куда подходит питомец
  apiaryGroup.rotation.y = Math.atan2(GARDEN_CLEARING.x - APIARY_POS.x, GARDEN_CLEARING.z - APIARY_POS.z);
  parkGroup.add(apiaryGroup);

  // два улья: тёпло-жёлтый и мятно-голубой
  const hiveA = buildHive(0xf2c14e, 0xb35a2e); // тёпло-жёлтый улей, крыша терракотовая
  hiveA.position.set(-0.75, 0, -0.25);
  hiveA.rotation.y = 0.22;
  const hiveB = buildHive(0xa9dcd0, 0x5a7d8a); // мятно-голубой улей, крыша сланцевая
  hiveB.position.set(0.75, 0, 0.15);
  hiveB.rotation.y = -0.18;
  apiaryGroup.add(hiveA, hiveB);

  // точки-маркеры над ульями: от них берём мировые позиции для искр
  for (const h of [hiveA, hiveB]) {
    const marker = new THREE.Object3D();
    marker.position.set(0, 1.55, 0);
    h.add(marker);
    apiarySparkPoints.push(marker);
  }

  // клумба медоносных цветов перед ульями: ромашки, васильки, клевер
  const kinds = ['daisy', 'cornflower', 'clover'];
  const flowerSpots = [
    [-1.15, 0.95], [-0.6, 1.2], [0.0, 1.0], [0.55, 1.25], [1.1, 0.9], [-0.3, 0.75], [0.85, 0.6],
  ];
  flowerSpots.forEach((spot, i) => {
    const f = buildNectarFlower(kinds[i % kinds.length]);
    f.position.set(spot[0], 0, spot[1]);
    f.userData.phase = rand(0, TAU);
    apiaryGroup.add(f);
    APIARY_FLOWERS.push(f);
  });

  // бочонок мёда со значком и табличка «🍯 Пасека»
  const barrel = buildHoneyBarrel();
  barrel.position.set(1.6, 0, -0.55);
  barrel.rotation.y = -0.5;
  apiaryGroup.add(barrel);
  const sign = makeGardenSign('🍯', 'Пасека');
  sign.position.set(-1.8, 0, 0.5);
  sign.rotation.y = 0.55;
  apiaryGroup.add(sign);

  // шесть пчёл: кружат «восьмёрками» между ульями и цветами
  for (let i = 0; i < 6; i++) {
    const bee = buildBee();
    bee.userData.flight = {
      t: rand(0, 1),               // фаза «восьмёрки»
      speed: rand(0.22, 0.38),     // витков в секунду
      ax: rand(0.9, 1.3),          // радиус вдоль ульев
      az: rand(0.7, 1.0),          // радиус вдоль цветов
      cx: rand(-0.3, 0.3),         // центр «восьмёрки» между ульями и цветами
      cz: rand(0.2, 0.6),
      baseY: rand(0.85, 1.35),     // высота полёта
      bob: rand(0.08, 0.18),       // амплитуда покачивания
      phase: rand(0, TAU),
    };
    apiaryGroup.add(bee);
    APIARY_BEES.push(bee);
  }

  // невидимая зона клика, накрывающая ульи, клумбу и бочонок
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 2.2, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  proxy.position.set(0, 1.1, 0.3);
  proxy.userData.apiary = true;
  apiaryGroup.add(proxy);
  apiaryClickables.push(proxy);

  // золотые капельки мёда на прилётных дощечках — видны, когда мёд готов
  const dropGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const dropMat = pMat(0xf5a623, { roughness: 0.25, emissive: 0x8a5200, emissiveIntensity: 0.5 });
  for (const hive of [hiveA, hiveB]) {
    for (let i = 0; i < 3; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.position.set(-0.15 + i * 0.15, 0.36, 0.5);
      drop.scale.set(1, 1.25, 1);
      drop.visible = false;
      hive.add(drop);
      apiaryDrops.push(drop);
    }
  }
}

// каждый кадр: пчёлы, цветы, капельки мёда, искры и жужжание
function updateApiary(dt) {
  if (!apiaryGroup || !parkGroup || !parkGroup.visible) return;
  const a = state.apiary;
  apiaryTick(dt);
  const ready = a.honeyProgress >= 100;

  // пчёлы кружат «восьмёрками» и трепещут крыльями
  for (const bee of APIARY_BEES) {
    const f = bee.userData.flight;
    f.t += dt * f.speed;
    const th = f.t * TAU;
    const nx = f.cx + f.ax * Math.sin(2 * th + f.phase);
    const nz = f.cz + f.az * Math.sin(th + f.phase);
    const dx = nx - bee.position.x, dz = nz - bee.position.z;
    if (dx * dx + dz * dz > 1e-8) bee.rotation.y = Math.atan2(-dz, dx); // морда пчелы смотрит по +x
    bee.position.set(nx, f.baseY + Math.sin(th * 2.3 + f.phase) * f.bob, nz);
    const flap = Math.sin(elapsed * 42 + f.phase * 7) * 0.7;
    bee.userData.wings[0].rotation.x = flap;
    bee.userData.wings[1].rotation.x = -flap;
  }

  // медоносные цветы покачиваются; политые — чуть крупнее и прямее
  const targetScale = a.flowersWatered ? 1.12 : 1;
  for (const f of APIARY_FLOWERS) {
    f.rotation.z = Math.sin(elapsed * 1.6 + f.userData.phase) * 0.07;
    f.scale.x += (targetScale - f.scale.x) * Math.min(1, dt * 3);
    f.scale.z = f.scale.x;
  }

  // мёд готов: золотые капельки на дощечках и тёплые искры над ульями
  for (const drop of apiaryDrops) {
    if (drop.visible !== ready) drop.visible = ready;
    if (ready) drop.scale.y = 1.25 + Math.sin(elapsed * 3 + drop.position.x * 9) * 0.15;
  }
  if (ready) {
    apiarySparkT -= dt;
    if (apiarySparkT <= 0) {
      apiarySparkT = rand(1.2, 2.4);
      const marker = pick(apiarySparkPoints);
      const w = marker.getWorldPosition(new THREE.Vector3());
      ambientSparkle(w.add(new THREE.Vector3(rand(-0.2, 0.2), rand(0, 0.2), rand(-0.2, 0.2))), 3);
    }
  }

  // тихое жужжание, когда питомец подошёл к пасеке
  if (currentLocation === 'park' && P && P.group) {
    const d = Math.hypot(P.group.position.x - APIARY_POS.x, P.group.position.z - APIARY_POS.z);
    if (d < 4.5) {
      apiaryBuzzT -= dt;
      if (apiaryBuzzT <= 0) {
        apiaryBuzzT = rand(2.5, 4.5);
        AudioSys.buzz();
      }
    }
  }
}

// питомец подходит к ульям и встаёт лицом к ним
async function walkToApiary() {
  const stand = new THREE.Vector3(0, 0, 2.15);
  apiaryGroup.localToWorld(stand);
  await walkTo(stand, { speed: 2.2, hopH: 0.1 });
  P.targetYaw = Math.atan2(APIARY_POS.x - P.group.position.x, APIARY_POS.z - P.group.position.z);
}

// что питомец делает на пасеке: полить цветы, собрать мёд или понаблюдать за пчёлами
async function apiaryDo() {
  const a = state.apiary;
  if (a.honeyProgress >= 100) {
    await collectHoney();
  } else if (!a.flowersWatered) {
    await waterApiaryFlowers();
  } else {
    // цветы политы, мёд ещё не готов — пчёлы трудятся
    AudioSys.buzz();
    toast(`🍯 Пчёлки трудятся… Мёд готов на ${Math.floor(a.honeyProgress)}%`);
    happyHop();
  }
}

// питомец поливает медоносные цветы: льются капельки, пчёлы работают в 2 раза быстрее
async function waterApiaryFlowers() {
  const a = state.apiary;
  const flowerPos = new THREE.Vector3(0, 0, 1.0);
  apiaryGroup.localToWorld(flowerPos);
  P.forceHead = true;
  for (let k = 0; k < 2; k++) {
    AudioSys.drink();
    waterDropsBurst(flowerPos, 8);
    await tween(0.3, kk => { P.head.rotation.x = 0.45 * Math.sin(kk * Math.PI); });
  }
  P.head.rotation.x = 0;
  P.forceHead = false;
  a.flowersWatered = true;
  AudioSys.pop();
  sparkleBurst(flowerPos.clone().add(new THREE.Vector3(0, 0.55, 0)), 8);
  toast('🌸 Цветы у пасеки политы! Пчёлки собирают мёд в 2 раза быстрее! 🐝');
  saveGame();
}

// сбор мёда: +баночки в кладовую, монетки, настроение и опыт
async function collectHoney() {
  const a = state.apiary;
  const isBee = state.activeChar === 'bee'; // Пчёлка Жужа — свои среди своих: +3 баночки
  const jars = isBee ? 3 : 2;
  // золотые искры над обоими ульями
  for (const marker of apiarySparkPoints) {
    sparkleBurst(marker.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.25, 0)), 8);
  }
  AudioSys.coin();
  if (isBee) {
    // Пчёлка Жужа кружится среди пчёл и ликует
    AudioSys.happy();
    heartBurst(headWorldPos(), 6);
    happyHop();
    await wait(0.5);
  } else {
    heartBurst(headWorldPos(), 4);
    await wait(0.4);
  }
  state.pantry.honey = (state.pantry.honey || 0) + jars;
  state.coins += 15;
  addStat('mood', 10);
  addXp(15);
  a.honeyProgress = 0;      // соты пустеют — мёд нужно собирать снова
  a.flowersWatered = false; // цветы снова нужно полить
  a.totalCollected += 1;
  state.counters.honeyCollected = (state.counters.honeyCollected || 0) + 1;
  advanceDaily('collect_honey'); // 📋 дело дня: собрать свежий мёд
  checkAchievements();
  updateUI();
  saveGame();
  toast(isBee
    ? '🐝 Свои среди своих! Пчёлка Жужа собрала +3 баночки мёда!'
    : `🍯 Свежий мёд! +${jars} баночки в кладовую · +15 🪙`);
}

// клик по улью или бочонку (raycaster): питомец идёт ухаживать за пасекой
async function onApiaryClick() {
  if (busy || state.sleeping) return;
  busy = true;
  setGameInfo('🍯 К пасеке…');
  await walkToApiary();
  setGameInfo('');
  await apiaryDo();
  busy = false;
}

// кнопка «🍯 Пасека»: питомец идёт на поляну и ухаживает за пасекой
async function actionApiary() {
  if (busy || state.sleeping) return;
  closeMenus();
  AudioSys.click();
  if (currentLocation === 'park') {
    busy = true;
    setGameInfo('🍯 К пасеке…');
    await walkToApiary();
    setGameInfo('');
    await apiaryDo();
    busy = false;
    return;
  }
  busy = true;
  setGameInfo('🚪 Идём к двери…');
  await walkTo(new THREE.Vector3(DOOR_WAIT.x, 0, DOOR_WAIT.z), { speed: 2.4 });
  P.targetYaw = Math.PI;
  await wait(0.6);
  setDoor(true, 0.8);
  await wait(0.9);
  setGameInfo('🍯 Идём в парк, к пасеке…');
  await fadeSwap(() => {
    setLocation('park');
    P.group.position.set(0, 0, 0.5);
    P.group.rotation.y = 0;
    P.targetYaw = 0;
    ball.position.set(BALL_HOME.x, 0.28, BALL_HOME.z);
  });
  if (doorPivot) doorPivot.rotation.y = 0; // дома дверь закрыли
  setGameInfo('🍯 К пасеке…');
  await walkToApiary();
  setGameInfo('');
  await apiaryDo();
  busy = false;
}

// ---------- 🍳 Кухня: рецепты, готовка и 3D-котелок ----------
// все ли ингредиенты рецепта есть в кладовой
function recipeReady(r) {
  return Object.keys(r.ing).every(id => pantryCount(id) >= r.ing[id]);
}

// строчка с бонусами блюда: «+55 🍗 · +20 ⚡ · +22 ✨»
function recipeEffectsText(r) {
  const parts = Object.keys(r.effects).map(k => {
    const sd = STATS_DEF.find(s => s.key === k);
    return ('+' + r.effects[k] + ' ' + (sd ? sd.icon : '')).trim();
  });
  if (r.xp) parts.push('+' + r.xp + ' ✨');
  return parts.join(' · ');
}

// список рецептов во вкладке «🍳 Готовить»: ингредиенты зелёные/красные,
// кнопка «Приготовить» активна, когда всё собрано
function renderRecipes() {
  const total = Object.values(state.pantry).reduce((a, b) => a + b, 0);
  const kinds = Object.keys(state.pantry).filter(k => state.pantry[k] > 0).length;
  $('#cookPantry').textContent = total > 0
    ? '🧺 В кладовой: ' + total + ' шт. · видов: ' + kinds
    : '🧺 Кладовая пуста! Собирай урожай в саду, лови рыбку или зайди в Магазин → «🧺 Продукты»';
  const list = $('#recipeList');
  list.innerHTML = '';
  for (const r of RECIPES) {
    const ready = recipeReady(r);
    const card = document.createElement('div');
    card.className = 'recipe-card' + (ready ? '' : ' lack');
    const ings = Object.keys(r.ing).map(id => {
      const it = PANTRY_BY_ID[id];
      const need = r.ing[id];
      const have = pantryCount(id);
      return '<span class="rin ' + (have >= need ? 'ok' : 'no') + '">' + it.emoji + ' ' + have + '/' + need + '</span>';
    }).join('');
    card.innerHTML =
      '<div class="rc-head"><span class="rc-emoji">' + r.emoji + '</span>' +
      '<div class="rc-title"><b>' + r.name + '</b><i>' + recipeEffectsText(r) + '</i></div></div>' +
      '<div class="rc-ings">' + ings + '</div>';
    const btn = document.createElement('button');
    btn.className = 'rc-cook';
    btn.textContent = ready ? '🍳 Приготовить' : '🔒 Не хватает продуктов';
    btn.disabled = !ready || busy || state.sleeping;
    btn.addEventListener('click', () => cookRecipe(r.id));
    card.appendChild(btn);
    list.appendChild(card);
  }
}

// 3D-котелок для анимации готовки: металлическая кастрюля на трёх ножках
function buildCookingPot() {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.45, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.36, 18), potMat);
  body.position.y = 0.3;
  body.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 10, 22), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.48;
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18),
    new THREE.MeshStandardMaterial({ color: 0xff9f43, roughness: 0.55 }));
  soup.rotation.x = -Math.PI / 2;
  soup.position.y = 0.465;
  g.add(body, rim, soup);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3d434c });
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.5;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 8), legMat);
    leg.position.set(Math.cos(a) * 0.17, 0.06, Math.sin(a) * 0.17);
    g.add(leg);
  }
  return g;
}

// облачко пара над котелком (поднимается вверх и тает)
function steamPuff(pos, n = 3) {
  for (let i = 0; i < n; i++) {
    spawnMeshParticle(TEX.steam, pos.clone().add(new THREE.Vector3(rand(-0.1, 0.1), rand(0, 0.08), rand(-0.1, 0.1))), {
      vel: new THREE.Vector3(rand(-0.12, 0.12), rand(0.6, 1.0), rand(-0.12, 0.12)),
      gravity: 0.1, ttl: rand(0.9, 1.5), size: rand(0.2, 0.38), grow: 0.8,
    });
  }
}

// анимация готовки: питомец у котелка, пар, искорки, дегустация — и бонусы блюда
async function performCooking(recipe) {
  // подходим к центру комнаты
  await walkTo(new THREE.Vector3(0, 0, 0.5), { speed: 2.0, hopH: 0.12 });
  // котелок появляется рядом с питомцем
  const potPos = clampToRoom(P.group.position.clone().add(new THREE.Vector3(0.75, 0, 0)));
  const pot = buildCookingPot();
  pot.position.copy(potPos);
  pot.scale.set(0.01, 0.01, 0.01);
  roomGroup.add(pot);
  P.targetYaw = Math.atan2(potPos.x - P.group.position.x, potPos.z - P.group.position.z);
  AudioSys.pop();
  await tween(0.3, k => pot.scale.setScalar(0.01 + k * 0.99));

  // «готовим»: три захода — пар, искорки, звук и взмахи лапки
  const steamPos = potPos.clone().add(new THREE.Vector3(0, 0.62, 0));
  AudioSys.happy();
  P.forceHead = true;
  for (let i = 0; i < 3; i++) {
    AudioSys.eat();
    steamPuff(steamPos, 4);
    sparkleBurst(steamPos.clone().add(new THREE.Vector3(0, 0.15, 0)), 4);
    await tween(0.26, k => { P.armR.rotation.x = -1.15 * Math.sin(k * Math.PI); });
    await tween(0.12, k => { P.headPitch = 0.22 * Math.sin(k * Math.PI); });
  }
  P.armR.rotation.x = 0;

  // питомец пробует блюдо и жуёт
  for (let i = 0; i < 2; i++) {
    AudioSys.eat();
    crumbBurst(steamPos.clone().add(new THREE.Vector3(0, -0.25, 0)), 4);
    await tween(0.22, k => { P.headPitch = 0.4 * Math.sin(k * Math.PI); });
  }
  P.headPitch = 0;
  P.forceHead = false;

  // котелок убирается
  await tween(0.25, k => pot.scale.setScalar(Math.max(0.001, 1 - k)));
  roomGroup.remove(pot);

  // бонусы блюда и прогресс
  for (const k of Object.keys(recipe.effects)) addStat(k, recipe.effects[k]);
  addXp(recipe.xp);
  state.counters.dishesCooked++;
  advanceDaily('cook_dish'); // 📋 дело дня: приготовить блюдо по рецепту
  updateUI();
  heartBurst(headWorldPos(), 5);
  happyHop();
  toast(recipe.emoji + ' Блюдо готово: «' + recipe.name + '»! ' + recipeEffectsText(recipe));
  checkAchievements(); // 👨‍🍳 «Юный шеф-повар»
  saveGame();
  await wait(0.5);
}

// готовка блюда: проверяем кладовую, списываем ингредиенты и запускаем сцену
async function cookRecipe(id) {
  if (busy || state.sleeping) return;
  const r = RECIPE_BY_ID[id];
  if (!r || !recipeReady(r)) { AudioSys.err(); return; }
  busy = true;
  // если питомец на прогулке — сначала возвращаемся домой
  if (currentLocation === 'park') {
    closeMenus();
    setGameInfo('🏠 Возвращаемся домой…');
    await fadeSwap(() => {
      setLocation('room');
      P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
      P.group.rotation.y = 0;
      P.targetYaw = 0;
      if (doorPivot) doorPivot.rotation.y = 1.9; // дверь распахнута — заходим
    });
    setGameInfo('');
    setDoor(false, 0.8); // закрываем дверь за собой
  }
  // списываем ингредиенты из кладовой; опустевшие записи убираем, чтобы
  // объект кладовой не разрастался нулями
  for (const ingId of Object.keys(r.ing)) {
    state.pantry[ingId] -= r.ing[ingId];
    if (state.pantry[ingId] <= 0) delete state.pantry[ingId];
  }
  closeMenus();
  await performCooking(r);
  busy = false;
}

// ---------- Достижения ----------
// 15 наград за разные занятия: рыбалка, читалка, учёба, английский, магазин, уборка, сад, кухня, забота о питомце.
// goal/cur — функции, чтобы цель «Все книги» автоматически следовала за размер библиотеки.
const ACHIEVEMENTS = [
  {
    id: 'fisher1', icon: '🐟', title: 'Начинающий рыбак', reward: 20,
    desc: 'Поймай первую рыбку на пруду',
    goal: () => 1, cur: () => state.counters.fishCaught,
    label: (c, g) => `Поймано рыбок: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'rare1', icon: '🐠', title: 'Золотой улов', reward: 50,
    desc: 'Поймай золотую рыбку или ящик с сокровищами',
    goal: () => 1, cur: () => state.counters.rareCatch,
    label: (c, g) => `Редкий улов: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'reader5', icon: '📖', title: 'Юный читатель', reward: 40,
    desc: 'Прочитай 5 историй в читалке',
    goal: () => 5, cur: () => state.readStories.length,
    label: (c, g) => `Прочитано: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'bookworm', icon: '📚', title: 'Настоящий книголюб', reward: 250,
    desc: 'Прочитай все книги из библиотеки',
    goal: () => Math.max(1, (window.STORIES || []).length), cur: () => state.readStories.length,
    label: (c, g) => `Прочитано ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'math15', icon: '🧠', title: 'Юный математик', reward: 40,
    desc: 'Реши 15 примеров в игре «Математика»',
    goal: () => 15, cur: () => state.counters.mathSolved,
    label: (c, g) => `Решено примеров: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'geo10', icon: '🌍', title: 'Знаток кругозора', reward: 60,
    desc: 'Отвечай правильно в «Кругозоре» подряд 10 раз',
    goal: () => 10, cur: () => state.counters.geoBestStreak,
    label: (c, g) => `Лучшая серия: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'shop1', icon: '🛍️', title: 'Первый наряд', reward: 25,
    desc: 'Купи любую вещь или окрас в магазине',
    goal: () => 1, cur: () => state.counters.shopBuys,
    label: (c, g) => `Покупок: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'knight', icon: '⚔️', title: 'Рыцарь-защитник', reward: 80,
    desc: 'Надень одновременно головной убор, доспехи и оружие',
    goal: () => 3,
    cur: () => (state.worn.hat ? 1 : 0) + (state.worn.armor ? 1 : 0) + (state.worn.weapon ? 1 : 0),
    label: (c, g) => `Рыцарский набор: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'friends', icon: '🐾', title: 'Дружная компания', reward: 500,
    desc: 'Открой всех персонажей из магазина',
    goal: () => CHARACTERS.length, cur: () => state.ownedChars.length,
    label: (c, g) => `Персонажей открыто: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'clean5', icon: '🫧', title: 'Мастер чистоты', reward: 30,
    desc: 'Убери мусор в комнате 5 раз',
    goal: () => 5, cur: () => state.counters.cleanCount,
    label: (c, g) => `Уборок: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'aqua5', icon: '🐠', title: 'Заботливый аквариумист', reward: 30,
    desc: 'Покорми рыбок в аквариуме 5 раз',
    goal: () => 5, cur: () => state.counters.feedFishCount,
    label: (c, g) => `Кормлений рыбок: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'friend20', icon: '💖', title: 'Лучший друг', reward: 35,
    desc: 'Погладь питомца 20 раз',
    goal: () => 20, cur: () => state.counters.petCount,
    label: (c, g) => `Поглаживаний: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'polyglot', icon: '🇬🇧', title: 'Юный полиглот', reward: 50,
    desc: 'Дай 15 правильных ответов в разделе «Английский»',
    goal: () => 15, cur: () => state.counters.englishSolved,
    label: (c, g) => `Верных ответов: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'gardener', icon: '🌳', title: 'Садовод-волшебник', reward: 100,
    desc: 'Собери 5 урожаев на огороде и вырасти плодовое дерево',
    goal: () => 10,
    cur: () => Math.min(state.counters.gardenHarvests, 5) + (state.counters.treeGrown >= 1 ? 5 : 0),
    label: () => `Урожаи грядки: ${Math.min(state.counters.gardenHarvests, 5)} / 5 · Дерево: ${state.counters.treeGrown >= 1 ? 'выросло 🌳' : 'ещё не выросло'}`,
  },
  {
    id: 'chef', icon: '👨‍🍳', title: 'Юный шеф-повар', reward: 100,
    desc: 'Приготовь на кухне 5 блюд',
    goal: () => 5, cur: () => state.counters.dishesCooked,
    label: (c, g) => `Приготовлено блюд: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'beekeeper', icon: '🍯', title: 'Пасечник-медовод', reward: 90,
    desc: 'Собери свежий мёд на пасеке 3 раза',
    goal: () => 3, cur: () => state.counters.honeyCollected,
    label: (c, g) => `Мёда собрано: ${Math.min(c, g)} / ${g}`,
  },
  {
    id: 'historian', icon: '🏛️', title: 'Юный историк', reward: 100,
    desc: 'Изучи 3 урока по истории России и ответь правильно на 15 вопросов',
    goal: () => 18,
    cur: () => Math.min(state.readHistory.length, 3) + Math.min(state.counters.histSolved, 15),
    label: (c, g) => `Уроки: ${Math.min(state.readHistory.length, 3)}/3 · Верные ответы: ${Math.min(state.counters.histSolved, 15)}/15`,
  },
];

// проверка после значимых действий: новые награды → монетки, сохранение, уведомление
function checkAchievements() {
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (state.unlockedAch.includes(a.id)) continue;
    let done = false;
    try { done = a.cur() >= a.goal(); } catch (e) { done = false; }
    if (!done) continue;
    state.unlockedAch.push(a.id);
    state.coins += a.reward;
    newly.push(a);
  }
  if (!newly.length) return;
  updateUI();
  saveGame();
  updateAchBadge();
  for (const a of newly) achNotifyQueue.push(a);
  pumpAchToasts();
}

// красивое всплывающее уведомление о новой ачивке (очередь, если открыли несколько сразу)
const achNotifyQueue = [];
let achToastBusy = false;
function pumpAchToasts() {
  if (achToastBusy) return;
  const a = achNotifyQueue.shift();
  if (!a) return;
  achToastBusy = true;
  const el = $('#achToast');
  el.innerHTML = `🏆 Достижение: «${a.title}»! +${a.reward} 🪙`;
  el.classList.add('show');
  AudioSys.levelup();
  try { confettiBurst(headWorldPos()); } catch (e) { /* пет ещё не построен — без конфетти */ }
  setTimeout(() => {
    el.classList.remove('show');
    achToastBusy = false;
    setTimeout(pumpAchToasts, 400);
  }, 3200);
}

// красный кружок-счётчик на кнопке 🏆: сколько наград ещё не смотрели
function updateAchBadge() {
  const badge = $('#achBadge');
  if (!badge) return;
  const unseen = state.unlockedAch.filter(id => !state.achSeen.includes(id)).length;
  badge.textContent = unseen;
  badge.classList.toggle('hidden', unseen === 0);
}

function openAchMenu() {
  $('#backdrop').classList.remove('hidden');
  $('#achMenu').classList.remove('hidden');
  renderAchMenu();
  state.achSeen = state.unlockedAch.slice(); // открыли окно — считаем награды просмотренными
  updateAchBadge();
  saveGame();
  AudioSys.click();
}

// ---------- ❓ Помощь и Об игре ----------
function openHelpMenu() {
  $('#backdrop').classList.remove('hidden');
  $('#helpMenu').classList.remove('hidden');
  // при каждом открытии окна показываем первую вкладку «🌟 Об игре»
  const firstTab = document.querySelector('.help-tab');
  if (firstTab) {
    document.querySelectorAll('.help-tab').forEach(x => x.classList.toggle('active', x === firstTab));
    document.querySelectorAll('.help-pane').forEach(p =>
      p.classList.toggle('hidden', p.dataset.helpPane !== firstTab.dataset.help));
  }
  AudioSys.click();
}

// ---------- 💖 Поддержка проекта: добровольный сбор для родителей ----------
// Ссылка на сбор в Сбербанк Онлайн; кнопки поддержки закрыты родительской
// проверкой (простой пример на умножение), чтобы дети случайным тапом не
// открывали внешние ссылки.
const DONATE_URL = 'https://messenger.sbrf.ru/sl/7VEEhaYwEijKY3kLP';

// Родительская проверка: случайный пример a × b (a: 12–19, b: 3–6).
// true — ответ верный, false — неверный ответ или «Отмена».
async function donateParentalGate() {
  const a = 12 + Math.floor(Math.random() * 8);  // 12–19
  const b = 3 + Math.floor(Math.random() * 4);   // 3–6
  const pending = showPromptModal('🔒 Доступ только для родителей', '', 4);
  $('#dialogText').textContent = `Сколько будет ${a} × ${b} = ?`;
  $('#dialogOk').textContent = 'Ответить'; // вместо обычного «Сохранить»
  const answer = await pending;
  if (answer === null) { toast('Это раздел только для родителей 😊'); return false; }
  if (parseInt(answer, 10) === a * b) return true;
  toast('Это раздел только для родителей 😊');
  return false;
}

function renderAchMenu() {
  const done = state.unlockedAch.length;
  $('#achSummary').textContent = `— ${done} / ${ACHIEVEMENTS.length}`;
  const list = $('#achList');
  list.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const unlocked = state.unlockedAch.includes(a.id);
    const g = a.goal();
    const c = Math.max(0, a.cur());
    const pct = clamp(Math.round(c / g * 100), 0, 100);
    const card = document.createElement('div');
    card.className = 'ach-card' + (unlocked ? ' done' : '');
    card.innerHTML =
      `<div class="ach-icon">${a.icon}</div>` +
      `<div class="ach-info">` +
        `<b>${a.title}</b>` +
        `<i>${a.desc}</i>` +
        `<div class="ach-bar"><i style="width:${unlocked ? 100 : pct}%"></i></div>` +
        `<span class="ach-prog">${a.label(unlocked ? g : c, g)}</span>` +
      `</div>` +
      `<div class="ach-reward">${unlocked ? 'Получено ✓' : `+${a.reward} 🪙`}</div>`;
    list.appendChild(card);
  }
}

// ============================================================
// ---------- 📋 Дела на день: ежедневные задания от питомца ----------
// ============================================================
// Каждый календарный день питомец придумывает 3 добрых дела — по одному из
// трёх категорий: учёба/чтение/кругозор, кухня/сад/хозяйство, игры/забота/
// прогулки. Прогресс идёт через advanceDaily(type): действие в игре зовёт её
// своим id. Выполнил дело — монетки падают сразу; выполнил все 3 — открывается
// золотая кнопка «🎁 Забрать сундучок дня (+60 🪙)».

// Каталог ежедневных заданий: id, категория (1–3), иконка, название, цель, награда
const DAILY_TASKS = [
  // Категория 1 — Учёба, чтение и кругозор
  { id: 'solve_math',  cat: 1, icon: '🔢', title: 'Реши 3 задачки по математике', target: 3, reward: 15 },
  { id: 'solve_eng',   cat: 1, icon: '🇬🇧', title: 'Выучи 3 английских слова', target: 3, reward: 15 },
  { id: 'solve_geo',   cat: 1, icon: '🌍', title: 'Ответь на 3 вопроса в Кругозоре', target: 3, reward: 15 },
  { id: 'read_story',  cat: 1, icon: '📖', title: 'Прочитай 1 сказку или рассказ', target: 1, reward: 20 },
  { id: 'solve_hist',  cat: 1, icon: '🏛️', title: 'Ответь на 3 вопроса по истории России', target: 3, reward: 15 },
  // Категория 2 — Кухня, сад и хозяйство
  { id: 'cook_dish',   cat: 2, icon: '🍳', title: 'Приготовь 1 вкусное блюдо по рецепту на кухне', target: 1, reward: 25 },
  { id: 'buy_food',    cat: 2, icon: '🧺', title: 'Купи 2 продукта в продуктовой лавке', target: 2, reward: 12 },
  { id: 'water_garden', cat: 2, icon: '💧', title: 'Полей растение или плодовое дерево в парке', target: 1, reward: 15 },
  { id: 'feed_fish',   cat: 2, icon: '🐠', title: 'Покорми рыбок в аквариуме 1 раз', target: 1, reward: 12 },
  { id: 'clean_room',  cat: 2, icon: '🧹', title: 'Наведи порядок в комнате (уборка)', target: 1, reward: 12 },
  { id: 'collect_honey', cat: 2, icon: '🍯', title: 'Собери свежий мёд на пасеке в парке', target: 1, reward: 20 },
  // Категория 3 — Игры, забота и прогулки
  { id: 'pet_love',    cat: 3, icon: '🥰', title: 'Погладь питомца 5 раз', target: 5, reward: 10 },
  { id: 'play_mini',   cat: 3, icon: '🎮', title: 'Сыграй в любую весёлую игру (мяч, мышка, птичка, пузыри, бабочки, прятки)', target: 1, reward: 15 },
  { id: 'catch_fish',  cat: 3, icon: '🎣', title: 'Поймай 2 рыбки на пруду', target: 2, reward: 18 },
  { id: 'kids_game',   cat: 3, icon: '🧸', title: 'Сыграй в игру из раздела «Малышам»', target: 1, reward: 15 },
];
const DAILY_BY_ID = Object.fromEntries(DAILY_TASKS.map(t => [t.id, t]));
const DAILY_BONUS = 60; // сундучок дня: +60 🪙 за все три выполненных дела

// текущий реальный день: 'YYYY-MM-DD'
function todayStr() { return new Date().toISOString().slice(0, 10); }

// 3 случайных задания — по одному из каждой категории
function genDailyTasks() {
  const tasks = [];
  for (const cat of [1, 2, 3]) {
    const pool = DAILY_TASKS.filter(t => t.cat === cat);
    const def = pool[Math.floor(Math.random() * pool.length)];
    tasks.push({ id: def.id, progress: 0, done: false });
  }
  return tasks;
}

// безопасное восстановление state.daily из сохранения: годится только «сегодняшний»
// набор из трёх валидных заданий; иначе null (ensureDaily сгенерирует новый набор)
function sanitizeDaily(dly) {
  if (!dly || typeof dly !== 'object') return null;
  if (dly.date !== todayStr()) return null;
  if (!Array.isArray(dly.tasks) || dly.tasks.length !== 3) return null;
  const tasks = [];
  const used = new Set();
  for (const t of dly.tasks) {
    const def = t ? DAILY_BY_ID[t.id] : null;
    if (!def || used.has(def.id)) return null; // битые или дубли — генерируем новый набор
    used.add(def.id);
    const progress = clamp(Math.floor(Number(t.progress)) || 0, 0, def.target);
    tasks.push({ id: def.id, progress, done: !!t.done || progress >= def.target });
  }
  const seen = Math.max(0, Math.floor(Number(dly.seen)) || 0);
  return { date: dly.date, tasks, bonusClaimed: !!dly.bonusClaimed, seen: Math.min(seen, 3) };
}

// гарантируем, что на сегодня есть набор заданий (новый день — новые дела)
function ensureDaily() {
  const today = todayStr();
  if (state.daily && state.daily.date === today && Array.isArray(state.daily.tasks) && state.daily.tasks.length === 3) return;
  state.daily = { date: today, tasks: genDailyTasks(), bonusClaimed: false, seen: 0 };
  saveGame();
}

// прогресс ежедневного задания: вызывается из игровых действий (учёба, кухня, игры…)
function advanceDaily(type, amount = 1) {
  const def = DAILY_BY_ID[type];
  if (!def) return;
  ensureDaily();
  let changed = false;
  for (const t of state.daily.tasks) {
    if (t.id !== type || t.done) continue;
    t.progress = Math.min(def.target, t.progress + Math.max(0, Math.floor(amount) || 0));
    changed = true;
    if (t.progress >= def.target) {
      t.done = true;
      state.coins += def.reward; // награда задания падает сразу
      toast(`📋 Дело выполнено: «${def.title}»! +${def.reward} 🪙`);
      AudioSys.coin();
      updateUI();
    }
  }
  if (!changed) return;
  saveGame();
  updateDailyBadge();
  const menu = $('#dailyMenu'); // если окно открыто — обновляем карточки на месте
  if (menu && !menu.classList.contains('hidden')) renderDailyMenu();
}

// маленький яркий кружочек на кнопке 📋: есть выполненные, ещё не просмотренные дела, или незабранный сундучок
function updateDailyBadge() {
  const badge = $('#dailyBadge');
  if (!badge) return;
  if (!state.daily) { badge.classList.add('hidden'); return; }
  const doneCount = state.daily.tasks.filter(t => t.done).length;
  const chest = doneCount === state.daily.tasks.length && !state.daily.bonusClaimed;
  const unseen = doneCount > (state.daily.seen || 0); // делались после последнего открытия окна
  badge.classList.toggle('hidden', !(chest || unseen));
}

function openDailyMenu() {
  ensureDaily();
  $('#backdrop').classList.remove('hidden');
  $('#dailyMenu').classList.remove('hidden');
  renderDailyMenu();
  state.daily.seen = state.daily.tasks.filter(t => t.done).length; // просматрено — бейдж гаснет
  updateDailyBadge();
  saveGame();
  AudioSys.click();
}

function renderDailyMenu() {
  ensureDaily();
  const list = $('#dailyList');
  list.innerHTML = '';
  for (const t of state.daily.tasks) {
    const def = DAILY_BY_ID[t.id];
    const pct = clamp(Math.round(t.progress / def.target * 100), 0, 100);
    const card = document.createElement('div');
    card.className = 'daily-card' + (t.done ? ' done' : '');
    card.innerHTML =
      `<div class="daily-icon">${def.icon}</div>` +
      `<div class="daily-info">` +
        `<b>${def.title}</b>` +
        `<div class="daily-bar"><i style="width:${t.done ? 100 : pct}%"></i></div>` +
        `<span class="daily-prog">${t.done ? 'Готово! Награда получена ✓' : `Прогресс: ${t.progress} / ${def.target}`}</span>` +
      `</div>` +
      `<div class="daily-reward">${t.done ? 'Получено ✓' : `+${def.reward} 🪙`}</div>`;
    list.appendChild(card);
  }
  // сундучок дня: золотая кнопка, когда все 3 дела готовы и сундучок ещё не забран
  const allDone = state.daily.tasks.every(t => t.done);
  $('#dailyBonusBtn').classList.toggle('hidden', !(allDone && !state.daily.bonusClaimed));
  $('#dailyBonusDone').classList.toggle('hidden', !state.daily.bonusClaimed);
}

// забрать сундучок дня: +60 🪙, салют и фанфары
function claimDailyBonus() {
  ensureDaily();
  const dly = state.daily;
  if (!dly || dly.bonusClaimed || !dly.tasks.every(t => t.done)) return;
  dly.bonusClaimed = true;
  state.coins += DAILY_BONUS;
  updateUI();
  AudioSys.levelup();
  try { confettiBurst(headWorldPos()); } catch (e) { /* пет ещё не построен — без салюта */ }
  toast('🎉 Все дела на день выполнены! Супер-награда +60 🪙!');
  saveGame();
  renderDailyMenu();
  updateDailyBadge();
}

// ---------- Магазин и гардероб ----------
function openShopMenu() {
  $('#backdrop').classList.remove('hidden');
  $('#shopMenu').classList.remove('hidden');
  renderShop();
  AudioSys.click();
}

let shopTab = 'hat'; // открытая вкладка магазина

function renderShop() {
  $('#shopCoins').textContent = state.coins;
  const tabsBox = $('#shopTabs');
  const listBox = $('#shopList');
  tabsBox.innerHTML = '';
  listBox.innerHTML = '';

  // вкладки категорий
  for (const t of SHOP_TABS) {
    const btn = document.createElement('button');
    btn.className = 'shop-tab' + (shopTab === t.id ? ' active' : '');
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      if (shopTab === t.id) return;
      shopTab = t.id;
      AudioSys.click();
      renderShop();
    });
    tabsBox.appendChild(btn);
  }

  // «Снять всё» — убираем сразу все надетые предметы (видна, только если что-то надето)
  if (WORN_SLOTS.some(s => state.worn[s])) {
    const undress = document.createElement('button');
    undress.className = 'shop-tab undress';
    undress.textContent = '🧺 Снять всё';
    undress.title = 'Снять всю одежду и аксессуары';
    undress.addEventListener('click', removeAllClothes);
    tabsBox.appendChild(undress);
  }

  if (shopTab === 'fur') {
    // 🎨 окрасы шерсти (state.fur)
    for (const f of FUR_COLORS) {
      const owns = f.price === 0 || state.owned.includes('fur_' + f.id);
      const chosen = state.fur === f.id;
      const card = document.createElement('div');
      card.className = 'shop-item' + (owns ? ' owned' : '') + (chosen ? ' worn' : '');
      const label = chosen ? 'Выбран ✓' : owns ? 'Надеть' : '🪙 ' + f.price;
      card.innerHTML = '<span class="se dot" style="background:' + f.css + '"></span><b>' + f.name + '</b><i>' + label + '</i>';
      card.addEventListener('click', () => buyOrUseFur(f.id));
      listBox.appendChild(card);
    }
    return;
  }

  if (shopTab === 'chars') {
    // 🐾 персонажи: Пуфик бесплатный, Зайка и Звёздик — покупные; переключение в любой момент
    for (const ch of CHARACTERS) {
      const owns = ch.price === 0 || state.ownedChars.includes(ch.id);
      const chosen = state.activeChar === ch.id;
      const card = document.createElement('div');
      card.className = 'shop-item char' + (owns ? ' owned' : '') + (chosen ? ' worn' : '');
      const label = chosen ? 'Выбран ✓' : owns ? 'Выбрать' : '🪙 ' + ch.price;
      card.innerHTML = '<span class="se">' + ch.emoji + '</span><b>' + ch.name + '</b><i>' + label + '</i>';
      card.addEventListener('click', () => buyOrUseChar(ch.id));
      listBox.appendChild(card);
    }
    return;
  }

  if (shopTab === 'food') {
    // 🧺 продукты для кухни: собранное и пойманное уже в кладовой, остальное
    // можно докупить за монетки — рецепты ждут в меню «Кормить → Готовить»
    const hint = document.createElement('div');
    hint.className = 'shop-hint';
    const kinds = Object.keys(state.pantry).filter(k => state.pantry[k] > 0).length;
    const total = Object.values(state.pantry).reduce((a, b) => a + b, 0);
    hint.textContent = 'Урожай огорода, плоды дерева и улов рыбалки автоматически попадают в кладовую. '
      + 'Сейчас там: ' + total + ' шт. (' + kinds + ' видов). Недостающее докупай — и готовь блюда в меню «Кормить → Готовить»!';
    listBox.appendChild(hint);
    for (const p of PANTRY_ITEMS) {
      const afford = state.coins >= p.price;
      const have = pantryCount(p.id);
      const card = document.createElement('div');
      card.className = 'shop-item pantry' + (afford ? '' : ' poor');
      card.title = afford ? 'Купить за ' + p.price + ' 🪙' : 'Не хватает монеток';
      card.innerHTML = '<span class="se">' + p.emoji + '</span><b>' + p.name + '</b><i>В кладовой: ' + have + ' шт. · 🪙 ' + p.price + '</i>';
      card.addEventListener('click', () => buyPantryItem(p.id));
      listBox.appendChild(card);
    }
    return;
  }

  // предметы текущего слота
  for (const a of ACCESSORIES) {
    if (a.slot !== shopTab) continue;
    const owned = state.owned.includes(a.id);
    const worn = state.worn[a.slot] === a.id;
    const card = document.createElement('div');
    card.className = 'shop-item' + (owned ? ' owned' : '') + (worn ? ' worn' : '');
    const label = worn ? 'Надето ✓ (снять)' : owned ? 'Надеть' : '🪙 ' + a.price;
    card.innerHTML = '<span class="se">' + a.emoji + '</span><b>' + a.name + '</b><i>' + label + '</i>';
    card.addEventListener('click', () => buyOrUseAccessory(a.id));
    listBox.appendChild(card);
  }
}

function buyOrUseAccessory(id) {
  const a = ACCESSORIES.find(x => x.id === id);
  if (!a) return;
  if (!state.owned.includes(id)) {
    // покупка: звук монетки, искры и сохранение прогресса
    if (state.coins < a.price) {
      AudioSys.err();
      toast('Не хватает монеток! Ещё нужно ' + (a.price - state.coins) + ' 🪙');
      return;
    }
    state.coins -= a.price;
    state.owned.push(id);
    state.counters.shopBuys++; // достижение «Первый наряд»
    AudioSys.coin();
    AudioSys.sparkle();
    sparkleBurst(headWorldPos(), 10);
    toast('Куплено ' + a.emoji + ' «' + a.name + '»! Нажмите «Надеть», чтобы примерить');
  } else {
    // экипировка/снятие: в слоте может быть только один предмет
    const wasWorn = state.worn[a.slot] === a.id;
    state.worn[a.slot] = wasWorn ? null : a.id;
    AudioSys.pop();
    if (!wasWorn) sparkleBurst(headWorldPos(), 6);
    toast(wasWorn ? a.emoji + ' «' + a.name + '» — снято' : a.emoji + ' «' + a.name + '» — надето!');
  }
  applyWardrobe();
  renderShop();
  updateUI();
  checkAchievements(); // «Первый наряд» (покупка) и «Рыцарь-защитник» (полный набор надет)
  saveGame();
}

// покупка продукта в кладовую (вкладка магазина «🧺 Продукты»)
function buyPantryItem(id) {
  const p = PANTRY_BY_ID[id];
  if (!p) return;
  if (state.coins < p.price) {
    AudioSys.err();
    toast('Не хватает монеток! Нужно ещё ' + (p.price - state.coins) + ' 🪙');
    return;
  }
  state.coins -= p.price;
  pantryAdd(id, 1);
  advanceDaily('buy_food'); // 📋 дело дня: купить 2 продукта в лавке
  AudioSys.coin();
  AudioSys.pop();
  toast('🧺 ' + p.emoji + ' ' + p.name + ': +1 в кладовую! (−' + p.price + ' 🪙)');
  updateUI();
  renderShop();
  saveGame();
}

// снять сразу все надетые предметы во всех слотах
function removeAllClothes() {
  let any = false;
  for (const slot of WORN_SLOTS) {
    if (state.worn[slot]) { state.worn[slot] = null; any = true; }
  }
  if (!any) return;
  AudioSys.pop();
  sparkleBurst(headWorldPos(), 8);
  applyWardrobe();
  renderShop();
  updateUI();
  saveGame();
  toast('🧺 ' + state.name + ' снял всё!');
}

function buyOrUseFur(id) {
  const f = FUR_COLORS.find(x => x.id === id);
  if (!f) return;
  const owns = f.price === 0 || state.owned.includes('fur_' + id);
  if (!owns) {
    if (state.coins < f.price) {
      AudioSys.err();
      toast('Не хватает монеток! Нужно ещё ' + (f.price - state.coins) + ' 🪙');
      return;
    }
    state.coins -= f.price;
    state.owned.push('fur_' + id);
    state.counters.shopBuys++; // достижение «Первый наряд»
    AudioSys.coin();
    AudioSys.sparkle();
    sparkleBurst(headWorldPos(), 10);
    toast('Новый окрас шерсти — «' + f.name + '»! 🎨');
  } else {
    AudioSys.pop();
    toast('Окрас шерсти — «' + f.name + '» 🎨');
  }
  state.fur = id;
  applyWardrobe();
  renderShop();
  updateUI();
  checkAchievements(); // достижение «Первый наряд» (покупка окраса)
  saveGame();
}

// покупка и переключение персонажей: весь прогресс (статы, вещи, монетки) сохраняется
function buyOrUseChar(id) {
  const ch = CHARACTERS.find(c => c.id === id);
  if (!ch) return;
  if (state.activeChar === id) {
    AudioSys.pop();
    toast(ch.emoji + ' ' + ch.name + ' и так выбран ✓');
    return;
  }
  if (!state.ownedChars.includes(id)) {
    if (state.coins < ch.price) {
      AudioSys.err();
      toast('Не хватает монеток! Нужно ещё ' + (ch.price - state.coins) + ' 🪙');
      return;
    }
    state.coins -= ch.price;
    state.ownedChars.push(id);
    AudioSys.coin();
    AudioSys.sparkle();
    toast('🎉 Куплен персонаж «' + ch.name + '» за ' + ch.price + ' 🪙!');
  } else {
    AudioSys.coin();
  }
  state.activeChar = id;
  // автоимя: если имя питомца до сих пор одно из стандартных (Пуфик/Попрыгайка/Звёздик) —
  // оно следует за выбранным персонажем; вручную заданное имя не трогаем
  if (CHARACTERS.some(c => c.defName === state.name)) state.name = ch.defName;
  rebuildPetModel();
  confettiBurst(headWorldPos());
  AudioSys.levelup();
  renderShop();
  updateUI();
  checkAchievements(); // достижение «Дружная компания» (все персонажи открыты)
  saveGame();
  toast(ch.emoji + ' Теперь ты играешь за «' + ch.name + '»!');
}
// ---------- Действие: уборка ----------
async function actionClean() {
  if (busy || state.sleeping) return;
  if (currentLocation !== 'room') { toast('Убираться можно только дома! 🏠'); return; }
  busy = true;
  AudioSys.click();
  if (trashPiles.length === 0) {
    toast('Чисто блистает! ✨');
    addStat('mood', 2);
    busy = false;
    return;
  }
  const piles = [...trashPiles];
  setGameInfo('🧹 Убираемся…');
  for (const pile of piles) {
    if (!trashPiles.includes(pile)) continue;
    await walkTo(ringSpot(pile.position, 0.7, 0.9), { speed: 2.2, hopH: 0.14 });
    // взмах лапкой — и исчезает с блёстками
    sparkleBurst(pile.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 10);
    await tween(0.3, k => {
      const s = Math.max(0.001, 1 - k);
      pile.scale.setScalar(s);
      pile.rotation.y += 0.2;
    });
    trashPiles.splice(trashPiles.indexOf(pile), 1);
    roomGroup.remove(pile);
    AudioSys.pop();
    addStat('clean', 22 / piles.length * 1.4);
    await wait(0.2);
  }
  addStat('clean', 10);
  addStat('mood', 5);
  addXp(8);
  setGameInfo('');
  toast('Ура, чистота! 🫧');
  happyHop();
  state.counters.cleanCount++; // достижение «Мастер чистоты»
  advanceDaily('clean_room');  // 📋 дело дня: навести порядок в комнате
  checkAchievements();
  saveGame();
  busy = false;
}

// ---------- Действие: лечить ----------
async function actionHeal() {
  if (busy || state.sleeping) return;
  busy = true;
  AudioSys.click();
  const wasSick = state.sick;
  if (!wasSick && state.stats.health >= 99) {
    toast('Здоровье и так отличное! ❤️');
    busy = false;
    return;
  }
  toast('💊 Витаминки! Сейчас станет легче!');
  // питомце «становится плохо»: грустное лицо и покачивание
  P.mouth.rotation.z = 0;
  await tween(0.9, k => {
    P.inner.rotation.z = Math.sin(k * Math.PI * 4) * 0.12;
  });
  P.inner.rotation.z = 0;
  await wait(0.3);
  P.mouth.rotation.z = Math.PI;
  addStat('health', 45);
  addStat('mood', 5);
  addXp(5);
  AudioSys.happy();
  heartBurst(headWorldPos(), 8);
  sparkleBurst(headWorldPos(), 6);
  if (wasSick) {
    state.sick = false; // болезнь побеждена — улыбка возвращается
    toast('💊 Лекарство помогло! ' + state.name + ' выздоровел! ❤️');
  } else {
    toast('Здоровье восстановлено! ❤️');
  }
  happyHop();
  saveGame();
  busy = false;
}

// ---------- Сон ----------
function applySleepPose() {
  P.group.position.set(BED_LIE.x, BED_LIE.y, BED_LIE.z);
  P.group.rotation.set(0, 0, Math.PI / 2); // лёжа на боку, лицом в комнату
  P.targetYaw = 0; // иначе плавный разворот в updatePet будет крутить позу вокруг вертикальной оси
  P.inner.rotation.y = 0;
  setEyesClosed(true);
  document.body.classList.add('asleep');
  updateSleepButton();
}

function updateSleepButton() {
  $('#btnSleep').innerHTML = state.sleeping ? '<span>☀️</span>Разбудить' : '<span>🌙</span>Спать';
}

async function toggleSleep() {
  if (busy) return;
  if (state.sleeping) { await wakeUp(false); return; }
  if (currentLocation !== 'room') { toast(state.name + ' гуляет — дома сейчас быть не может! 🌳'); return; }
  busy = true;
  AudioSys.click();
  setGameInfo('');
  // подходим к кровати
  await walkTo(new THREE.Vector3(BED.x - 0.4, 0, BED.z + 1.2), { speed: 1.8, hopH: 0.1 });
  // курс прыжка = 0: питомец плавно доворачивается лицом в комнату (иначе остаточный
  // rotation.y прокрутит лежачую позу вокруг вертикальной оси и питомец «улетит» с кровати)
  P.targetYaw = 0;
  // запрыгиваем
  await tween(0.6, k => {
    P.group.position.x = lerp(P.group.position.x, BED_LIE.x, k);
    P.group.position.z = lerp(P.group.position.z, BED_LIE.z, k);
    P.group.position.y = lerp(0, BED_LIE.y, k) + Math.sin(k * Math.PI) * 0.7;
    P.group.rotation.z = k * (Math.PI / 2);
  });
  state.sleeping = true; // ставим флаг до позы: applySleepPose сам обновит кнопку на «Разбудить»
  applySleepPose(); // точная поза лёжа — те же координаты, что при загрузке сохранения
  AudioSys.sleepTune();
  toast('Спокойной ночи… 💤');
  addXp(3);
  saveGame();
  busy = false;
}

async function wakeUp(auto) {
  if (!state.sleeping) return;
  state.sleeping = false;
  setEyesClosed(false);
  document.body.classList.remove('asleep');
  updateSleepButton();
  // слезаем с кровати (стартуем точно из позы BED_LIE — как в applySleepPose/toggleSleep)
  await tween(0.6, k => {
    P.group.position.x = lerp(BED_LIE.x, BED.x - 0.4, k);
    P.group.position.z = lerp(BED_LIE.z, BED.z + 1.2, k);
    P.group.position.y = lerp(BED_LIE.y, 0, k) + Math.sin(k * Math.PI) * 0.5;
    P.group.rotation.z = (1 - k) * (Math.PI / 2);
  });
  P.group.rotation.set(0, 0, 0);
  P.group.position.set(BED.x - 0.4, 0, BED.z + 1.2);
  // смотрим на камеру
  P.targetYaw = Math.atan2(camera.position.x - P.group.position.x, camera.position.z - P.group.position.z);
  toast(auto ? state.name + ' выспался и проснулся сам! ☀️' : 'Доброе утро! ☀️');
  happyHop();
  saveGame();
}
// ---------- Интерфейс ----------
const statRows = {};

function buildStatsUI() {
  const list = $('#statsList');
  list.innerHTML = '';
  for (const s of STATS_DEF) {
    const row = document.createElement('div');
    row.className = 'stat';
    row.title = s.label;
    row.innerHTML =
      `<span class="ico">${s.icon}</span>` +
      `<div class="bar"><i style="background:${s.color};width:50%"></i></div>` +
      `<span class="val">50</span>`;
    list.appendChild(row);
    statRows[s.key] = { row, fill: row.querySelector('i'), val: row.querySelector('.val') };
  }
  // отдельная полоска: сытость рыбок в аквариуме
  const fishRow = document.createElement('div');
  fishRow.className = 'stat';
  fishRow.title = 'Сытость рыбок';
  fishRow.innerHTML =
    '<span class="ico">🐠</span>' +
    '<div class="bar"><i style="background:#22d3ee;width:80%"></i></div>' +
    '<span class="val">80</span>';
  list.appendChild(fishRow);
  statRows.fish = { row: fishRow, fill: fishRow.querySelector('i'), val: fishRow.querySelector('.val') };
}

function updateUI() {
  $('#petName').textContent = state.name;
  $('#levelBadge').textContent = 'Ур. ' + level();
  $('#ageLine').textContent = '🎂 Возраст: ' + formatAge(state.ageMs);
  $('#xpFill').style.width = (state.xp % 100) + '%';
  for (const s of STATS_DEF) {
    const v = Math.round(state.stats[s.key]);
    const r = statRows[s.key];
    if (!r) continue;
    r.fill.style.width = v + '%';
    r.val.textContent = v;
    r.row.classList.toggle('low', v < 25);
  }
  // сытость рыбок в аквариуме
  const fv = Math.round(state.fishHunger);
  if (statRows.fish) {
    statRows.fish.fill.style.width = fv + '%';
    statRows.fish.val.textContent = fv;
    statRows.fish.row.classList.toggle('low', fv < 25);
  }
  // игровые часы
  const totalMin = Math.floor(state.worldTime * 1440);
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  $('#clockTime').textContent = hh + ':' + mm;
  const alt = Math.sin((state.worldTime - 0.25) * TAU);
  $('#clockIcon').textContent = alt > 0.2 ? '☀️' : alt > -0.1 ? '🌗' : '🌙';
  $('#coinCount').textContent = state.coins;
}

// ---------- Убывание показателей ----------
// Единиц за игровые сутки: за кадр вычитается RATES × (dt / DAY_LENGTH) — доля суток.
// Суммы «за сутки» прежние (как при сутках в 16 мин), — ритм ухода не изменился,
// просто теперь одни сутки длятся 60 минут реального времени.
const RATES = { hunger: 67.2, thirst: 136, mood: 7.2, energy: 6.4, intellect: 1.28, clean: 5.6, fish: 69.6 };
const WARN_MSGS = {
  hunger: '🍗 Я сильно голоден! Покорми меня!',
  thirst: '💧 Хочу пить! Налей водички!',
  mood: '😢 Мне грустно… Поиграй со мной!',
  energy: '⚡ Я так устал… Уложи спать?',
  clean: '🫧 Грязно! Нужна уборка!',
  health: '🤒 Мне плохо… Полечите меня!',
};
const warned = {};
let warnTimer = 2;
let fainted = false;
// флаги критических реакций: одно и то же показание не срабатывает повторно,
// пока не поднимется выше 25
const critHandled = { energy: false, hunger: false, thirst: false };
let fishHungryWarned = false; // «рыбки проголодались» — одно уведомление, пока не покормят

function decayStats(dt) {
  if (fainted) return;
  const s = state.stats;
  const perDay = dt / DAY_LENGTH; // доля игровых суток, прошедшая за кадр
  s.hunger = clamp(s.hunger - RATES.hunger * perDay, 0, 100);
  s.thirst = clamp(s.thirst - RATES.thirst * perDay, 0, 100);
  let moodRate = RATES.mood;
  if (s.hunger < 20) moodRate += 4;    // штрафы к настроению — за сутки
  if (s.thirst < 20) moodRate += 4;
  if (s.clean < 20) moodRate += 3.2;
  if (state.sick) moodRate += 9.6; // болезнь портит настроение
  s.mood = clamp(s.mood - moodRate * perDay, 0, 100);
  if (state.sleeping) s.energy = clamp(s.energy + 160 * perDay, 0, 100); // восстановление за сутки
  else s.energy = clamp(s.energy - RATES.energy * perDay, 0, 100);
  s.intellect = clamp(s.intellect - RATES.intellect * perDay, 0, 100);
  s.clean = clamp(s.clean - (RATES.clean + 4.8 * trashPiles.length) * perDay, 0, 100);

  // сытость рыбок в аквариуме тает медленно (~70 ед. за игровые сутки)
  state.fishHunger = clamp(state.fishHunger - RATES.fish * perDay, 0, 100);
  if (state.fishHunger >= 25) fishHungryWarned = false;
  else if (!fishHungryWarned) {
    fishHungryWarned = true;
    toast('🐠 Рыбки в аквариуме проголодались!');
  }

  // здоровье: падает от критических показателей и мусора, растёт в порядке
  const critical =
    (s.hunger < 15 ? 1 : 0) + (s.thirst < 15 ? 1 : 0) + (s.mood < 15 ? 1 : 0) +
    (s.energy < 15 ? 1 : 0) + (s.clean < 15 ? 1 : 0);
  if (critical >= 1 || trashPiles.length >= 4) {
    s.health = clamp(s.health - 8 * perDay * (critical + (trashPiles.length >= 4 ? 1 : 0)), 0, 100);
  } else if (s.hunger > 55 && s.thirst > 55 && s.mood > 55) {
    s.health = clamp(s.health + 6.4 * perDay, 0, 100);
  }
  // болезнь: здоровье плавно тает быстрее (~28 ед. за сутки), пока не вылечат
  if (state.sick) s.health = clamp(s.health - 28 * perDay, 0, 100);

  // критическое падение показателей → случайная реакция 50/50:
  // либо питомец заботится о себе сам, либо заболевает
  if (s.energy > 25) critHandled.energy = false;
  if (s.hunger > 25) critHandled.hunger = false;
  if (s.thirst > 25) critHandled.thirst = false;
  if (!busy && !state.sleeping && !fainted) {
    if (s.energy <= 5 && !critHandled.energy) {
      critHandled.energy = true;
      if (Math.random() < 0.5) autoSleep();
      else makeSick('energy');
    } else if (s.hunger <= 5 && !critHandled.hunger) {
      critHandled.hunger = true;
      if (Math.random() < 0.5) autoSnack();
      else makeSick('hunger');
    } else if (s.thirst <= 5 && !critHandled.thirst) {
      critHandled.thirst = true;
      if (Math.random() < 0.5) autoDrink();
      else makeSick('thirst');
    }
  }

  // выспался — просыпается сам
  if (state.sleeping && s.energy >= 99.5) wakeUp(true);

  if (s.health <= 0 && !fainted) faint();

  warnTimer -= dt;
  if (warnTimer <= 0) {
    warnTimer = 3;
    checkWarnings();
  }
}

function checkWarnings() {
  const s = state.stats;
  const checks = [
    ['hunger', s.hunger < 20],
    ['thirst', s.thirst < 20],
    ['mood', s.mood < 20],
    ['energy', s.energy < 20 && !state.sleeping],
    ['clean', s.clean < 20],
    ['health', s.health < 30],
  ];
  let anyLow = false;
  for (const [key, cond] of checks) {
    if (cond) {
      anyLow = true;
      if (!warned[key]) {
        warned[key] = true;
        toast(WARN_MSGS[key]);
        AudioSys.sad();
        P.mouth.rotation.z = 0; // грустное лицо
      }
    } else {
      warned[key] = false;
    }
  }
  if (!anyLow && !state.sleeping) P.mouth.rotation.z = Math.PI; // снова улыбка
}

async function faint() {
  fainted = true;
  toast('😵 ' + state.name + ' совсем ослаб и упал без сил…');
  AudioSys.sad();
  setEyesClosed(true);
  document.body.classList.add('asleep');
  await tween(0.8, k => {
    P.group.rotation.z = k * (Math.PI / 2);
    P.group.position.y = lerp(0, 0.5, k);
  });
  await wait(2.5);
  // «скорая помощь»
  const s = state.stats;
  s.health = 50;
  s.hunger = Math.max(s.hunger, 40);
  s.thirst = Math.max(s.thirst, 40);
  s.energy = Math.max(s.energy, 40);
  fainted = false;
  setEyesClosed(false);
  document.body.classList.remove('asleep');
  await tween(0.8, k => {
    P.group.rotation.z = (1 - k) * (Math.PI / 2);
    P.group.position.y = lerp(0.5, 0, k);
  });
  P.group.rotation.z = 0;
  P.group.position.y = 0;
  toast('Я очнулся! Береги меня лучше 🥺');
  updateUI();
  saveGame();
}

// ---------- Болезнь и автоматические реакции ----------
function makeSick(reason) {
  if (state.sick) return;
  state.sick = true;
  P.mouth.rotation.z = 0; // грустное лицо
  AudioSys.sad();
  const msgs = {
    energy: '🤒 От сильного недосыпа ' + state.name + ' заболел!',
    hunger: '🤒 От сильного голода ' + state.name + ' заболел!',
    thirst: '🤒 От сильной жажды ' + state.name + ' заболел!',
  };
  toast(msgs[reason] || '🤒 ' + state.name + ' заболел!');
  saveGame();
}

// Вариант А (сильная усталость): засыпает сам — из парка сначала возвращается домой
async function autoSleep() {
  busy = true;
  if (currentLocation !== 'room') {
    await fadeSwap(() => {
      setLocation('room');
      P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
      P.group.rotation.set(0, 0, 0);
      P.targetYaw = 0;
      ball.position.set(BALL_HOME.x, BALL_HOME.y, BALL_HOME.z);
    });
    if (doorPivot) doorPivot.rotation.y = 0; // закрываем дверь за собой
  }
  toast('😴 ' + state.name + ' так устал, что сам пошёл спать!');
  busy = false; // toggleSleep сам выставит busy и доведёт до кровати
  toggleSleep();
}

// Вариант А (сильный голод): перекусывает сам — дома у кормушки, в парке находит ягодку
async function autoSnack() {
  busy = true;
  if (currentLocation === 'park') {
    const spot = randomParkSpot();
    await walkTo(spot, { speed: 2.6, hopH: 0.2 });
    // копаем лапками и находим ягодку
    P.forceHead = true;
    for (let k = 0; k < 2; k++) {
      await tween(0.2, kk => { P.headPitch = 0.4 * Math.sin(kk * Math.PI); });
    }
    const berry = buildApple();
    berry.position.copy(spot);
    berry.scale.set(0.01, 0.01, 0.01);
    parkGroup.add(berry);
    AudioSys.pop();
    await tween(0.3, k => berry.scale.setScalar(0.01 + k * 0.99));
    // перекусываем находку
    AudioSys.eat();
    crumbBurst(spot.clone().add(new THREE.Vector3(0, 0.3, 0)), 4);
    for (let i = 0; i < 2; i++) {
      await tween(0.22, k => { P.headPitch = 0.45 * Math.sin(k * Math.PI); });
    }
    P.headPitch = 0;
    P.forceHead = false;
    await tween(0.25, k => berry.scale.setScalar(Math.max(0.001, 1 - k)));
    parkGroup.remove(berry);
  } else {
    // дома: подходим к миске с кормом и откусываем
    const stand = new THREE.Vector3(3.4, 0, 2.6);
    await walkTo(stand, { speed: 2.0, hopH: 0.12 });
    P.targetYaw = Math.atan2(4.4 - stand.x, 2.6 - stand.z); // лицом к миске
    await wait(0.4);
    P.forceHead = true;
    for (let i = 0; i < 3; i++) {
      AudioSys.eat();
      crumbBurst(new THREE.Vector3(4.4, 0.35, 2.6), 3);
      await tween(0.22, k => { P.headPitch = 0.45 * Math.sin(k * Math.PI); });
    }
    P.headPitch = 0;
    P.forceHead = false;
  }
  addStat('hunger', 20);
  addStat('mood', 3);
  sparkleBurst(headWorldPos(), 4);
  toast('🍗 ' + state.name + ' не выдержал и сам перекусил!');
  happyHop();
  await wait(0.5);
  busy = false;
}

// Вариант А (сильная жажда): пьёт сам — дома появляется миска, в парке — пруд
async function autoDrink() {
  busy = true;
  if (currentLocation === 'room') {
    const spot = ringSpot(P.group.position, 0.8, 1.0);
    waterBowl.position.copy(spot);
    waterBowl.visible = true;
    waterBowl.scale.set(0.01, 0.01, 0.01);
    await tween(0.3, k => waterBowl.scale.setScalar(0.01 + k * 0.99));
    await walkTo(spot, { speed: 1.8, hopH: 0.1 });
    P.forceHead = true;
    for (let i = 0; i < 3; i++) {
      AudioSys.drink();
      await tween(0.3, k => { P.headPitch = 0.5 * Math.sin(k * Math.PI); });
    }
    P.headPitch = 0;
    P.forceHead = false;
    addStat('thirst', 25);
    sparkleBurst(headWorldPos(), 5);
    toast('💧 ' + state.name + ' сам попил водички!');
    happyHop();
    await wait(0.5);
    await tween(0.25, k => waterBowl.scale.setScalar(Math.max(0.001, 1 - k)));
    waterBowl.visible = false;
    waterBowl.scale.set(1, 1, 1);
  } else {
    // в парке пьём из пруда
    const pondC = new THREE.Vector3(8, 0, -6);
    const dir = new THREE.Vector3(P.group.position.x - pondC.x, 0, P.group.position.z - pondC.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    const edge = pondC.clone().add(dir.multiplyScalar(3.1));
    await walkTo(edge, { speed: 2.6, hopH: 0.2 });
    P.targetYaw = Math.atan2(pondC.x - edge.x, pondC.z - edge.z); // лицом к пруду
    await wait(0.4);
    P.forceHead = true;
    for (let i = 0; i < 3; i++) {
      AudioSys.drink();
      await tween(0.3, k => { P.headPitch = 0.5 * Math.sin(k * Math.PI); });
    }
    P.headPitch = 0;
    P.forceHead = false;
    addStat('thirst', 25);
    sparkleBurst(headWorldPos(), 5);
    toast('💧 ' + state.name + ' сам попил водички!');
    happyHop();
    await wait(0.5);
  }
  busy = false;
}

// ---------- Мусор: таймер появления ----------
let trashTimer = rand(45, 85);
function updateTrashTimer(dt) {
  if (currentLocation !== 'room' || state.sleeping) return;
  trashTimer -= dt;
  if (trashTimer <= 0) {
    trashTimer = rand(45, 85);
    spawnTrash();
  }
}
// ---------- Детский развивающий режим «Малышам» ----------
// Крупные кнопки, минимум текста, озвучка через синтез речи браузера.

// Словарь азбуки: буква + эмодзи + слово
const KIDS_WORDS = [
  { letter: 'А', emoji: '🍉', word: 'Арбуз' },
  { letter: 'Б', emoji: '🥁', word: 'Барабан' },
  { letter: 'В', emoji: '🐺', word: 'Волк' },
  { letter: 'Г', emoji: '🍄', word: 'Гриб' },
  { letter: 'Д', emoji: '🏠', word: 'Дом' },
  { letter: 'Е', emoji: '🦔', word: 'Ёжик' },
  { letter: 'Ж', emoji: '🪲', word: 'Жук' },
  { letter: 'З', emoji: '🐰', word: 'Заяц' },
  { letter: 'К', emoji: '🐱', word: 'Кот' },
  { letter: 'Л', emoji: '🦊', word: 'Лиса' },
  { letter: 'М', emoji: '🐻', word: 'Медведь' },
  { letter: 'Н', emoji: '🦏', word: 'Носорог' },
  { letter: 'О', emoji: '🐒', word: 'Обезьяна' },
  { letter: 'П', emoji: '🐧', word: 'Пингвин' },
  { letter: 'Р', emoji: '🐟', word: 'Рыба' },
  { letter: 'С', emoji: '🐘', word: 'Слон' },
  { letter: 'Т', emoji: '🐯', word: 'Тигр' },
  { letter: 'У', emoji: '🦆', word: 'Утка' },
  { letter: 'Ц', emoji: '🌸', word: 'Цветок' },
  { letter: 'Ч', emoji: '🐢', word: 'Черепаха' },
  { letter: 'Ш', emoji: '🎈', word: 'Шарик' },
  { letter: 'Я', emoji: '🍎', word: 'Яблоко' },
];
const KIDS_PRAISE = ['Молодец! 🎉', 'Отлично! 🌟', 'Умница! 💖', 'В точку! 🎯', 'Здорово! 🎈'];

let kidsTab = 'azbuka';
let pianoSeqToken = 0; // токен текущей мелодии «Повтори мелодию»: смена вкладки/режима отменяет проигрывание

// Озвучка встроенным синтезатором речи (lang = ru-RU), если поддерживается
function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel(); // не накладываемся на предыдущую фразу
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    u.rate = 0.95;
    u.pitch = 1.15;
    const ru = window.speechSynthesis.getVoices().find(v => (v.lang || '').toLowerCase().startsWith('ru'));
    if (ru) u.voice = ru;
    window.speechSynthesis.speak(u);
  } catch (e) { /* синтеза нет — просто не озвучиваем */ }
}

// озвучить английское слово английским голосом (вкладка «🇬🇧 Английский»).
// Вызывать СИНХРОННО внутри обработчика клика — иначе браузер/Android WebView
// теряет жест пользователя (user activation) и блокирует звук.
let _engVoicesCache = null; // кэш списка голосов системы (Chrome отдаёт голоса асинхронно)
try {
  if ('speechSynthesis' in window) {
    // одна подписка на загрузку голосов: кэшируем список при появлении движка
    window.speechSynthesis.onvoiceschanged = () => {
      _engVoicesCache = window.speechSynthesis.getVoices() || [];
    };
  }
} catch (e) { /* синтеза нет — сработает резервный канал */ }

// резервный канал: публичный TTS-поток по HTTPS (нужен интернет).
// Без интернета тихо отзывается кликом, без ошибок в консоли.
function engSpeakFallback(text) {
  try {
    const a = new Audio('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=' + encodeURIComponent(text));
    a.play().catch(() => { AudioSys.click(); });
  } catch (e) { AudioSys.click(); }
}

function speakEn(text) {
  if (!state.sound) return;
  try {
    if (!('speechSynthesis' in window)) { engSpeakFallback(text); return; }
    window.speechSynthesis.cancel(); // не накладываемся на предыдущую фразу
    try { window.speechSynthesis.resume(); } catch (e) { /* Android: синтез мог быть «на паузе» */ }
    const voices = window.speechSynthesis.getVoices() || _engVoicesCache || [];
    if (voices.length) _engVoicesCache = voices;
    // сначала preferred — американский, затем любой английский голос
    const enVoice =
      voices.find(v => (v.lang || '').toLowerCase().startsWith('en-us')) ||
      voices.find(v => (v.lang || '').toLowerCase().startsWith('en')) || null;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.88;
    if (enVoice) u.voice = enVoice;
    // держим ссылку на фразу в глобальной переменной, иначе сборщик мусора
    // Chrome/WebView может оборвать произношение на середине слова
    window._currentUtterance = u;
    u.onerror = (ev) => {
      if (window._currentUtterance !== u) return; // старую фразу прервала новая — это норма
      const err = ev && ev.error;
      if (err === 'interrupted' || err === 'canceled') return;
      engSpeakFallback(text);
    };
    if (voices.length && !enVoice) { engSpeakFallback(text); return; } // нет английского голосового пакета в системе
    window.speechSynthesis.speak(u);
  } catch (e) {
    engSpeakFallback(text);
  }
}

function shuffleArr(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function kidsBtn(cls, html) {
  const b = document.createElement('button');
  b.className = cls;
  b.innerHTML = html;
  return b;
}

function openKidsMenu() {
  $('#backdrop').classList.remove('hidden');
  $('#kidsMenu').classList.remove('hidden');
  syncKidsAgeUI();
  renderKidsTab(kidsTab);
  AudioSys.click();
}

// Переключатель «🧸 Малышам / 🎒 Школьникам»: обновляет кнопки и заголовок окна
function syncKidsAgeUI() {
  const school = state.kidsAge === 'school';
  document.querySelectorAll('.kids-age').forEach(b =>
    b.classList.toggle('active', b.dataset.age === (school ? 'school' : 'baby')));
  const title = $('#kidsTitle');
  if (title) title.textContent = school ? '🎒 Школьникам (1–5 класс)' : '🧸 Малышам';
}

function renderKidsTab(tab) {
  pianoSeqToken++; // отменяем проигрывание старой мелодии при смене вкладки
  kidsTab = tab;
  document.querySelectorAll('.kids-tab').forEach(b => b.classList.toggle('active', b.dataset.kid === tab));
  const body = $('#kidsBody');
  body.innerHTML = '';
  if (tab === 'azbuka') renderAzbuka(body);
  else if (tab === 'piano') renderPiano(body);
  else if (tab === 'memory') renderMemory(body);
  else if (tab === 'coloring') renderColoring(body);
  else if (tab === 'puzzle') renderPuzzle(body);
  // вкладка «blocks» — это 3D-игра на ковре, она запускается через startBlocksGame()
}

// ---- Игра 1: 🔤 Азбука и Слова ----
// Малышам: найди картинку на букву (с озвучкой). Школьникам: анаграммы «Собери слово».
function renderAzbuka(body) {
  if (state.kidsAge === 'school') { renderAnagram(body); return; }
  body.innerHTML = ''; // «Ещё раз» перерисовывает без дублей
  const target = pick(KIDS_WORDS);
  // два дистрактора с другими буквами (без повторов)
  const distractors = [];
  while (distractors.length < 2) {
    const w = pick(KIDS_WORDS);
    if (w !== target && !distractors.includes(w)) distractors.push(w);
  }
  const cards = shuffleArr([target, ...distractors]);
  let locked = false;

  const row = document.createElement('div');
  row.id = 'azLetterRow';
  const letter = document.createElement('div');
  letter.id = 'azLetter';
  letter.textContent = target.letter;
  const repeat = kidsBtn('kids-round', '🔊');
  repeat.title = 'Повторить подсказку';
  repeat.addEventListener('click', () => {
    AudioSys.click();
    speak(`Найди картинку на букву ${target.letter}!`);
  });
  row.append(letter, repeat);

  const cardsBox = document.createElement('div');
  cardsBox.id = 'azCards';
  const feedback = document.createElement('div');
  feedback.id = 'azFeedback';
  feedback.textContent = 'Нажми на правильную картинку! 👇';

  for (const w of cards) {
    const card = kidsBtn('az-card', `<span>${w.emoji}</span>`);
    card.addEventListener('click', () => {
      if (locked) return;
      if (w === target) {
        locked = true;
        AudioSys.happy();
        AudioSys.coin();
        speak(`${w.word}!`);
        feedback.textContent = pick(KIDS_PRAISE) + ' +3 🪙 · +4 😊 · +5 ✨';
        feedback.classList.add('good');
        state.coins += 3;
        addStat('mood', 4);
        addXp(5);
        advanceDaily('kids_game'); // 📋 дело дня: сыграть в игру из раздела «Малышам»
        updateUI();
        heartBurst(headWorldPos(), 6);
        happyHop();
        const next = kidsBtn('kids-btn az-next', '➡️ Ещё раз');
        next.addEventListener('click', () => { AudioSys.click(); renderAzbuka(body); });
        feedback.after(next);
      } else {
        AudioSys.err();
        feedback.textContent = 'Это не «' + target.letter + '». Попробуй ещё! 🔍';
        feedback.classList.remove('good');
        card.classList.add('bad');
        setTimeout(() => card.classList.remove('bad'), 400);
        speak(`Найди картинку на букву ${target.letter}!`);
      }
    });
    cardsBox.appendChild(card);
  }

  body.append(row, cardsBox, feedback);
  speak(`Найди картинку на букву ${target.letter}!`);
}

// ---- Игра 2: 🎨 Раскраска ----
const KIDS_PAINTS = [
  { name: 'Красная', css: '#ff5252' },
  { name: 'Оранжевая', css: '#ff9f43' },
  { name: 'Жёлтая', css: '#ffd93d' },
  { name: 'Зелёная', css: '#2ecc71' },
  { name: 'Голубая', css: '#4fc3f7' },
  { name: 'Синяя', css: '#3b6ef5' },
  { name: 'Фиолетовая', css: '#a55eea' },
  { name: 'Розовая', css: '#ff6bcb' },
];

function circlePath(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; }
function ellipsePath(x, y, rx, ry) { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU); return p; }
function rectPath(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
function triPath(pts) {
  const p = new Path2D();
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  p.closePath();
  return p;
}
function multiPath(builders) {
  const p = new Path2D();
  const list = Array.isArray(builders) ? builders : [builders];
  for (const b of list) b(p);
  return p;
}

// Шаблоны раскраски: замкнутые зоны с толстыми контурами.
// Порядок = порядок отрисовки (задний план первым); клики ищутся в обратном.
const COLOR_TEMPLATES = [
  {
    name: '🐹 Пуфик',
    regions: () => [
      { id: 'bg', path: rectPath(0, 0, 320, 220) },
      { id: 'body', path: ellipsePath(160, 168, 80, 50) },
      { id: 'belly', path: ellipsePath(160, 176, 44, 30) },
      { id: 'earL', path: circlePath(116, 50, 26) },
      { id: 'earR', path: circlePath(204, 50, 26) },
      { id: 'head', path: circlePath(160, 92, 55) },
      { id: 'cheeks', path: multiPath(p => { p.arc(126, 108, 10, 0, TAU); p.arc(194, 108, 10, 0, TAU); }) },
      { id: 'nose', path: ellipsePath(160, 98, 9, 7) },
    ],
    decor(ctx) {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(140, 84, 5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(180, 84, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(160, 102, 12, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    },
  },
  {
    name: '🏠 Домик и солнышко',
    regions: () => [
      { id: 'bg', path: rectPath(0, 0, 320, 220) },
      { id: 'sun', path: circlePath(268, 44, 26) },
      { id: 'grass', path: rectPath(0, 168, 320, 52) },
      { id: 'walls', path: rectPath(92, 96, 136, 84) },
      { id: 'roof', path: triPath([76, 96, 244, 96, 160, 34]) },
      { id: 'window', path: multiPath(p => { p.rect(106, 112, 30, 26); p.rect(184, 112, 30, 26); }) },
      { id: 'door', path: rectPath(142, 126, 36, 54) },
    ],
    decor(ctx) {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(171, 154, 3.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        ctx.beginPath();
        ctx.moveTo(268 + Math.cos(a) * 32, 44 + Math.sin(a) * 32);
        ctx.lineTo(268 + Math.cos(a) * 40, 44 + Math.sin(a) * 40);
        ctx.stroke();
      }
    },
  },
  {
    name: '🐟 Рыбка',
    regions: () => [
      { id: 'bg', path: rectPath(0, 0, 320, 220) },
      { id: 'weeds', path: multiPath(p => { p.ellipse(30, 192, 10, 26, 0, 0, TAU); p.ellipse(52, 196, 8, 22, 0, 0, TAU); }) },
      { id: 'tail', path: triPath([58, 108, 112, 140, 58, 172]) },
      { id: 'body', path: ellipsePath(176, 140, 76, 48) },
      { id: 'fin', path: triPath([150, 96, 184, 52, 218, 98]) },
      { id: 'bubbles', path: multiPath(p => { p.arc(272, 60, 9, 0, TAU); p.arc(292, 92, 6, 0, TAU); p.arc(262, 100, 5, 0, TAU); }) },
    ],
    decor(ctx) {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(212, 126, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(236, 148, 10, -0.35 * Math.PI, 0.3 * Math.PI); ctx.stroke();
    },
  },
];

let colorState = null; // сохраняется между переключениями вкладок: { tplIdx, colors, paint }

function renderColoring(body) {
  // школьникам — «Раскраска по примерам»: зоны с математикой, баночки с ответами
  if (state.kidsAge === 'school') { renderColoringMath(body); return; }
  body.innerHTML = ''; // смена шаблона перерисовывает без дублей
  if (!colorState) colorState = { tplIdx: 0, colors: {}, paint: 0 };
  const tpl = COLOR_TEMPLATES[colorState.tplIdx];
  const regions = tpl.regions();

  const tplRow = document.createElement('div');
  tplRow.className = 'kids-tplrow';
  COLOR_TEMPLATES.forEach((t, i) => {
    const b = kidsBtn('kids-btn sm' + (i === colorState.tplIdx ? ' active' : ''), t.name);
    b.addEventListener('click', () => {
      AudioSys.click();
      colorState.tplIdx = i;
      colorState.colors = {};
      renderColoring(body);
    });
    tplRow.appendChild(b);
  });

  const canvas = document.createElement('canvas');
  canvas.id = 'colorCanvas';
  canvas.width = 320;
  canvas.height = 220;
  const wrap = document.createElement('div');
  wrap.className = 'color-canvas-wrap';
  wrap.appendChild(canvas);

  const paintRow = document.createElement('div');
  paintRow.id = 'paintRow';
  KIDS_PAINTS.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'paint' + (i === colorState.paint ? ' sel' : '');
    b.style.background = p.css;
    b.title = p.name;
    b.addEventListener('click', () => {
      colorState.paint = i;
      AudioSys.pop();
      paintRow.querySelectorAll('.paint').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel');
    });
    paintRow.appendChild(b);
  });

  const row = document.createElement('div');
  row.className = 'kids-row';
  const reset = kidsBtn('kids-btn ghost', '🧽 Заново');
  const done = kidsBtn('kids-btn', '✨ Готово!');
  row.append(reset, done);

  const feedback = document.createElement('div');
  feedback.id = 'colorFeedback';
  feedback.textContent = 'Выбери краску и нажимай на части рисунка! 🖌️';

  const ctx = canvas.getContext('2d');
  function draw() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 320, 220);
    for (const r of regions) {
      ctx.fillStyle = colorState.colors[r.id] || '#ffffff';
      ctx.fill(r.path);
    }
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    for (const r of regions) ctx.stroke(r.path);
    tpl.decor(ctx);
  }
  draw();

  canvas.addEventListener('click', e => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    for (let i = regions.length - 1; i >= 0; i--) {
      if (ctx.isPointInPath(regions[i].path, x, y)) {
        colorState.colors[regions[i].id] = KIDS_PAINTS[colorState.paint].css;
        AudioSys.pop();
        draw();
        return;
      }
    }
  });

  reset.addEventListener('click', () => {
    AudioSys.click();
    colorState.colors = {};
    feedback.textContent = '';
    draw();
  });

  let doneCooldown = 0; // чтобы маленькие пальцы не накручивали награду спамом
  done.addEventListener('click', () => {
    const now = Date.now();
    if (now < doneCooldown) return;
    doneCooldown = now + 4000;
    AudioSys.happy();
    AudioSys.coin();
    speak('Какой красивый рисунок!');
    confettiBurst(headWorldPos());
    toast('Какой красивый рисунок! 🎨 +4 🪙');
    state.coins += 4;
    addStat('mood', 5);
    advanceDaily('kids_game'); // 📋 дело дня: сыграть в игру из раздела «Малышам»
    updateUI();
    happyHop();
    feedback.textContent = 'Молодец! Рисунок готов! 🎨';
    feedback.classList.add('good');
  });

  body.append(tplRow, wrap, paintRow, row, feedback);
}

// ---- Игра 3: 🧩 Пазлы — 2×2 малышам, 3×3 школьникам (с подсчётом ходов) ----
const PUZZLE_SIZE = 320;      // скрытый холст: вся картинка
let puzzleState = null;       // { imgIdx, src, size, order, sel, done, moves }

function drawPuzzlePet(ctx) {
  // Пуфик на полянке
  const sky = ctx.createLinearGradient(0, 0, 0, PUZZLE_SIZE);
  sky.addColorStop(0, '#7fd4ff');
  sky.addColorStop(0.62, '#cdefff');
  sky.addColorStop(0.62, '#8fd86f');
  sky.addColorStop(1, '#5fb84a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PUZZLE_SIZE, PUZZLE_SIZE);
  // солнышко
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath(); ctx.arc(262, 56, 34, 0, TAU); ctx.fill();
  // облако
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const [cx, cy, r] of [[66, 58, 20], [92, 52, 26], [118, 60, 18]]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  }
  // цветы на полянке
  for (const [fx, fy, fc] of [[42, 268, '#ff6bcb'], [280, 262, '#ffd93d'], [96, 296, '#ff5252']]) {
    ctx.fillStyle = fc;
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 4.5, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(fx, fy, 3.5, 0, TAU); ctx.fill();
  }
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineJoin = 'round';
  // ушки
  ctx.fillStyle = '#9be8d8';
  ctx.beginPath(); ctx.arc(126, 126, 17, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(194, 126, 17, 0, TAU); ctx.fill(); ctx.stroke();
  // тело
  ctx.beginPath(); ctx.ellipse(160, 236, 62, 48, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // животик
  ctx.fillStyle = '#e8fff8';
  ctx.beginPath(); ctx.ellipse(160, 244, 34, 26, 0, 0, TAU); ctx.fill();
  // голова
  ctx.fillStyle = '#9be8d8';
  ctx.beginPath(); ctx.arc(160, 166, 48, 0, TAU); ctx.fill(); ctx.stroke();
  // щёчки
  ctx.fillStyle = 'rgba(255,143,163,0.75)';
  ctx.beginPath(); ctx.arc(130, 178, 8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(190, 178, 8, 0, TAU); ctx.fill();
  // глаза и носик
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(144, 158, 5.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(176, 158, 5.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath(); ctx.ellipse(160, 174, 7, 5.5, 0, 0, TAU); ctx.fill();
  // улыбка
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(160, 180, 13, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
}

function drawPuzzleRocket(ctx) {
  // Ракета в космосе
  const g = ctx.createLinearGradient(0, 0, 0, PUZZLE_SIZE);
  g.addColorStop(0, '#141034');
  g.addColorStop(1, '#3d2a72');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PUZZLE_SIZE, PUZZLE_SIZE);
  // звёзды
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 42; i++) {
    ctx.globalAlpha = rand(0.4, 1);
    ctx.beginPath();
    ctx.arc(Math.random() * PUZZLE_SIZE, Math.random() * PUZZLE_SIZE, rand(1, 2.6), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // планета с кольцом
  ctx.fillStyle = '#ff9f43';
  ctx.beginPath(); ctx.arc(64, 258, 42, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(64, 258, 62, 16, -0.35, 0, TAU); ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = '#1a1a1a'; ctx.lineJoin = 'round';
  // корпус ракеты
  ctx.fillStyle = '#f4f6fb';
  ctx.beginPath();
  ctx.moveTo(160, 62);
  ctx.quadraticCurveTo(206, 118, 200, 208);
  ctx.lineTo(120, 208);
  ctx.quadraticCurveTo(114, 118, 160, 62);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // иллюминатор
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath(); ctx.arc(160, 140, 17, 0, TAU); ctx.fill(); ctx.stroke();
  // плавники
  ctx.fillStyle = '#ff5252';
  ctx.beginPath(); ctx.moveTo(120, 178); ctx.lineTo(88, 236); ctx.lineTo(122, 216); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(200, 178); ctx.lineTo(232, 236); ctx.lineTo(198, 216); ctx.closePath(); ctx.fill(); ctx.stroke();
  // пламя
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath(); ctx.moveTo(140, 210); ctx.lineTo(160, 262); ctx.lineTo(180, 210); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff9f43';
  ctx.beginPath(); ctx.moveTo(148, 210); ctx.lineTo(160, 244); ctx.lineTo(172, 210); ctx.closePath(); ctx.fill();
}

function makePuzzleSource(idx) {
  const c = document.createElement('canvas');
  c.width = PUZZLE_SIZE;
  c.height = PUZZLE_SIZE;
  const ctx = c.getContext('2d');
  if (idx === 0) drawPuzzlePet(ctx);
  else drawPuzzleRocket(ctx);
  return c;
}

function renderPuzzle(body) {
  body.innerHTML = ''; // «Ещё картинку» перерисовывает без дублей
  const size = state.kidsAge === 'school' ? 3 : 2;
  const piece = PUZZLE_SIZE / size;
  const first = !puzzleState || puzzleState.size !== size;
  const imgIdx = first ? randInt(0, 1) : (puzzleState.imgIdx + 1) % 2;
  const src = makePuzzleSource(imgIdx);
  // перемешиваем, но гарантируем, что пазл не собран сразу
  const ids = Array.from({ length: size * size }, (_, i) => i);
  let order;
  do { order = shuffleArr(ids.slice()); } while (order.every((p, i) => p === i));
  puzzleState = { imgIdx, src, size, order, sel: -1, done: false, moves: 0 };

  const hint = document.createElement('div');
  hint.id = 'pzHint';
  hint.textContent = size === 3
    ? 'Пазл 3×3! Нажми на кусочек, потом на другой — они поменяются местами!'
    : 'Нажми на кусочек, потом на другой — они поменяются местами!';

  const grid = document.createElement('div');
  grid.id = 'pzGrid';
  grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
  const movesEl = document.createElement('div');
  movesEl.id = 'pzMoves';
  const feedback = document.createElement('div');
  feedback.id = 'pzFeedback';
  const updateMoves = () => {
    movesEl.textContent = size === 3 ? `Ходы: ${puzzleState.moves}` : '';
  };
  updateMoves();

  const cells = [];
  function paintCell(i) {
    const pc = puzzleState.order[i];
    const cctx = cells[i].firstChild.getContext('2d');
    cctx.clearRect(0, 0, piece, piece);
    cctx.drawImage(src, (pc % size) * piece, Math.floor(pc / size) * piece,
      piece, piece, 0, 0, piece, piece);
    cells[i].classList.toggle('sel', puzzleState.sel === i);
  }
  function repaintAll() { for (let i = 0; i < size * size; i++) paintCell(i); }

  for (let i = 0; i < size * size; i++) {
    const cell = document.createElement('button');
    cell.className = 'pz-cell';
    const cv = document.createElement('canvas');
    cv.width = piece;
    cv.height = piece;
    cell.appendChild(cv);
    cell.addEventListener('click', () => {
      if (puzzleState.done) return;
      AudioSys.click();
      if (puzzleState.sel === -1) {
        puzzleState.sel = i;
      } else if (puzzleState.sel === i) {
        puzzleState.sel = -1;
      } else {
        const a = puzzleState.sel;
        [puzzleState.order[a], puzzleState.order[i]] = [puzzleState.order[i], puzzleState.order[a]];
        puzzleState.sel = -1;
        puzzleState.moves++;
        updateMoves();
        repaintAll();
        if (puzzleState.order.every((p, j) => p === j)) winPuzzle(grid, feedback);
        return;
      }
      repaintAll();
    });
    cells.push(cell);
    grid.appendChild(cell);
  }
  repaintAll();
  body.append(hint, grid, movesEl, feedback);
  if (first) speak(size === 3 ? 'Собери пазл 3 на 3!' : 'Собери картинку!');
}

function winPuzzle(grid, feedback) {
  const size = puzzleState.size;
  puzzleState.done = true;
  grid.classList.add('solved');
  AudioSys.happy();
  AudioSys.coin();
  AudioSys.sparkle();
  confettiBurst(headWorldPos());
  happyHop();
  if (size === 3) {
    // школьникам: пазл сложнее — награда выше и считаем ходы
    toast(`🎉 Пазл 3×3 собран за ${puzzleState.moves} ходов! +10 🪙 · +12 ✨`);
    feedback.textContent = `🎉 Пазл 3×3 собран за ${puzzleState.moves} ходов! +10 🪙 · +12 ✨`;
    state.coins += 10;
    addXp(12);
  } else {
    toast('🎉 Пазл собран! +5 🪙 · +6 😊 · +8 ✨');
    feedback.textContent = 'Ура! Картинка собралась! 🎉';
    state.coins += 5;
    addStat('mood', 6);
    addXp(8);
  }
  speak('Ура! Пазл собран!');
  advanceDaily('kids_game'); // 📋 дело дня: сыграть в игру из раздела «Малышам»
  updateUI();
  feedback.classList.add('good');
  const again = kidsBtn('kids-btn az-next', '🖼 Ещё картинку!');
  again.addEventListener('click', () => { AudioSys.click(); renderPuzzle($('#kidsBody')); });
  feedback.after(again);
}

// ---------- Игра 2.5: 🎹 Пианино — свободная игра и «Повтори мелодию» ----------
// Семь coloured клавишей До–Си. В режиме «Свободная игра» клавиши звучат по клику,
// а питомец покачивается в такт. В режиме «Повтори мелодию» — игра Simon:
// малышам повторяем 3 ноты, школьникам 5 нот.
const PIANO_KEYS = [
  { note: 'До',   freq: 261.6, css: '#ff5252' },
  { note: 'Ре',   freq: 293.7, css: '#ff9f43' },
  { note: 'Ми',   freq: 329.6, css: '#f7b32b' },
  { note: 'Фа',   freq: 349.2, css: '#2ecc71' },
  { note: 'Соль', freq: 392.0, css: '#4fc3f7' },
  { note: 'Ля',   freq: 440.0, css: '#3b6ef5' },
  { note: 'Си',   freq: 493.9, css: '#a55eea' },
];
let pianoInput = null; // { seq, pos } — активная фаза повтора мелодии (null — не активна)

function playPianoKey(i, vol = 0.16) {
  AudioSys.tone({ freq: PIANO_KEYS[i].freq, dur: 0.32, type: 'triangle', vol });
  AudioSys.tone({ freq: PIANO_KEYS[i].freq * 2, dur: 0.22, type: 'sine', vol: vol * 0.25 });
}

function litPianoKey(keyEls, i, ms = 300) {
  const el = keyEls[i];
  if (!el) return;
  el.classList.add('lit');
  setTimeout(() => el.classList.remove('lit'), ms);
}

// питомец покачивается в такт — отвечает на каждую ноту
function petGroove() {
  if (!P || !P.inner || state.sleeping) return;
  tween(0.42, k => {
    P.inner.rotation.z = Math.sin(k * Math.PI * 3) * 0.1 * (1 - k * 0.55);
  }, t => t).then(() => { P.inner.rotation.z = 0; });
}

function renderPiano(body) {
  body.innerHTML = '';
  pianoSeqToken++; // отменяем возможное проигрывание старой мелодии
  pianoInput = null;
  const school = state.kidsAge === 'school';

  const btns = document.createElement('div');
  btns.id = 'pianoBtns';
  const freeBtn = kidsBtn('kids-btn sm active', '🎵 Свободная игра');
  const melBtn = kidsBtn('kids-btn sm ghost', '🎯 Повтори мелодию');
  btns.append(freeBtn, melBtn);

  const keysBox = document.createElement('div');
  keysBox.id = 'pianoKeys';
  const keyEls = PIANO_KEYS.map((k, i) => {
    const b = kidsBtn('pkey', k.note);
    b.style.background = k.css;
    b.addEventListener('click', () => onPianoPress(i));
    keysBox.appendChild(b);
    return b;
  });

  const feedback = document.createElement('div');
  feedback.id = 'pianoFeedback';
  feedback.textContent = 'Жми на клавиши — ' + state.name + ' танцует в такт! 🎶';

  function onPianoPress(i) {
    playPianoKey(i);
    litPianoKey(keyEls, i, 260);
    petGroove();
    if (!pianoInput) return; // свободная игра — просто звучит
    if (i === pianoInput.seq[pianoInput.pos]) {
      pianoInput.pos++;
      if (pianoInput.pos >= pianoInput.seq.length) winPiano(feedback);
    } else {
      pianoInput = null;
      AudioSys.err();
      feedback.textContent = '❌ Ой, не та нота! Нажми «🎯 Повтори мелодию» ещё раз.';
      feedback.classList.remove('good');
      speak('Ой! Не та нота. Попробуй ещё раз!');
    }
  }

  freeBtn.addEventListener('click', () => {
    AudioSys.pop();
    pianoSeqToken++;
    pianoInput = null;
    freeBtn.classList.add('active');
    melBtn.classList.remove('active');
    feedback.textContent = 'Свободная игра! Нажимай любые клавиши — ' + state.name + ' танцует! 🎵';
    feedback.classList.remove('good');
    speak('Свободная игра! Играй на пианино!');
  });

  melBtn.addEventListener('click', async () => {
    AudioSys.click();
    const token = ++pianoSeqToken;
    pianoInput = null;
    freeBtn.classList.remove('active');
    melBtn.classList.add('active');
    feedback.classList.remove('good');
    const len = school ? 5 : 3;
    const seq = [];
    for (let i = 0; i < len; i++) {
      let n;
      do { n = randInt(0, PIANO_KEYS.length - 1); } while (i > 0 && n === seq[i - 1]);
      seq.push(n);
    }
    feedback.textContent = '👂 Слушай мелодию…';
    speak('Слушай мелодию!');
    await wait(0.7);
    for (const n of seq) {
      if (token !== pianoSeqToken) return; // вкладку сменили — отменяем показ
      playPianoKey(n, 0.2);
      litPianoKey(keyEls, n, 380);
      await wait(0.58);
    }
    if (token !== pianoSeqToken) return;
    pianoInput = { seq, pos: 0 };
    feedback.textContent = `Повтори! ${len === 3 ? '3 ноты' : '5 нот'}: нажимай клавиши по порядку 🎹`;
    speak('Повтори мелодию!');
  });

  body.append(btns, keysBox, feedback);
}

function winPiano(feedback) {
  const school = state.kidsAge === 'school';
  pianoInput = null;
  const coins = school ? 7 : 4;
  toast(`🎹 Мелодия повторена! +${coins} 🪙 · +6 😊 · +8 ✨`);
  feedback.textContent = `🎉 Точно в точку! +${coins} 🪙 · +6 😊 · +8 ✨`;
  feedback.classList.add('good');
  speak('Ура! Мелодия повторена!');
  state.coins += coins;
  addStat('mood', 6);
  addXp(8);
  advanceDaily('kids_game'); // 📋 дело дня: сыграть в игру из раздела «Малышам»
  updateUI();
  AudioSys.happy();
  AudioSys.coin();
  AudioSys.sparkle();
  confettiBurst(headWorldPos());
  happyHop();
}

// ---------- Игра 2.6: 🃏 Мемори — найди пары ----------
// Малышам: 3×2 (3 пары зверят и фруктиков). Школьникам: 4×4 (8 пар) с подсчётом ходов.
const MM_BABY_EMOJI = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🍎', '🍌', '🍓', '🍇', '🍉', '🥕'];
const MM_SCHOOL_EMOJI = ['🚀', '🌟', '🎈', '🎁', '⚽', '🎸', '🚗', '✈️', '🤖', '👑', '🍩', '🌵', '🎨', '⏰', '🔑', '📚', '🧸', '🍕', '🌈', '🦋'];

function renderMemory(body) {
  body.innerHTML = '';
  const school = state.kidsAge === 'school';
  const pairs = school ? 8 : 3;
  const pool = shuffleArr((school ? MM_SCHOOL_EMOJI : MM_BABY_EMOJI).slice()).slice(0, pairs);
  const deck = shuffleArr([...pool, ...pool]);

  const info = document.createElement('div');
  info.id = 'mmInfo';
  const updateInfo = moves => {
    info.textContent = school ? `Найди все 8 пар! Ходы: ${moves}` : 'Найди 3 пары!';
  };
  updateInfo(0);

  const grid = document.createElement('div');
  grid.id = 'mmGrid';
  grid.className = school ? 'g4' : 'g3';

  const feedback = document.createElement('div');
  feedback.id = 'mmFeedback';
  feedback.textContent = 'Нажимай на карточки и ищи одинаковые!';

  let first = null, lock = false, moves = 0, found = 0;

  for (const emoji of deck) {
    const card = document.createElement('button');
    card.className = 'mm-card';
    card.dataset.e = emoji;
    card.innerHTML = `<span class="mm-inner"><span class="mm-face mm-back">❓</span><span class="mm-face mm-front">${emoji}</span></span>`;
    card.addEventListener('click', () => {
      if (lock || card.classList.contains('flip')) return;
      AudioSys.click();
      card.classList.add('flip');
      if (!first) { first = card; return; }
      moves++;
      updateInfo(moves);
      const a = first, b = card;
      first = null;
      if (a.dataset.e === b.dataset.e) {
        a.classList.add('done');
        b.classList.add('done');
        found++;
        AudioSys.pop();
        if (found === pairs) { winMemory(school, feedback); return; }
        feedback.textContent = school
          ? `Есть пара! Осталось пар: ${pairs - found}. Ходы: ${moves}`
          : 'Есть пара! 🎉';
        feedback.classList.remove('good');
      } else {
        lock = true;
        feedback.textContent = 'Эти карточки не совпали. Запоминай, где что!';
        feedback.classList.remove('good');
        setTimeout(() => {
          if (!a.isConnected || !b.isConnected) return; // вкладку уже перерисовали
          a.classList.remove('flip');
          b.classList.remove('flip');
          lock = false;
        }, 750);
      }
    });
    grid.appendChild(card);
  }

  body.append(info, grid, feedback);
}

function winMemory(school, feedback) {
  AudioSys.happy();
  AudioSys.coin();
  AudioSys.sparkle();
  confettiBurst(headWorldPos());
  happyHop();
  if (school) {
    toast('🃏 Все пары найдены! +9 🪙 · +8 🧠 · +12 ✨');
    feedback.textContent = '🎉 Потрясающая память! Все пары найдены! +9 🪙 · +8 🧠 · +12 ✨';
    state.coins += 9;
    addStat('intellect', 8);
    addXp(12);
  } else {
    toast('🃏 Все пары найдены! +4 🪙 · +5 😊');
    feedback.textContent = '🎉 Ура! Все пары найдены! +4 🪙 · +5 😊';
    state.coins += 4;
    addStat('mood', 5);
  }
  advanceDaily('kids_game'); // 📋 дело дня: сыграть в игру из раздела «Малышам»
  updateUI();
  feedback.classList.add('good');
  speak('Ура! Все пары найдены!');
  const again = kidsBtn('kids-btn az-next', '🃏 Ещё раз!');
  again.addEventListener('click', () => { AudioSys.click(); renderMemory($('#kidsBody')); });
  feedback.after(again);
}

// ---------- Игра 1.5: ✍️ Анаграммы «Собери слово» (школьный режим Азбуки) ----------
const ANAGRAM_WORDS = [
  { emoji: '🪐', word: 'ПЛАНЕТА' },
  { emoji: '🔭', word: 'ТЕЛЕСКОП' },
  { emoji: '🐬', word: 'ДЕЛЬФИН' },
  { emoji: '🌋', word: 'ВУЛКАН' },
  { emoji: '🧭', word: 'КОМПАС' },
  { emoji: '🏰', word: 'КРЕПОСТЬ' },
  { emoji: '🦋', word: 'БАБОЧКА' },
  { emoji: '🦔', word: 'КОЛЮЧКА' },
];

function renderAnagram(body) {
  body.innerHTML = '';
  const target = pick(ANAGRAM_WORDS);
  const letters = target.word.split('');
  let built = [];

  const hint = document.createElement('div');
  hint.id = 'anHint';
  hint.textContent = target.emoji;
  hint.title = 'Подсказка';

  const wordRow = document.createElement('div');
  wordRow.id = 'anWord';

  const lettersBox = document.createElement('div');
  lettersBox.id = 'anLetters';

  const feedback = document.createElement('div');
  feedback.id = 'anFeedback';
  feedback.textContent = 'Собери слово из букв! Нажимай по порядку. ✍️';

  function renderWord() {
    wordRow.innerHTML = '';
    for (let i = 0; i < letters.length; i++) {
      const s = document.createElement('span');
      s.className = 'an-slot' + (i < built.length ? ' fill' : '');
      s.textContent = i < built.length ? built[i] : '·';
      wordRow.appendChild(s);
    }
  }

  // перемешиваем буквы, но не даём получиться исходному слову сразу
  let order;
  do { order = shuffleArr(letters.map((ch, i) => ({ ch, i }))); }
  while (order.map(o => o.ch).join('') === target.word);

  const tileEls = [];
  for (const { ch } of order) {
    const b = kidsBtn('an-letter', ch);
    b.addEventListener('click', () => {
      if (b.classList.contains('used')) return;
      if (ch === letters[built.length]) {
        b.classList.add('used');
        built.push(ch);
        AudioSys.pop();
        renderWord();
        if (built.length === letters.length) winAnagram(target, feedback);
      } else {
        AudioSys.err();
        feedback.textContent = 'Не та буква! Посмотри на картинку-подсказку. 🔍';
        feedback.classList.remove('good');
        b.classList.add('bad');
        setTimeout(() => b.classList.remove('bad'), 400);
      }
    });
    tileEls.push(b);
    lettersBox.appendChild(b);
  }

  const row = document.createElement('div');
  row.className = 'kids-row';
  const reset = kidsBtn('kids-btn ghost sm', '🔄 Сброс');
  reset.addEventListener('click', () => {
    AudioSys.click();
    built = [];
    tileEls.forEach(t => t.classList.remove('used'));
    feedback.textContent = 'Собери слово заново!';
    feedback.classList.remove('good');
    renderWord();
  });
  row.appendChild(reset);

  body.append(hint, wordRow, lettersBox, row, feedback);
  renderWord();
  speak('Собери слово из перемешанных букв!');
}

function winAnagram(target, feedback) {
  toast(`✍️ «${target.word}» — верно! +6 🪙 · +6 🧠 · +10 ✨`);
  feedback.textContent = `🎉 Верно! ${target.emoji} ${target.word}! +6 🪙 · +6 🧠 · +10 ✨`;
  feedback.classList.add('good');
  speak(`Верно! ${target.word}!`);
  state.coins += 6;
  addStat('intellect', 6);
  addXp(10);
  updateUI();
  AudioSys.happy();
  AudioSys.coin();
  AudioSys.sparkle();
  confettiBurst(headWorldPos());
  happyHop();
  const next = kidsBtn('kids-btn az-next', '✍️ Ещё слово!');
  next.addEventListener('click', () => { AudioSys.click(); renderAnagram($('#kidsBody')); });
  feedback.after(next);
}

// ---------- Игра 2.7: 🎨 Раскраска по примерам (школьный режим Раскраски) ----------
// На каждой баночке — число-ответ, в каждой зоне рисунка — математический пример.
// Закрашивать зону можно только баночкой с правильным числом.
const MATH_JAR_ANSWERS = [6, 8, 12, 15, 18, 20, 24, 30]; // 8 ответов = 8 баночек KIDS_PAINTS

function mathProblemFor(answer) {
  const kind = randInt(0, 3);
  if (kind === 0) { // умножение
    const opts = [];
    for (let a = 2; a <= 6; a++) {
      if (answer % a === 0 && answer / a >= 2 && answer / a <= 10) opts.push([a, answer / a]);
    }
    if (opts.length) { const [a, b] = pick(opts); return `${a} × ${b}`; }
  } else if (kind === 1) { // сложение
    const a = randInt(1, answer - 1);
    return `${a} + ${answer - a}`;
  } else if (kind === 2) { // вычитание
    const extra = randInt(2, 18);
    return `${answer + extra} − ${extra}`;
  } else { // деление
    const b = randInt(2, 5);
    return `${answer * b} ÷ ${b}`;
  }
  const a = randInt(1, answer - 1);
  return `${a} + ${answer - a}`; // запасной вариант, если умножение не подходит
}

// Шаблоны для школьной раскраски: зоны покрупнее, у каждой — якорь подписи примера
const MATH_TEMPLATES = [
  {
    name: '🚀 Ракета',
    regions: () => [
      { id: 'bg', label: [36, 26], fs: 13, path: rectPath(0, 0, 320, 220) },
      { id: 'planet', label: [56, 182], fs: 11, path: circlePath(56, 182, 30) },
      { id: 'flame', label: [160, 178], fs: 10, path: triPath([130, 148, 160, 214, 190, 148]) },
      { id: 'body', label: [160, 124], fs: 12, path: multiPath(p => { p.moveTo(160, 26); p.quadraticCurveTo(204, 78, 196, 150); p.lineTo(124, 150); p.quadraticCurveTo(116, 78, 160, 26); p.closePath(); }) },
      { id: 'finL', label: [108, 148], fs: 10, path: triPath([128, 100, 64, 200, 130, 156]) },
      { id: 'finR', label: [212, 148], fs: 10, path: triPath([192, 100, 256, 200, 190, 156]) },
      { id: 'window', label: [160, 90], fs: 10, path: circlePath(160, 90, 23) },
    ],
    decor(ctx) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      for (const [sx, sy] of [[280, 40], [300, 92], [262, 132], [40, 70], [70, 40], [300, 160]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, TAU); ctx.fill();
      }
    },
  },
  {
    name: '🏠 Домик',
    regions: () => [
      { id: 'bg', label: [36, 26], fs: 13, path: rectPath(0, 0, 320, 220) },
      { id: 'sun', label: [272, 42], fs: 11, path: circlePath(272, 42, 26) },
      { id: 'grass', label: [58, 198], fs: 12, path: rectPath(0, 172, 320, 48) },
      { id: 'walls', label: [160, 105], fs: 11, path: rectPath(88, 96, 144, 84) },
      { id: 'roof', label: [160, 74], fs: 12, path: triPath([72, 96, 248, 96, 160, 28]) },
      { id: 'window', label: [126, 132], fs: 11, path: rectPath(102, 114, 48, 36) },
      { id: 'door', label: [188, 150], fs: 10, path: rectPath(168, 120, 40, 60) },
    ],
    decor(ctx) {
      ctx.strokeStyle = '#ffb300';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        ctx.beginPath();
        ctx.moveTo(272 + Math.cos(a) * 30, 42 + Math.sin(a) * 30);
        ctx.lineTo(272 + Math.cos(a) * 37, 42 + Math.sin(a) * 37);
        ctx.stroke();
      }
    },
  },
  {
    name: '🐠 Рыбка',
    regions: () => [
      { id: 'bg', label: [36, 26], fs: 13, path: rectPath(0, 0, 320, 220) },
      { id: 'sand', label: [60, 200], fs: 12, path: rectPath(0, 182, 320, 38) },
      { id: 'tail', label: [88, 110], fs: 10, path: triPath([62, 62, 120, 110, 62, 158]) },
      { id: 'body', label: [180, 110], fs: 13, path: ellipsePath(180, 110, 76, 48) },
      { id: 'fin', label: [182, 56], fs: 10, path: triPath([146, 70, 184, 32, 216, 72]) },
      { id: 'bubble', label: [280, 56], fs: 10, path: circlePath(280, 56, 24) },
    ],
    decor(ctx) {
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(224, 96, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(244, 122, 10, -0.35 * Math.PI, 0.3 * Math.PI); ctx.stroke();
      ctx.strokeStyle = 'rgba(30, 60, 120, 0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(298, 96, 7, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(264, 102, 5, 0, TAU); ctx.stroke();
    },
  },
];

let mathColorState = null; // { tplIdx, paint, assign, assignTpl, colored, wrong }

function renderColoringMath(body) {
  body.innerHTML = '';
  if (!mathColorState) mathColorState = { tplIdx: 0, paint: 0, assign: null, assignTpl: -1, colored: {}, wrong: null };
  const tpl = MATH_TEMPLATES[mathColorState.tplIdx];
  const regions = tpl.regions();
  // новая картинка — новая раздача примеров: каждой зоне достаётся ответ из баночек
  if (!mathColorState.assign || mathColorState.assignTpl !== mathColorState.tplIdx) {
    const answers = shuffleArr(MATH_JAR_ANSWERS.slice());
    const assign = {};
    regions.forEach((r, i) => {
      const answer = answers[i % answers.length];
      assign[r.id] = { answer, text: mathProblemFor(answer) };
    });
    mathColorState.assign = assign;
    mathColorState.assignTpl = mathColorState.tplIdx;
    mathColorState.colored = {};
  }

  const tplRow = document.createElement('div');
  tplRow.className = 'kids-tplrow';
  MATH_TEMPLATES.forEach((t, i) => {
    const b = kidsBtn('kids-btn sm' + (i === mathColorState.tplIdx ? ' active' : ''), t.name);
    b.addEventListener('click', () => {
      AudioSys.click();
      mathColorState.tplIdx = i;
      renderColoringMath(body);
    });
    tplRow.appendChild(b);
  });

  const canvas = document.createElement('canvas');
  canvas.id = 'colorCanvas';
  canvas.width = 320;
  canvas.height = 220;
  const wrap = document.createElement('div');
  wrap.className = 'color-canvas-wrap';
  wrap.appendChild(canvas);

  const paintRow = document.createElement('div');
  paintRow.id = 'paintRow';
  KIDS_PAINTS.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'paint' + (i === mathColorState.paint ? ' sel' : '');
    b.style.background = p.css;
    b.title = `${p.name} — ответ ${MATH_JAR_ANSWERS[i]}`;
    b.innerHTML = `<i>${MATH_JAR_ANSWERS[i]}</i>`;
    b.addEventListener('click', () => {
      mathColorState.paint = i;
      AudioSys.pop();
      paintRow.querySelectorAll('.paint').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel');
    });
    paintRow.appendChild(b);
  });

  const row = document.createElement('div');
  row.className = 'kids-row';
  const reset = kidsBtn('kids-btn ghost', '🧽 Заново');
  row.appendChild(reset);

  const feedback = document.createElement('div');
  feedback.id = 'colorFeedback';
  feedback.textContent = 'Реши пример в зоне и закрась её баночкой с таким числом! 🔢';

  const ctx = canvas.getContext('2d');
  function draw() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 320, 220);
    for (const r of regions) {
      ctx.fillStyle = mathColorState.colored[r.id] || '#ffffff';
      ctx.fill(r.path);
      if (mathColorState.wrong === r.id) {
        ctx.fillStyle = 'rgba(231, 76, 60, 0.35)';
        ctx.fill(r.path);
      }
    }
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    for (const r of regions) ctx.stroke(r.path);
    tpl.decor(ctx);
    // подписи: нерешённые зоны — пример, решённые — ответ зелёным
    for (const r of regions) {
      const a = mathColorState.assign[r.id];
      if (!a || !r.label) continue;
      const solved = !!mathColorState.colored[r.id];
      ctx.font = `bold ${r.fs || 13}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillStyle = solved ? '#1e7d43' : '#222';
      const txt = solved ? String(a.answer) : a.text;
      ctx.strokeText(txt, r.label[0], r.label[1]);
      ctx.fillText(txt, r.label[0], r.label[1]);
    }
  }
  draw();

  canvas.addEventListener('click', e => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    for (let i = regions.length - 1; i >= 0; i--) {
      const r = regions[i];
      if (!ctx.isPointInPath(r.path, x, y)) continue;
      if (mathColorState.colored[r.id]) { AudioSys.pop(); return; }
      const a = mathColorState.assign[r.id];
      if (MATH_JAR_ANSWERS[mathColorState.paint] === a.answer) {
        mathColorState.colored[r.id] = KIDS_PAINTS[mathColorState.paint].css;
        AudioSys.pop();
        draw();
        const left = regions.filter(rr => !mathColorState.colored[rr.id]).length;
        if (left === 0) winColoringMath(feedback);
        else {
          feedback.textContent = `Правильно! Осталось зон: ${left} 🖌️`;
          feedback.classList.remove('good');
        }
      } else {
        AudioSys.err();
        feedback.textContent = 'Не та баночка! Посчитай пример ещё раз и выбери число-ответ. 🔢';
        feedback.classList.remove('good');
        mathColorState.wrong = r.id;
        draw();
        setTimeout(() => { mathColorState.wrong = null; draw(); }, 380);
      }
      return;
    }
  });

  reset.addEventListener('click', () => {
    AudioSys.click();
    mathColorState.colored = {};
    feedback.textContent = 'Начинаем заново! Реши пример и выбери баночку с ответом. 🔢';
    feedback.classList.remove('good');
    draw();
  });

  body.append(tplRow, wrap, paintRow, row, feedback);
}

function winColoringMath(feedback) {
  toast('🎨 Все примеры решены! +8 🪙 · +10 ✨');
  feedback.textContent = '🎉 Все зоны закрашены правильно! +8 🪙 · +10 ✨';
  feedback.classList.add('good');
  speak('Ура! Все примеры решены! Рисунок готов!');
  state.coins += 8;
  addXp(10);
  updateUI();
  AudioSys.happy();
  AudioSys.coin();
  AudioSys.sparkle();
  confettiBurst(headWorldPos());
  happyHop();
  const again = kidsBtn('kids-btn az-next', '🎨 Ещё рисунок!');
  again.addEventListener('click', () => {
    AudioSys.click();
    mathColorState.assign = null; // новый рисунок — новая раздача примеров
    mathColorState.colored = {};
    renderColoringMath($('#kidsBody'));
  });
  feedback.after(again);
}

// ---------- Игра 4: 🧱 Башенка из кубиков (3D, на ковре в комнате) ----------
// Четыре крупных ярких кубика лежат на ковре перед Пуфиком. По подсказке (текст +
// цветной кружочек + озвучка) ребёнок кликает по нужному кубику: правильный летит
// по дуге и встаёт в башенку, неправильный покачивается, а Пуфик ласково подсказывает.
const BLOCK_SIZE = 0.55;
const BLOCK_DEFS = [
  { key: 'red',    css: '#ff5b5b', name: 'красный', x: -1.35, z: 1.6 },
  { key: 'yellow', css: '#ffd43b', name: 'жёлтый',  x: -0.45, z: 1.8 },
  { key: 'green',  css: '#58d68d', name: 'зелёный', x:  0.45, z: 1.8 },
  { key: 'blue',   css: '#54a9ff', name: 'синий',   x:  1.35, z: 1.6 },
];
let blocksGroup = null;                                   // группа кубиков в сцене
let blocksState = null; // { active, done, flying, wobbling, level, order } — состояние игры

// процедурная текстура грани: яркий цвет, светлая оправа и цифра по центру
function makeBlockTexture(css, num) {
  const t = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, s - 16, s - 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), s / 2, s / 2 + 4);
  });
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function buildBlockMesh(def, num) {
  const mat = new THREE.MeshStandardMaterial({ map: makeBlockTexture(def.css, num), roughness: 0.45 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE), mat);
  m.castShadow = true;
  m.userData.blockKey = def.key;
  return m;
}

// подсказка внизу экрана: цветной кружок + текст; озвучиваем, если это новый кубик
function blocksHint(wrongDef) {
  if (!blocksState) return;
  const def = BLOCK_DEFS[blocksState.order[blocksState.level]];
  const el = $('#gameInfo');
  const text = wrongDef
    ? `Это ${wrongDef.name}, а нам нужен ${def.name.toUpperCase()}!`
    : `Нажми на ${def.name.toUpperCase()} кубик!`;
  el.innerHTML = `<span class="gdot" style="background:${def.css}"></span>${text}`;
  el.classList.remove('hidden');
  if (wrongDef) speak(`Это ${wrongDef.name}, а нам нужен ${def.name}! Попробуй ещё раз!`);
  else speak(`Нажми на ${def.name} кубик!`);
}

async function startBlocksGame() {
  if (busy || state.sleeping) { toast('Подожди, ' + state.name + ' сейчас занят!'); return; }
  busy = true;
  // если Пуфик гуляет — сначала возвращаемся домой (как в autoSleep)
  if (currentLocation !== 'room') {
    await fadeSwap(() => {
      setLocation('room');
      P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
      P.group.rotation.set(0, 0, 0);
      P.targetYaw = 0;
      ball.position.set(BALL_HOME.x, BALL_HOME.y, BALL_HOME.z);
    });
    if (doorPivot) doorPivot.rotation.y = 0; // закрываем дверь за собой
  }
  // подводим Пуфика к центру ковра и разворачиваем лицом к кубикам
  await walkTo(new THREE.Vector3(0, 0, 0.8), { speed: 2.2, hopH: 0.15 });
  P.targetYaw = 0;
  // раскладываем 4 крупных ярких кубика перед ним
  blocksGroup = new THREE.Group();
  roomGroup.add(blocksGroup);
  BLOCK_DEFS.forEach((def, i) => {
    const m = buildBlockMesh(def, i + 1);
    m.position.set(def.x, BLOCK_SIZE / 2, def.z);
    m.rotation.y = rand(-0.35, 0.35); // чуть небрежно — как будто только что достали из коробки
    blocksGroup.add(m);
  });
  blocksState = { active: true, done: false, flying: false, wobbling: false, level: 0, order: shuffleArr([0, 1, 2, 3]) };
  $('#gameInfo').classList.add('big');
  blocksHint(false);
  AudioSys.pop();
  toast('🧱 Помоги ' + state.name + ' собрать башенку!');
}

// клик по кубику: правильный — в башенку, неправильный — покачивание + подсказка
function onBlockClick(mesh) {
  if (!blocksState || blocksState.done || blocksState.flying) return;
  const def = BLOCK_DEFS.find(d => d.key === mesh.userData.blockKey);
  if (!def) return;
  const targetDef = BLOCK_DEFS[blocksState.order[blocksState.level]];
  if (def.key === targetDef.key) flyBlockToTower(mesh);
  else wobbleBlock(mesh, def);
}

// правильный кубик: летит по дуге в центр ковра и встаёт ровно этажом выше
async function flyBlockToTower(mesh) {
  blocksState.flying = true;
  const level = blocksState.level;
  const from = mesh.position.clone();
  const startYaw = mesh.rotation.y;
  const to = new THREE.Vector3(0, BLOCK_SIZE / 2 + level * BLOCK_SIZE, 1.2);
  AudioSys.boing();
  await tween(0.6, k => {
    mesh.position.x = lerp(from.x, to.x, k);
    mesh.position.z = lerp(from.z, to.z, k);
    mesh.position.y = lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * 0.9; // дуга
    mesh.rotation.y = lerp(startYaw, 0, k);   // к концу стоит ровно
    mesh.rotation.x = Math.sin(k * Math.PI) * 0.35;
  }, t => t);
  mesh.position.copy(to);
  mesh.rotation.set(0, 0, 0);
  sparkleBurst(to.clone().add(new THREE.Vector3(0, 0.35, 0)), 8);
  happyHop(); // Пуфик радостно подпрыгивает
  blocksState.level++;
  blocksState.flying = false;
  if (blocksState.level >= BLOCK_DEFS.length) finishBlocksGame();
  else blocksHint(false);
}

// неправильный кубик: слегка покачивается, Пуфик ласково подсказывает голосом
function wobbleBlock(mesh, def) {
  if (blocksState.wobbling) return;
  blocksState.wobbling = true;
  AudioSys.pop();
  earTwitch();
  blocksHint(def);
  tween(0.55, k => {
    mesh.rotation.z = Math.sin(k * Math.PI * 4) * 0.22 * (1 - k);
  }, t => t).then(() => {
    mesh.rotation.z = 0;
    blocksState.wobbling = false;
  });
}

// Пуфик хлопает в ладоши: лапки поднимаются и сходятся-разошлись
function blocksClap() {
  tween(1.1, k => {
    const up = Math.min(1, k * 2.2);                              // быстро поднимаем лапки
    const clap = (0.5 + 0.5 * Math.cos(k * Math.PI * 8)) * 0.34 * up; // ладошки сходятся
    P.armL.position.y = P.armR.position.y = 1.05 + up * 0.55;
    P.armL.position.x = -0.78 + clap;
    P.armR.position.x = 0.78 - clap;
  }, t => t).then(() => {
    P.armL.position.set(-0.78, 1.05, 0.1);
    P.armR.position.set(0.78, 1.05, 0.1);
  });
}

// башенка собрана: конфетти, награда, хлопки — и кубики аккуратно исчезают
async function finishBlocksGame() {
  blocksState.done = true;
  const el = $('#gameInfo');
  el.innerHTML = '<span class="gdot" style="background:linear-gradient(135deg,#ff5b5b,#ffd43b,#58d68d,#54a9ff)"></span>Башенка построена! 🎉';
  speak('Ура! Башенка построена!');
  toast('🧱 Башенка построена! +6 🪙 · +10 😊 · +10 ✨');
  state.coins += 6;
  addStat('mood', 10);
  addXp(10);
  advanceDaily('kids_game'); // 📋 дело дня: сыграть в игру из раздела «Малышам»
  updateUI();
  AudioSys.happy();
  AudioSys.coin();
  heartBurst(headWorldPos(), 6);
  confettiBurst(headWorldPos());
  blocksClap();
  await wait(1.4);
  await removeBlocksGroup(); // кубики убираем со сцены
  el.classList.add('hidden');
  el.classList.remove('big');
  blocksGroup = null;
  blocksState = null;
  saveGame();
  busy = false;
}

// аккуратное удаление кубиков: один за другим подкручиваются и уменьшаются
async function removeBlocksGroup() {
  const cubes = blocksGroup.children.slice();
  await Promise.all(cubes.map((m, i) => tween(0.35, k => {
    m.scale.setScalar(Math.max(0.001, 1 - k));
    m.rotation.y = k * Math.PI;
  }, t => t, i * 0.08)));
  roomGroup.remove(blocksGroup);
  blocksGroup.traverse(o => {
    if (o.isMesh) {
      o.geometry.dispose();
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

// ---------- Привязка интерфейса ----------
function bindUI() {
  document.querySelectorAll('.abtn').forEach(btn => {
    btn.addEventListener('click', () => handleAction(btn.dataset.action));
  });
  document.querySelectorAll('.food-card').forEach(card => {
    card.addEventListener('click', () => eatFood(card.dataset.food));
  });
  // вкладки окна «Кормить»: «🍽️ Быстрый перекус» / «🍳 Готовить»
  document.querySelectorAll('#foodTabs .food-tab').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      if (foodTab === b.dataset.ftab) return;
      foodTab = b.dataset.ftab;
      syncFoodMenu();
    });
  });
  document.querySelectorAll('.play-card').forEach(card => {
    card.addEventListener('click', () => {
      const game = card.dataset.play;
      closeMenus();
      if (game === 'ball') actionPlayBall();
      else if (game === 'mouse') actionHuntMouse();
      else if (game === 'bird') actionHuntBird();
      else if (game === 'butterflies') actionCatchButterflies();
      else if (game === 'bubbles') actionSoapBubbles();
      else if (game === 'hideseek') actionHideAndSeek();
    });
  });
  // вкладки детского режима «Малышам» / «Школьникам»
  document.querySelectorAll('.kids-tab').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      // «🧱 Кубики» — 3D-игра прямо на ковре: закрываем окно и запускаем сцену
      if (b.dataset.kid === 'blocks') { closeMenus(); startBlocksGame(); return; }
      renderKidsTab(b.dataset.kid);
    });
  });
  // переключатель возраста: «🧸 Малышам» / «🎒 Школьникам»
  document.querySelectorAll('.kids-age').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      if (state.kidsAge === b.dataset.age) return;
      state.kidsAge = b.dataset.age;
      syncKidsAgeUI();
      renderKidsTab(kidsTab);
      saveGame();
      toast(state.kidsAge === 'school' ? '🎒 Режим школьника: задания посложнее!' : '🧸 Режим малыша: всё самое простое!');
    });
  });
  // вкладка окна «Обучение»: «🔢 Задачки и трюки» / «📖 Сказки и рассказы» / «🌍 Кругозор»
  document.querySelectorAll('#learnTabs .learn-tab').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      if (learnTab === b.dataset.learn) return;
      learnTab = b.dataset.learn;
      syncLearnMenu();
    });
  });
  // «🌍 Кругозор»: кнопки категорий викторин
  document.querySelectorAll('#geoCats .geo-cat').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      selectGeoCategory(b.dataset.geo);
    });
  });
  // «🇬🇧 Английский»: переключатель режимов «Слова и картинки» / «Перевод и Собери слово»
  document.querySelectorAll('#engModes .eng-mode').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      if (engMode === b.dataset.eng) return;
      engMode = b.dataset.eng;
      toast(engMode === 'baby'
        ? '🧸 Слова и картинки: учим простые английские слова!'
        : '🎒 Перевод и Собери слово: задания посложнее!');
      renderEnglish();
    });
  });
  // «🏛️ История»: переключатель режимов «📖 Уроки по эпохам» / «🎯 Викторина»
  document.querySelectorAll('#histModes .hist-mode').forEach(b => {
    b.addEventListener('click', () => {
      AudioSys.click();
      if (histMode === b.dataset.hist) return;
      histMode = b.dataset.hist;
      stopHistAudio();
      toast(histMode === 'lessons'
        ? '📖 Уроки по эпохам: читай конспекты и изучай историю!'
        : '🎯 Викторина: проверяй свои знания по истории России!');
      renderHistory();
    });
  });
  // «🏛️ История»: кнопки экрана изучения урока
  $('#histBack').addEventListener('click', () => { AudioSys.click(); closeHistView(); });
  $('#histSpeak').addEventListener('click', () => { AudioSys.click(); toggleHistAudio(); });
  $('#histDone').addEventListener('click', () => { AudioSys.click(); finishHistLesson(); });
  // В Windows эмодзи-флаги не отображаются — в кнопке «Россия» рисуем SVG-флаг
  (function () {
    const ruBtn = document.querySelector('#geoCats .geo-cat[data-geo="russia"]');
    if (ruBtn && window.renderFlagSVG) ruBtn.innerHTML = window.renderFlagSVG('🇷🇺', 'sm') + ' Россия';
  })();
  // читалка: кнопки экрана чтения книги
  $('#storyBack').addEventListener('click', () => { AudioSys.click(); closeStoryView(); });
  $('#storyFontMinus').addEventListener('click', () => {
    AudioSys.click();
    storyFontSize = clamp(storyFontSize - 2, 13, 27);
    applyStoryFontSize();
  });
  $('#storyFontPlus').addEventListener('click', () => {
    AudioSys.click();
    storyFontSize = clamp(storyFontSize + 2, 13, 27);
    applyStoryFontSize();
  });
  $('#storySpeak').addEventListener('click', toggleStoryAudio);
  $('#storyDone').addEventListener('click', finishStory);
  $('#backdrop').addEventListener('click', closeMenus);
  document.querySelectorAll('.pclose').forEach(b => b.addEventListener('click', closeMenus));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

  $('#btnSound').addEventListener('click', () => {
    state.sound = !state.sound;
    AudioSys.enabled = state.sound;
    $('#btnSound').textContent = state.sound ? '🔊' : '🔇';
    if (state.sound) AudioSys.click();
    saveGame();
  });

  $('#btnSave').addEventListener('click', () => {
    saveGame();
    AudioSys.click();
    toast('💾 Прогресс сохранён!');
  });

  $('#btnAch').addEventListener('click', openAchMenu);
  $('#btnDaily').addEventListener('click', openDailyMenu);
  $('#dailyBonusBtn').addEventListener('click', claimDailyBonus);
  $('#btnHelp').addEventListener('click', openHelpMenu);
  document.querySelectorAll('.help-tab').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.help-tab').forEach(x => x.classList.toggle('active', x === b));
    document.querySelectorAll('.help-pane').forEach(p => p.classList.toggle('hidden', p.dataset.helpPane !== b.dataset.help));
    AudioSys.click();
  }));

  // ---- 💖 Поддержка проекта (с родительской проверкой) ----
  $('#btnDonateOpen').addEventListener('click', async () => {
    if (!await donateParentalGate()) return;
    window.open(DONATE_URL, '_blank', 'noopener');
    toast('💖 Спасибо за поддержку развития игры!');
  });
  $('#btnDonateCopy').addEventListener('click', async () => {
    if (!await donateParentalGate()) return;
    try {
      await navigator.clipboard.writeText(DONATE_URL);
    } catch (e) {
      // запасной вариант для WebView без Clipboard API: скрытый textarea + execCommand
      const ta = document.createElement('textarea');
      ta.value = DONATE_URL;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* тишина */ }
      document.body.removeChild(ta);
    }
    toast('📋 Ссылка на сбор скопирована! Спасибо за поддержку 💖');
  });

  // ---- 💾 Перенос и резервная копия прогресса (экспорт/импорт файла сохранения) ----
  $('#btnExportSave').addEventListener('click', () => {
    saveGame(); // сначала актуализируем сохранение, потом выгружаем
    const raw = localStorage.getItem(SAVE_KEY);
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pufik_save.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    AudioSys.click();
    toast('📤 Файл сохранения pufik_save.json скачан!');
  });

  $('#btnImportSave').addEventListener('click', () => {
    AudioSys.click();
    $('#importFileInput').click(); // открываем системный выбор файла
  });

  $('#importFileInput').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = ''; // можно выбрать тот же файл ещё раз
    if (!file) return;
    try {
      const rawText = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = () => rej(fr.error);
        fr.readAsText(file);
      });
      const data = JSON.parse(rawText);
      // валидация: это сохранение этой игры (есть stats и name)
      if (!data || typeof data !== 'object' || !data.stats || !data.name) throw new Error('not a save');
      const ok = await showConfirmModal('Загрузить сохранение?', 'Текущий прогресс будет заменён данными из файла. Продолжить?');
      if (!ok) return;
      localStorage.setItem(SAVE_KEY, rawText);
      resetInProgress = true; // beforeunload не должен затереть загруженные данные
      location.reload();
    } catch (err) {
      toast('❌ Неверный файл сохранения!');
    }
  });

  // клик по часам — плавно перемотать время вперёд
  $('#clockChip').addEventListener('click', () => { AudioSys.click(); skipTime(); });

  $('#btnReset').addEventListener('click', async () => {
    const ok = await showConfirmModal('Сброс прогресса?', 'Весь прогресс будет удалён и игра начнётся заново. Точно?', 'Сбросить', true);
    if (ok) {
      resetInProgress = true;
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    }
  });

  $('#petName').addEventListener('click', async () => {
    const name = await showPromptModal('Как будет звать питомца?', state.name, 20);
    if (name && name.trim()) {
      state.name = name.trim().slice(0, 20);
      updateUI();
      saveGame();
      toast('Приятно познакомиться, я ' + state.name + '! 👋');
    }
  });

  // ---- Кнопки универсального диалога (#dialogModal) ----
  $('#dialogOk').addEventListener('click', () => {
    const inp = $('#dialogInput');
    if (!inp.classList.contains('hidden')) {
      // режим ввода: возвращаем текст (пустой ввод = отмена)
      closeDialogModal(inp.value.trim() || null);
    } else {
      closeDialogModal(true);
    }
    AudioSys.click();
  });
  $('#dialogCancel').addEventListener('click', () => { AudioSys.click(); closeDialogModal(null); });
  $('#dialogInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#dialogOk').click(); }
  });
  // клик по затемнению вокруг карточки = отмена
  $('#dialogModal').addEventListener('click', e => { if (e.target.id === 'dialogModal') closeDialogModal(null); });

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('resize', onResize);
  window.addEventListener('beforeunload', saveGame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
  // аудио-контекст можно создать только после жеста пользователя
  // (touchstart — на случай старых Android WebView без pointer events)
  window.addEventListener('pointerdown', () => AudioSys.ensure(), { once: true });
  window.addEventListener('touchstart', () => AudioSys.ensure(), { once: true });

  // клик по питомцу = погладить (отличаем от перетаскивания камеры)
  let pDownX = 0, pDownY = 0;
  window.addEventListener('pointerdown', e => { pDownX = e.clientX; pDownY = e.clientY; });
  window.addEventListener('pointerup', e => {
    const dx = e.clientX - pDownX, dy = e.clientY - pDownY;
    if (dx * dx + dy * dy > 36) return; // это было вращение камеры, а не клик
    if (e.target.closest('#actions, #topRight, #petPanel, .popup, .backdrop, #hint')) return;
    const ndc = new THREE.Vector2(
      (e.clientX / window.innerWidth) * 2 - 1,
      -(e.clientY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    // мини-игра «Башенка»: клик по кубику проверяем первым — кубики ближе к камере, чем питомец
    if (blocksState && blocksState.active && !blocksState.done && blocksGroup && currentLocation === 'room') {
      const hits = raycaster.intersectObjects(blocksGroup.children, false);
      if (hits.length > 0) { onBlockClick(hits[0].object); return; }
    }
    // активная мини-игра (🦋 бабочки / 🫧 пузыри / 🔍 прятки): клик по её объекту
    if (activeMiniGame && miniState && !miniState.done && miniObjects.length > 0) {
      const hits = raycaster.intersectObjects(miniObjects, true);
      if (hits.length > 0) {
        let node = hits[0].object;
        while (node && !node.userData.miniItem) node = node.parent;
        if (node) {
          const item = node.userData.miniItem;
          if (activeMiniGame === 'butterflies' && !item.caught) onButterflyClick(item);
          else if (activeMiniGame === 'bubbles' && !item.popped) onBubbleClick(item);
          else if (activeMiniGame === 'hideSeek' && !item.found) onHiddenItemClick(item);
          return;
        }
      }
    }
    // 🌱 парк: садовые зоны — клик по лунке огорода или по клумбе дерева
    if (currentLocation === 'park' && !busy && gardenClickables.length > 0) {
      const gHits = raycaster.intersectObjects(gardenClickables, false);
      if (gHits.length > 0) {
        const pHits = raycaster.intersectObject(P.group, true);
        if (!pHits.length || gHits[0].distance <= pHits[0].distance) {
          onGardenClick(gHits[0].object);
          return;
        }
      }
    }
    // 🍯 парк: пасека — клик по улью, клумбе цветов или бочонку мёда
    if (currentLocation === 'park' && !busy && apiaryClickables.length > 0) {
      const aHits = raycaster.intersectObjects(apiaryClickables, false);
      if (aHits.length > 0) {
        const pHits = raycaster.intersectObject(P.group, true);
        if (!pHits.length || aHits[0].distance <= pHits[0].distance) {
          onApiaryClick();
          return;
        }
      }
    }
    if (raycaster.intersectObject(P.group, true).length > 0) { petThePet(); return; }
    // клик по телевизору в комнате = переключить канал
    if (currentLocation === 'room' && tvGroup &&
        raycaster.intersectObject(tvGroup, true).length > 0) {
      switchTVChannel();
    }
  });
}

async function handleAction(act) {
  AudioSys.click();
  if (act === 'sleep') { toggleSleep(); return; }
  if (state.sleeping) { toast('💤 ' + state.name + ' спит… Кнопка «Разбудить» на месте «Спать»'); return; }
  if (busy) { toast('Подожди, ' + state.name + ' сейчас занят!'); return; }
  // больной питомец не играет, не гуляет, не рыбачит, не ходит в сад и на пасеку — только лечение и забота
  if (state.sick && (act === 'play' || act === 'walk' || act === 'learn' || act === 'fish' || act === 'garden' || act === 'apiary')) {
    toast('🤒 ' + state.name + ' заболел! Дай ему лекарство кнопкой «Лечить»');
    return;
  }
  switch (act) {
    case 'feed': openFoodMenu(); break;
    case 'drink': actionDrink(); break;
    case 'play': openPlayMenu(); break;
    case 'walk':
      // в парке эта же кнопка ведёт домой
      if (currentLocation === 'park') actionGoHome();
      else actionWalk();
      break;
    case 'fish': actionFish(); break;
    case 'feedFish': actionFeedFish(); break;
    case 'learn': openLearnMenu(); break;
    case 'kids': openKidsMenu(); break;
    case 'shop': openShopMenu(); break;
    case 'garden': actionGarden(); break;
    case 'apiary': actionApiary(); break;
    case 'clean': actionClean(); break;
    case 'heal': actionHeal(); break;
  }
}

function onPointerMove(e) {
  pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  pointerActive = true;
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ============================================================
// ---------- Мини-игры: 🦋 бабочки, 🫧 пузыри, 🔍 прятки ----------
// ============================================================
// Общая инфраструктура: активная мини-игра, список кликабельных
// объектов и аккуратная очистка сцены (dispose геометрии/материалов).
let activeMiniGame = null; // 'butterflies' | 'bubbles' | 'hideSeek' | null
let miniState = null;      // состояние текущей мини-игры
let miniObjects = [];      // кликабельные 3D-объекты текущей мини-игры
let BUBBLE_TEX = null;     // общая радужная текстура мыльных пузырей

// Полностью освобождает память временного 3D-объекта
function disposeMiniObject(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
}

// Завершение мини-игры: убрать все временные модели со сцены,
// вернуть скрытое оружие и сбросить состояние игры
function endMiniGame() {
  if (miniState) {
    for (const o of miniState.objects || []) {
      if (o.parent) o.parent.remove(o);
      disposeMiniObject(o);
    }
  }
  miniObjects.length = 0;
  activeMiniGame = null;
  miniState = null;
  applyWardrobe(); // вернуть экипированное оружие на место
}

// ----- 🦋 Бабочки в парке -----
// Сачок: деревянная палка + ободок + полупрозрачная голубоватая сетка-конус
function buildNet() {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 }));
  handle.position.y = 0.42;
  handle.castShadow = true;
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.35, metalness: 0.6 }));
  hoop.rotation.x = Math.PI / 2;
  hoop.position.y = 0.88;
  const netMat = new THREE.MeshStandardMaterial({
    color: 0x9fd8ff, transparent: true, opacity: 0.35, roughness: 0.5,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const netCone = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.55, 12, 1, true), netMat);
  netCone.rotation.x = Math.PI; // остриём вниз
  netCone.position.y = 0.605;
  // «плетёная» сетка — лёгкий каркас поверх конуса
  const wire = new THREE.Mesh(new THREE.ConeGeometry(0.253, 0.553, 8, 4, true),
    new THREE.MeshBasicMaterial({ color: 0xcfeaff, wireframe: true, transparent: true, opacity: 0.45 }));
  wire.rotation.x = Math.PI;
  wire.position.y = 0.605;
  g.add(handle, hoop, netCone, wire);
  return g;
}

// Бабочка: тельце + две хлопающие крылышка. Золотая светится.
function buildButterfly(golden) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: golden ? 0xc98a1b : 0x4a4455, roughness: 0.5,
    emissive: golden ? 0xffc94a : 0x000000, emissiveIntensity: golden ? 0.55 : 0,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bodyMat);
  body.scale.set(0.65, 0.65, 1.5);
  const wingCol = golden ? 0xffd24a : pick([0xff6b81, 0x54a0ff, 0xc084fc, 0xff9f43, 0x48dbfb]);
  const wingMat = new THREE.MeshStandardMaterial({
    color: wingCol, roughness: 0.55, side: THREE.DoubleSide,
    emissive: golden ? 0xffaa00 : 0x000000, emissiveIntensity: golden ? 0.5 : 0,
  });
  const wingGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const pivL = new THREE.Group(), pivR = new THREE.Group();
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.scale.set(1.35, 0.07, 0.95);
  wingL.position.x = -0.14;
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.scale.set(1.35, 0.07, 0.95);
  wingR.position.x = 0.14;
  pivL.add(wingL);
  pivR.add(wingR);
  g.add(body, pivL, pivR);
  return { group: g, pivL, pivR, golden };
}

// Пять бабочек (4 обычных + 1 золотая) над цветами в парке
function spawnButterflies(ms) {
  for (let i = 0; i < 5; i++) {
    const golden = i === 4;
    const b = buildButterfly(golden);
    // точка над газоном/цветами, обходим пруд
    let p = new THREE.Vector3(5, 0, 0);
    for (let tries = 0; tries < 25; tries++) {
      const a = rand(0, TAU), r = rand(4, 9);
      p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (Math.hypot(p.x - 8, p.z + 6) > 3.8) break; // не над прудом
    }
    b.hx = p.x; b.hz = p.z;
    b.hy = rand(1.1, 1.9);
    b.r1 = rand(0.5, 1.0); b.r2 = rand(0.5, 1.0);
    b.sp1 = rand(0.5, 0.9); b.sp2 = rand(0.5, 0.9); b.sp3 = rand(0.8, 1.4);
    b.phase = rand(0, TAU);
    b.t = rand(0, 10);
    b.caught = false;
    b.group.userData.miniItem = b;
    b.group.position.set(b.hx, b.hy, b.hz);
    parkGroup.add(b.group);
    ms.butterflies.push(b);
    ms.objects.push(b.group);
    miniObjects.push(b.group);
  }
}

function removeButterfly(ms, b) {
  let i = ms.butterflies.indexOf(b);
  if (i >= 0) ms.butterflies.splice(i, 1);
  let j = miniObjects.indexOf(b.group);
  if (j >= 0) miniObjects.splice(j, 1);
  let k = ms.objects.indexOf(b.group);
  if (k >= 0) ms.objects.splice(k, 1);
  if (b.group.parent) b.group.parent.remove(b.group);
  disposeMiniObject(b.group);
}

// Клик по бабочке: питомец подбегает, взмахивает сачком, бабочка поймана
async function onButterflyClick(b) {
  const ms = miniState;
  if (!ms || ms.type !== 'butterflies' || ms.done || ms.chasing || b.caught) return;
  ms.chasing = true;
  b.caught = true; // защита от повторного клика
  const gp = b.group.position;
  await walkTo(new THREE.Vector3(gp.x, 0, gp.z), { speed: 3.5, hopH: 0.16 });
  if (miniState !== ms || ms.done) { ms.chasing = false; return; }
  // разворачиваемся к бабочке и взмахиваем сачком
  P.targetYaw = Math.atan2(gp.x - P.group.position.x, gp.z - P.group.position.z);
  await wait(0.12);
  await tween(0.34, k => { P.armR.rotation.x = -1.3 * Math.sin(k * Math.PI); }, t => t);
  P.armR.rotation.x = 0;
  if (miniState !== ms || ms.done) { ms.chasing = false; return; }
  // поймали!
  sparkleBurst(b.group.position.clone(), 10);
  removeButterfly(ms, b);
  ms.caught++;
  const coins = b.golden ? 10 : 3;
  state.coins += coins;
  AudioSys.coin();
  if (b.golden) AudioSys.sparkle();
  updateUI();
  toast(b.golden ? `✨ Золотая бабочка! +${coins} 🪙` : `🦋 Поймал бабочку! +${coins} 🪙`);
  setGameInfo(`🦋 Ловим бабочек! Поймано: ${ms.caught} из 5`);
  ms.chasing = false;
  if (ms.caught >= 5 && !ms.done) {
    ms.done = true;
    if (ms.resolve) ms.resolve();
  }
}

async function actionCatchButterflies() {
  if (busy || state.sleeping) return;
  busy = true;
  closeMenus();
  AudioSys.click();

  const cameFromRoom = currentLocation === 'room';
  try {
    // если дома — выходим через дверь в парк (как на рыбалку)
    if (cameFromRoom) {
      setGameInfo('🚪 Идём в парк за бабочками…');
      await walkTo(new THREE.Vector3(DOOR_WAIT.x, 0, DOOR_WAIT.z), { speed: 2.4 });
      P.targetYaw = Math.PI;
      await wait(0.5);
      setDoor(true, 0.8);
      await wait(0.9);
      await fadeSwap(() => {
        setLocation('park');
        P.group.position.set(0, 0, 0.5);
        P.group.rotation.y = 0;
        P.targetYaw = 0;
        ball.position.set(BALL_HOME.x, 0.28, BALL_HOME.z);
      });
      if (doorPivot) doorPivot.rotation.y = 0; // дома дверь закрыли
    }

    // прячем экипированное оружие, чтобы сачок не пересекался с ним
    const hidWeaponId = state.worn.weapon;
    if (hidWeaponId && P[hidWeaponId]) P[hidWeaponId].visible = false;

    // сачок в правой лапке (масштаб лапки Пуфика компенсируем)
    const net = buildNet();
    net.position.set(0, 0.02, 0.12);
    net.rotation.set(0.62, 0, -0.12);
    if (state.activeChar === 'pufik') net.scale.set(1 / 0.85, 1 / 1.15, 1 / 0.85);
    P.armR.add(net);

    activeMiniGame = 'butterflies';
    miniState = {
      type: 'butterflies', objects: [net], butterflies: [], caught: 0,
      deadline: elapsed + 30, done: false, chasing: false, lastSec: -1, resolve: null,
    };
    miniState.promise = new Promise(res => { miniState.resolve = res; });
    spawnButterflies(miniState);
    AudioSys.sparkle();

    // ждём: все 5 пойманы или прошла половина минуты
    await miniState.promise;
    const caughtCount = miniState.caught;

    endMiniGame(); // убираем сачок и бабочек, возвращаем оружие
    P.armR.rotation.x = 0;
    setGameInfo('');
    addStat('mood', 20);
    addXp(15);
    updateUI();
    advanceDaily('play_mini'); // 📋 дело дня: сыграть в любую весёлую игру
    happyHop();
    toast(caughtCount > 0
      ? `🦋 Поймано бабочек: ${caughtCount} из 5! Отличная работа!`
      : '🦋 Бабочки улетучились… В следующий раз поймаем всех!');

    // если приходили из комнаты — возвращаемся домой
    if (cameFromRoom) {
      setGameInfo('🏠 Возвращаемся домой…');
      await fadeSwap(() => {
        setLocation('room');
        P.group.position.set(DOOR_STEP.x, 0, DOOR_STEP.z);
        P.group.rotation.y = 0;
        P.targetYaw = 0;
        if (doorPivot) doorPivot.rotation.y = 1.9;
      });
      setGameInfo('');
      await walkTo(new THREE.Vector3(0, 0, 0.5), { speed: 2.2 });
      setDoor(false, 0.8);
    }
  } finally {
    endMiniGame(); // на случай прерывания: чистим сцену ещё раз (идемпотентно)
    setGameInfo('');
    saveGame();
    busy = false;
  }
}

// ----- 🫧 Мыльные пузыри -----
function getBubbleTex() {
  if (BUBBLE_TEX) return BUBBLE_TEX;
  BUBBLE_TEX = makeCanvasTex(128, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0.0, '#ff9de2');
    grad.addColorStop(0.25, '#9dceff');
    grad.addColorStop(0.5, '#a8ffde');
    grad.addColorStop(0.75, '#fff3a8');
    grad.addColorStop(1.0, '#d9a8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(s * 0.32, s * 0.3, s * 0.12, 0, TAU);
    ctx.fill();
  });
  return BUBBLE_TEX;
}

function spawnBubble(ms) {
  const r = rand(0.13, 0.28);
  const mat = new THREE.MeshStandardMaterial({
    map: getBubbleTex(), transparent: true, opacity: 0.45, roughness: 0.1,
    metalness: 0.25, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
  // пузырь вылетает из поднятой лапки
  const wp = new THREE.Vector3();
  P.armR.getWorldPosition(wp);
  const fwd = new THREE.Vector3(Math.sin(P.group.rotation.y), 0, Math.cos(P.group.rotation.y));
  wp.addScaledVector(fwd, 0.28);
  wp.y += 0.12;
  m.position.set(wp.x + rand(-0.12, 0.12), wp.y + rand(-0.05, 0.15), wp.z + rand(-0.12, 0.12));
  const bub = {
    mesh: m, x0: m.position.x, y0: m.position.y, z0: m.position.z,
    rise: rand(0.22, 0.4), t: 0, phase: rand(0, TAU), popped: false,
  };
  m.userData.miniItem = bub;
  roomGroup.add(m);
  ms.bubbles.push(bub);
  ms.objects.push(m);
  miniObjects.push(m);
}

function removeBubble(ms, b) {
  let i = ms.bubbles.indexOf(b);
  if (i >= 0) ms.bubbles.splice(i, 1);
  let j = miniObjects.indexOf(b.mesh);
  if (j >= 0) miniObjects.splice(j, 1);
  let k = ms.objects.indexOf(b.mesh);
  if (k >= 0) ms.objects.splice(k, 1);
  if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
  disposeMiniObject(b.mesh);
}

// Клик по пузырю: лопается с брызгами искорок (+1 🪙, максимум +15 за игру)
function onBubbleClick(b) {
  const ms = miniState;
  if (!ms || ms.type !== 'bubbles' || ms.done || b.popped) return;
  b.popped = true;
  sparkleBurst(b.mesh.position.clone(), 6);
  AudioSys.pop();
  removeBubble(ms, b);
  ms.popped++;
  if (ms.coinsEarned < 15) {
    ms.coinsEarned++;
    state.coins += 1;
    updateUI();
  }
  setGameInfo(`🫧 Лопай пузыри! Поймано: ${ms.popped} · Осталось: ${Math.max(0, Math.ceil(ms.timeLeft))} с`);
}

async function actionSoapBubbles() {
  if (busy || state.sleeping) return;
  if (currentLocation !== 'room') { toast('Попускаем пузыри дома! 🏠'); return; }
  busy = true;
  closeMenus();
  AudioSys.click();

  try {
    // питомец идёт в центр ковра
    setGameInfo('🫧 Идём на ковёр…');
    await walkTo(new THREE.Vector3(0, 0, 0.8), { speed: 2.0 });
    P.targetYaw = 0; // лицом к двери/камере
    await wait(0.3);

    // поднимает лапку
    await tween(0.35, k => { P.armR.position.y = 1.05 + k * 0.5; });

    activeMiniGame = 'bubbles';
    miniState = {
      type: 'bubbles', objects: [], bubbles: [], popped: 0, coinsEarned: 0,
      timeLeft: 20, spawnT: 1.2, lastSec: -1, done: false, chasing: false, resolve: null,
    };
    miniState.promise = new Promise(res => { miniState.resolve = res; });
    setGameInfo('🫧 Лопай пузыри! Поймано: 0 · Осталось: 20 с');

    // 20 секунд лопается; конец наступит в updateMiniGames
    await miniState.promise;
    const popped = miniState.popped;

    // опускаем лапку и убираем все пузыри
    await tween(0.3, k => { P.armR.position.y = 1.55 - k * 0.5; });
    P.armR.position.y = 1.05;
    endMiniGame();
    setGameInfo('');
    addStat('mood', 18);
    addStat('energy', -5);
    addXp(12);
    updateUI();
    advanceDaily('play_mini'); // 📋 дело дня: сыграть в любую весёлую игру
    happyHop();
    toast(popped > 0
      ? `🫧 Лопнуто пузырей: ${popped}! Пузырчатое настроение!`
      : '🫧 Пузыри улетучились… В следующий раз получится больше!');
  } finally {
    P.armR.position.y = 1.05; // лапка возвращается на место даже при прерывании
    endMiniGame();
    setGameInfo('');
    saveGame();
    busy = false;
  }
}

// ----- 🔍 Прятки в комнате -----
// Золотой ключик: лежит на полу, светится
function buildGoldenKey() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd24a, emissive: 0xcf9b1c, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.7,
  });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 8, 18), mat);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), mat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.19;
  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.07, 0.028), mat);
  tooth1.position.set(0.3, -0.04, 0);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.028), mat);
  tooth2.position.set(0.24, -0.03, 0);
  g.add(bow, shaft, tooth1, tooth2);
  g.rotation.x = -Math.PI / 2; // лежит плашмя на полу
  g.userData.mats = [mat];
  return g;
}

// Плюшевая звёздочка: мягкая, тёплого свечения
function buildPlushStar() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.2 : 0.085;
    const a = (i / 10) * TAU - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2,
  });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd93d, emissive: 0xcf9b1c, emissiveIntensity: 0.45, roughness: 0.95,
  });
  const star = new THREE.Mesh(geo, mat);
  star.position.y = 0.18;
  g.add(star);
  g.rotation.x = -0.25; // слегка откинута назад
  g.userData.mats = [mat];
  return g;
}

// Волшебная морковка: «воткнута» в пол ботвой вверх
function buildMagicCarrot() {
  const g = new THREE.Group();
  const matOrange = new THREE.MeshStandardMaterial({
    color: 0xff8c42, emissive: 0xd96a1e, emissiveIntensity: 0.45, roughness: 0.6,
  });
  const root = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.32, 10), matOrange);
  root.rotation.x = Math.PI; // остриём вниз
  root.position.y = 0.16;
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4ca65e, emissive: 0x1f5c2a, emissiveIntensity: 0.4, roughness: 0.8,
  });
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.15, 6), leafMat);
    leaf.position.set(Math.cos(i * TAU / 3) * 0.035, 0.39, Math.sin(i * TAU / 3) * 0.035);
    leaf.rotation.z = -Math.cos(i * TAU / 3) * 0.35;
    leaf.rotation.x = Math.sin(i * TAU / 3) * 0.35;
    g.add(leaf);
  }
  g.add(root);
  g.userData.mats = [matOrange, leafMat];
  return g;
}

// Места пряток: за ёлкой, возле аквариума, у ножки кровати
const HIDE_SPOTS = [
  { kind: 'key', pos: new THREE.Vector3(-5.5, 0.03, 4.9), yaw: 0.7 },
  { kind: 'star', pos: new THREE.Vector3(-4.5, 0, 0.55), yaw: -0.4 },
  { kind: 'carrot', pos: new THREE.Vector3(2.35, 0, -2.7), yaw: 0.3 },
];

function removeHiddenItem(ms, item) {
  let i = ms.items.indexOf(item);
  if (i >= 0) ms.items.splice(i, 1);
  let j = miniObjects.indexOf(item.group);
  if (j >= 0) miniObjects.splice(j, 1);
  let k = ms.objects.indexOf(item.group);
  if (k >= 0) ms.objects.splice(k, 1);
  if (item.group.parent) item.group.parent.remove(item.group);
  disposeMiniObject(item.group);
}

// Клик по спрятанному предмету: питомец подбегает, предмет улетает с искорками
async function onHiddenItemClick(item) {
  const ms = miniState;
  if (!ms || ms.type !== 'hideSeek' || ms.done || ms.chasing || item.found) return;
  ms.chasing = true;
  item.found = true;
  const gp = item.group.position;
  await walkTo(new THREE.Vector3(gp.x, 0, gp.z), { speed: 2.8, hopH: 0.14 });
  if (miniState !== ms || ms.done) { ms.chasing = false; return; }
  P.targetYaw = Math.atan2(gp.x - P.group.position.x, gp.z - P.group.position.z);
  // предмет взлетает, кружится и растворяется в искорках
  await tween(0.55, k => {
    item.group.position.y = item.baseY + k * 1.1;
    item.group.rotation.y += 0.12;
    item.group.scale.setScalar(Math.max(0.001, 1 - k * k));
  }, t => t);
  sparkleBurst(item.group.position.clone(), 10);
  removeHiddenItem(ms, item);
  ms.found++;
  state.coins += 4;
  AudioSys.coin();
  updateUI();
  toast(`✨ Предмет найден! +4 🪙 (Найдено: ${ms.found} из 3)`);
  setGameInfo(`🔍 Найди в комнате спрятанные предметы! Найдено: ${ms.found} из 3 (крути камеру мышкой)`);
  ms.chasing = false;
  if (ms.found >= 3 && !ms.done) {
    ms.done = true;
    if (ms.resolve) ms.resolve();
  }
}

async function actionHideAndSeek() {
  if (busy || state.sleeping) return;
  if (currentLocation !== 'room') { toast('Прятки играем дома! 🏠'); return; }
  busy = true;
  closeMenus();
  AudioSys.click();

  try {
    // питомец ждёт в центре ковра — предметы прячем по углам комнаты
    setGameInfo('🔍 Прячем предметы…');
    await walkTo(new THREE.Vector3(0, 0, 0.8), { speed: 2.0 });
    P.targetYaw = 0;
    await wait(0.3);

    activeMiniGame = 'hideSeek';
    miniState = {
      type: 'hideSeek', objects: [], items: [], found: 0,
      done: false, chasing: false, resolve: null,
    };
    miniState.promise = new Promise(res => { miniState.resolve = res; });

    for (const spot of HIDE_SPOTS) {
      let model;
      if (spot.kind === 'key') model = buildGoldenKey();
      else if (spot.kind === 'star') model = buildPlushStar();
      else model = buildMagicCarrot();
      model.position.set(spot.pos.x, spot.pos.y, spot.pos.z);
      model.rotation.y = spot.yaw;
      const item = {
        group: model, found: false, phase: rand(0, TAU),
        baseY: spot.pos.y, mats: model.userData.mats || [],
      };
      model.userData.miniItem = item;
      roomGroup.add(model);
      miniState.items.push(item);
      miniState.objects.push(model);
      miniObjects.push(model);
      sparkleBurst(new THREE.Vector3(spot.pos.x, spot.pos.y + 0.3, spot.pos.z), 5);
    }

    setGameInfo('🔍 Найди в комнате спрятанные предметы! Найдено: 0 из 3 (крути камеру мышкой)');
    toast('🔍 Три предмета спрятаны в комнате! Покрути камеру и найди их');

    // ждём, пока игрок найдёт все три предмета
    await miniState.promise;

    // все найдены — большой бонус
    confettiBurst(headWorldPos());
    state.coins += 10;
    addStat('mood', 22);
    addXp(15);
    updateUI();
    AudioSys.happy();
    AudioSys.sparkle();
    advanceDaily('play_mini'); // 📋 дело дня: сыграть в любую весёлую игру
    toast('🎉 Все предметы найдены! Бонус +10 🪙');
    happyHop();
  } finally {
    endMiniGame();
    setGameInfo('');
    saveGame();
    busy = false;
  }
}

// ----- Общий апдейт мини-игр (вызывается из animate()) -----
function updateMiniGames(dt) {
  const ms = miniState;
  if (!activeMiniGame || !ms) return;

  if (ms.type === 'butterflies') {
    // порхание: блуждание по синусоиде + хлопанье крылышек
    for (const b of ms.butterflies) {
      b.t += dt;
      const px = b.hx + Math.sin(b.t * b.sp1 + b.phase) * b.r1;
      const pz = b.hz + Math.cos(b.t * b.sp2 + b.phase * 1.7) * b.r2;
      const py = b.hy + Math.sin(b.t * b.sp3 + b.phase) * 0.25;
      b.group.position.set(px, py, pz);
      // разворачиваем бабочку по направлению полёта
      const vx = Math.cos(b.t * b.sp1 + b.phase) * b.sp1 * b.r1;
      const vz = -Math.sin(b.t * b.sp2 + b.phase * 1.7) * b.sp2 * b.r2;
      if (vx * vx + vz * vz > 1e-4) b.group.rotation.y = Math.atan2(vx, vz);
      const flap = Math.sin(b.t * 22 + b.phase) * 0.85;
      b.pivL.rotation.z = flap;
      b.pivR.rotation.z = -flap;
    }
    // таймер 30 секунд (не завершаем, пока питомец в погоне за бабочкой)
    const sec = Math.max(0, Math.ceil(ms.deadline - elapsed));
    if (sec !== ms.lastSec) {
      ms.lastSec = sec;
      setGameInfo(`🦋 Ловим бабочек! Поймано: ${ms.caught} из 5 · ${sec} с`);
    }
    if (!ms.done && elapsed >= ms.deadline && !ms.chasing) {
      ms.done = true;
      if (ms.resolve) ms.resolve();
    }
  } else if (ms.type === 'bubbles') {
    // новые пузыри каждые 1.2 секунды
    ms.timeLeft -= dt;
    ms.spawnT += dt;
    if (ms.spawnT >= 1.2 && ms.timeLeft > 0) {
      ms.spawnT -= 1.2;
      spawnBubble(ms);
    }
    // пузыри медленно взлетают и покачиваются
    for (let i = ms.bubbles.length - 1; i >= 0; i--) {
      const b = ms.bubbles[i];
      b.t += dt;
      b.mesh.position.y = b.y0 + b.t * b.rise;
      b.mesh.position.x = b.x0 + Math.sin(b.t * 1.6 + b.phase) * 0.18;
      b.mesh.position.z = b.z0 + Math.cos(b.t * 1.3 + b.phase) * 0.18;
      b.mesh.rotation.y += dt * 0.5;
      if (b.mesh.position.y > 4.6) removeBubble(ms, b); // улетел к потолку
    }
    const sec = Math.max(0, Math.ceil(ms.timeLeft));
    if (sec !== ms.lastSec) {
      ms.lastSec = sec;
      setGameInfo(`🫧 Лопай пузыри! Поймано: ${ms.popped} · Осталось: ${sec} с`);
    }
    if (!ms.done && ms.timeLeft <= 0) {
      ms.done = true;
      if (ms.resolve) ms.resolve();
    }
  } else if (ms.type === 'hideSeek') {
    // спрятанные предметы мерцают, покачиваются и слегка раскачиваются
    for (const it of ms.items) {
      const pulse = 0.45 + 0.3 * Math.sin(elapsed * 3 + it.phase);
      for (const m of it.mats) m.emissiveIntensity = pulse;
      it.group.rotation.z = Math.sin(elapsed * 1.8 + it.phase) * 0.12;
      if (!it.found) it.group.position.y = it.baseY + Math.sin(elapsed * 2 + it.phase) * 0.02;
    }
  }
}

// ---------- Главный цикл ----------
const clock = new THREE.Clock();
let uiTimer = 0;
const SAVE_INTERVAL = 60; // автосохранение раз в минуту
let saveTimer = SAVE_INTERVAL;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsed += dt;
  state.ageMs += dt * 1000;
  updateTweens(dt);
  decayStats(dt);
  updateTrashTimer(dt);
  updateWorld(dt);
  updateCursorWorld();
  updatePet(dt);
  updateParticles(dt);
  updateTV(dt);
  updateAquarium(dt);
  updateGarden(dt);
  updateApiary(dt);
  updateMiniGames(dt);
  // новогодние огоньки: мерцающие гирлянды и звезда на ёлке
  for (const b of TREE_BULBS) b.mat.emissiveIntensity = 0.55 + 0.5 * Math.sin(elapsed * b.speed + b.phase);
  for (const w of WALL_GARLAND) w.mat.emissiveIntensity = 0.5 + 0.5 * Math.sin(elapsed * 1.8 + w.phase);
  if (treeStar) treeStar.material.emissiveIntensity = 0.75 + 0.35 * Math.sin(elapsed * 2.1);
  for (const c of CLOUDS) {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 24) c.position.x = -24;
  }
  uiTimer -= dt;
  if (uiTimer <= 0) { uiTimer = 0.25; updateUI(); }
  if (petCooldown > 0) petCooldown -= dt;
  if (tvMoodCooldown > 0) tvMoodCooldown -= dt;
  saveTimer -= dt;
  if (saveTimer <= 0) { saveTimer = SAVE_INTERVAL; if (!document.hidden) saveGame(); }
  controls.update();
  renderer.render(scene, camera);
}

// ---------- Запуск ----------
function init() {
  try {
    buildScene();
  } catch (e) {
    console.error(e);
    $('#webglError').classList.remove('hidden');
    return;
  }
  buildParticleTextures();
  buildRoom();
  buildProps();
  buildPark();
  buildPet();
  const isNew = loadGame();
  // если в сохранении активен не Пуфик — пересобрать модель под него (buildPet построил Пуфика)
  if (!isNew && state.activeChar !== 'pufik') rebuildPetModel();
  syncGardenVisuals(true); // нарисовать сохранённые растения (пока игрока не было, они успели вырасти)
  applyTVChannel(); // восстановить канал телевизора из сохранения (0/1/2)
  applyWardrobe(); // надеть купленные аксессуары и применить окрас шерсти
  buildStatsUI();
  bindUI();
  $('#btnSound').textContent = state.sound ? '🔊' : '🔇';
  if (state.sleeping) {
    applySleepPose();
    setTimeout(() => toast('💤 ' + state.name + ' спит…'), 900);
  }
  updateUI();
  updateAchBadge();     // красный кружок-счётчик на кнопке 🏆
  ensureDaily();        // 📋 свежие дела на день (новый календарный день — новые задания)
  updateDailyBadge();   // индикатор на кнопке 📋
  checkAchievements();  // старые сохранения: если условия уже выполнены — выдать награду
  if (isNew) {
    setTimeout(() => toast('Привет! Я ' + state.name + ' 🐹 Заботься обо мне!'), 900);
  } else {
    setTimeout(() => toast('С возвращением! Я соскучился 🥰'), 900);
  }
  animate();
}

init();