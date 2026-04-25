/**
 * Full AI Validator Service
 * Extracts text from uploaded files and validates content
 * against document-type rules and description consistency.
 */

const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

// ─── Tesseract worker pool ────────────────────────────────────────────────────
// We lazy-init one worker and reuse it to avoid re-init overhead per request.
let _tesseractWorker = null;
async function getTesseractWorker() {
  if (_tesseractWorker) return _tesseractWorker;
  // tesseract.js v4+ API
  const { createWorker } = require('tesseract.js');
  _tesseractWorker = await createWorker('eng');
  return _tesseractWorker;
}

// ─── Text normaliser ──────────────────────────────────────────────────────────
function normalise(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')  // strip punctuation
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Sanitise extracted text (security: strip script-like content) ────────────
function sanitise(text) {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/eval\s*\(/gi, '')
    .replace(/require\s*\(/gi, '')
    .slice(0, 50000); // hard cap at 50k chars
}

// ─── Extract text from a single file ─────────────────────────────────────────
async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const buf = fs.readFileSync(filePath);

  try {
    if (ext === '.pdf') {
      const result = await pdfParse(buf);
      return sanitise(result.text || '');
    }

    if (ext === '.docx' || ext === '.doc') {
      const result = await mammoth.extractRawText({ buffer: buf });
      return sanitise(result.value || '');
    }

    if (ext === '.txt') {
      return sanitise(buf.toString('utf-8'));
    }

    if (['.jpg', '.jpeg', '.png'].includes(ext)) {
      const worker = await getTesseractWorker();
      const { data } = await worker.recognize(filePath);
      return sanitise(data.text || '');
    }

    // xlsx / unsupported → skip silently
    return '';
  } catch (err) {
    console.warn(`[aiValidator] Could not extract text from ${filePath}: ${err.message}`);
    return '';
  }
}

/**
 * Extract text from an array of multer file objects.
 * Returns { texts: string[], merged: string }
 */
async function extractTextFromFiles(files) {
  if (!files || files.length === 0) return { texts: [], merged: '' };

  const TIMEOUT_MS = 5000;

  const texts = await Promise.all(
    files.map(file =>
      Promise.race([
        extractTextFromFile(file.path),
        new Promise(resolve => setTimeout(() => resolve(''), TIMEOUT_MS))
      ])
    )
  );

  const merged = texts.join(' ');
  return { texts, merged };
}

// ─── Rule engine ──────────────────────────────────────────────────────────────
const RULES = {
  Event: {
    date: {
      pattern: /\b(date|day|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[\/\-]\d{1,2}|\d{4})\b/i,
      message: 'Event must mention a date or time.'
    },
    venue: {
      pattern: /\b(venue|location|place|hall|ground|room|auditorium|lab|campus|online|virtual)\b/i,
      message: 'Event must mention a venue or location.'
    },
    budget: {
      pattern: /\b(budget|cost|expense|rs|rupees|₹|\$|amount|fund|fee|expenditure)\b/i,
      message: 'Event must mention budget or cost information.'
    }
  },
  Leave: {
    reason: {
      pattern: /\b(reason|because|due to|illness|sick|personal|family|medical|health|emergency|urgent|fever|injury)\b/i,
      message: 'Leave must include a reason.'
    },
    duration: {
      pattern: /\b(day|days|week|hour|hours|from|to|until|date|period|\d+)\b/i,
      message: 'Leave must specify duration or dates.'
    }
  },
  Project: {
    objective: {
      pattern: /\b(objective|goal|aim|purpose|target|scope|problem|solution|implement|develop|build|create|design)\b/i,
      message: 'Project must state the objective or goal.'
    },
    outcome: {
      pattern: /\b(outcome|result|output|deliverable|achieve|expected|benefit|impact)\b/i,
      message: 'Project must mention expected outcome or deliverable.'
    }
  }
};

/**
 * Validate content (description + extracted file text) against type rules.
 * Returns { errors: string[], passedChecks: string[] }
 */
function validateContent({ title, description, extractedText }) {
  const errors = [];
  const passedChecks = [];
  const combined = normalise(`${description} ${extractedText}`);

  // Global: description must be a short subject line (10–200 chars)
  if (!description || description.trim().length < 10) {
    errors.push('Subject/description must be at least 10 characters.');
  } else if (description.trim().length > 200) {
    errors.push('Subject must be a single-line summary (max 200 characters). Move detailed content to the uploaded document.');
  }

  if (title === 'Other') {
    if (!description || description.trim().length < 10) {
      errors.push('For "Other" document type, subject must be at least 10 characters.');
    }
    // File must not be empty (if files were provided and extractedText is from files)
    if (extractedText && extractedText.trim().length < 5) {
      errors.push('Uploaded file appears to be empty or unreadable.');
    }
    return { errors, passedChecks: errors.length === 0 ? ['Content is meaningful'] : [] };
  }

  const rule = RULES[title];
  if (!rule) return { errors, passedChecks };

  for (const [field, { pattern, message }] of Object.entries(rule)) {
    if (pattern.test(combined)) {
      passedChecks.push(`✔ ${field.charAt(0).toUpperCase() + field.slice(1)} information found`);
    } else {
      errors.push(message);
    }
  }

  return { errors, passedChecks };
}

/**
 * Cross-validate: check keyword overlap between description and file content.
 * Returns { valid: boolean, message?: string }
 */
function compareDescriptionWithFiles(description, extractedText) {
  // If no file text was extracted, skip cross-check
  if (!extractedText || extractedText.trim().length < 30) {
    return { valid: true };
  }

  const stopWords = new Set([
    'the','a','an','is','in','on','at','to','for','of','and','or','but','with',
    'this','that','it','its','be','as','by','from','are','was','were','has','have',
    'i','we','you','he','she','they','my','our','your','his','her','their'
  ]);

  const tokenise = str =>
    normalise(str)
      .split(' ')
      .filter(w => w.length > 3 && !stopWords.has(w));

  const descWords = new Set(tokenise(description));
  const fileWords = new Set(tokenise(extractedText));

  if (descWords.size === 0 || fileWords.size === 0) return { valid: true };

  let overlap = 0;
  for (const w of descWords) {
    if (fileWords.has(w)) overlap++;
  }

  const overlapRatio = overlap / descWords.size;

  if (overlapRatio < 0.10) {
    // Less than 10% overlap → mismatch (relaxed from 30% to be practical)
    return {
      valid: false,
      message: `Description and document content do not appear to match (${Math.round(overlapRatio * 100)}% keyword overlap).`
    };
  }

  return { valid: true };
}

/**
 * Build a short extracted summary (first 200 chars of meaningful content).
 */
function buildSummary(extractedText) {
  const clean = extractedText.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length < 10) return 'No readable content found in uploaded files.';
  return clean.length > 200 ? clean.slice(0, 200) + '…' : clean;
}

