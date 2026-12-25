# Lumière Nail Spa

Booking site for Lumière Nail Spa in Nairobi.

## Run locally

1. Copy `server/.env.example` to `server/.env` and fill in the database and secret values.
2. Copy `client/Nailsspar/.env.example` to `client/Nailsspar/.env`.
3. Start the API from `server`:

```bash
npm install
npm start
```

4. Start the client from `client/Nailsspar`:

```bash
npm install
npm run dev
```

The client runs on http://localhost:5174 and talks to the API on http://localhost:5000.
