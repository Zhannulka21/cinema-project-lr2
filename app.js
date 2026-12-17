<<<<<<< HEAD
// app.js
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const db = require('./db');

const app = express();
const port = 3000;

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(
  session({
    secret: 'cinema-secret-key-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true },
  })
);

// Передаём текущего пользователя и flash-сообщения во все шаблоны
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});
// --- Middleware проверки доступа ---
function loginRequired(req, res, next) {
  if (!req.session.user) {
    req.session.flash = { type: 'error', text: 'Требуется авторизация.' };
    return res.redirect('/login');
  }
  next();
}

function adminRequired(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  if (req.session.user.role !== 'ADMIN') {
    return res
      .status(403)
      .send('<h1>403: Доступ запрещён (только для ADMIN)</h1><a href="/">На главную</a>');
  }
  next();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// --- Регистрация ---
app.get('/register', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('register', { errors: [], data: {} });
});

app.post('/register', (req, res) => {
  const full_name = (req.body.full_name || '').trim();
  const login = (req.body.login || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const errors = [];

  if (!full_name) errors.push('ФИО обязательно.');
  if (!login) errors.push('Логин обязателен.');
  if (!email) {
    errors.push('Email обязателен.');
  } else if (!EMAIL_RE.test(email)) {
    errors.push('Некорректный email.');
  }
  if (!password || password.length < 6) {
    errors.push('Пароль должен содержать минимум 6 символов.');
  }
  if (errors.length === 0) {
    const exists = db
      .prepare('SELECT id FROM users WHERE login = ? OR email = ?')
      .get(login, email);
    if (exists) {
      errors.push('Пользователь с таким логином или email уже существует.');
    }
  }

  if (errors.length > 0) {
    return res.status(400).render('register', {
      errors,
      data: { full_name, login, email },
    });
  }

  const password_hash = bcrypt.hashSync(password, 10);
  db.prepare(
    'INSERT INTO users (full_name, login, email, password_hash, role) VALUES (?, ?, ?, ?, ?)'
  ).run(full_name, login, email, password_hash, 'USER');

  req.session.flash = { type: 'success', text: 'Регистрация успешна! Войдите в аккаунт.' };
  res.redirect('/login');
});
// --- Вход / Выход ---
app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('login');
});

app.post('/login', (req, res) => {
  const identifier = (req.body.identifier || '').trim();
  const password = req.body.password || '';

  const user = db
    .prepare('SELECT * FROM users WHERE login = ? OR email = ?')
    .get(identifier, identifier.toLowerCase());

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    req.session.flash = { type: 'error', text: 'Неверный логин/email или пароль.' };
    return res.redirect('/login');
  }

  req.session.user = {
    id: user.id,
    full_name: user.full_name,
    login: user.login,
    email: user.email,
    role: user.role,
  };

  req.session.flash = { type: 'success', text: 'Вы вошли в систему.' };
  res.redirect(user.role === 'ADMIN' ? '/admin' : '/my-list');
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});
// --- Каталог фильмов (READ для всех) ---
app.get('/', (req, res) => {
  const query = `
    SELECT movies.id, movies.title, movies.year, genres.name as genre_name
    FROM movies
    LEFT JOIN genres ON movies.genre_id = genres.id
    ORDER BY movies.id DESC
  `;
  const movies = db.prepare(query).all();
  res.render('index', { movies });
});
// --- CRUD фильмов (только ADMIN) ---
app.get('/add', adminRequired, (req, res) => {
  const genres = db.prepare('SELECT * FROM genres').all();
  res.render('add', { genres, errors: null, data: {} });
});

app.post('/add', adminRequired, (req, res) => {
  const { title, year, genre_id } = req.body;
  const errors = [];

  if (!title || title.trim() === '') errors.push('Название фильма обязательно.');
  if (!year || isNaN(year) || year < 1888 || year > new Date().getFullYear() + 5) {
    errors.push('Введите корректный год (число).');
  }

  if (errors.length > 0) {
    const genres = db.prepare('SELECT * FROM genres').all();
    return res.render('add', { genres, errors, data: { title, year, genre_id } });
  }

  db.prepare('INSERT INTO movies (title, year, genre_id) VALUES (?, ?, ?)').run(
    title.trim(),
    year,
    genre_id || null
  );
  res.redirect('/');
});

app.get('/movie/:id', (req, res) => {
  const movie = db
    .prepare(
      `SELECT movies.*, genres.name as genre_name
       FROM movies
       LEFT JOIN genres ON movies.genre_id = genres.id
       WHERE movies.id = ?`
    )
    .get(req.params.id);

  if (!movie) {
    return res.status(404).send('<h1>404: Фильм не найден</h1><a href="/">На главную</a>');
  }
  res.render('view', { movie });
});

