/**
 * WordFlow Configuration
 *
 * All values can be overridden via environment variables.
 * Create a .env file or set env vars in the deployment environment.
 */
module.exports = {
  /** Database connection settings */
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'wordflow',
    waitForConnections: true,
    connectionLimit: parseInt(process.env.DB_POOL_SIZE || '10', 10),
    queueLimit: 0,
    charset: 'utf8mb4',
    timezone: '+08:00'
  },

  /** HTTP server settings */
  server: {
    port: parseInt(process.env.PORT || '3000', 10)
  },

  /**
   * Leitner spaced-repetition system parameters.
   *
   * promoteThresholds:
   *   level -> consecutive correct answers needed to advance to next level.
   *   Level 0 (New)     -> needs 2 correct  -> Level 1 (Learning)
   *   Level 1 (Learning) -> needs 3 correct  -> Level 2 (Reviewing)
   *   Level 2 (Reviewing) -> needs 5 correct -> Level 3 (Known)
   *   Level 3 (Known)    -> stays at Known
   *
   * reviewIntervals:
   *   level -> how many days until the next review.
   *   Level 0 (New)      -> 0 days (review immediately / today)
   *   Level 1 (Learning)  -> 1 day
   *   Level 2 (Reviewing) -> 3 days
   *   Level 3 (Known)     -> 7 days
   *
   * demoteLevel:
   *   The level a word falls back to on an incorrect answer.
   */
  leitner: {
    promoteThresholds: {
      0: 2,  // New -> Learning
      1: 3,  // Learning -> Reviewing
      2: 5   // Reviewing -> Known
    },
    reviewIntervals: {
      0: 0,  // New:      same day
      1: 1,  // Learning:  +1 day
      2: 3,  // Reviewing: +3 days
      3: 7   // Known:     +7 days
    },
    demoteLevel: 1  // Wrong answer -> Learning
  }
};
