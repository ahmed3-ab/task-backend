const db = require('../config/db');

class Report {
  static async getOverviewUsers(ownerId) {
    const [[users]] = await db.query(
      `SELECT
         SUM(role='manager') AS managers,
         SUM(role='worker')  AS workers,
         SUM(role IN ('manager','worker') AND is_active=1) AS active,
         SUM(role IN ('manager','worker') AND is_active=0) AS inactive
       FROM users WHERE owner_id=? AND id<>?`,
      [ownerId, ownerId]
    );
    return users;
  }

  static async getOverviewTasks(ownerId) {
    const [[tasks]] = await db.query(
      `SELECT
         COUNT(*) AS total,
         SUM(status='pending')      AS pending,
         SUM(status='accepted')     AS accepted,
         SUM(status='in_progress')  AS in_progress,
         SUM(status='submitted')    AS submitted,
         SUM(status='approved')     AS approved,
         SUM(status='rejected')     AS rejected,
         SUM(status='denied')       AS denied
       FROM tasks WHERE owner_id=?`,
      [ownerId]
    );
    return tasks;
  }

  static async getWorkerStats(ownerId) {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email,
         COUNT(t.id) AS total_tasks,
         SUM(t.status='approved')  AS completed,
         SUM(t.status='pending')   AS pending,
         SUM(t.status IN ('accepted','in_progress')) AS active,
         SUM(t.status='submitted') AS submitted,
         SUM(t.status='rejected')  AS rejected,
         SUM(t.status='denied')    AS denied,
         ROUND(AVG(t.grade),2)     AS avg_grade
       FROM users u
       LEFT JOIN tasks t ON t.assigned_to=u.id
       WHERE u.owner_id=? AND u.role='worker'
       GROUP BY u.id
       ORDER BY completed DESC`,
      [ownerId]
    );
    return rows;
  }

  static async getManagerStats(ownerId) {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email,
         COUNT(t.id) AS tasks_created,
         SUM(t.status='approved') AS approved,
         SUM(t.status='rejected') AS rejected,
         SUM(t.status='pending')  AS pending,
         ROUND(AVG(t.grade),2) AS avg_grade_given
       FROM users u
       LEFT JOIN tasks t ON t.assigned_by=u.id
       WHERE u.owner_id=? AND u.role='manager'
       GROUP BY u.id
       ORDER BY tasks_created DESC`,
      [ownerId]
    );
    return rows;
  }

  static async getTasksTimeline(ownerId, days) {
    const [rows] = await db.query(
      `SELECT DATE(created_at) AS day,
              COUNT(*) AS created,
              SUM(status='approved') AS approved
       FROM tasks
       WHERE owner_id=? AND created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(created_at)
       ORDER BY day ASC`,
      [ownerId, days]
    );
    return rows;
  }
}

module.exports = Report;
