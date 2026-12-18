# Notes API

Мінімальний REST API (Node.js + Express + PostgreSQL) для лабораторної роботи
«Розгортання застосунку на хмарному провайдері».

**Публічна адреса:** _(вказати після `terraform apply`)_

## Ендпоінти
- `GET /health` — перевірка стану застосунку і бази
- `GET /notes` — список нотаток
- `POST /notes` — створити нотатку, тіло `{"text": "..."}`

## Локальний запуск
```bash
docker compose up --build
curl -X POST localhost:3000/notes -H "Content-Type: application/json" -d '{"text":"hello"}'
curl localhost:3000/notes
```
Дані бази зберігаються у volume `pgdata` і переживають `docker compose down`
(видаляються лише з `-v`).

## Структура
```
src/index.js    код застосунку
Dockerfile      образ (node:22.12-bookworm-slim, не-root, залежності окремим шаром)
compose.yaml    застосунок + Postgres + volume
terraform/      інфраструктура AWS (ECR, RDS, ECS Fargate)
```
