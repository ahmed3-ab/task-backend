const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');

exports.registerOwner = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    const exists = await User.findByEmail(email);
    if (exists.length) return res.status(409).json({ success: false, message: 'Email already used' });

    const hash = await bcrypt.hash(password, 10);
    const result = await User.createOwner(name, email, hash, phone);

    return res.status(201).json({ success: true, message: 'Owner registered', userId: result.insertId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const rows = await User.findByEmail(email);
    if (!rows.length) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const user = rows[0];
    if (!user.is_active)
      return res.status(403).json({ success: false, message: 'Account deactivated' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const accessToken = jwt.sign(
      { id: user.id, role: user.role, owner_id: user.owner_id },
      process.env.JWT_SECRET,
      { expiresIn: '15m' } // 15 minutes access token
    );

    const refreshToken = crypto.randomBytes(40).toString('hex');
    await User.saveRefreshToken(user.id, refreshToken);

    return res.json({
      success: true,
      token: accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        profile_image: user.profile_image,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const rows = await User.findById(req.user.id);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Not found' });
    return res.json({ success: true, user: rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { old_password, new_password } = req.body;

    const rows = await User.getPassword(req.user.id);
    const ok = await bcrypt.compare(old_password, rows[0].password);
    if (!ok) return res.status(401).json({ success: false, message: 'Old password incorrect' });

    const hash = await bcrypt.hash(new_password, 10);
    await User.updatePassword(req.user.id, hash);
    return res.json({ success: true, message: 'Password updated' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    
    const rows = await User.findByRefreshToken(refresh_token);
    if (!rows.length) return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    
    const user = rows[0];
    
    const accessToken = jwt.sign(
      { id: user.id, role: user.role, owner_id: user.owner_id },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );
    
    return res.json({ success: true, token: accessToken });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
