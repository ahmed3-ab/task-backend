# Task Management Backend Documentation

Backend API for a role-based task management system with three user roles:

- `owner`: registers the company account, manages employees, and views reports.
- `manager`: creates tasks for workers and reviews submitted work.
- `worker`: accepts, denies, starts, submits, and comments on assigned tasks.

The backend is built with Node.js, Express, MySQL, JWT authentication, bcrypt password hashing, and Multer file uploads.

## Project Structure

```text
backend/
  config/
    db.js                 MySQL connection pool
  controllers/
    authController.js     Registration, login, profile, password changes
    userController.js     Owner employee management
    taskController.js     Task workflow and comments
    reportController.js   Owner reporting endpoints
  middleware/
    auth.js               JWT authentication and role authorization
    upload.js             Multer upload configuration
  models/
    User.js               User queries
    Task.js               Task, submission, comment, history queries
    Report.js             Reporting queries
  routes/
    auth.js               /api/auth routes
    users.js              /api/users routes
    tasks.js              /api/tasks routes
    reports.js            /api/reports routes
  uploads/                Uploaded deliverable files
  schema.sql              MySQL database schema
  server.js               Express app entry point
```

## Requirements

- Node.js 18 or newer recommended
- MySQL 8.0+
- npm

## Installation

Install dependencies:

```bash
npm install
```

Create a `.env` file from the example:

```bash
cp .env.example .env
```

Configure the values for your local database and JWT secret.

## Environment Variables

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | API server port | `5000` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_USER` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | `yourpassword` |
| `DB_NAME` | MySQL database name | `task_management` |
| `JWT_SECRET` | Secret used to sign JWT tokens | `change_me_to_a_long_random_string` |
| `JWT_EXPIRES_IN` | JWT lifetime | `7d` |
| `UPLOAD_DIR` | Local upload folder | `uploads` |
| `BASE_URL` | Base URL used by clients | `http://localhost:5000` |

## Database Setup

Create the database and tables by running the schema:

```bash
mysql -u root -p < schema.sql
```

The schema creates these tables:

- `users`: owners, managers, and workers.
- `tasks`: task records and workflow status.
- `task_submissions`: worker deliverables, including redo attempts.
- `task_comments`: task discussion between authorized users.
- `task_history`: audit trail of task actions.
- `notifications`: optional notification table, currently not exposed by routes.

## Running the Server

Development mode with automatic restart:

```bash
npm run dev
```

Production/start mode:

```bash
npm start
```

Health check:

```http
GET /
```

Response:

```json
{
  "ok": true,
  "service": "task-management-api"
}
```

## Authentication

Protected endpoints require a JWT in the `Authorization` header:

```http
Authorization: Bearer <token>
```

JWT payloads contain:

```json
{
  "id": 1,
  "role": "owner",
  "owner_id": 1
}
```

If a token is missing, invalid, expired, or the user role is not allowed, the API returns `401` or `403`.

## Standard Response Shape

Most successful responses include:

```json
{
  "success": true
}
```

Most errors include:

```json
{
  "success": false,
  "message": "Error message"
}
```

## Auth Endpoints

Base path: `/api/auth`

| Method | Endpoint | Auth | Roles | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/register-owner` | No | Public | Register an owner account |
| `POST` | `/login` | No | Public | Login and receive a JWT |
| `GET` | `/me` | Yes | Any | Return the authenticated user |
| `POST` | `/change-password` | Yes | Any | Change the current user's password |

### Register Owner

```http
POST /api/auth/register-owner
Content-Type: application/json
```

```json
{
  "name": "Acme Owner",
  "email": "owner@example.com",
  "password": "secret123",
  "phone": "+254700000000"
}
```

Response:

```json
{
  "success": true,
  "message": "Owner registered",
  "userId": 1
}
```

After registration, the owner's `owner_id` is updated to reference their own `id`.

### Login

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "email": "owner@example.com",
  "password": "secret123"
}
```

Response:

```json
{
  "success": true,
  "token": "jwt-token",
  "user": {
    "id": 1,
    "name": "Acme Owner",
    "email": "owner@example.com",
    "role": "owner",
    "phone": "+254700000000",
    "profile_image": null
  }
}
```

### Change Password

```http
POST /api/auth/change-password
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "old_password": "secret123",
  "new_password": "newSecret123"
}
```

## User Endpoints

Base path: `/api/users`

Employee management is restricted to `owner`.

