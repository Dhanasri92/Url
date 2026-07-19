const express = require('express');
const { nanoid } = require('nanoid');
const db = require('../database');

const router = express.Router();

const CODE_LENGTH = 7;
const CUSTOM_CODE_RE = /^[a-zA-Z0-9_-]{3,32}$/;

function isValidUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function toResponseShape(row, req) {
  return {
    shortCode: row.short_code,
    shortUrl: `${req.protocol}://${req.get('host')}/${row.short_code}`,
    originalUrl: row.original_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    clicks: row.clicks,
    lastAccessedAt: row.last_accessed_at,
  };
}

// ---------- CREATE ----------
// POST /api/urls  { url, customCode? }
router.post('/urls', (req, res) => {
  const { url, customCode } = req.body || {};

  if (!url || !isValidUrl(url)) {
    return res.status(400).json({ error: 'A valid "url" (http/https) is required.' });
  }

  let shortCode = customCode;

  if (shortCode) {
    if (!CUSTOM_CODE_RE.test(shortCode)) {
      return res.status(400).json({
        error: 'customCode must be 3-32 chars: letters, numbers, "-" or "_" only.',
      });
    }
    const exists = db.prepare('SELECT 1 FROM urls WHERE short_code = ?').get(shortCode);
    if (exists) {
      return res.status(409).json({ error: `Short code "${shortCode}" is already taken.` });
    }
  } else {
    // generate a unique random code, retry on rare collision
    do {
      shortCode = nanoid(CODE_LENGTH);
    } while (db.prepare('SELECT 1 FROM urls WHERE short_code = ?').get(shortCode));
  }

  const insert = db.prepare(
    'INSERT INTO urls (short_code, original_url) VALUES (?, ?)'
  );
  insert.run(shortCode, url);

  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(shortCode);
  return res.status(201).json(toResponseShape(row, req));
});

// ---------- RETRIEVE (info, not redirect) ----------
// GET /api/urls/:shortCode
router.get('/urls/:shortCode', (req, res) => {
  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(req.params.shortCode);
  if (!row) return res.status(404).json({ error: 'Short URL not found.' });
  return res.json(toResponseShape(row, req));
});

// ---------- UPDATE ----------
// PUT /api/urls/:shortCode  { url?, newCode? }
router.put('/urls/:shortCode', (req, res) => {
  const { shortCode } = req.params;
  const { url, newCode } = req.body || {};

  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(shortCode);
  if (!row) return res.status(404).json({ error: 'Short URL not found.' });

  if (url !== undefined && !isValidUrl(url)) {
    return res.status(400).json({ error: 'If provided, "url" must be a valid http/https URL.' });
  }

  let targetCode = shortCode;
  if (newCode !== undefined && newCode !== shortCode) {
    if (!CUSTOM_CODE_RE.test(newCode)) {
      return res.status(400).json({
        error: 'newCode must be 3-32 chars: letters, numbers, "-" or "_" only.',
      });
    }
    const exists = db.prepare('SELECT 1 FROM urls WHERE short_code = ?').get(newCode);
    if (exists) {
      return res.status(409).json({ error: `Short code "${newCode}" is already taken.` });
    }
    targetCode = newCode;
  }

  db.prepare(
    `UPDATE urls
     SET original_url = ?, short_code = ?, updated_at = datetime('now')
     WHERE short_code = ?`
  ).run(url !== undefined ? url : row.original_url, targetCode, shortCode);

  const updated = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(targetCode);
  return res.json(toResponseShape(updated, req));
});

// ---------- DELETE ----------
// DELETE /api/urls/:shortCode
router.delete('/urls/:shortCode', (req, res) => {
  const result = db.prepare('DELETE FROM urls WHERE short_code = ?').run(req.params.shortCode);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Short URL not found.' });
  }
  return res.status(204).send();
});

// ---------- STATS ----------
// GET /api/urls/:shortCode/stats
router.get('/urls/:shortCode/stats', (req, res) => {
  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(req.params.shortCode);
  if (!row) return res.status(404).json({ error: 'Short URL not found.' });
  return res.json({
    shortCode: row.short_code,
    originalUrl: row.original_url,
    clicks: row.clicks,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastAccessedAt: row.last_accessed_at,
  });
});

// ---------- LIST (bonus, handy for the demo UI) ----------
// GET /api/urls
router.get('/urls', (req, res) => {
  const rows = db.prepare('SELECT * FROM urls ORDER BY created_at DESC').all();
  return res.json(rows.map((r) => toResponseShape(r, req)));
});

module.exports = router;
