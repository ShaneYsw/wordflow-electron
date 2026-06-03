/**
 * WordFlow Database Access Layer
 *
 * Wraps mysql2 connection pool with convenience methods.
 * All exported functions return Promises.
 */

const mysql = require('mysql2/promise');
const config = require('./config');

// Create a reusable connection pool
const pool = mysql.createPool(config.db);

/**
 * Execute a SELECT query and return all matching rows.
 * @param {string} sql - Parameterized SQL statement
 * @param {Array} [params] - Query parameters
 * @returns {Promise<Array>} Rows
 */
async function query(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Execute a SELECT query and return the first row (or null).
 * @param {string} sql - Parameterized SQL statement
 * @param {Array} [params] - Query parameters
 * @returns {Promise<Object|null>} Single row or null
 */
async function getOne(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Execute an INSERT statement.
 * @param {string} sql - Parameterized SQL statement
 * @param {Array} [params] - Query parameters
 * @returns {Promise<Object>} Result object with insertId, affectedRows, etc.
 */
async function insert(sql, params) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/**
 * Execute an UPDATE/DELETE statement.
 * @param {string} sql - Parameterized SQL statement
 * @param {Array} [params] - Query parameters
 * @returns {Promise<Object>} Result object with affectedRows, etc.
 */
async function update(sql, params) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/**
 * Verify the database connection is alive.
 * @returns {Promise<boolean>} true if the connection is healthy
 */
async function ping() {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    return true;
  } catch {
    return false;
  }
}

/**
 * Gracefully close the connection pool (used on shutdown).
 */
async function end() {
  await pool.end();
}

module.exports = {
  query,
  getOne,
  insert,
  update,
  ping,
  end
};
