const Task = require('../models/Task');
const User = require('../models/User');

exports.createTask = async (req, res) => {
  try {
    const { title, description, deliverables, deliverable_type, priority, due_date, assigned_to } = req.body;
    if (!title || !assigned_to)
      return res.status(400).json({ success: false, message: 'title and assigned_to required' });

    // ensure worker belongs to same owner
    const workerExists = await User.checkExistsByIdAndOwner(assigned_to, req.user.owner_id);
    if (!workerExists) return res.status(400).json({ success: false, message: 'Invalid worker' });

    const result = await Task.create(
      req.user.owner_id, title, description, deliverables, deliverable_type,
      priority, due_date, assigned_to, req.user.id
    );

    await Task.logHistory(result.insertId, req.user.id, 'created', null, 'pending', 'Task created');
    return res.status(201).json({ success: true, taskId: result.insertId, message: 'Task created' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getTasks = async (req, res) => {
  try {
    const { status, worker_id, manager_id, from, to, search, page = 1, limit = 20 } = req.query;
    
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const offset = (pageNum - 1) * limitNum;

    const { tasks, total } = await Task.findAll(
      req.user.owner_id, req.user.role, req.user.id,
      status, worker_id, manager_id, from, to, search,
      limitNum, offset
    );
    
    return res.json({ 
      success: true, 
      tasks, 
      pagination: { 
        total, 
        page: pageNum, 
        limit: limitNum, 
        totalPages: Math.ceil(total / limitNum) 
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getTaskById = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    if (req.user.role === 'manager' && task.assigned_by !== req.user.id)
      return res.status(403).json({ success: false, message: 'Forbidden' });
    if (req.user.role === 'worker' && task.assigned_to !== req.user.id)
      return res.status(403).json({ success: false, message: 'Forbidden' });

    const submissions = await Task.getSubmissions(task.id);
    const comments = await Task.getComments(task.id);
    const history = await Task.getHistory(task.id);
    
    const workerRows = await User.findById(task.assigned_to);
    const worker = workerRows[0];
    
    const managerRows = await User.findById(task.assigned_by);
    const manager = managerRows[0];

    return res.json({ success: true, task: { ...task, worker, manager, submissions, comments, history } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_by !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });

    const allowed = ['title', 'description', 'deliverables', 'deliverable_type', 'priority', 'due_date'];
    const fields = [], params = [];
    for (const k of allowed) {
      if (req.body[k] !== undefined) { fields.push(`${k}=?`); params.push(req.body[k]); }
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields' });
    
    params.push(req.params.id);
    await Task.update(req.params.id, fields.join(', '), params);
    await Task.logHistory(task.id, req.user.id, 'updated', task.status, task.status, 'Task edited');
    return res.json({ success: true, message: 'Task updated' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_by !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    
    await Task.delete(req.params.id);
    return res.json({ success: true, message: 'Task deleted' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.acceptTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_to !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    if (task.status !== 'pending')
      return res.status(400).json({ success: false, message: 'Task cannot be accepted now' });
    
    await Task.updateStatus(task.id, 'accepted');
    await Task.logHistory(task.id, req.user.id, 'accepted', task.status, 'accepted', null);
    return res.json({ success: true, message: 'Task accepted' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.denyTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_to !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    if (task.status !== 'pending')
      return res.status(400).json({ success: false, message: 'Cannot deny now' });
    
    await Task.updateStatus(task.id, 'denied');
    await Task.logHistory(task.id, req.user.id, 'denied', task.status, 'denied', req.body.reason || null);
    return res.json({ success: true, message: 'Task denied' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.startTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_to !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    if (!['accepted', 'rejected'].includes(task.status))
      return res.status(400).json({ success: false, message: 'Cannot start now' });
    
    await Task.updateStatus(task.id, 'in_progress');
    await Task.logHistory(task.id, req.user.id, 'started', task.status, 'in_progress', null);
    return res.json({ success: true, message: 'Task started' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.submitTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_to !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    if (!['accepted', 'in_progress', 'rejected'].includes(task.status))
      return res.status(400).json({ success: false, message: 'Cannot submit now' });

    const text = req.body.text || null;
    const fileUrl = req.file ? `/${process.env.UPLOAD_DIR || 'uploads'}/${req.file.filename}` : null;
    const fileType = req.file ? req.file.mimetype : null;
    if (!text && !fileUrl)
      return res.status(400).json({ success: false, message: 'Provide text or file' });

    const attempt = await Task.submitDeliverable(task.id, req.user.id, text, fileUrl, fileType);
    await Task.updateStatus(task.id, 'submitted');
    await Task.logHistory(task.id, req.user.id, 'submitted', task.status, 'submitted', `Attempt #${attempt}`);

    return res.json({ success: true, message: 'Submitted', attempt });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.approveTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_by !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    if (task.status !== 'submitted')
      return res.status(400).json({ success: false, message: 'Task is not submitted' });

    const { grade } = req.body;
    await Task.updateStatusAndGrade(task.id, 'approved', grade);
    await Task.logHistory(task.id, req.user.id, 'approved', task.status, 'approved', grade ? `Grade: ${grade}` : null);
    
    return res.json({ success: true, message: 'Task approved' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.rejectTask = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_by !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    if (task.status !== 'submitted')
      return res.status(400).json({ success: false, message: 'Task is not submitted' });

    await Task.updateStatus(task.id, 'rejected');
    await Task.logHistory(task.id, req.user.id, 'rejected', task.status, 'rejected', req.body.reason || null);

    if (req.body.reason) {
      await Task.addComment(task.id, req.user.id, `[REDO REQUESTED] ${req.body.reason}`);
    }
    return res.json({ success: true, message: 'Task rejected, worker can redo' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.gradeTask = async (req, res) => {
  try {
    const { grade } = req.body;
    if (!grade || grade < 1 || grade > 10)
      return res.status(400).json({ success: false, message: 'grade must be 1-10' });
    
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task || task.assigned_by !== req.user.id)
      return res.status(404).json({ success: false, message: 'Task not found' });
    
    await Task.updateGrade(task.id, grade);
    await Task.logHistory(task.id, req.user.id, 'graded', task.status, task.status, `Grade: ${grade}`);
    return res.json({ success: true, message: 'Graded' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.addComment = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    if (req.user.role === 'manager' && task.assigned_by !== req.user.id)
      return res.status(403).json({ success: false, message: 'Forbidden' });
    if (req.user.role === 'worker' && task.assigned_to !== req.user.id)
      return res.status(403).json({ success: false, message: 'Forbidden' });

    const { comment } = req.body;
    if (!comment) return res.status(400).json({ success: false, message: 'comment required' });

    const commentId = await Task.addComment(task.id, req.user.id, comment);
    return res.status(201).json({ success: true, commentId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getComments = async (req, res) => {
  try {
    const task = await Task.getInScope(req.params.id, req.user.owner_id);
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    
    const comments = await Task.getComments(task.id);
    return res.json({ success: true, comments });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
