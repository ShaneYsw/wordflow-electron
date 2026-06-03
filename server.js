/**
 * WordFlow API Server
 *
 * Express.js backend providing RESTful endpoints for the WordFlow
 * vocabulary learning application.
 *
 * Default user ID is 1 (MVP phase -- no authentication).
 * Database schema is defined in the project's SQL migration files.
 */

const express = require('express');
const cors = require('cors');
const config = require('./config');
const db = require('./db');

const app = express();
const PORT = config.server.port;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ---------------------------------------------------------------------------
// Leitner Algorithm Helpers
// ---------------------------------------------------------------------------

/**
 * Determine the new Leitner level based on the answer correctness.
 *
 * On correct answer:
 *   - Increment the internal streak counter.
 *   - If the new streak meets or exceeds the promotion threshold for the
 *     current level, advance to the next level.
 *   - Known (level 3) always stays at Known.
 *
 * On incorrect answer:
 *   - Demote to Learning (level 1) regardless of current level.
 *
 * @param {number} currentLevel - Current Leitner level (0-3)
 * @param {number} currentStreak - Consecutive correct count BEFORE this answer
 * @param {boolean} isCorrect - Whether the user answered correctly
 * @returns {number} New Leitner level (0-3)
 */
function calculateNewLevel(currentLevel, currentStreak, isCorrect) {
  if (!isCorrect) {
    return config.leitner.demoteLevel; // Always drop to Learning on wrong answer
  }

  // Known words stay Known
  if (currentLevel >= 3) {
    return 3;
  }

  // Check promotion threshold
  const newStreak = currentStreak + 1;
  const threshold = config.leitner.promoteThresholds[currentLevel];

  if (threshold && newStreak >= threshold) {
    return currentLevel + 1;
  }

  return currentLevel;
}

/**
 * Calculate the next review date based on the word's new Leitner level.
 *
 * @param {number} level - Leitner level (0-3)
 * @returns {Date} Next review date (at midnight local time)
 */
function calculateNextReviewDate(level) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (level === 0) {
    return today; // New words: review immediately
  }

  const interval = config.leitner.reviewIntervals[level] || 0;
  const nextDate = new Date(today);
  nextDate.setDate(nextDate.getDate() + interval);
  return nextDate;
}

/**
 * Format a Date object as 'YYYY-MM-DD' for MySQL DATE columns.
 *
 * @param {Date} date
 * @returns {string} Formatted date string
 */
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

/**
 * GET /api/wordbooks
 *
 * Returns all wordbooks for the default user (MVP), including:
 *   - Total word count per wordbook
 *   - Number of Known (level 3) words per wordbook
 *
 * Response: { success: true, data: Wordbook[] }
 */
