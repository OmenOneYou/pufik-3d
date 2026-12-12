// build-www.js — сборка папки www/ для Capacitor.
// Очищает и заново создаёт www/, копируя туда все рабочие файлы игры.
// Запуск: npm run sync:web
const fs = require('fs');
const path = require('path');

const FILES = [
  'index.html',
  'style.css',
  'game.js',
  'stories.js',
  'geography.js',
  'english.js',
  'history.js',
  'three.min.js',
  'OrbitControls.js',
  'icon.png'
];

const root = __dirname;
const www = path.join(root, 'www');

// Полная очистка и создание www/
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });

// Копирование файлов игры
for (const f of FILES) {
  const src = path.join(root, f);
  if (!fs.existsSync(src)) {
    console.error('ОШИБКА: файл не найден — ' + f);
    process.exit(1);
  }
  fs.copyFileSync(src, path.join(www, f));
  console.log('скопирован: ' + f);
}
console.log('Готово: www/ содержит ' + FILES.length + ' файлов игры.');