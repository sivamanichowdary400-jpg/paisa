# Paisa: personal expense and budget tracker
React + Flask (OOP) + MySQL (mysql-connector-python, Python's equivalent of JDBC/PDBC).

## Deploy with Docker
    cp .env.example .env     # set both secrets
    docker compose up --build -d
Open http://localhost:5000. On a public server, put HTTPS in front (Caddy, Nginx or your host's TLS).

## Run locally without Docker
1. In MySQL: `CREATE DATABASE paisa;` (tables are created on startup)
2. Create `backend/.env` with SECRET_KEY, DB_USER, DB_PASSWORD
3. `cd backend && pip install -r requirements.txt && python app.py`
4. `cd frontend && npm install && npm run dev`, then open http://localhost:5173

## Structure
`Database` (pool, queries) -> `AuthService`, `TransactionService`, `BudgetService` -> Flask routes in `app.py`.

## API
POST /api/register, /api/login. With a Bearer token: GET /api/summary?month=YYYY-MM,
POST /api/transactions, PUT|DELETE /api/transactions/{id}, PUT /api/budgets.
