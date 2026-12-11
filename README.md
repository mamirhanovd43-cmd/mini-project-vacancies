# Вакансиялар (мини-жоба, 21-нұсқа)

Деректер қорымен жұмыс істейтін веб-қосымша: **PostgreSQL → Express (REST API) → браузер (fetch + DOM)**.

Кесте: `vacancies` (title, company, salary, city).
Қосымша функция: қала бойынша сүзу, лауазым бойынша іздеу, орташа жалақы статистикасы.

## Іске қосу
1. `npm install`
2. PostgreSQL-де `CREATE DATABASE mini_project;` орындап, `schema.sql` файлын осы қорда іске қосыңыз
   (`psql -U postgres -d mini_project -f schema.sql`).
3. `.env` файлындағы `DB_PASSWORD` мәнін өз құпиясөзіңізге ауыстырыңыз.
4. `node server.js`
5. Браузерде http://localhost:3000 ашыңыз.

## API маршруттары
| Әдіс | Маршрут | Сипаттамасы |
| --- | --- | --- |
| GET | /api/health | Сервер күйін тексеру |
| GET | /api/vacancies | Барлық вакансия (`?city=Алматы`, `?search=әзірлеуші`) |
| GET | /api/vacancies/stats | Саны және орташа жалақы (`?city=` қосуға болады) |
| GET | /api/vacancies/cities | Қалалар тізімі |
| GET | /api/vacancies/:id | Бір вакансия (жоқ болса 404) |
| POST | /api/vacancies | Қосу (201; қате деректерде 400) |
| PUT | /api/vacancies/:id | Өзгерту (400 / 404) |
| DELETE | /api/vacancies/:id | Өшіру (жоқ болса 404) |