app.get('/edit/:id', adminRequired, (req, res) => {
  const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(req.params.id);
  if (!movie) {
    return res.status(404).send('<h1>404: Фильм не найден</h1><a href="/">На главную</a>');
  }
  const genres = db.prepare('SELECT * FROM genres').all();
  res.render('edit', { movie, genres, errors: null });
});

app.post('/edit/:id', adminRequired, (req, res) => {
  const { title, year, genre_id } = req.body;
  const id = req.params.id;
  const errors = [];

  if (!title || title.trim() === '') errors.push('Название фильма обязательно.');
  if (!year || isNaN(year)) errors.push('Год должен быть числом.');

  if (errors.length > 0) {
    const genres = db.prepare('SELECT * FROM genres').all();
    return res.render('edit', { movie: { id, title, year, genre_id }, genres, errors });
  }

  const info = db
    .prepare('UPDATE movies SET title = ?, year = ?, genre_id = ? WHERE id = ?')
    .run(title.trim(), year, genre_id || null, id);

  if (info.changes === 0) {
    return res.status(404).send('Фильм не найден');
  }
  res.redirect('/');
});

app.post('/delete/:id', adminRequired, (req, res) => {
  db.prepare('DELETE FROM movies WHERE id = ?').run(req.params.id);
  res.redirect('/');
});
// --- Личный список просмотра USER ---
app.get('/my-list', loginRequired, (req, res) => {
  const items = db
    .prepare(
      `SELECT w.id, w.status, w.note, w.created_at,
              m.id as movie_id, m.title, m.year
       FROM watchlist w
       JOIN movies m ON m.id = w.movie_id
       WHERE w.user_id = ?
       ORDER BY w.id DESC`
    )
    .all(req.session.user.id);

  const movies = db.prepare('SELECT id, title, year FROM movies ORDER BY title').all();
  res.render('my-list', { items, movies, errors: [] });
});

app.post('/my-list/add', loginRequired, (req, res) => {
  const movie_id = req.body.movie_id;
  const note = (req.body.note || '').trim();

  const movie = db.prepare('SELECT id FROM movies WHERE id = ?').get(movie_id);
  if (!movie) {
    req.session.flash = { type: 'error', text: 'Фильм не найден.' };
    return res.redirect('/my-list');
  }

  db.prepare('INSERT INTO watchlist (user_id, movie_id, status, note) VALUES (?, ?, ?, ?)').run(
    req.session.user.id,
    movie_id,
    'NEW',
    note
  );

  req.session.flash = { type: 'success', text: 'Фильм добавлен в ваш список просмотра.' };
  res.redirect('/my-list');
});

app.get('/my-list/:id/edit', loginRequired, (req, res) => {
  const item = db
    .prepare(
      `SELECT w.*, m.title, m.year
       FROM watchlist w
       JOIN movies m ON m.id = w.movie_id
       WHERE w.id = ? AND w.user_id = ?`
    )
    .get(req.params.id, req.session.user.id);

  if (!item) {
    return res.status(403).send('<h1>403: Это не ваша запись</h1><a href="/my-list">Назад</a>');
  }

  res.render('edit-list', { item, errors: [] });
});

app.post ('/my-list/:id/edit', loginRequired, (req, res) => {
  const status = req.body.status;
  const note = (req.body.note || '').trim();
  const allowed = ['NEW', 'IN_PROGRESS', 'DONE'];
  if (!allowed.includes(status)) {
    return res.status(400).send('Недопустимый статус');
  }

  const info = db
    .prepare('UPDATE watchlist SET status = ?, note = ? WHERE id = ? AND user_id = ?')
    .run(status, note, req.params.id, req.session.user.id);

  if (info.changes === 0) {
    return res.status(403).send('<h1>403: Чужая запись или не найдена</h1>');
  }

  req.session.flash = { type: 'success', text: 'Запись обновлена.' };
  res.redirect('/my-list');
});

