const express = require("express");
const { Pool } = require("pg");

const PORT = process.env.PORT || 3000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
});

const app = express();
app.use(express.json());

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (e) {
    res.status(503).json({ status: "db_unavailable" });
  }
});

app.get("/notes", async (_req, res) => {
  const { rows } = await pool.query(
    "SELECT id, text, created_at FROM notes ORDER BY id DESC LIMIT 100"
  );
  res.json(rows);
});

app.post("/notes", async (req, res) => {
  const text = req.body && req.body.text;
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "text is required" });
  }
  const { rows } = await pool.query(
    "INSERT INTO notes (text) VALUES ($1) RETURNING id, text, created_at",
    [text.trim()]
  );
  res.status(201).json(rows[0]);
});

async function initDb(retries = 20) {

  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS notes (
        id SERIAL PRIMARY KEY,
        text TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      return;
    } catch (e) {
      console.log(`DB not ready (${i}/${retries}): ${e.message}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw new Error("Database unavailable");
}

initDb()
  .then(() => {
    const server = app.listen(PORT, () => console.log(`Listening on ${PORT}`));
    process.on("SIGTERM", () => server.close(() => pool.end()));
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
