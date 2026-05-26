const Report = require('../models/Report');

exports.getOverview = async (req, res) => {
  try {
    const ownerId = req.user.id;
    const users = await Report.getOverviewUsers(ownerId);
    const tasks = await Report.getOverviewTasks(ownerId);
    return res.json({ success: true, users, tasks });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getWorkerStats = async (req, res) => {
  try {
    const workers = await Report.getWorkerStats(req.user.id);
    return res.json({ success: true, workers });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getManagerStats = async (req, res) => {
  try {
    const managers = await Report.getManagerStats(req.user.id);
    return res.json({ success: true, managers });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getTasksTimeline = async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const timeline = await Report.getTasksTimeline(req.user.id, days);
    return res.json({ success: true, timeline });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
