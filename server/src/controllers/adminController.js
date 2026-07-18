import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import ActivityLog from '../models/ActivityLog.js';

// @desc    Get admin overview analytics stats
// @route   GET /api/v1/admin/stats
// @access  Private (Global Admin)
export const getAdminStats = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments({});
    const activeUsers = await User.countDocuments({ status: 'active' });
    const suspendedUsers = await User.countDocuments({ status: 'suspended' });
    const totalWorkspaces = await Workspace.countDocuments({});
    const totalProjects = await Project.countDocuments({});
    const totalTasks = await Task.countDocuments({});

    // Task status aggregates across system
    const completedTasks = await Task.countDocuments({ status: 'done' });
    const inProgressTasks = await Task.countDocuments({ status: 'in_progress' });
    const todoTasks = await Task.countDocuments({ status: 'todo' });
    
    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        totalWorkspaces,
        totalProjects,
        totalTasks,
        taskDistribution: {
          todo: todoTasks,
          inProgress: inProgressTasks,
          completed: completedTasks,
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users in system (with pagination & search)
// @route   GET /api/v1/admin/users
// @access  Private (Global Admin)
export const getUsers = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    // Exclude current admin from search list to prevent self-suspension
    filter._id = { $ne: req.user.id };

    const users = await User.find(filter).sort({ createdAt: -1 });

    res.status(200).json({ success: true, users });
  } catch (error) {
    next(error);
  }
};

// @desc    Suspend or Activate a user
// @route   PUT /api/v1/admin/users/:userId/status
// @access  Private (Global Admin)
export const toggleUserStatus = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { status } = req.body; // 'active' or 'suspended'

    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status value. Must be active or suspended.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    user.status = status;
    await user.save();

    res.status(200).json({ 
      success: true, 
      message: `User status successfully updated to ${status}`, 
      user 
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all workspaces details list
// @route   GET /api/v1/admin/workspaces
// @access  Private (Global Admin)
export const getWorkspacesList = async (req, res, next) => {
  try {
    const workspaces = await Workspace.find({})
      .populate('owner', 'name email')
      .sort({ createdAt: -1 });

    const workspacesWithStats = await Promise.all(
      workspaces.map(async (ws) => {
        const projectsCount = await Project.countDocuments({ workspace: ws._id });
        const tasksCount = await Task.countDocuments({ workspace: ws._id });
        
        return {
          ...ws.toObject(),
          projectsCount,
          tasksCount,
          membersCount: ws.members.length,
        };
      })
    );

    res.status(200).json({ success: true, workspaces: workspacesWithStats });
  } catch (error) {
    next(error);
  }
};

// @desc    Get global activity logs audit trail
// @route   GET /api/v1/admin/logs
// @access  Private (Global Admin)
export const getActivityAuditLogs = async (req, res, next) => {
  try {
    const logs = await ActivityLog.find({})
      .populate('user', 'name email avatar')
      .populate('workspace', 'name slug')
      .sort({ createdAt: -1 })
      .limit(100); // return last 100 system audit logs

    res.status(200).json({ success: true, logs });
  } catch (error) {
    next(error);
  }
};