| Method | Endpoint | Auth | Roles | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/` | Yes | owner | Create a manager or worker |
| `GET` | `/` | Yes | owner | List employees |
| `GET` | `/:id` | Yes | owner | Get one employee |
| `PUT` | `/:id` | Yes | owner | Update employee fields |
| `PATCH` | `/:id/status` | Yes | owner | Activate or deactivate employee |
| `DELETE` | `/:id` | Yes | owner | Delete employee |
| `GET` | `/workers/list` | Yes | owner, manager | List active workers |

### Create Employee

```http
POST /api/users
Authorization: Bearer <owner-token>
Content-Type: application/json
```

```json
{
  "name": "Jane Manager",
  "email": "manager@example.com",
  "password": "secret123",
  "phone": "+254711111111",
  "role": "manager"
}
```

`role` must be either `manager` or `worker`.

### List Employees

```http
GET /api/users?role=worker&active=1&search=jane
Authorization: Bearer <owner-token>
```

Supported query parameters:

- `role`: `manager` or `worker`
- `active`: `1` or `0`
- `search`: searches employee name or email

### Update Employee

```http
PUT /api/users/2
Authorization: Bearer <owner-token>
Content-Type: application/json
```

```json
{
  "name": "Jane Updated",
  "email": "jane.updated@example.com",
  "phone": "+254722222222",
  "password": "newPassword123"
}
```

Only provided fields are updated.

### Update Employee Status

```http
PATCH /api/users/2/status
Authorization: Bearer <owner-token>
Content-Type: application/json
```

```json
{
  "is_active": false
}
```

### Active Workers List

```http
GET /api/users/workers/list
Authorization: Bearer <owner-or-manager-token>
```

Returns active workers under the same owner.

## Task Endpoints

Base path: `/api/tasks`

Tasks belong to an owner account and are assigned by managers to workers.

| Method | Endpoint | Auth | Roles | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/` | Yes | manager | Create a task |
| `GET` | `/` | Yes | owner, manager, worker | List scoped tasks |
| `GET` | `/:id` | Yes | owner, manager, worker | Get task details |
| `PUT` | `/:id` | Yes | manager | Update a task created by the manager |
| `DELETE` | `/:id` | Yes | manager | Delete a task created by the manager |
| `POST` | `/:id/accept` | Yes | worker | Accept a pending task |
| `POST` | `/:id/deny` | Yes | worker | Deny a pending task |
| `POST` | `/:id/start` | Yes | worker | Start an accepted or rejected task |
| `POST` | `/:id/submit` | Yes | worker | Submit text and/or file deliverable |
| `POST` | `/:id/approve` | Yes | manager | Approve a submitted task |
| `POST` | `/:id/reject` | Yes | manager | Reject a submitted task for redo |
| `POST` | `/:id/grade` | Yes | manager | Set a grade from 1 to 10 |
| `POST` | `/:id/comments` | Yes | Scoped users | Add a task comment |
| `GET` | `/:id/comments` | Yes | Scoped users | List task comments |

### Task Visibility Rules

- Owners can see all tasks under their owner account.
- Managers can see tasks they assigned.
- Workers can see tasks assigned to them.
- Task detail and comments enforce the same manager/worker scope.

### Create Task

```http
POST /api/tasks
Authorization: Bearer <manager-token>
Content-Type: application/json
```

```json
{
  "title": "Prepare weekly status report",
  "description": "Summarize completed work and blockers.",
  "deliverables": "PDF or text summary",
  "deliverable_type": "file",
  "priority": "high",
  "due_date": "2026-06-01 17:00:00",
  "assigned_to": 5
}
```

Required fields:

- `title`
- `assigned_to`

Optional fields:

- `description`
- `deliverables`
- `deliverable_type`: `text`, `file`, `photo`, or `any`
- `priority`: `low`, `medium`, `high`, or `urgent`
- `due_date`

New tasks start with `pending` status.

### List Tasks

```http
GET /api/tasks?status=submitted&worker_id=5&manager_id=2&from=2026-05-01&to=2026-05-31&search=report
Authorization: Bearer <token>
```

Supported query parameters:

- `status`
- `worker_id`
- `manager_id`
- `from`: filters `created_at >= from`
- `to`: filters `created_at <= to`
- `search`: searches task title or description

### Get Task Details

```http
GET /api/tasks/10
Authorization: Bearer <token>
```

The response includes:

- task fields
- assigned worker details
- assigning manager details
- submissions
- comments
- history

### Update Task

```http
PUT /api/tasks/10
Authorization: Bearer <manager-token>
Content-Type: application/json
```

```json
{
  "title": "Updated title",
  "description": "Updated description",
  "deliverables": "Updated deliverable instructions",
  "deliverable_type": "any",
  "priority": "urgent",
  "due_date": "2026-06-03 17:00:00"
}
```

Only the manager who assigned the task can update it.

### Worker Task Actions

Accept a task:

```http
POST /api/tasks/10/accept
Authorization: Bearer <worker-token>
```

Deny a task:

```http
POST /api/tasks/10/deny
Authorization: Bearer <worker-token>
Content-Type: application/json
```

