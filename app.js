// ---------- Клиент жағы: fetch + DOM ----------
const API = '/api';
const $ = id => document.getElementById(id);
let isAdmin = false, token = '', editingId = null, applyFor = null, list = [];

try { token = sessionStorage.getItem('vac-token') || ''; } catch (e) {}

const fmt = n => Math.round(Number(n)).toLocaleString('ru-RU') + ' ₸';
function toast(t) {
  const el = $('toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800);
}

// Серверге сұраныс: әкімші болса токенді қосады
async function api(path, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(API + path, { ...opt, headers });
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    if (res.status === 401 && isAdmin) setRole(false, '');
    throw new Error((data && data.error) || 'Қате');
  }
  return data;
}

function td(text, cls) { const t = document.createElement('td'); t.textContent = text; if (cls) t.className = cls; return t; }
function btn(text, act, id, cls) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
  b.dataset.act = act; b.dataset.id = id; if (cls) b.className = cls; return b;
}
const query = () => {
  const p = new URLSearchParams();
  if ($('cityFilter').value) p.set('city', $('cityFilter').value);
  if ($('search').value.trim()) p.set('search', $('search').value.trim());
  const s = p.toString(); return s ? '?' + s : '';
};

async function loadCities() {
  const cities = await api('/vacancies/cities');
  const sel = $('cityFilter'), cur = sel.value;
  sel.innerHTML = '';
  const all = document.createElement('option'); all.value = ''; all.textContent = 'Барлық қалалар'; sel.appendChild(all);
  cities.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o); });
  sel.value = cities.includes(cur) ? cur : '';
  const dl = $('cityList'); dl.innerHTML = '';
  cities.forEach(c => { const o = document.createElement('option'); o.value = c; dl.appendChild(o); });
}

async function loadList() {
  list = await api('/vacancies' + query());
  const body = $('list'); body.innerHTML = '';
  list.forEach(i => {
    const tr = document.createElement('tr');
    tr.append(td(i.id), td(i.title, 't'), td(i.company), td(fmt(i.salary), 'sal'));
    const cc = document.createElement('td'), p = document.createElement('span');
    p.className = 'pill'; p.textContent = i.city; cc.appendChild(p); tr.appendChild(cc);
    const ab = document.createElement('td'), w = document.createElement('div'); w.className = 'rowbtns';
    if (isAdmin) w.append(btn('Өзгерту', 'edit', i.id), btn('Өшіру', 'del', i.id, 'del'));
    else w.append(btn('Өтініш беру', 'apply', i.id, 'primary'));
    ab.appendChild(w); tr.appendChild(ab); body.appendChild(tr);
  });
  $('empty').hidden = list.length > 0;
  $('emptyText').textContent = 'Ештеңе табылмады. Іздеу немесе сүзгіні өзгертіңіз.';
}

async function loadStats() {
  const c = $('cityFilter').value;
  const s = await api('/vacancies/stats' + (c ? '?city=' + encodeURIComponent(c) : ''));
  $('sAvg').textContent = fmt(s.avg_salary);
  $('sAvgL').textContent = c ? c + ' бойынша орташа жалақы' : 'Орташа жалақы';
  $('sTotal').textContent = s.total;
  $('sMax').textContent = fmt(s.max_salary);
  $('sMin').textContent = fmt(s.min_salary);
}

async function loadApps() {
  const apps = await api('/applications');
  $('appCount').textContent = apps.length;
  const body = $('appList'); body.innerHTML = '';
  apps.forEach(a => {
    const tr = document.createElement('tr');
    tr.append(td(new Date(a.created_at).toLocaleDateString('ru-RU')), td(a.vacancy_title, 't'), td(a.name), td(a.phone));
    const ab = document.createElement('td'), w = document.createElement('div'); w.className = 'rowbtns';
    w.appendChild(btn('Өшіру', 'delapp', a.id, 'del')); ab.appendChild(w); tr.appendChild(ab); body.appendChild(tr);
  });
  $('appEmpty').hidden = apps.length > 0;
}

async function refresh() {
  try {
    await loadCities(); await loadList(); await loadStats();
    if (isAdmin) await loadApps();
  } catch (e) { toast(e.message); }
}

function resetForm() {
  editingId = null;
  ['title', 'company', 'salary', 'city'].forEach(id => $(id).value = '');
  $('formTitle').textContent = 'Жаңа вакансия'; $('saveBtn').textContent = 'Қосу';
  $('cancelBtn').hidden = true; $('msg').textContent = '';
}
function closeApply() { applyFor = null; $('applyCard').hidden = true; $('aName').value = ''; $('aPhone').value = ''; $('aMsg').textContent = ''; }

function showTab(t) {
  $('vacView').hidden = t !== 'vac'; $('appsView').hidden = t !== 'apps';
  $('tabVac').className = t === 'vac' ? 'on' : ''; $('tabApps').className = t === 'apps' ? 'on' : '';
  if (t === 'apps') loadApps().catch(e => toast(e.message));
}

