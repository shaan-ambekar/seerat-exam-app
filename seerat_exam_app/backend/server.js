const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

// Load questions from JSON file. In a real system this might come from a database.
const QUESTIONS_PATH = __dirname + '/questions.json';
let questions = [];
try {
  const raw = fs.readFileSync(QUESTIONS_PATH);
  questions = JSON.parse(raw);
} catch (err) {
  console.warn('Could not load questions:', err.message);
}

const app = express();
const port = process.env.PORT || 3000;

// Enable CORS for all origins. In production you should restrict this.
app.use(cors());

// Parse JSON bodies
app.use(express.json());

// In-memory stores for simplicity.
// In production you'd use a persistent database like PostgreSQL or MongoDB.
const sessions = new Map(); // token -> { rollNumber, startTime, answers }
const results = []; // list of { rollNumber, score, total, submittedAt }

// POST /api/login
// Accepts a roll number and returns a unique session token.
app.post('/api/login', (req, res) => {
  const { rollNumber } = req.body || {};
  if (!rollNumber) {
    return res.status(400).json({ error: 'Missing rollNumber' });
  }
  const token = uuidv4();
  // Track when the exam started for the user.
  sessions.set(token, {
    rollNumber,
    startTime: Date.now(),
    answers: {}
  });
  res.json({ token });
});

// GET /api/questions
// Returns the list of questions (without answers) to authenticated users.
app.get('/api/questions', (req, res) => {
  const token = req.headers['authorization'];
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  // For security, do not send correct answers to the client.
  const visibleQuestions = questions.map(({ id, question, options }) => ({ id, question, options }));
  res.json({ questions: visibleQuestions });
});

// POST /api/submit
// Accepts a mapping of questionId -> selectedOption and calculates the score.
app.post('/api/submit', (req, res) => {
  const token = req.headers['authorization'];
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { answers } = req.body || {};
  if (!answers || typeof answers !== 'object') {
    return res.status(400).json({ error: 'Invalid answers' });
  }
  const session = sessions.get(token);
  // Calculate score
  let score = 0;
  questions.forEach(q => {
    const selected = answers[q.id];
    if (selected && selected === q.correct) {
      score += 1;
    }
  });
  const total = questions.length;
  // Record result
  const result = {
    rollNumber: session.rollNumber,
    score,
    total,
    submittedAt: new Date().toISOString()
  };
  results.push(result);
  // Remove session (optional) to prevent resubmission
  sessions.delete(token);
  res.json(result);
});

// GET /api/admin/results
// Returns all results. Requires an admin key provided via query param or header.
app.get('/api/admin/results', (req, res) => {
  const adminKey = process.env.ADMIN_KEY || 'secret';
  const providedKey = req.query.key || req.headers['x-admin-key'];
  if (providedKey !== adminKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.json({ results });
});

// GET /api/admin/sessions
// Returns currently active sessions for monitoring (admin only)
app.get('/api/admin/sessions', (req, res) => {
  const adminKey = process.env.ADMIN_KEY || 'secret';
  const providedKey = req.query.key || req.headers['x-admin-key'];
  if (providedKey !== adminKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const list = [];
  sessions.forEach((value, key) => {
    list.push({ token: key, rollNumber: value.rollNumber, startTime: new Date(value.startTime).toISOString() });
  });
  res.json({ sessions: list });
});

app.listen(port, () => {
  console.log(`Seerat exam backend listening at http://localhost:${port}`);
});