```json
{
  "reason": "I am unavailable for this task."
}
```

Start a task:

```http
POST /api/tasks/10/start
Authorization: Bearer <worker-token>
```

Submit a task with text:

```http
POST /api/tasks/10/submit
Authorization: Bearer <worker-token>
Content-Type: application/json
```

```json
{
  "text": "Completed work summary."
}
```

Submit a task with a file:

```http
POST /api/tasks/10/submit
Authorization: Bearer <worker-token>
Content-Type: multipart/form-data
```

Form fields:

- `text`: optional text submission
- `file`: optional uploaded file

At least one of `text` or `file` is required.

Uploaded files are stored in `UPLOAD_DIR` and served from:

```text
/uploads/<filename>
```

### Manager Review Actions

Approve a submitted task:

```http
POST /api/tasks/10/approve
Authorization: Bearer <manager-token>
Content-Type: application/json
```

```json
{
  "grade": 9
}
```

Reject a submitted task:

```http
POST /api/tasks/10/reject
Authorization: Bearer <manager-token>
Content-Type: application/json
```

```json
{
  "reason": "Please include the missing screenshots."
}
```

When rejected with a reason, the API also adds a task comment prefixed with `[REDO REQUESTED]`.

Grade a task:

```http
POST /api/tasks/10/grade
Authorization: Bearer <manager-token>
Content-Type: application/json
```

```json
{
  "grade": 8
}
```

Grades must be between `1` and `10`.

### Task Comments

Add a comment:

```http
POST /api/tasks/10/comments
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "comment": "I have attached the updated version."
}
```

List comments:

```http
GET /api/tasks/10/comments
Authorization: Bearer <token>
```

## Task Status Flow

Supported statuses:

- `pending`: task was created and awaits worker response.
- `accepted`: worker accepted the task.
- `in_progress`: worker started the task.
- `submitted`: worker submitted deliverables for manager review.
- `approved`: manager approved the task.
- `rejected`: manager rejected the submission and worker can redo.
- `denied`: worker denied the task.
- `cancelled`: available in the schema, but not currently exposed by a route.

Typical happy path:

```text
pending -> accepted -> in_progress -> submitted -> approved
```

Redo path:

```text
submitted -> rejected -> in_progress -> submitted -> approved
```

Deny path:

```text
pending -> denied
```

## Report Endpoints

Base path: `/api/reports`

Reports are restricted to `owner`.

| Method | Endpoint | Auth | Roles | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/overview` | Yes | owner | User and task totals |
| `GET` | `/by-worker` | Yes | owner | Task statistics grouped by worker |
| `GET` | `/by-manager` | Yes | owner | Task statistics grouped by manager |
| `GET` | `/tasks-timeline` | Yes | owner | Created and approved task counts by day |

### Overview

```http
GET /api/reports/overview
Authorization: Bearer <owner-token>
```

Returns user counts and task counts by status.

### Worker Stats

```http
GET /api/reports/by-worker
Authorization: Bearer <owner-token>
```

Returns each worker's task totals, completed count, active count, rejected count, denied count, and average grade.

### Manager Stats

```http
GET /api/reports/by-manager
Authorization: Bearer <owner-token>
```

Returns each manager's created task count, approved count, rejected count, pending count, and average grade given.

### Tasks Timeline

```http
GET /api/reports/tasks-timeline?days=30
Authorization: Bearer <owner-token>
```

`days` defaults to `30` when not provided.

## Upload Behavior

- Uploads use Multer disk storage.
- Default upload directory is `uploads`.
- Maximum file size is `20MB`.
- Filenames are generated as `<timestamp>-<random><extension>`.
- Files are served statically at `/uploads`.
- The submit endpoint stores the uploaded file path in `task_submissions.file_url`.

## Security Notes

- Passwords are hashed with bcrypt before storage.
- JWT tokens are signed with `JWT_SECRET`.
- Employees are scoped by `owner_id`.
- Manager and worker task access is checked against assignment fields.
- Use a strong `JWT_SECRET` in production.
- Do not commit real `.env` files or database credentials.

## Common HTTP Status Codes

| Status | Meaning |
| --- | --- |
| `200` | Request completed successfully |
| `201` | Resource created |
| `400` | Missing or invalid request data |
| `401` | Missing, invalid, or expired token |
| `403` | Authenticated but not allowed |
| `404` | Resource not found or outside caller scope |
| `409` | Duplicate email |
| `500` | Server error |

## Development Notes

- The app uses `express.json()` and `express.urlencoded({ extended: true })`.
- CORS is enabled for all origins.
- The database connection pool is configured in `config/db.js` with a connection limit of `10`.
- There is currently no automated test suite configured in `package.json`.
- The `notifications` table exists in the schema, but there are no notification routes or controllers yet.

