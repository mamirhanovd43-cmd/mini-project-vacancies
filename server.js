require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const TOKEN_SECRET = process.env.TOKEN_SECRET || 'change-me';

// ---------- көмекші функциялар ----------
const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ error: 'Сервер қатесі' });
};

// :id тек бүтін сан болуы керек, әйтпесе 404
app.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) return res.status(404).json({ error: 'Табылмады' });
  next();
});

function validateVacancy(body) {
  const { title, company, salary, city } = body;
  if (!title || !String(title).trim()) return 'title міндетті';
  if (!company || !String(company).trim()) return 'company міндетті';
  if (!city || !String(city).trim()) return 'city міндетті';
  if (salary === undefined || salary === '' || isNaN(Number(salary)) || Number(salary) < 0) {
    return 'salary теріс емес сан болуы керек';
  }
  return null;
}

// ---------- әкімші авторизациясы ----------
const makeToken = () =>
  crypto.createHmac('sha256', TOKEN_SECRET + ADMIN_PASSWORD).update('admin').digest('hex');

function adminOnly(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const a = Buffer.from(token);
  const b = Buffer.from(makeToken());
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
  res.status(401).json({ error: 'Рұқсат жоқ' });
}

app.post('/api/login', (req, res) => {
  if (req.body && req.body.password === ADMIN_PASSWORD) {
    return res.json({ token: makeToken() });
  }
  res.status(401).json({ error: 'Құпиясөз қате' });
});

app.get('/api/admin/check', adminOnly, (req, res) => res.json({ ok: true }));

// ---------- ашық маршруттар (пайдаланушы) ----------
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', project: 'Вакансиялар' });
});

// Статистика (/:id маршрутынан БҰРЫН тұруы керек!)
app.get('/api/vacancies/stats', async (req, res) => {
  const { city } = req.query;
  const sql =
    'SELECT COUNT(*) AS total, COALESCE(AVG(salary),0) AS avg_salary, ' +
    'COALESCE(MAX(salary),0) AS max_salary, COALESCE(MIN(salary),0) AS min_salary FROM vacancies';
  try {
    const result = city
      ? await pool.query(sql + ' WHERE city = $1', [city])
      : await pool.query(sql);
    const r = result.rows[0];
    res.json({
      total: Number(r.total),
      avg_salary: Math.round(Number(r.avg_salary)),
      max_salary: Number(r.max_salary),
      min_salary: Number(r.min_salary),
    });
  } catch (err) {
    serverError(res, err);
  }
});

app.get('/api/vacancies/cities', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT city FROM vacancies ORDER BY city');
    res.json(result.rows.map(r => r.city));
  } catch (err) {
    serverError(res, err);
  }
});

// READ: ?city= дәл сүзу, ?search= лауазым бойынша іздеу
app.get('/api/vacancies', async (req, res) => {
  const { city, search } = req.query;
  const conditions = [];
  const params = [];
  if (city) {
    params.push(city);
    conditions.push('city = $' + params.length);
  }
  if (search) {
    params.push('%' + search + '%');
    conditions.push('title ILIKE $' + params.length);
  }
  const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
  try {
    const result = await pool.query('SELECT * FROM vacancies' + where + ' ORDER BY id', params);
    res.json(result.rows);
  } catch (err) {
    serverError(res, err);
  }
});

app.get('/api/vacancies/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM vacancies WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Табылмады' });
    res.json(result.rows[0]);
  } catch (err) {
    serverError(res, err);
  }
});

// Пайдаланушы өтініш қалдырады
app.post('/api/applications', async (req, res) => {
  const { vacancy_id, name, phone } = req.body;
  if (!name || !String(name).trim() || !phone || !String(phone).trim()) {
    return res.status(400).json({ error: 'name және phone міндетті' });
  }
  if (!/^\d+$/.test(String(vacancy_id))) {
    return res.status(400).json({ error: 'vacancy_id қате' });
  }
  try {
    const v = await pool.query('SELECT title, company FROM vacancies WHERE id = $1', [vacancy_id]);
    if (v.rows.length === 0) return res.status(404).json({ error: 'Вакансия табылмады' });
    const title = v.rows[0].title + ' · ' + v.rows[0].company;
    const result = await pool.query(
      'INSERT INTO applications (vacancy_id, vacancy_title, name, phone) VALUES ($1, $2, $3, $4) RETURNING *',
      [vacancy_id, title, name.trim(), phone.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    serverError(res, err);
  }
});

// ---------- тек әкімші ----------
app.post('/api/vacancies', adminOnly, async (req, res) => {
  const error = validateVacancy(req.body);
  if (error) return res.status(400).json({ error });
  const { title, company, salary, city } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO vacancies (title, company, salary, city) VALUES ($1, $2, $3, $4) RETURNING *',
      [title.trim(), company.trim(), salary, city.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    serverError(res, err);
  }
});

app.put('/api/vacancies/:id', adminOnly, async (req, res) => {
  const error = validateVacancy(req.body);
  if (error) return res.status(400).json({ error });
  const { title, company, salary, city } = req.body;
  try {
    const result = await pool.query(
      'UPDATE vacancies SET title = $1, company = $2, salary = $3, city = $4 WHERE id = $5 RETURNING *',
      [title.trim(), company.trim(), salary, city.trim(), req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Табылмады' });
    res.json(result.rows[0]);
  } catch (err) {
    serverError(res, err);
  }
});

app.delete('/api/vacancies/:id', adminOnly, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM vacancies WHERE id = $1 RETURNING *', [
      req.params.id,
    ]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Табылмады' });
    res.json({ deleted: result.rows[0] });
  } catch (err) {
    serverError(res, err);
  }
});

app.get('/api/applications', adminOnly, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM applications ORDER BY id DESC');
    res.json(result.rows);
  } catch (err) {
    serverError(res, err);
  }
});

app.delete('/api/applications/:id', adminOnly, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM applications WHERE id = $1 RETURNING *', [
      req.params.id,
    ]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Табылмады' });
    res.json({ deleted: result.rows[0] });
  } catch (err) {
    serverError(res, err);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Сервер http://localhost:' + PORT + ' мекенжайында жұмыс істеп тұр');
});
