<<<<<<< HEAD
// db.js
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const db = new Database('cinema.db');
db.pragma('foreign_keys = ON');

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

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    login TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS watchlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    movie_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'IN_PROGRESS', 'DONE')),
    note TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
  );
`);

// Начальные жанры, если таблица пуста
const genreCount = db.prepare('SELECT COUNT(*) as count FROM genres').get().count;
if (genreCount === 0) {
  const insertGenre = db.prepare('INSERT INTO genres (name) VALUES (?)');
  insertGenre.run('Боевик');
  insertGenre.run('Комедия');
  insertGenre.run('Фантастика');
}

// Начальные фильмы, если таблица пуста
const movieCount = db.prepare('SELECT COUNT(*) as count FROM movies').get().count;
if (movieCount === 0) {
  const insertMovie = db.prepare('INSERT INTO movies (title, year, genre_id) VALUES (?, ?, ?)');
  insertMovie.run('Интерстеллар', 2014, 3);
  insertMovie.run('Начало', 2010, 1);
  insertMovie.run('Один дома', 1990, 2);
}

// Начальные пользователи (ADMIN и USER), если таблица пуста
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
if (userCount === 0) {
  const insertUser = db.prepare(
    'INSERT INTO users (full_name, login, email, password_hash, role) VALUES (?, ?, ?, ?, ?)'
  );
  insertUser.run(
    'Администратор Кинотеатра',
    'admin',
    'admin@cinema.ru',
    bcrypt.hashSync('admin123', 10),
    'ADMIN'
  );
  insertUser.run(
    'Иван Зритель',
    'user',
    'user@cinema.ru',
    bcrypt.hashSync('user123', 10),
    'USER'
  );
}

=======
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

>>>>>>> dcff6c60792bc5c1e05da7e1b4e58d2bfea8c7d8
module.exports = db;