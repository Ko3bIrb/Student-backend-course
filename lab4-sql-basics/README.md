# Лабораторная работа № 4. Основы SQL. Работа с SQLite

**Студент:** Ануфриев Владислав Денисович  
**Группа:** ПИЖ-б-о-25-2  
**Вариант:** 3 (товары и категории)  
**Уровень:** продвинутый  
**СУБД:** SQLite  
**Технология:** Node.js + better-sqlite3

---

## Содержание

- [Цель работы](#цель-работы)
- [Теоретическое обоснование](#теоретическое-обоснование)
- [Выполнение практического примера](#выполнение-практического-примера)
- [Выполнение индивидуального задания](#выполнение-индивидуального-задания)
- [Ответы на контрольные вопросы](#ответы-на-контрольные-вопросы)
- [Вывод](#вывод)
- [Список использованных источников](#список-использованных-источников)

---

## Цель работы

Освоить базовые операции SQL в SQLite. Научиться создавать и связывать таблицы, добавлять, выбирать, обновлять и удалять записи, выполнять фильтрацию, сортировку, пагинацию и агрегацию. Проверить действие транзакций и использование индекса.

## Теоретическое обоснование

SQL — декларативный язык для работы с реляционными базами данных. Структуру таблиц задаёт `CREATE TABLE`. Для операций CRUD используются `INSERT`, `SELECT`, `UPDATE` и `DELETE`. Условия отбора задаются в `WHERE`, порядок строк — в `ORDER BY`, а размер и смещение страницы — в `LIMIT` и `OFFSET`. Агрегатные функции вычисляют сводные значения по всей выборке или по группам, сформированным через `GROUP BY`.

SQLite — встраиваемая СУБД, которая открывает файл базы непосредственно из программы. В ЛР № 2 пользователи хранились в массиве, а в ЛР № 3 массив городов обрабатывался методами `filter`, `sort` и `slice`. В этой работе те же операции выполняет SQLite, а зафиксированные изменения сохраняются в файле после завершения скрипта. Значения передаются в подготовленные запросы отдельно от текста SQL.

Первичный ключ идентифицирует строку, а внешний ключ связывает товар с категорией. Команды `JOIN` позволяют использовать данные обеих таблиц в одной выборке. `COMMIT` сохраняет изменения транзакции, `ROLLBACK` отменяет их. Индекс по цене позволяет SQLite искать строки по диапазону значений. Выбранный способ поиска можно проверить через `EXPLAIN QUERY PLAN`.

---

## Выполнение практического примера

### Подготовка и запуск

Из папки проекта выполнить команды. Требуется Node.js 22 или новее. Работа проверена на Node.js 26.13.0.

```bash
cd lab4-sql-basics
npm ci
npm run example
```

Скрипт [example.js](./example.js) создаёт отдельную учебную базу `example.db` и при каждом запуске заново заполняет таблицу `cities` шестью городами из методички. SQLite назначает идентификаторы через `AUTOINCREMENT`. Для обновления и удаления скрипт использует идентификаторы, возвращённые при вставке.

<details>
<summary>Код скрипта example.js</summary>

```javascript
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
```

</details>

### Результаты практического примера

Скриншоты сделаны во встроенном терминале VS Code. На них показаны команды и вывод двух скриптов.

**1. Создание таблицы, вставка и выборка всех городов**

![CREATE TABLE, INSERT и SELECT в примере с городами](./screenshots/example-setup.png)

**2. Фильтрация, сортировка и ограничение выборки**

Строгое условие `population > 1500000` выполняется для четырёх городов. Запрос с `LIMIT 3` и сортировкой по `id` возвращает первые три записи.

![Фильтр WHERE в примере с городами](./screenshots/example-select.png)

![Сортировка ORDER BY в примере с городами](./screenshots/example-order-by.png)

![Ограничение LIMIT в примере с городами](./screenshots/example-limit.png)

**3. Обновление, удаление и статистика**

Население Москвы обновлено до 13 500 000, Алматы удалён. Для оставшихся пяти городов сумма населения составляет 23 450 000, среднее значение — 4 690 000.

![UPDATE, DELETE и агрегатные функции в примере с городами](./screenshots/example-changes.png)

**4. Поиск по подстроке**

Условию `LIKE '%бург%'` соответствуют Санкт-Петербург и Екатеринбург.

![Результаты поиска по подстроке «бург»](./screenshots/example-like.png)

---

## Выполнение индивидуального задания

### Запуск

```bash
npm start
```

Скрипт [app.js](./app.js) открывает файл `lab4.db` и выполняет [init_db.sql](./init_db.sql). В результате образуется связь «один ко многим» `products.category_id → categories.id`. Для товара без назначенной категории поле `category_id` хранит `NULL`. Цена хранится в целых рублях, остаток — в штуках. При повторном запуске скрипт восстанавливает исходные значения учебных записей по их идентификаторам. Файлы SQLite исключены из Git через [.gitignore](./.gitignore).

<details>
<summary>Код миграции init_db.sql</summary>

```sql
PRAGMA foreign_keys = ON;

BEGIN IMMEDIATE;

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  category_id INTEGER REFERENCES categories(id)
);

CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);

COMMIT;
```

</details>

<details>
<summary>Код скрипта app.js</summary>

```javascript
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
```

</details>

### Задание 1. Базовый уровень

**1. Создание таблиц.** Миграция создаёт `categories` и `products`. Строка `PRAGMA foreign_keys = 1` подтверждает, что проверка внешних ключей включена.

![Создание таблиц и индекса](./screenshots/create-table.png)

**2. Вставка данных.** Добавлены четыре категории и шесть товаров.

![Команды INSERT и количество записей](./screenshots/insert.png)

**3. Выборка всех товаров.** Запрос `SELECT *` показывает все шесть исходных строк.

![Результат SELECT * FROM products](./screenshots/select-all.png)

**4. Фильтрация по остатку.** Условию `stock >= 10` соответствуют два товара.

![Выборка товаров с остатком от десяти штук](./screenshots/select-where.png)

**5. Обновление цены.** Цена беспроводной мыши изменена с 1 500 до 1 700 рублей.

![UPDATE и контрольная выборка цены](./screenshots/update.png)

**6. Удаление.** Удалена USB-флешка с `id = 4`. Контрольный запрос вернул ноль строк.

![DELETE и проверка отсутствия записи](./screenshots/delete.png)

### Задание 2. Средний уровень

**1. Сортировка.** Названия упорядочены по возрастанию, цены — по убыванию.

![Две выборки с ORDER BY ASC и DESC](./screenshots/order-by.png)

**2. Пагинация.** При размере страницы 3 запросы со смещениями 0 и 3 возвращают соответственно три и две строки.

![Две страницы с LIMIT и OFFSET](./screenshots/limit.png)

**3. Поиск.** Шаблону `%Мышь%` соответствуют две записи.

![Поиск LIKE по названию товара](./screenshots/like.png)

**4. Диапазон и список.** `BETWEEN` отбирает цены от 1 000 до 7 000 рублей включительно. `IN` выбирает товары из категорий «Периферия» и «Мониторы».

![Фильтры с BETWEEN и IN](./screenshots/between-in.png)

**5. Агрегатные функции.** После удаления в таблице осталось пять товаров. Средняя цена составляет 5 010 рублей, минимальная — 750, максимальная — 12 500. Общий остаток до демонстрации транзакций — 38 единиц.

![Статистика с COUNT, AVG, MAX, MIN и SUM](./screenshots/aggregate.png)

**6. Группировка.** `GROUP BY` рассчитывает количество товарных позиций и суммарный остаток по каждой представленной категории. Товару с `NULL` в `category_id` соответствует группа «Без категории».

![Количество позиций и остатки по категориям](./screenshots/group-by.png)

### Задание 3. Продвинутый уровень

**1. Объединение таблиц.** `INNER JOIN` возвращает четыре товара с назначенной категорией. `LEFT JOIN` дополнительно возвращает проводную мышь с `NULL` в столбце категории.

![Сравнение INNER JOIN и LEFT JOIN](./screenshots/joins.png)

**2. Фильтрация групп и подзапрос.** `HAVING COUNT(*) >= 2` оставляет группу «Периферия». Подзапрос вычисляет среднюю цену, выше которой находятся SSD и монитор.

![Агрегатный фильтр HAVING и подзапрос с AVG](./screenshots/having-subquery.png)

**3. Фиксация транзакции.** После `BEGIN IMMEDIATE` и `COMMIT` остаток клавиатур изменился с 8 до 10.

![UPDATE внутри зафиксированной транзакции](./screenshots/commit.png)

**4. Откат транзакции.** Сначала остаток меняется на 99, затем попытка назначить категорию с несуществующим `id = 999` вызывает ошибку внешнего ключа. После `ROLLBACK` остаток снова равен 10, категория сохраняет `id = 1`.

![Ошибка внешнего ключа и состояние данных после ROLLBACK](./screenshots/rollback.png)

**5. Индекс.** Миграция создаёт `idx_products_price`. В плане диапазонного запроса SQLite выводит `SEARCH products USING INDEX idx_products_price`.

![План запроса с использованием индекса цены](./screenshots/index.png)

---

## Ответы на контрольные вопросы

### 18. Чем отличается WHERE от HAVING?

`WHERE` фильтрует отдельные строки перед группировкой. `HAVING` проверяет уже сформированные группы. Условие `HAVING COUNT(*) >= 2` оставляет категории с двумя и более товарными позициями.

### 19. Как реализовать пагинацию через SQL?

Задать устойчивый порядок через `ORDER BY`, передать размер страницы в `LIMIT` и вычислить смещение как `(номер страницы - 1) * размер страницы`. В работе используется `ORDER BY id LIMIT ? OFFSET ?`.

### 20. Что такое параметризованные запросы?

Это запросы, в которых данные передаются отдельно от SQL, например `db.prepare('SELECT * FROM products WHERE id = ?').all(1)`. Драйвер связывает значение с параметром и трактует его как данные. Для динамического выбора имени столбца или направления сортировки используют список разрешённых вариантов.

### 21. Что такое FOREIGN KEY?

Внешний ключ связывает значение в дочерней таблице с ключом в родительской. В работе `products.category_id` ссылается на `categories.id`, а `PRAGMA foreign_keys = ON` включает проверку.

### 23. Чем отличается INNER JOIN от LEFT JOIN?

`INNER JOIN` включает только пары строк с совпадением по условию соединения. `LEFT JOIN` сохраняет все строки левой таблицы и подставляет `NULL` в поля правой таблицы, когда пары нет.

### 24. Что такое подзапрос?

Это запрос, вложенный в другой SQL-запрос. Во фрагменте `WHERE price > (SELECT AVG(price) FROM products)` внутренний запрос вычисляет среднюю цену, а внешний выбирает товары дороже этого значения.

### 25. Что делают BEGIN, COMMIT и ROLLBACK?

`BEGIN` открывает транзакцию. `COMMIT` фиксирует все выполненные в ней изменения. `ROLLBACK` отменяет их. В лабораторной откат отменяет первое обновление остатка после ошибки во втором запросе транзакции.

### 26. Для чего нужен индекс и как его создать?

Индекс даёт SQLite дополнительную структуру для поиска строк по значениям столбца. В работе `CREATE INDEX idx_products_price ON products(price)` создаёт индекс по цене. Индексы занимают место и обновляются при изменении индексируемых данных.

### 27. Как организовать миграции базы?

Хранить изменения схемы в версионируемых SQL-файлах, применять их по порядку и фиксировать, какие уже выполнены. Здесь начальная миграция вынесена в `init_db.sql`. Все объекты схемы создаются в одной транзакции, а `IF NOT EXISTS` позволяет повторять запуск на той же базе.

### 30. Как проверить план выполнения запроса?

`EXPLAIN QUERY PLAN` показывает, каким способом SQLite читает строки и какие индексы использует. Для фильтра по диапазону цен план содержит `SEARCH products USING INDEX idx_products_price`.

---

## Вывод

Созданы две файловые базы SQLite. В практическом примере с городами проверены создание таблицы и основные операции SQL. В индивидуальном задании реализованы CRUD, фильтрация, сортировка, пагинация, агрегаты и связь товаров с категориями.

В ЛР № 2–3 поиск и сортировка выполнялись методами JavaScript, а в этой работе их выполняет СУБД. После перезапуска данные можно прочитать из файла. При проверке транзакции потребовалось специально вызвать ошибку внешнего ключа и повторно прочитать остаток. Это позволило убедиться, что откат отменил первое обновление, а зафиксированное ранее значение сохранилось. Применение индекса подтверждено планом запроса.

## Список использованных источников

1. Методические указания к лабораторной работе № 4 «Основы SQL. Работа с SQLite».
2. [SQLite — синтаксис SQL](https://www.sqlite.org/lang.html).
3. [SQLite — внешние ключи](https://www.sqlite.org/foreignkeys.html).
4. [SQLite — транзакции](https://www.sqlite.org/lang_transaction.html).
5. [SQLite — EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html).
6. [better-sqlite3 — документация API](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md).
