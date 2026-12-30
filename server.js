require('dotenv').config();
const express = require('express');
const path = require('path');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

let reports;
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err);
  res.status(500).json({ error: 'Database error' });
});

app.get('/api/reports', wrap(async (req, res) => {
  res.json(await reports.find({}, { projection: { _id: 0 } }).sort({ date: -1 }).limit(366).toArray());
}));

app.get('/api/reports/:date', wrap(async (req, res) => {
  if (!isDate(req.params.date)) return res.status(400).json({ error: 'Invalid date' });
  const r = await reports.findOne({ date: req.params.date }, { projection: { _id: 0 } });
  res.json(r || { date: req.params.date, done: [], note: '', score: 0 });
}));

app.put('/api/reports/:date', wrap(async (req, res) => {
  const { date } = req.params;
  const { done, note } = req.body || {};
  if (!isDate(date) || !Array.isArray(done) || typeof note !== 'string')
    return res.status(400).json({ error: 'Invalid data' });
  const clean = [...new Set(done)].filter(n => Number.isInteger(n) && n >= 0 && n < 20);
  const doc = { date, done: clean, note: note.slice(0, 2000), score: clean.length, weight: req.body.weight >= 20 && req.body.weight <= 300 ? Number(req.body.weight) : null, updatedAt: new Date() };
  await reports.updateOne({ date }, { $set: doc }, { upsert: true });
  res.json(doc);
}));

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017');
  await client.connect();
  reports = client.db('daily_report').collection('reports');
  await reports.createIndex({ date: 1 }, { unique: true });
  const port = process.env.PORT || 3000;
  // Sirf isi computer par chalta hai (login nahi hai)
  app.listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
})().catch(err => { console.error('MongoDB connect nahi hua:', err.message); process.exit(1); });
