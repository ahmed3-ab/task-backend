-- ============================================================
-- TASK MANAGEMENT SYSTEM - DATABASE SCHEMA
-- MySQL 8.0+
-- ============================================================

CREATE DATABASE IF NOT EXISTS task_management
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE task_management;

-- ------------------------------------------------------------
-- USERS (owners, project managers, workers)
-- ------------------------------------------------------------
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,             -- bcrypt hash
  phone VARCHAR(20) DEFAULT NULL,
  role ENUM('owner', 'manager', 'worker') NOT NULL,
  owner_id INT DEFAULT NULL,                  -- which owner this user belongs to (NULL if role=owner)
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  profile_image VARCHAR(255) DEFAULT NULL,
  created_by INT DEFAULT NULL,                -- who registered this user
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_owner (owner_id),
  INDEX idx_role (role),
  INDEX idx_email (email)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TASKS
-- ------------------------------------------------------------
CREATE TABLE tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT NOT NULL,                      -- which company this task belongs to
  title VARCHAR(200) NOT NULL,
  description TEXT,
  deliverables TEXT,                          -- what PM expects (text/file/photo)
  deliverable_type ENUM('text', 'file', 'photo', 'any') DEFAULT 'any',
  priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',
  status ENUM(
    'pending',        -- created, worker has not accepted yet
    'accepted',       -- worker accepted
    'in_progress',    -- worker started
    'submitted',      -- worker submitted, awaiting PM review
    'approved',       -- PM approved
    'rejected',       -- PM rejected, worker must redo
    'denied',         -- worker denied the task
    'cancelled'
  ) NOT NULL DEFAULT 'pending',
  grade INT DEFAULT NULL,                     -- 1-10 grade given by PM
  due_date DATETIME DEFAULT NULL,
  assigned_to INT NOT NULL,                   -- worker user id
  assigned_by INT NOT NULL,                   -- PM user id
  accepted_at TIMESTAMP NULL,
  submitted_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_owner (owner_id),
  INDEX idx_assigned_to (assigned_to),
  INDEX idx_assigned_by (assigned_by),
  INDEX idx_status (status)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TASK SUBMISSIONS (worker submits deliverables; multiple if redo)
-- ------------------------------------------------------------
CREATE TABLE task_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  worker_id INT NOT NULL,
  submission_text TEXT,
  file_url VARCHAR(500),                      -- uploaded file path
  file_type VARCHAR(50),                      -- mime type / image, pdf, etc.
  attempt_number INT NOT NULL DEFAULT 1,      -- 1 = first, 2 = redo, etc.
  is_current TINYINT(1) DEFAULT 1,            -- latest submission flag
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_task (task_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TASK COMMENTS (PM, worker conversation per task)
-- ------------------------------------------------------------
CREATE TABLE task_comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  user_id INT NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_task (task_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TASK HISTORY (audit log: status changes, redo requests, approvals)
-- ------------------------------------------------------------
CREATE TABLE task_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  user_id INT NOT NULL,
  action VARCHAR(50) NOT NULL,                -- created, accepted, submitted, approved, rejected, redo_requested, graded
  old_status VARCHAR(30),
  new_status VARCHAR(30),
  note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_task (task_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- NOTIFICATIONS (optional - for mobile push & in-app)
-- ------------------------------------------------------------
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT,
  type VARCHAR(50),                           -- task_assigned, task_approved, etc.
  reference_id INT,                           -- e.g., task id
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user (user_id)
) ENGINE=InnoDB;