function setRole(admin, newToken) {
  isAdmin = admin; token = newToken;
  try { sessionStorage.setItem('vac-token', newToken); } catch (e) {}
  $('roleBadge').textContent = admin ? 'Әкімші' : 'Пайдаланушы';
  $('roleBadge').className = 'badge' + (admin ? ' admin' : '');
  $('loginBtn').hidden = admin; $('logoutBtn').hidden = !admin;
  $('tabs').hidden = !admin; $('formCard').hidden = !admin; $('loginCard').hidden = true;
  if (!admin) { showTab('vac'); resetForm(); }
  closeApply(); refresh();
}

// ---------- кіру / шығу ----------
$('loginBtn').addEventListener('click', () => { $('loginCard').hidden = false; $('pass').focus(); });
$('cancelLoginBtn').addEventListener('click', () => { $('loginCard').hidden = true; $('pass').value = ''; $('loginMsg').textContent = ''; });
async function tryLogin() {
  try {
    const r = await api('/login', { method: 'POST', body: JSON.stringify({ password: $('pass').value }) });
    $('pass').value = ''; $('loginMsg').textContent = '';
    setRole(true, r.token); toast('Әкімші ретінде кірдіңіз');
  } catch (e) { $('loginMsg').textContent = e.message; }
}
$('enterBtn').addEventListener('click', tryLogin);
$('pass').addEventListener('keydown', e => { if (e.key === 'Enter') tryLogin(); });
$('logoutBtn').addEventListener('click', () => { setRole(false, ''); toast('Шықтыңыз'); });
$('tabVac').addEventListener('click', () => showTab('vac'));
$('tabApps').addEventListener('click', () => showTab('apps'));

// ---------- қосу / өзгерту (әкімші) ----------
$('saveBtn').addEventListener('click', async () => {
  const title = $('title').value.trim(), company = $('company').value.trim();
  const city = $('city').value.trim(), salary = $('salary').value;
  if (!title || !company || !city || salary === '') { $('msg').textContent = 'Барлық өрісті толтырыңыз'; return; }
  try {
    const body = JSON.stringify({ title, company, salary, city });
    if (editingId !== null) await api('/vacancies/' + editingId, { method: 'PUT', body });
    else await api('/vacancies', { method: 'POST', body });
    toast(editingId !== null ? 'Өзгертілді' : 'Қосылды');
    resetForm(); refresh();
  } catch (e) { $('msg').textContent = e.message; }
});
$('cancelBtn').addEventListener('click', resetForm);

// ---------- кестедегі батырмалар (event delegation) ----------
$('list').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = Number(b.dataset.id), act = b.dataset.act;
  const it = list.find(x => x.id === id);
  if (act === 'del') {
    try { await api('/vacancies/' + id, { method: 'DELETE' }); toast('Өшірілді'); refresh(); }
    catch (err) { toast(err.message); }
  } else if (act === 'edit' && it) {
    editingId = id;
    $('title').value = it.title; $('company').value = it.company; $('salary').value = Number(it.salary); $('city').value = it.city;
    $('formTitle').textContent = 'Вакансияны өзгерту (ID ' + id + ')'; $('saveBtn').textContent = 'Сақтау';
    $('cancelBtn').hidden = false; $('msg').textContent = '';
    $('title').focus(); window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (act === 'apply' && it) {
    applyFor = id; $('applyTitle').textContent = 'Өтініш: ' + it.title + ' · ' + it.company;
    $('applyCard').hidden = false; $('aName').focus(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

// ---------- өтініш жіберу (пайдаланушы) ----------
$('sendApplyBtn').addEventListener('click', async () => {
  const name = $('aName').value.trim(), phone = $('aPhone').value.trim();
  if (!name || !phone) { $('aMsg').textContent = 'Аты-жөні мен телефонды толтырыңыз'; return; }
  try {
    await api('/applications', { method: 'POST', body: JSON.stringify({ vacancy_id: applyFor, name, phone }) });
    closeApply(); toast('Өтініш жіберілді');
  } catch (e) { $('aMsg').textContent = e.message; }
});
$('cancelApplyBtn').addEventListener('click', closeApply);
$('appList').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  try { await api('/applications/' + b.dataset.id, { method: 'DELETE' }); toast('Өтініш өшірілді'); loadApps(); }
  catch (err) { toast(err.message); }
});

// ---------- іздеу, сүзу, тақырып ----------
$('search').addEventListener('input', () => { loadList().catch(() => {}); });
$('cityFilter').addEventListener('change', () => { loadList().catch(() => {}); loadStats().catch(() => {}); });
$('resetBtn').addEventListener('click', () => { $('search').value = ''; $('cityFilter').value = ''; loadList(); loadStats(); });
$('themeBtn').addEventListener('click', () => {
  const r = document.documentElement;
  const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = dark ? 'light' : 'dark';
});

// ---------- іске қосу: токен жарамды ма, тексереміз ----------
(async () => {
  if (token) {
    try { await api('/admin/check'); setRole(true, token); return; } catch (e) {}
  }
  setRole(false, '');
})();
