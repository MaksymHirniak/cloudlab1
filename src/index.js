const express = require("express");
const { Pool } = require("pg");

const PORT = process.env.PORT || 3000;
const CACHE_ENABLED = process.env.CACHE_ENABLED === "true";
const CACHE_TTL_MS = (Number(process.env.CACHE_TTL_SECONDS) || 45) * 1000;
const cache = new Map();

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
  const cacheKey = "notes:all";

  if (CACHE_ENABLED) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.set("X-Cache", "HIT");
      return res.json(cached.value);
    }
  }

  const { rows } = await pool.query(
    "SELECT id, text, created_at FROM notes ORDER BY id DESC LIMIT 100",
  );

  if (CACHE_ENABLED) {
    cache.set(cacheKey, {
      value: rows,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  res.set("X-Cache", "MISS");
  res.json(rows);
});

app.get("/notes/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "invalid id" });
  }

  const { rows } = await pool.query(
    "SELECT id, text, created_at FROM notes WHERE id = $1",
    [id],
  );

  if (!rows.length) {
    return res.status(404).json({ error: "not found" });
  }

  res.json(rows[0]);
});

app.post("/notes", async (req, res) => {
  const text = req.body && req.body.text;
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "text is required" });
  }
  const { rows } = await pool.query(
    "INSERT INTO notes (text) VALUES ($1) RETURNING id, text, created_at",
    [text.trim()],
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
