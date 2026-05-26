const bcrypt = require('bcryptjs');
const User = require('../models/User');

exports.createEmployee = async (req, res) => {
  try {
    const { name, email, password, phone, role } = req.body;
    if (!name || !email || !password || !role)
      return res.status(400).json({ success: false, message: 'name, email, password, role required' });
    if (!['manager', 'worker'].includes(role))
      return res.status(400).json({ success: false, message: 'role must be manager or worker' });

    const exists = await User.findByEmail(email);
    if (exists.length) return res.status(409).json({ success: false, message: 'Email already used' });

    const hash = await bcrypt.hash(password, 10);
    const result = await User.createEmployee(name, email, hash, phone, role, req.user.id, req.user.id);
    
    return res.status(201).json({ success: true, userId: result.insertId, message: `${role} created` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getEmployees = async (req, res) => {
  try {
    const { role, active, search, page = 1, limit = 20 } = req.query;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const offset = (pageNum - 1) * limitNum;

    const { users, total } = await User.findAllEmployees(req.user.id, role, active, search, limitNum, offset);
    
    return res.json({ 
      success: true, 
      users,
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

exports.getEmployeeById = async (req, res) => {
  try {
    const rows = await User.findByIdAndOwner(req.params.id, req.user.id);
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    return res.json({ success: true, user: rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateEmployee = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    const exists = await User.checkExistsByIdAndOwner(req.params.id, req.user.id);
    if (!exists) return res.status(404).json({ success: false, message: 'User not found' });

    const fields = [], params = [];
    if (name) { fields.push('name=?'); params.push(name); }
    if (email) { fields.push('email=?'); params.push(email); }
    if (phone !== undefined) { fields.push('phone=?'); params.push(phone); }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      fields.push('password=?'); params.push(hash);
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update' });
    
    params.push(req.params.id);
    await User.update(req.params.id, fields.join(', '), params);
    return res.json({ success: true, message: 'User updated' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateEmployeeStatus = async (req, res) => {
  try {
    const { is_active } = req.body;
    await User.updateStatus(req.params.id, is_active, req.user.id);
    return res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.deleteEmployee = async (req, res) => {
  try {
    const r = await User.deleteEmployee(req.params.id, req.user.id);
    if (!r.affectedRows) return res.status(404).json({ success: false, message: 'User not found' });
    return res.json({ success: true, message: 'User deleted' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getWorkersList = async (req, res) => {
  try {
    const workers = await User.findActiveWorkers(req.user.owner_id);
    return res.json({ success: true, workers });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
