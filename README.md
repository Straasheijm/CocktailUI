# ReShape
Raspberry Pi cocktail machine UI with a local API, MariaDB schema, and a touch-friendly jQuery interface.

## Quick start (mock data)
```bash
npm install
npm start
```
Open `http://localhost:3000`.

The server defaults to mock mode when no database configuration is provided. This is useful for UI demos or local development without hardware.

## MariaDB setup
1. Create a database (example: `reshape`).
2. Apply the schema and seed data:

```bash
mysql -u root -p reshape < db/schema.sql
mysql -u root -p reshape < db/seed.sql
```

3. Start the server with environment variables:

```bash
DB_HOST=127.0.0.1 \
DB_USER=root \
DB_PASSWORD=yourpassword \
DB_NAME=reshape \
npm start
```

## API overview
- `GET /api/cocktails` — list enabled cocktails.
- `GET /api/cocktails/:id` — cocktail details + steps.
- `POST /api/cocktails/:id/start` — create a preparation job.
- `GET /api/jobs/:job_id` — check status + progress.
- `POST /api/jobs/:job_id/cancel` — cancel job (optional).

## Frontend notes
- Single-page UI with jQuery-style helpers in `public/vendor/jquery-3.7.1.min.js` to keep the kiosk experience offline-friendly.
- Static assets live in `public/`.

## Hardware integration
The backend stubs job progression in `server.js`. Replace `runJob` with GPIO or controller logic to drive pumps/valves and update the `jobs` table with real progress.
