const API = '/api/vacancies';
const tbody = document.getElementById('list');
const emptyMsg = document.getElementById('empty');
const cityFilter = document.getElementById('cityFilter');
const searchInput = document.getElementById('search');

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function formatSalary(value) {
  return Number(value).toLocaleString('ru-RU') + ' ₸';
}

// Қалалар тізімін сүзгіге жүктеу
async function loadCities() {
  const res = await fetch(API + '/cities');
  const cities = await res.json();
  const current = cityFilter.value;
  cityFilter.innerHTML = '';
  const all = document.createElement('option');
  all.value = '';
  all.textContent = 'Барлық қалалар';
  cityFilter.appendChild(all);
  cities.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    cityFilter.appendChild(opt);
  });
  cityFilter.value = cities.includes(current) ? current : '';
}

// Тізімді жүктеу (сүзгі мен іздеуді ескере отырып)
async function loadItems() {
  const params = new URLSearchParams();
  if (cityFilter.value) params.set('city', cityFilter.value);
  if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
  const query = params.toString() ? '?' + params.toString() : '';

  const res = await fetch(API + query);
  const items = await res.json();

  tbody.innerHTML = '';
  emptyMsg.hidden = items.length > 0;
  items.forEach(item => {
    const tr = document.createElement('tr');
    tr.append(
      cell(item.id),
      cell(item.title),
      cell(item.company),
      cell(formatSalary(item.salary)),
      cell(item.city)
    );
    const btn = document.createElement('button');
    btn.textContent = 'Өшіру';
    btn.dataset.id = item.id;
    const td = document.createElement('td');
    td.appendChild(btn);
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
}

// Статистика: жазба саны және орташа жалақы (таңдалған қала бойынша)
async function loadStats() {
  const q = cityFilter.value ? '?city=' + encodeURIComponent(cityFilter.value) : '';
  const res = await fetch(API + '/stats' + q);
  const s = await res.json();
  const where = cityFilter.value ? cityFilter.value + ' қаласы бойынша' : 'Барлық қала бойынша';
  document.getElementById('stats').textContent =
    where + ': вакансия саны — ' + s.total + ', орташа жалақы — ' + formatSalary(s.avg_salary);
}

async function refresh() {
  await loadCities();
  await loadItems();
  await loadStats();
}

document.getElementById('addBtn').addEventListener('click', async () => {
  const title = document.getElementById('title').value.trim();
  const company = document.getElementById('company').value.trim();
  const salary = document.getElementById('salary').value;
  const city = document.getElementById('city').value.trim();

  if (!title || !company || !city || salary === '') {
    alert('Барлық өрісті толтырыңыз');
    return;
  }

  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, company, salary, city })
  });
  if (!res.ok) {
    const err = await res.json();
    alert(err.error || 'Қате');
    return;
  }
  ['title', 'company', 'salary', 'city'].forEach(id => (document.getElementById(id).value = ''));
  refresh();
});

tbody.addEventListener('click', async (e) => {
  if (e.target.tagName === 'BUTTON') {
    await fetch(API + '/' + e.target.dataset.id, { method: 'DELETE' });
    refresh();
  }
});

document.getElementById('searchBtn').addEventListener('click', () => {
  loadItems();
  loadStats();
});
cityFilter.addEventListener('change', () => {
  loadItems();
  loadStats();
});
document.getElementById('resetBtn').addEventListener('click', () => {
  searchInput.value = '';
  cityFilter.value = '';
  loadItems();
  loadStats();
});

refresh();
