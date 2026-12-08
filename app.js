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
});