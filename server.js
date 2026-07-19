const express = require('express');
const path = require('path');
const db = require('./database');
const urlRoutes = require('./routes/urls');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API routes (create / retrieve-info / update / delete / stats)
app.use('/api', urlRoutes);

// Public redirect route — GET /:shortCode -> 302 to original URL
// This also counts as an "access" and bumps the click counter.
app.get('/:shortCode', (req, res, next) => {
  const { shortCode } = req.params;

  // let real static/API-like paths fall through (favicon etc.)
  if (shortCode === 'favicon.ico') return next();

  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(shortCode);
  if (!row) {
    return res.status(404).json({ error: 'Short URL not found.' });
  }

  db.prepare(
    `UPDATE urls SET clicks = clicks + 1, last_accessed_at = datetime('now') WHERE short_code = ?`
  ).run(shortCode);

  return res.redirect(302, row.original_url);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`URL shortener running on http://localhost:${PORT}`);
});
