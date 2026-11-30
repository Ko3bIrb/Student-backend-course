const { join } = require('node:path');
const Database = require('better-sqlite3');

const db = new Database(join(__dirname, 'example.db'));

const cities = [
  ['Москва', 13000000, 'Россия', 2561],
  ['Санкт-Петербург', 5600000, 'Россия', 1439],
  ['Новосибирск', 1600000, 'Россия', 505],
  ['Екатеринбург', 1500000, 'Россия', 1112],
  ['Казань', 1250000, 'Россия', 425],
  ['Алматы', 2000000, 'Казахстан', 682]
];

// Выполняет запрос к таблице городов и печатает результат.
function show(title, sql, ...params) {
  console.log(`\n--- ${title} ---`);
  console.log(sql);
  if (params.length) console.log('Параметры:', params);
  console.table(db.prepare(sql).all(...params));
}

try {
  const schema = `
CREATE TABLE IF NOT EXISTS cities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  population INTEGER,
  country TEXT DEFAULT 'Россия',
  area REAL
);`.trim();
  db.exec(schema);

  const insert = db.prepare(
    'INSERT INTO cities (name, population, country, area) VALUES (?, ?, ?, ?)'
  );
  // Заменяет учебные строки и возвращает присвоенные SQLite идентификаторы.
  const insertCities = db.transaction(function reloadCities() {
    db.exec('DELETE FROM cities');
    const ids = [];
    for (const city of cities) ids.push(insert.run(...city).lastInsertRowid);
    return ids;
  });
  const cityIds = insertCities();
  const moscowId = cityIds[0];
  const almatyId = cityIds[5];

  console.log('\n--- Города: создание таблицы и заполнение ---');
  console.log(schema);
  console.log(insert.source);
  console.log(`Вставлено записей: ${cities.length}`);

  show('Города: все записи', 'SELECT * FROM cities ORDER BY id');
  show('Города: население больше 1,5 млн',
    'SELECT * FROM cities WHERE population > ? ORDER BY id', 1500000);
  show('Города: сортировка по населению',
    'SELECT * FROM cities ORDER BY population DESC, id');
  show('Города: первые три строки', 'SELECT * FROM cities ORDER BY id LIMIT ?', 3);

  console.log('\n--- Города: обновление и удаление ---');
  const update = db.prepare('UPDATE cities SET population = ? WHERE id = ?');
  console.log(update.source, [13500000, moscowId]);
  console.log(`Обновлено строк: ${update.run(13500000, moscowId).changes}`);
  const remove = db.prepare('DELETE FROM cities WHERE id = ?');
  console.log(remove.source, [almatyId]);
  console.log(`Удалено строк: ${remove.run(almatyId).changes}`);

  show('Города: статистика', `SELECT COUNT(*) AS total, SUM(population) AS total_population,
       AVG(population) AS avg_population, MAX(population) AS max_population,
       MIN(population) AS min_population
FROM cities`);
  show('Города: поиск по подстроке',
    'SELECT * FROM cities WHERE name LIKE ? ORDER BY id', '%бург%');
} finally {
  db.close();
}
