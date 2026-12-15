const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'reports.json');
const MAX_FILE_MB = Math.max(1, Number(process.env.MAX_FILE_MB || 8));

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '[]', 'utf8');

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: []
    }
  }
}));
app.use(express.json({ limit: '30kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 8,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many submissions. Please wait and try again.' }
});
const readLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 90,
  standardHeaders: 'draft-7', legacyHeaders: false
});

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  }
});
const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) return cb(new Error('Only JPG, PNG, WEBP or PDF evidence files are accepted.'));
    cb(null, true);
  }
});

function readReports() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return []; }
}
function writeReports(rows) {
  const temp = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(rows, null, 2), { mode: 0o600 });
  fs.renameSync(temp, DB_FILE);
}
function clean(value, max = 1500) {
  return String(value || '').trim().replace(/[<>]/g, '').slice(0, max);
}
function validUrl(value) {
  if (!value) return '';
  try {
    const u = new URL(value);
    if (!['https:', 'http:'].includes(u.protocol)) return null;
    return u.toString();
  } catch { return null; }
}
function publicCase(row) {
  return {
    reference: row.reference,
    category: row.category,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    summary: row.summary,
    groupLink: row.groupLink ? 'Provided (hidden for privacy)' : 'Not provided'
  };
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'MR LWAZI REPORT SYSTEM' }));

app.post('/api/reports', createLimiter, upload.array('evidence', 3), (req, res) => {
  const category = clean(req.body.category, 60);
  const summary = clean(req.body.summary, 1500);
  const groupLinkRaw = clean(req.body.groupLink, 500);
  const contact = clean(req.body.contact, 120);
  const consent = req.body.consent === 'on' || req.body.consent === 'true';

  const categories = ['Spam or scams', 'Harassment or threats', 'Impersonation', 'Hate or abusive content', 'Other safety concern'];
  if (!categories.includes(category)) return res.status(400).json({ error: 'Choose a valid report category.' });
  if (summary.length < 20) return res.status(400).json({ error: 'Please provide at least 20 characters describing what happened.' });
  if (!consent) return res.status(400).json({ error: 'Please confirm that the information is accurate and that you are authorised to share the evidence.' });

  const groupLink = validUrl(groupLinkRaw);
  if (groupLink === null) return res.status(400).json({ error: 'Enter a valid http or https group invite URL, or leave it blank.' });

  const now = new Date().toISOString();
  const reference = `MLR-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const files = (req.files || []).map(f => ({
    id: path.basename(f.filename),
    originalName: path.basename(f.originalname).slice(0, 120),
    mimeType: f.mimetype,
    size: f.size
  }));
  const row = {
    reference, category, summary, groupLink, contact,
    status: 'Received',
    createdAt: now, updatedAt: now,
    evidence: files
  };
  const rows = readReports();
  rows.unshift(row);
  writeReports(rows);
  res.status(201).json({ message: 'Your case has been received.', report: publicCase(row) });
});

app.get('/api/reports/:reference', readLimiter, (req, res) => {
  const ref = clean(req.params.reference, 40).toUpperCase();
  const row = readReports().find(r => r.reference === ref);
  if (!row) return res.status(404).json({ error: 'No case found with that reference.' });
  res.json({ report: publicCase(row), note: 'This portal tracks your submission only. It does not show WhatsApp enforcement decisions.' });
});

// Evidence files are deliberately not exposed as public static URLs.
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? `Each file must be ${MAX_FILE_MB} MB or smaller.` : 'Evidence upload limit exceeded.';
    return res.status(400).json({ error: message });
  }
  if (err) return res.status(400).json({ error: err.message || 'Request could not be processed.' });
  res.status(500).json({ error: 'Unexpected server error.' });
});

app.listen(PORT, () => console.log(`MR LWAZI REPORT SYSTEM listening on ${PORT}`));
