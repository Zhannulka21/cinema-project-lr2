// db.js
const Database = require('better-sqlite3');
const db = new Database('cinema.db');

// Создание таблиц
db.exec(`
  CREATE TABLE IF NOT EXISTS genres (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS movies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    year INTEGER NOT NULL,
    genre_id INTEGER,
    FOREIGN KEY (genre_id) REFERENCES genres(id) ON DELETE SET NULL
  );
`);

// Добавление начальных жанров, если таблица пуста
const genreCount = db.prepare('SELECT COUNT(*) as count FROM genres').get().count;
if (genreCount === 0) {
    const insertGenre = db.prepare('INSERT INTO genres (name) VALUES (?)');
    insertGenre.run('Боевик');
    insertGenre.run('Комедия');
    insertGenre.run('Фантастика');
}

module.exports = db;