/**
 * Check whether the sender's name and ID appear in the extracted text.
 * Returns { warnings: string[], passedChecks: string[] }
 */
function checkSenderIdentity(senderName, senderId, extractedText) {
  const errors = [];
  const warnings = [];
  const passedChecks = [];
  const norm = normalise(extractedText);

  if (senderName) {
    const nameTokens = normalise(senderName).split(' ').filter(t => t.length > 1);
    const anyNameFound = nameTokens.some(token => norm.includes(token));
    if (anyNameFound) {
      passedChecks.push('✔ Sender name found in document');
    } else {
      warnings.push(`Sender name "${senderName}" was not found in the uploaded document. Ensure your name appears in the file.`);
    }
  }

  if (senderId) {
    const idNorm = normalise(senderId);
    if (norm.includes(idNorm)) {
      passedChecks.push('✔ Sender ID found in document');
    } else {
      errors.push(`Sender ID "${senderId}" was not found in the uploaded document.`);
    }
  }

  return { errors, warnings, passedChecks };
}

/**
 * For Event and Leave documents: check that any dates found in the file
 * are within ±7 days of today. Returns { errors: string[], passedChecks: string[] }
 */
function checkDateProximity(extractedText, title) {
  const errors = [];
  const passedChecks = [];

  if (!['Event', 'Leave'].includes(title)) return { errors, passedChecks };
  if (!extractedText || extractedText.trim().length < 5) return { errors, passedChecks };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  const MONTHS = {
    january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
    jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7,
    sep: 8, oct: 9, nov: 10, dec: 11
  };

  const parsedDates = [];

  // dd/mm/yyyy or dd-mm-yyyy
  for (const m of extractedText.matchAll(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/g)) {
    const d = new Date(parseInt(m[3]), parseInt(m[2]) - 1, parseInt(m[1]));
    if (!isNaN(d)) parsedDates.push(d);
  }

  // yyyy-mm-dd
  for (const m of extractedText.matchAll(/\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/g)) {
    const d = new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
    if (!isNaN(d)) parsedDates.push(d);
  }

  // "25 January 2026" or "January 25, 2026"
  for (const m of extractedText.matchAll(/\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})\b/gi)) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month !== undefined) {
      const d = new Date(parseInt(m[3]), month, parseInt(m[1]));
      if (!isNaN(d)) parsedDates.push(d);
    }
  }
  for (const m of extractedText.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2}),?\s+(\d{4})\b/gi)) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month !== undefined) {
      const d = new Date(parseInt(m[3]), month, parseInt(m[2]));
      if (!isNaN(d)) parsedDates.push(d);
    }
  }

  if (parsedDates.length === 0) return { errors, passedChecks };

  const outOfRange = parsedDates.filter(d => Math.abs(d - today) > WINDOW_MS);
  if (outOfRange.length > 0 && outOfRange.length === parsedDates.length) {
    errors.push(
      `All dates found in the document are more than 7 days away from today. ` +
      `For ${title} documents, dates should be within the current week.`
    );
  } else {
    passedChecks.push('✔ Document dates are within acceptable range');
  }

  return { errors, passedChecks };
}

