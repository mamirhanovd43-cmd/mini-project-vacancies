require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Қатені өңдеу үшін көмекші функциялар
const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ error: 'Сервер қатесі' });
};

// Міндетті өрістерді тексеру (POST және PUT үшін)
function validate(body) {
  const { title, company, salary, city } = body;
  if (!title || !String(title).trim()) return 'title міндетті';
  if (!company || !String(company).trim()) return 'company міндетті';
  if (!city || !String(city).trim()) return 'city міндетті';
  if (salary === undefined || salary === '' || isNaN(Number(salary)) || Number(salary) < 0) {
    return 'salary теріс емес сан болуы керек';
  }
  return null;
}

// 1-тапсырма: сервер жұмысын тексеру
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', project: 'Вакансиялар' });
});

// 5-тапсырма: статистика (/:id маршрутынан БҰРЫН тұруы керек!)
// ?city= берілсе, сол қала бойынша есептейді
app.get('/api/vacancies/stats', async (req, res) => {
  const { city } = req.query;
  try {
    let result;
    if (city) {
      result = await pool.query(
        'SELECT COUNT(*) AS total, AVG(salary) AS avg_salary FROM vacancies WHERE city = $1',
        [city]
      );
    } else {
      result = await pool.query(
        'SELECT COUNT(*) AS total, AVG(salary) AS avg_salary FROM vacancies'
      );
    }
    const row = result.rows[0];
    res.json({
      total: Number(row.total),
      avg_salary: row.avg_salary === null ? 0 : Math.round(Number(row.avg_salary)),
    });
  } catch (err) {
    serverError(res, err);
  }
});

// Қалалар тізімі (сүзгі таңдауы үшін)
app.get('/api/vacancies/cities', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT city FROM vacancies ORDER BY city');
    res.json(result.rows.map(r => r.city));
  } catch (err) {
    serverError(res, err);
  }
});

// READ: барлық жазбалар (?city= дәл сүзу, ?search= атауы бойынша іздеу)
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

// READ: біреуін оқу
app.get('/api/vacancies/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM vacancies WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Табылмады' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    serverError(res, err);
  }
});

// CREATE: жаңа жазба
app.post('/api/vacancies', async (req, res) => {
  const error = validate(req.body);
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

// UPDATE: жазбаны өзгерту
app.put('/api/vacancies/:id', async (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const { title, company, salary, city } = req.body;
  try {
    const result = await pool.query(
      'UPDATE vacancies SET title = $1, company = $2, salary = $3, city = $4 WHERE id = $5 RETURNING *',
      [title.trim(), company.trim(), salary, city.trim(), req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Табылмады' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    serverError(res, err);
  }
});

// DELETE: жазбаны өшіру
app.delete('/api/vacancies/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM vacancies WHERE id = $1 RETURNING *', [
      req.params.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Табылмады' });
    }
    res.json({ deleted: result.rows[0] });
  } catch (err) {
    serverError(res, err);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Сервер http://localhost:' + PORT + ' мекенжайында жұмыс істеп тұр');
});
