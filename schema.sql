-- Деректер қорын жасау (postgres пайдаланушысымен бір рет орындалады):
-- CREATE DATABASE mini_project;
-- \c mini_project

DROP TABLE IF EXISTS vacancies;

CREATE TABLE vacancies (
  id         SERIAL PRIMARY KEY,
  title      VARCHAR(100) NOT NULL,
  company    VARCHAR(100) NOT NULL,
  salary     NUMERIC(10,2) NOT NULL CHECK (salary >= 0),
  city       VARCHAR(50)  NOT NULL DEFAULT 'Астана',
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO vacancies (title, company, salary, city) VALUES
  ('Frontend әзірлеуші', 'Kaspi Lab',      650000, 'Алматы'),
  ('Backend әзірлеуші',  'Choco Tech',     720000, 'Алматы'),
  ('Деректер талдаушысы','Beeline',        480000, 'Астана'),
  ('QA инженері',        'Kolesa Group',   420000, 'Астана'),
  ('Жүйелік әкімші',     'Қазақтелеком',   380000, 'Шымкент'),
  ('Маркетолог',         'Magnum',         350000, 'Қарағанды');

SELECT * FROM vacancies;
