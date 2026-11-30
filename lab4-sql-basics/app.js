const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const Database = require('better-sqlite3');

const db = new Database(join(__dirname, 'lab4.db'));

const categories = [
  [1, 'Периферия'],
  [2, 'Накопители'],
  [3, 'Мониторы'],
  [4, 'Принтеры']
];

const products = [
  [1, 'Мышь беспроводная', 1500, 12, 1],
  [2, 'Клавиатура', 3200, 8, 1],
  [3, 'SSD 1 ТБ', 6900, 6, 2],
  [4, 'USB-флешка', 950, 20, 2],
  [5, 'Монитор 24″', 12500, 3, 3],
  [6, 'Мышь проводная', 750, 9, null]
];

// Печатает заголовок очередного задания.
function section(title) {
  console.log(`\n--- ${title} ---`);
}

// Выполняет запрос на чтение и выводит найденные строки.
function show(sql, ...params) {
  console.log(sql);
  if (params.length) console.log('Параметры:', params);
  const rows = db.prepare(sql).all(...params);
  if (rows.length) console.table(rows);
  else console.log('Найдено строк: 0');
}

// Выполняет запрос на изменение и показывает количество затронутых строк.
function change(sql, ...params) {
  console.log(sql);
  console.log('Параметры:', params);
  const result = db.prepare(sql).run(...params);
  console.log(`Изменено строк: ${result.changes}`);
}

// Восстанавливает исходные категории и товары по их идентификаторам.
function seed() {
  const insertCategory = db.prepare(`
INSERT INTO categories (id, name) VALUES (?, ?)
ON CONFLICT(id) DO UPDATE SET name = excluded.name`.trim());
  const insertProduct = db.prepare(`
INSERT INTO products (id, name, price, stock, category_id) VALUES (?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  price = excluded.price,
  stock = excluded.stock,
  category_id = excluded.category_id`.trim());

  // Записывает категории и товары одной транзакцией.
  db.transaction(function insertDemoData() {
    for (const category of categories) insertCategory.run(...category);
    for (const product of products) insertProduct.run(...product);
  }).immediate();

  console.log(insertCategory.source);
  console.log(insertProduct.source);
  console.log(`Подготовлено: ${categories.length} категории и ${products.length} товаров.`);
}

try {
  // Задание 1. Создание таблиц, вставка, выборка, обновление и удаление.
  section('Миграция: создание таблиц и индекса');
  const schema = readFileSync(join(__dirname, 'init_db.sql'), 'utf8').trim();
  db.exec(schema);
  console.log(schema);
  console.log(`PRAGMA foreign_keys = ${db.pragma('foreign_keys', { simple: true })}`);

  section('INSERT: исходные данные');
  seed();

  section('SELECT *: все товары');
  show('SELECT * FROM products ORDER BY id');

  section('WHERE: товары в наличии в количестве от 10 штук');
  show('SELECT * FROM products WHERE stock >= ? ORDER BY id', 10);

  section('UPDATE: изменение цены');
  change('UPDATE products SET price = ? WHERE id = ?', 1700, 1);
  show('SELECT id, name, price FROM products WHERE id = ?', 1);

  section('DELETE: удаление USB-флешки');
  change('DELETE FROM products WHERE id = ?', 4);
  show('SELECT id, name FROM products WHERE id = ?', 4);

  // Задание 2. Сортировка, пагинация, поиск, фильтры и статистика.
  section('ORDER BY: название по возрастанию и цена по убыванию');
  show('SELECT id, name, price FROM products ORDER BY name ASC, id');
  show('SELECT id, name, price FROM products ORDER BY price DESC, id');

  section('LIMIT и OFFSET: две страницы по три товара');
  const page = 'SELECT id, name, price FROM products ORDER BY id LIMIT ? OFFSET ?';
  show(page, 3, 0);
  show(page, 3, 3);

  section('LIKE: поиск товаров по подстроке');
  show('SELECT id, name FROM products WHERE name LIKE ? ORDER BY id', '%Мышь%');

  section('BETWEEN и IN: фильтры по цене и категориям');
  show('SELECT id, name, price FROM products WHERE price BETWEEN ? AND ? ORDER BY price', 1000, 7000);
  show('SELECT id, name, category_id FROM products WHERE category_id IN (?, ?) ORDER BY id', 1, 3);

  section('Агрегация: количество, средняя цена, максимум, минимум и остаток');
  show(`SELECT COUNT(*) AS total, AVG(price) AS avg_price, MAX(price) AS max_price,
       MIN(price) AS min_price, SUM(stock) AS total_stock
FROM products`);

  section('GROUP BY: количество товаров и остаток по категориям');
  show(`SELECT COALESCE(c.name, 'Без категории') AS category,
       COUNT(*) AS product_count, SUM(p.stock) AS total_stock
FROM products AS p
LEFT JOIN categories AS c ON c.id = p.category_id
GROUP BY c.id, c.name
ORDER BY c.id`);

  // Задание 3. Связи, объединения, подзапрос, транзакции и индекс.
  section('INNER JOIN и LEFT JOIN: товары с названиями категорий');
  show(`SELECT p.id, p.name AS product, c.name AS category
FROM products AS p
INNER JOIN categories AS c ON c.id = p.category_id
ORDER BY p.id`);
  show(`SELECT p.id, p.name AS product, c.name AS category
FROM products AS p
LEFT JOIN categories AS c ON c.id = p.category_id
ORDER BY p.id`);

  section('HAVING и подзапрос: группы и цены выше средней');
  show(`SELECT c.name AS category, COUNT(*) AS product_count
FROM categories AS c
INNER JOIN products AS p ON p.category_id = c.id
GROUP BY c.id, c.name
HAVING COUNT(*) >= ?
ORDER BY c.id`, 2);
  show(`SELECT id, name, price
FROM products
WHERE price > (SELECT AVG(price) FROM products)
ORDER BY price`);

  section('BEGIN и COMMIT: сохранение изменения остатка');
  db.exec('BEGIN IMMEDIATE');
  console.log('BEGIN IMMEDIATE');
  change('UPDATE products SET stock = ? WHERE id = ?', 10, 2);
  db.exec('COMMIT');
  console.log('COMMIT');
  show('SELECT id, name, stock FROM products WHERE id = ?', 2);

  section('BEGIN и ROLLBACK: отмена изменения при ошибке внешнего ключа');
  db.exec('BEGIN IMMEDIATE');
  console.log('BEGIN IMMEDIATE');
  change('UPDATE products SET stock = ? WHERE id = ?', 99, 2);
  try {
    change('UPDATE products SET category_id = ? WHERE id = ?', 999, 2);
    throw new Error('Ожидалось нарушение ограничения FOREIGN KEY');
  } catch (error) {
    db.exec('ROLLBACK');
    console.log('ROLLBACK');
    if (error.code !== 'SQLITE_CONSTRAINT_FOREIGNKEY') throw error;
    console.log(error.message);
  }
  show('SELECT id, name, stock, category_id FROM products WHERE id = ?', 2);

  section('EXPLAIN QUERY PLAN: использование индекса цены');
  show('EXPLAIN QUERY PLAN SELECT * FROM products WHERE price BETWEEN ? AND ?', 1000, 7000);
} finally {
  if (db.inTransaction) db.exec('ROLLBACK');
  db.close();
}