/**
 * Check whether the subject line (description) contains keywords
 * relevant to the document type. Returns { warnings: string[], passedChecks: string[] }
 */
function checkTitleMatch(title, description) {
  const warnings = [];
  const passedChecks = [];
  if (!description) return { warnings, passedChecks };

  const KEYWORDS = {
    Event: ['event', 'fest', 'competition', 'workshop', 'seminar', 'ceremony', 'function', 'programme', 'program', 'conference', 'hackathon', 'cultural', 'sports', 'exhibition', 'trip', 'excursion'],
    Leave: ['leave', 'absent', 'absence', 'sick', 'medical', 'holiday', 'permission', 'off', 'vacation'],
    Project: ['project', 'intern', 'research', 'development', 'implementation', 'study', 'analysis', 'design', 'thesis', 'mini project']
  };

  const keywords = KEYWORDS[title];
  if (!keywords) return { warnings, passedChecks };

  const norm = normalise(description);
  const found = keywords.some(kw => norm.includes(kw));
  if (found) {
    passedChecks.push(`✔ Subject line is relevant to document type (${title})`);
  } else {
    warnings.push(`Subject line does not appear to relate to a ${title} document. Expected keywords like: ${keywords.slice(0, 4).join(', ')}.`);
  }

  return { warnings, passedChecks };
}

/**
 * runFullValidation — main entry point.
 *
 * @param {object} payload
 *   @param {string}  payload.title          - 'Event' | 'Leave' | 'Project' | 'Other'
 *   @param {string}  payload.description    - Sender's subject line
 *   @param {string}  [payload.customTitle]  - Only for 'Other'
 *   @param {Array}   payload.files         - Multer file objects (required)
 *   @param {string}  [payload.senderName]  - Name of the submitter (for identity check)
 *   @param {string}  [payload.senderId]    - USN or facultyId (for identity check)
 *
 * @returns {Promise<{ isValid: boolean, errors: string[], warnings: string[], passedChecks: string[], extractedSummary: string }>}
 */
async function runFullValidation({ title, description, customTitle, files, senderName, senderId }) {
  const errors = [];
  const warnings = [];
  let passedChecks = [];
  let extractedSummary = 'No files uploaded.';

  // 1. Basic guards
  if (!title || title.trim() === '') {
    errors.push('Document type is required.');
  }
  if (title === 'Other' && (!customTitle || customTitle.trim() === '')) {
    errors.push('Custom title is required for "Other" document type.');
  }

  // 2. Files are REQUIRED
  if (!files || files.length === 0) {
    errors.push('At least one supporting document must be attached.');
    return { isValid: false, errors, warnings, passedChecks, extractedSummary };
  }

  // 3. Extract file text
  const { merged: extractedText } = await extractTextFromFiles(files);
  extractedSummary = buildSummary(extractedText);
  if (!extractedText || extractedText.trim().length < 5) {
    errors.push('Could not extract readable text from the uploaded file(s). Please upload a text-based PDF, DOCX, TXT, or a clear image.');
  }

  // 4. Content validation (description + file text merged)
  const { errors: ruleErrors, passedChecks: ruleChecks } = validateContent({
    title,
    description,
    extractedText
  });
  errors.push(...ruleErrors);
  passedChecks.push(...ruleChecks);

  // 5. Cross-check description ↔ file content (always enforced now)
  if (extractedText && extractedText.trim().length >= 30) {
    const crossCheck = compareDescriptionWithFiles(description, extractedText);
    if (!crossCheck.valid) {
      errors.push(crossCheck.message);
    } else {
      passedChecks.push('✔ Description matches file content');
    }
  }
  // 6. Sender identity check (ID = error if missing, name = warning)
  if (senderName || senderId) {
    const { errors: senderErrors, warnings: senderWarnings, passedChecks: senderChecks } = checkSenderIdentity(senderName, senderId, extractedText);
    errors.push(...senderErrors);
    warnings.push(...senderWarnings);
    passedChecks.push(...senderChecks);
  }

  // 7. Date proximity check (Event and Leave)
  const { errors: dateErrors, passedChecks: dateChecks } = checkDateProximity(extractedText, title);
  errors.push(...dateErrors);
  passedChecks.push(...dateChecks);

  // 8. Title keyword match in subject
  const { warnings: titleWarnings, passedChecks: titleChecks } = checkTitleMatch(title, description);
  warnings.push(...titleWarnings);
  passedChecks.push(...titleChecks);
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    passedChecks,
    extractedSummary
  };
}

module.exports = {
  extractTextFromFiles,
  validateContent,
  compareDescriptionWithFiles,
  runFullValidation
};