app.get('/api/wordbooks', async (req, res, next) => {
  try {
    const userId = 1;

    const wordbooks = await db.query(`
      SELECT
        wb.*,
        (SELECT COUNT(*) FROM words WHERE wordbook_id = wb.id) AS word_count,
        (SELECT COUNT(*)
         FROM word_progress wp
         JOIN words w ON wp.word_id = w.id
         WHERE w.wordbook_id = wb.id AND wp.user_id = ? AND wp.level = 3
        ) AS known_count
      FROM wordbooks wb
      WHERE wb.user_id = ?
      ORDER BY wb.sort_order ASC, wb.created_at ASC
    `, [userId, userId]);

    res.json({ success: true, data: wordbooks });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/words
 *
 * Retrieves paginated words for a specific wordbook, joined with the
 * user's learning progress.
 *
 * Query parameters:
 *   - bookId  (required)  Wordbook ID
 *   - limit   (optional)  Page size, default 20, max 100
 *   - offset  (optional)  Pagination offset, default 0
 *   - search  (optional)  Fuzzy search across word and definition fields
 *
 * Response: { success: true, data: Word[], pagination: { total, limit, offset, hasMore } }
 */
app.get('/api/words', async (req, res, next) => {
  try {
    const userId = 1;
    const bookId = parseInt(req.query.bookId, 10);
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    const offset = parseInt(req.query.offset || '0', 10);
    const search = (req.query.search || '').trim();

    if (!bookId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required query parameter: bookId'
      });
    }

    // Build WHERE clause
    const conditions = ['w.wordbook_id = ?'];
    const params = [bookId];

    if (search) {
      conditions.push('(w.word LIKE ? OR w.definition LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.join(' AND ');

    // Count total matching records
    const countResult = await db.getOne(
      `SELECT COUNT(*) AS total FROM words w WHERE ${whereClause}`,
      params
    );
    const total = countResult ? countResult.total : 0;

    // Fetch words with their progress data
    params.push(userId, limit, offset);

    const words = await db.query(`
      SELECT
        w.*,
        COALESCE(wp.level, 0)           AS level,
        COALESCE(wp.correct_streak, 0)  AS correct_streak,
        COALESCE(wp.total_correct, 0)   AS total_correct,
        COALESCE(wp.total_incorrect, 0) AS total_incorrect,
        wp.next_review_date,
        wp.last_reviewed_at
      FROM words w
      LEFT JOIN word_progress wp
        ON w.id = wp.word_id AND wp.user_id = ?
      WHERE ${whereClause}
      ORDER BY w.created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    res.json({
      success: true,
      data: words,
      pagination: {
        total,
        limit,
        offset,
        hasMore: (offset + limit) < total
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/progress
 *
 * Records a single answer from the user and updates:
 *   1. The word's Leitner progress (level, streak, counts)
 *   2. The daily aggregated record (for calendar heatmap)
 *
 * Request body: { wordId: number, status: 'known' | 'unknown' }
 *
 * Response: {
 *   success: true,
 *   data: { wordId, previousLevel, currentLevel, correctStreak, nextReviewDate, isCorrect }
 * }
 */
app.post('/api/progress', async (req, res, next) => {
  try {
    const userId = 1;
    const { wordId, status } = req.body;

    // ---- Validation ----
    if (!wordId || !status) {
      return res.status(400).json({
        success: false,
        error: 'wordId and status are required'
      });
    }

    if (!['known', 'unknown'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'status must be "known" or "unknown"'
      });
    }

    const isCorrect = status === 'known';

    // ---- Fetch or create progress record ----
    let progress = await db.getOne(
      'SELECT * FROM word_progress WHERE user_id = ? AND word_id = ?',
      [userId, wordId]
    );

    if (!progress) {
      // Ensure the word exists
      const word = await db.getOne('SELECT wordbook_id FROM words WHERE id = ?', [wordId]);

      if (!word) {
        return res.status(404).json({
          success: false,
          error: 'Word not found'
        });
      }

      // Auto-create progress record for new word
      const today = formatDate(new Date());
      await db.insert(
        `INSERT INTO word_progress
           (user_id, word_id, wordbook_id, level, correct_streak,
            total_correct, total_incorrect, next_review_date)
         VALUES (?, ?, ?, 0, 0, 0, 0, ?)`,
        [userId, wordId, word.wordbook_id, today]
      );

      progress = {
        user_id: userId,
        word_id: wordId,
        wordbook_id: word.wordbook_id,
        level: 0,
        correct_streak: 0,
        total_correct: 0,
        total_incorrect: 0
      };
    }

    // ---- Calculate new state ----
    const previousLevel = progress.level;
    const newStreak = isCorrect ? progress.correct_streak + 1 : 0;
    const newLevel = calculateNewLevel(previousLevel, progress.correct_streak, isCorrect);
    const nextReviewDate = calculateNextReviewDate(newLevel);
    const dateStr = formatDate(nextReviewDate);

    // ---- Persist Leitner progress ----
    await db.update(
      `UPDATE word_progress SET
         level             = ?,
         correct_streak    = ?,
         total_correct     = total_correct + ?,
         total_incorrect   = total_incorrect + ?,
         last_reviewed_at  = NOW(),
         next_review_date  = ?,
         updated_at        = NOW()
       WHERE user_id = ? AND word_id = ?`,
      [
        newLevel,
        newStreak,
        isCorrect ? 1 : 0,
        isCorrect ? 0 : 1,
        dateStr,
        userId,
        wordId
      ]
    );

    // ---- Persist daily aggregate record ----
    const isNewWord = previousLevel === 0 ? 1 : 0;

    await db.update(
      `INSERT INTO daily_records
         (user_id, record_date, total_studied, total_correct, total_incorrect,
          session_count, review_count, new_word_count)
       VALUES (?, CURDATE(), 1, ?, ?, 0, 1, ?)
       ON DUPLICATE KEY UPDATE
         total_studied   = total_studied + 1,
         total_correct   = total_correct + ?,
         total_incorrect = total_incorrect + ?,
         review_count    = review_count + 1,
         new_word_count  = new_word_count + ?,
         updated_at      = NOW()`,
      [
        userId,
        isCorrect ? 1 : 0,
        isCorrect ? 0 : 1,
        isNewWord,
        isCorrect ? 1 : 0,
        isCorrect ? 0 : 1,
        isNewWord
      ]
    );

    // ---- Response ----
    res.json({
      success: true,
      data: {
        wordId,
        previousLevel,
        currentLevel: newLevel,
        correctStreak: newStreak,
        nextReviewDate: dateStr,
        isCorrect
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/progress
 *
 * Returns study statistics for a given date and an overview summary.
 *
 * Query parameters:
 *   - date  (optional)  'today' (default) or a 'YYYY-MM-DD' date string
 *
 * Response: {
 *   success: true,
 *   data: {
 *     daily: DailyRecord | null,
 *     overview: { totalDays, totalStudied, totalCorrect, totalIncorrect, knownWords, reviewDueToday }
 *   }
 * }
 */
app.get('/api/progress', async (req, res, next) => {
  try {
    const userId = 1;
    const dateParam = req.query.date || 'today';

    // Resolve date to 'YYYY-MM-DD' format
    let recordDate;
    if (dateParam === 'today') {
      recordDate = formatDate(new Date());
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      recordDate = dateParam;
    } else {
      return res.status(400).json({
        success: false,
        error: 'Invalid date format. Use "today" or "YYYY-MM-DD".'
      });
    }

    // Daily record
    const dailyRecord = await db.getOne(
      'SELECT * FROM daily_records WHERE user_id = ? AND record_date = ?',
      [userId, recordDate]
    );

    // Overview aggregation across all time
    const overview = await db.getOne(`
      SELECT
        COUNT(DISTINCT record_date)                        AS total_days,
        COALESCE(SUM(total_studied), 0)                    AS total_studied,
        COALESCE(SUM(total_correct), 0)                    AS total_correct,
        COALESCE(SUM(total_incorrect), 0)                  AS total_incorrect,
        COALESCE(SUM(new_word_count), 0)                   AS total_new_words
      FROM daily_records
      WHERE user_id = ?
    `, [userId]);

    // Known words count
    const knownResult = await db.getOne(
      'SELECT COUNT(*) AS count FROM word_progress WHERE user_id = ? AND level = 3',
      [userId]
    );

    // Words due for review today
    const dueResult = await db.getOne(
      'SELECT COUNT(*) AS count FROM word_progress WHERE user_id = ? AND next_review_date <= CURDATE()',
      [userId]
    );

    res.json({
      success: true,
      data: {
        daily: dailyRecord || {
          record_date: recordDate,
          total_studied: 0,
          total_correct: 0,
          total_incorrect: 0,
          session_count: 0,
          review_count: 0,
          new_word_count: 0
        },
        overview: {
          totalDays: overview?.total_days || 0,
          totalStudied: overview?.total_studied || 0,
          totalCorrect: overview?.total_correct || 0,
          totalIncorrect: overview?.total_incorrect || 0,
          totalNewWords: overview?.total_new_words || 0,
          knownWords: knownResult?.count || 0,
          reviewDueToday: dueResult?.count || 0
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/review
 *
 * Returns the list of words due for review, ordered by priority
 * (lowest Leitner level first, then earliest due date).
 *
 * Query parameters:
 *   - bookId  (optional)  Filter to a specific wordbook
 *   - limit   (optional)  Max results, default 50, max 200
 *
 * Response: {
 *   success: true,
 *   data: WordWithProgress[],
 *   meta: { total: number, returned: number }
 * }
 */
app.get('/api/review', async (req, res, next) => {
  try {
    const userId = 1;
    const bookId = req.query.bookId ? parseInt(req.query.bookId, 10) : null;
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);

    // ---- Build query ----
    const whereConditions = ['wp.user_id = ?', 'wp.next_review_date <= CURDATE()'];
    const params = [userId];

    if (bookId) {
      whereConditions.push('w.wordbook_id = ?');
      params.push(bookId);
    }

    const whereClause = whereConditions.join(' AND ');

    // Total count
    const countResult = await db.getOne(
      `SELECT COUNT(*) AS total FROM word_progress wp
       JOIN words w ON wp.word_id = w.id
       WHERE ${whereClause}`,
      params
    );

    // Full results
    params.push(limit);

    const words = await db.query(`
      SELECT
        w.id, w.word, w.definition,
        w.part_of_speech, w.phonetic_uk, w.phonetic_us,
        w.example_sentence, w.example_translation, w.notes,
        wb.id   AS wordbook_id,
        wb.name AS wordbook_name,
        wp.level,
        wp.correct_streak,
        wp.total_correct,
        wp.total_incorrect,
        wp.next_review_date,
        wp.last_reviewed_at
      FROM word_progress wp
      JOIN words w     ON wp.word_id = w.id
      JOIN wordbooks wb ON w.wordbook_id = wb.id
      WHERE ${whereClause}
      ORDER BY wp.level ASC, wp.next_review_date ASC, wp.last_reviewed_at ASC
      LIMIT ?
    `, params);

    res.json({
      success: true,
      data: words,
      meta: {
        total: countResult?.total || 0,
        returned: words.length
      }
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Error Handling
// ---------------------------------------------------------------------------

/** 404 catch-all for unknown API routes */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

/** Global error handler */
app.use((err, req, res, _next) => {
  console.error('[ERROR]', err.message);
  console.error(err.stack);

  // Map well-known error types to appropriate HTTP status codes
  let statusCode = 500;
  let message = 'Internal server error';

  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'Duplicate entry. The resource already exists.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 409;
    message = 'Referenced resource not found or is in use.';
  } else if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR') {
    statusCode = 503;
    message = 'Database connection failed. Please check your database configuration.';
  }

  res.status(statusCode).json({
    success: false,
    error: message
  });
});

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

async function start() {
  // Verify database connectivity before accepting requests
  const healthy = await db.ping();
  if (!healthy) {
    console.error('FATAL: Cannot connect to MySQL database.');
    console.error('  Host:     ' + config.db.host);
    console.error('  Port:     ' + config.db.port);
    console.error('  Database: ' + config.db.database);
    console.error('  User:     ' + config.db.user);
    console.error('');
    console.error('Please ensure MySQL is running and accessible, then restart.');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`WordFlow API server running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

start().catch((err) => {
  console.error('FATAL: Failed to start server.');
  console.error(err);
  process.exit(1);
});

// Graceful shutdown on SIGTERM / SIGINT
process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  await db.end();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received. Shutting down gracefully...');
  await db.end();
  process.exit(0);
});
