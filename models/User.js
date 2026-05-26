const db = require('../config/db');

class User {
  static async findByEmail(email) {
    const [rows] = await db.query('SELECT * FROM users WHERE email=?', [email]);
    return rows;
  }

  static async findById(id) {
    const [rows] = await db.query(
      'SELECT id, name, email, role, phone, profile_image, is_active, owner_id FROM users WHERE id=?',
      [id]
    );
    return rows;
  }

  static async createOwner(name, email, hash, phone) {
    const [result] = await db.query(
      `INSERT INTO users (name, email, password, phone, role, owner_id)
       VALUES (?, ?, ?, ?, 'owner', NULL)`,
      [name, email, hash, phone || null]
    );
    
    // owner's own owner_id should reference itself
    await db.query('UPDATE users SET owner_id=? WHERE id=?', [result.insertId, result.insertId]);
    return result;
  }

  static async createEmployee(name, email, hash, phone, role, ownerId, createdBy) {
    const [result] = await db.query(
      `INSERT INTO users (name, email, password, phone, role, owner_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, email, hash, phone || null, role, ownerId, createdBy]
    );
    return result;
  }

  static async findAllEmployees(ownerId, role, active, search, limit = 20, offset = 0) {
    let baseSql = `FROM users WHERE owner_id=? AND id<>?`;
    const params = [ownerId, ownerId];
    
    if (role) { baseSql += ' AND role=?'; params.push(role); }
    if (active !== undefined) { baseSql += ' AND is_active=?'; params.push(active); }
    if (search) { baseSql += ' AND (name LIKE ? OR email LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    
    const countSql = `SELECT COUNT(*) AS total ${baseSql}`;
    const [[{ total }]] = await db.query(countSql, params);

    const dataSql = `SELECT id, name, email, phone, role, is_active, profile_image, created_at 
                     ${baseSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    
    const dataParams = [...params, parseInt(limit, 10), parseInt(offset, 10)];
    const [rows] = await db.query(dataSql, dataParams);
    
    return { users: rows, total };
  }

  static async findByIdAndOwner(id, ownerId) {
    const [rows] = await db.query(
      `SELECT id, name, email, phone, role, is_active, profile_image, created_at
       FROM users WHERE id=? AND owner_id=?`,
      [id, ownerId]
    );
    return rows;
  }

  static async checkExistsByIdAndOwner(id, ownerId) {
    const [rows] = await db.query('SELECT id FROM users WHERE id=? AND owner_id=?', [id, ownerId]);
    return rows.length > 0;
  }

  static async getPassword(id) {
    const [rows] = await db.query('SELECT password FROM users WHERE id=?', [id]);
    return rows;
  }

  static async updatePassword(id, hash) {
    await db.query('UPDATE users SET password=? WHERE id=?', [hash, id]);
  }

  static async update(id, fieldsStr, params) {
    await db.query(`UPDATE users SET ${fieldsStr} WHERE id=?`, params);
  }

  static async updateStatus(id, isActive, ownerId) {
    await db.query('UPDATE users SET is_active=? WHERE id=? AND owner_id=?', [isActive ? 1 : 0, id, ownerId]);
  }

  static async deleteEmployee(id, ownerId) {
    const [result] = await db.query('DELETE FROM users WHERE id=? AND owner_id=? AND role<>"owner"', [id, ownerId]);
    return result;
  }

  static async findActiveWorkers(ownerId) {
    const [rows] = await db.query(
      `SELECT id, name, email FROM users
       WHERE owner_id=? AND role='worker' AND is_active=1`,
      [ownerId]
    );
    return rows;
  }

  static async saveRefreshToken(id, token) {
    await db.query('UPDATE users SET refresh_token=? WHERE id=?', [token, id]);
  }

  static async findByRefreshToken(token) {
    const [rows] = await db.query('SELECT * FROM users WHERE refresh_token=? AND is_active=1', [token]);
    return rows;
  }
}

module.exports = User;
