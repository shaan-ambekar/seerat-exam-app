/*
 * Backend API using Supabase for storage.  Instead of loading questions from a
 * local JSON file and storing results in memory, this implementation uses
 * Supabase tables.  You must create a Supabase project and define the
 * following tables:
 *
 *   questions:
 *     - id (text, primary key)
 *     - question (text)
 *     - option1 (text)
 *     - option2 (text)
 *     - option3 (text)
 *     - option4 (text)
 *     - correct (text)
 *
 *   results:
 *     - id (uuid, default uuid_generate_v4())
 *     - roll_number (text)
 *     - score (integer)
 *     - total (integer)
 *     - submitted_at (timestamp with time zone, default now())
 *
 * You can also create a participants table to register valid roll numbers.
 * Adjust row‑level security policies to allow anonymous clients to read
 * questions and insert results.  Keep your `service_role` key server‑side
 * and use the public `anon` key for client interactions.
 */

const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Initialize Supabase client with service role key for server operations.
// These values must be set as environment variables when deploying.
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable');
  process.exit(1);
}
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

// In‑memory session tracking (still needed for exam timers)
const sessions = new Map();

// POST /api/login
app.post('/api/login', async (req, res) => {
  const { rollNumber } = req.body || {};
  if (!rollNumber) return res.status(400).json({ error: 'Missing rollNumber' });
  // Optionally verify roll number exists in participants table
  // const { data: participant, error } = await supabase.from('participants').select().eq('roll_number', rollNumber).single();
  // if (error || !participant) return res.status(401).json({ error: 'Invalid roll number' });
  const token = uuidv4();
  sessions.set(token, { rollNumber, startTime: Date.now() });
  res.json({ token });
});

// GET /api/questions
app.get('/api/questions', async (req, res) => {
  const token = req.headers['authorization'];
  if (!token || !sessions.has(token)) return res.status(401).json({ error: 'Unauthorized' });
  const { data, error } = await supabase.from('questions').select();
  if (error) return res.status(500).json({ error: error.message });
  // Format options
  const visible = data.map(q => ({
    id: q.id,
    question: q.question,
    options: [q.option1, q.option2, q.option3, q.option4]
  }));
  res.json({ questions: visible });
});

// POST /api/submit
app.post('/api/submit', async (req, res) => {
  const token = req.headers['authorization'];
  if (!token || !sessions.has(token)) return res.status(401).json({ error: 'Unauthorized' });
  const { answers } = req.body || {};
  if (!answers) return res.status(400).json({ error: 'Invalid answers' });
  // Fetch questions to evaluate
  const { data: questions, error } = await supabase.from('questions').select();
  if (error) return res.status(500).json({ error: error.message });
  let score = 0;
  questions.forEach(q => {
    const selected = answers[q.id];
    if (selected && selected === q.correct) score += 1;
  });
  const total = questions.length;
  const session = sessions.get(token);
  // Insert result
  const { data: inserted, error: insertError } = await supabase.from('results').insert({
    roll_number: session.rollNumber,
    score,
    total
  }).select();
  if (insertError) return res.status(500).json({ error: insertError.message });
  sessions.delete(token);
  res.json({ rollNumber: session.rollNumber, score, total, submittedAt: inserted[0].submitted_at });
});

// GET /api/admin/results
app.get('/api/admin/results', async (req, res) => {
  const adminKey = process.env.ADMIN_KEY || 'secret';
  const provided = req.query.key || req.headers['x-admin-key'];
  if (provided !== adminKey) return res.status(401).json({ error: 'Unauthorized' });
  const { data, error } = await supabase.from('results').select();
  if (error) return res.status(500).json({ error: error.message });
  res.json({ results: data });
});

// GET /api/admin/sessions
app.get('/api/admin/sessions', (req, res) => {
  const adminKey = process.env.ADMIN_KEY || 'secret';
  const provided = req.query.key || req.headers['x-admin-key'];
  if (provided !== adminKey) return res.status(401).json({ error: 'Unauthorized' });
  const list = [];
  sessions.forEach((value, key) => {
    list.push({ token: key, rollNumber: value.rollNumber, startTime: new Date(value.startTime).toISOString() });
  });
  res.json({ sessions: list });
});

app.listen(port, () => {
  console.log(`Server with Supabase listening at http://localhost:${port}`);
});