app.post('/my-list/:id/delete', loginRequired, (req, res) => {
  const info = db
    .prepare('DELETE FROM watchlist WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.session.user.id);

  if (info.changes === 0) {
    return res.status(403).send('<h1>403: Нельзя удалить чужую запись</h1>');
  }

  req.session.flash = { type: 'success', text: 'Фильм удалён из списка.' };
  res.redirect('/my-list');
});
// --- Админ-панель ---
app.get('/admin', adminRequired, (req, res) => {
  const items = db
    .prepare(
      `SELECT w.id, w.status, w.note, w.created_at,
              u.login, u.full_name, u.email,
              m.title, m.year
       FROM watchlist w
       JOIN users u ON u.id = w.user_id
       JOIN movies m ON m.id = w.movie_id
       ORDER BY w.id DESC`
    )
    .all();

  res.render('admin', { items });
});

app.post('/admin/watchlist/:id/status', adminRequired, (req, res) => {
  const status = req.body.status;
  const allowed = ['NEW', 'IN_PROGRESS', 'DONE'];

  if (!allowed.includes(status)) {
    return res.status(400).send('Недопустимый статус');
  }

  const info = db
    .prepare('UPDATE watchlist SET status = ? WHERE id = ?')
    .run(status, req.params.id);

  if (info.changes === 0) {
    return res.status(404).send('Запись не найдена');
  }

  req.session.flash = { type: 'success', text: 'Статус записи обновлён.' };
  res.redirect('/admin');
});

app.listen(port, () => {
  console.log(`Сервер запущен на http://localhost:${port}`);
=======
// app.js
const express = require('express');
const db = require('./db');
const app = express();
const port = 3000;

// Настройка EJS и статики
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// 1. READ (Список всех фильмов) - GET
app.get('/', (req, res) => {
    const query = `
        SELECT movies.id, movies.title, movies.year, genres.name as genre_name 
        FROM movies 
        LEFT JOIN genres ON movies.genre_id = genres.id
        ORDER BY movies.id DESC
    `;
    const movies = db.prepare(query).all();
    res.render('index', { movies });
});

// 2. CREATE (Страница добавления) - GET
app.get('/add', (req, res) => {
    const genres = db.prepare('SELECT * FROM genres').all();
    res.render('add', { genres, errors: null, data: {} });
});

// 3. CREATE (Обработка формы) - POST
app.post('/add', (req, res) => {
    const { title, year, genre_id } = req.body;
    const errors = [];

    // Серверная валидация
    if (!title || title.trim() === '') errors.push('Название фильма обязательно.');
    if (!year || isNaN(year) || year < 1888 || year > new Date().getFullYear() + 5) {
        errors.push('Введите корректный год (число).');
    }

    if (errors.length > 0) {
        const genres = db.prepare('SELECT * FROM genres').all();
        // Возвращаем форму с ошибками и сохраненными данными
        return res.render('add', { genres, errors, data: { title, year, genre_id } });
    }

    const insert = db.prepare('INSERT INTO movies (title, year, genre_id) VALUES (?, ?, ?)');
    insert.run(title, year, genre_id || null);
    res.redirect('/');
});

// 4. READ (Просмотр одного фильма) - GET
app.get('/movie/:id', (req, res) => {
    const movie = db.prepare(`
        SELECT movies.*, genres.name as genre_name 
        FROM movies 
        LEFT JOIN genres ON movies.genre_id = genres.id 
        WHERE movies.id = ?
    `).get(req.params.id);

    // Обработка несуществующего ID
    if (!movie) {
        return res.status(404).send('<h1>404: Фильм не найден</h1><a href="/">На главную</a>');
    }
    res.render('view', { movie });
});

// 5. UPDATE (Страница редактирования) - GET
app.get('/edit/:id', (req, res) => {
    const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(req.params.id);
    if (!movie) {
        return res.status(404).send('<h1>404: Фильм не найден</h1><a href="/">На главную</a>');
    }
    const genres = db.prepare('SELECT * FROM genres').all();
    res.render('edit', { movie, genres, errors: null });
});

// 6. UPDATE (Обработка формы) - POST
app.post('/edit/:id', (req, res) => {
    const { title, year, genre_id } = req.body;
    const id = req.params.id;
    const errors = [];

    if (!title || title.trim() === '') errors.push('Название фильма обязательно.');
    if (!year || isNaN(year)) errors.push('Год должен быть числом.');

    if (errors.length > 0) {
        const genres = db.prepare('SELECT * FROM genres').all();
        return res.render('edit', { movie: { id, title, year, genre_id }, genres, errors });
    }

    const update = db.prepare('UPDATE movies SET title = ?, year = ?, genre_id = ? WHERE id = ?');
    const info = update.run(title, year, genre_id || null, id);

    if (info.changes === 0) {
        return res.status(404).send('Фильм не найден');
    }
    res.redirect('/');
});

// 7. DELETE - POST
app.post('/delete/:id', (req, res) => {
    const deleteStmt = db.prepare('DELETE FROM movies WHERE id = ?');
    deleteStmt.run(req.params.id);
    res.redirect('/');
});

app.listen(port, () => {
    console.log(`Сервер запущен на http://localhost:${port}`);
>>>>>>> dcff6c60792bc5c1e05da7e1b4e58d2bfea8c7d8
});