// ============================================================
//  english.js — словарь для вкладки «🇬🇧 Английский»
//  window.ENG_WORDS — 60 базовых детских слов по темам.
//  Поля каждого слова:
//    en    — слово на английском;
//    ru    — перевод на русском;
//    emoji — яркий эмодзи-картинка;
//    topic — тема: 'animals' | 'food' | 'colors' | 'world';
//    level — 1 (простые слова для малышей и 1–2 класса)
//            2 (слова посложнее для 3–5 класса).
// ============================================================
window.ENG_WORDS = [
  // ---- 🐾 Животные (animals) ----
  { en: 'Cat', ru: 'Кот', emoji: '🐱', topic: 'animals', level: 1 },
  { en: 'Dog', ru: 'Собака', emoji: '🐶', topic: 'animals', level: 1 },
  { en: 'Fish', ru: 'Рыба', emoji: '🐟', topic: 'animals', level: 1 },
  { en: 'Bird', ru: 'Птица', emoji: '🐦', topic: 'animals', level: 1 },
  { en: 'Fox', ru: 'Лиса', emoji: '🦊', topic: 'animals', level: 1 },
  { en: 'Bear', ru: 'Медведь', emoji: '🐻', topic: 'animals', level: 1 },
  { en: 'Frog', ru: 'Лягушка', emoji: '🐸', topic: 'animals', level: 1 },
  { en: 'Bee', ru: 'Пчела', emoji: '🐝', topic: 'animals', level: 1 },
  { en: 'Rabbit', ru: 'Кролик', emoji: '🐰', topic: 'animals', level: 2 },
  { en: 'Tiger', ru: 'Тигр', emoji: '🐯', topic: 'animals', level: 2 },
  { en: 'Wolf', ru: 'Волк', emoji: '🐺', topic: 'animals', level: 2 },
  { en: 'Horse', ru: 'Лошадь', emoji: '🐴', topic: 'animals', level: 2 },
  { en: 'Mouse', ru: 'Мышь', emoji: '🐭', topic: 'animals', level: 2 },
  { en: 'Monkey', ru: 'Обезьянка', emoji: '🐒', topic: 'animals', level: 2 },
  { en: 'Penguin', ru: 'Пингвин', emoji: '🐧', topic: 'animals', level: 2 },

  // ---- 🍎 Еда (food) ----
  { en: 'Apple', ru: 'Яблоко', emoji: '🍎', topic: 'food', level: 1 },
  { en: 'Milk', ru: 'Молоко', emoji: '🥛', topic: 'food', level: 1 },
  { en: 'Egg', ru: 'Яйцо', emoji: '🥚', topic: 'food', level: 1 },
  { en: 'Cake', ru: 'Торт', emoji: '🍰', topic: 'food', level: 1 },
  { en: 'Tea', ru: 'Чай', emoji: '🍵', topic: 'food', level: 1 },
  { en: 'Pie', ru: 'Пирог', emoji: '🥧', topic: 'food', level: 1 },
  { en: 'Banana', ru: 'Банан', emoji: '🍌', topic: 'food', level: 2 },
  { en: 'Grape', ru: 'Виноград', emoji: '🍇', topic: 'food', level: 2 },
  { en: 'Cheese', ru: 'Сыр', emoji: '🧀', topic: 'food', level: 2 },
  { en: 'Watermelon', ru: 'Арбуз', emoji: '🍉', topic: 'food', level: 2 },
  { en: 'Carrot', ru: 'Морковь', emoji: '🥕', topic: 'food', level: 2 },
  { en: 'Bread', ru: 'Хлеб', emoji: '🍞', topic: 'food', level: 2 },
  { en: 'Soup', ru: 'Суп', emoji: '🍲', topic: 'food', level: 2 },
  { en: 'Juice', ru: 'Сок', emoji: '🧃', topic: 'food', level: 2 },
  { en: 'Cookie', ru: 'Печенье', emoji: '🍪', topic: 'food', level: 2 },

  // ---- 🎨 Цвета (colors) ----
  { en: 'Red', ru: 'Красный', emoji: '🔴', topic: 'colors', level: 1 },
  { en: 'Blue', ru: 'Синий', emoji: '🔵', topic: 'colors', level: 1 },
  { en: 'Green', ru: 'Зелёный', emoji: '🟢', topic: 'colors', level: 1 },
  { en: 'Pink', ru: 'Розовый', emoji: '🌸', topic: 'colors', level: 1 },
  { en: 'White', ru: 'Белый', emoji: '⚪', topic: 'colors', level: 1 },
  { en: 'Yellow', ru: 'Жёлтый', emoji: '🟡', topic: 'colors', level: 2 },
  { en: 'Orange', ru: 'Оранжевый', emoji: '🟠', topic: 'colors', level: 2 },
  { en: 'Purple', ru: 'Фиолетовый', emoji: '🟣', topic: 'colors', level: 2 },
  { en: 'Brown', ru: 'Коричневый', emoji: '🟤', topic: 'colors', level: 2 },

  // ---- 🌍 Мир и природа (world) ----
  { en: 'Sun', ru: 'Солнце', emoji: '☀️', topic: 'world', level: 1 },
  { en: 'Star', ru: 'Звезда', emoji: '⭐', topic: 'world', level: 1 },
  { en: 'Moon', ru: 'Луна', emoji: '🌙', topic: 'world', level: 1 },
  { en: 'Tree', ru: 'Дерево', emoji: '🌳', topic: 'world', level: 1 },
  { en: 'Book', ru: 'Книга', emoji: '📖', topic: 'world', level: 1 },
  { en: 'House', ru: 'Дом', emoji: '🏠', topic: 'world', level: 1 },
  { en: 'Rain', ru: 'Дождь', emoji: '🌧️', topic: 'world', level: 1 },
  { en: 'Car', ru: 'Машина', emoji: '🚗', topic: 'world', level: 1 },
  { en: 'Sea', ru: 'Море', emoji: '🌊', topic: 'world', level: 1 },
  { en: 'Water', ru: 'Вода', emoji: '💧', topic: 'world', level: 2 },
  { en: 'Flower', ru: 'Цветок', emoji: '🌷', topic: 'world', level: 2 },
  { en: 'Cloud', ru: 'Облако', emoji: '☁️', topic: 'world', level: 2 },
  { en: 'Friend', ru: 'Друг', emoji: '🤝', topic: 'world', level: 2 },
  { en: 'School', ru: 'Школа', emoji: '🏫', topic: 'world', level: 2 },
  { en: 'Rocket', ru: 'Ракета', emoji: '🚀', topic: 'world', level: 2 },
  { en: 'Planet', ru: 'Планета', emoji: '🪐', topic: 'world', level: 2 },
  { en: 'Happy', ru: 'Счастливый', emoji: '😊', topic: 'world', level: 2 },
  { en: 'Butterfly', ru: 'Бабочка', emoji: '🦋', topic: 'world', level: 2 },
  { en: 'River', ru: 'Река', emoji: '🏞️', topic: 'world', level: 2 },
  { en: 'Mountain', ru: 'Гора', emoji: '⛰️', topic: 'world', level: 2 },
  { en: 'Snow', ru: 'Снег', emoji: '❄️', topic: 'world', level: 2 },
];