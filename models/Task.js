const db = require('../config/db');

class Task {
  static async create(ownerId, title, description, deliverables, deliverableType, priority, dueDate, assignedTo, assignedBy) {
    const [result] = await db.query(
      `INSERT INTO tasks (owner_id, title, description, deliverables, deliverable_type,
                          priority, due_date, assigned_to, assigned_by, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [ownerId, title, description || null, deliverables || null,
       deliverableType || 'any', priority || 'medium', dueDate || null,
       assignedTo, assignedBy]
    );
    return result;
  }

  static async logHistory(taskId, userId, action, oldStatus, newStatus, note) {
    await db.query(
      `INSERT INTO task_history (task_id, user_id, action, old_status, new_status, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [taskId, userId, action, oldStatus, newStatus, note || null]
    );
  }

  static async getInScope(taskId, ownerId) {
    const [rows] = await db.query('SELECT * FROM tasks WHERE id=? AND owner_id=?', [taskId, ownerId]);
    return rows[0] || null;
  }

  static async findAll(ownerId, role, userId, status, workerId, managerId, from, to, search, limit = 20, offset = 0) {
    let baseSql = `FROM tasks t
                   JOIN users w ON t.assigned_to = w.id
                   JOIN users m ON t.assigned_by = m.id
                   WHERE t.owner_id=?`;
    const params = [ownerId];

    if (role === 'manager') { baseSql += ' AND t.assigned_by=?'; params.push(userId); }
    if (role === 'worker')  { baseSql += ' AND t.assigned_to=?'; params.push(userId); }

    if (status)     { baseSql += ' AND t.status=?';      params.push(status); }
    if (workerId)   { baseSql += ' AND t.assigned_to=?'; params.push(workerId); }
    if (managerId)  { baseSql += ' AND t.assigned_by=?'; params.push(managerId); }
    if (from)       { baseSql += ' AND t.created_at>=?'; params.push(from); }
    if (to)         { baseSql += ' AND t.created_at<=?'; params.push(to); }
    if (search)     { baseSql += ' AND (t.title LIKE ? OR t.description LIKE ?)';
                      params.push(`%${search}%`, `%${search}%`); }

    // Get total count for pagination
    const countSql = `SELECT COUNT(*) AS total ${baseSql}`;
    const [[{ total }]] = await db.query(countSql, params);

    // Get paginated data
    const dataSql = `SELECT t.*, w.name AS worker_name, w.email AS worker_email, m.name AS manager_name, m.email AS manager_email 
                     ${baseSql} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`;
    
    // Add limit and offset to params for data query
    const dataParams = [...params, parseInt(limit, 10), parseInt(offset, 10)];
    const [rows] = await db.query(dataSql, dataParams);
    
    return { tasks: rows, total };
  }

  static async getSubmissions(taskId) {
    const [rows] = await db.query(
      'SELECT * FROM task_submissions WHERE task_id=? ORDER BY attempt_number DESC',
      [taskId]
    );
    return rows;
  }

  static async getComments(taskId) {
    const [rows] = await db.query(
      `SELECT c.*, u.name AS user_name, u.role AS user_role
       FROM task_comments c JOIN users u ON c.user_id=u.id
       WHERE c.task_id=? ORDER BY c.created_at ASC`,
      [taskId]
    );
    return rows;
  }

  static async getHistory(taskId) {
    const [rows] = await db.query(
      `SELECT h.*, u.name AS user_name FROM task_history h
       JOIN users u ON h.user_id=u.id
       WHERE h.task_id=? ORDER BY h.created_at ASC`,
      [taskId]
    );
    return rows;
  }

  static async update(taskId, fieldsStr, params) {
    await db.query(`UPDATE tasks SET ${fieldsStr} WHERE id=?`, params);
  }

  static async delete(taskId) {
    await db.query('DELETE FROM tasks WHERE id=?', [taskId]);
  }

  static async updateStatus(taskId, status) {
    let sql = `UPDATE tasks SET status=?`;
    if (status === 'accepted') sql += `, accepted_at=NOW()`;
    else if (status === 'submitted') sql += `, submitted_at=NOW()`;
    else if (status === 'approved') sql += `, completed_at=NOW()`;
    sql += ` WHERE id=?`;
    await db.query(sql, [status, taskId]);
  }

  static async updateStatusAndGrade(taskId, status, grade) {
    await db.query(
      `UPDATE tasks SET status=?, completed_at=NOW(), grade=? WHERE id=?`,
      [status, grade || null, taskId]
    );
  }

  static async updateGrade(taskId, grade) {
    await db.query('UPDATE tasks SET grade=? WHERE id=?', [grade, taskId]);
  }

  static async addComment(taskId, userId, comment) {
    const [r] = await db.query(
      'INSERT INTO task_comments (task_id, user_id, comment) VALUES (?, ?, ?)',
      [taskId, userId, comment]
    );
    return r.insertId;
  }

  static async submitDeliverable(taskId, workerId, text, fileUrl, fileType) {
    // mark previous as not current
    await db.query('UPDATE task_submissions SET is_current=0 WHERE task_id=?', [taskId]);

    // get attempt number
    const [[{ max_attempt }]] = await db.query(
      'SELECT COALESCE(MAX(attempt_number),0) AS max_attempt FROM task_submissions WHERE task_id=?',
      [taskId]
    );

    const attempt = max_attempt + 1;
    await db.query(
      `INSERT INTO task_submissions (task_id, worker_id, submission_text, file_url, file_type, attempt_number)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [taskId, workerId, text, fileUrl, fileType, attempt]
    );

    return attempt;
  }
}

module.exports = Task;
