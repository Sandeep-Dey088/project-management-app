import Project from '../models/Project.js';
import Task from '../models/Task.js';
import Workspace from '../models/Workspace.js';
import ActivityLog from '../models/ActivityLog.js';
import User from '../models/User.js';


// @desc    Get dashboard metrics for a workspace
// @route   GET /api/v1/dashboard/:workspaceId
// @access  Private (Workspace member)
export const getDashboardData = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;
    const userId = req.user.id;

    // Verify workspace membership
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, error: 'Workspace not found' });
    }

    // 1. Overview counts
    const activeProjectsCount = await Project.countDocuments({ workspace: workspaceId, status: { $ne: 'archived' } });
    
    // User task details
    const assignedTasksCount = await Task.countDocuments({ workspace: workspaceId, assignees: userId, status: { $ne: 'done' } });
    const completedTasksCount = await Task.countDocuments({ workspace: workspaceId, status: 'done' });
    
    const overdueTasksCount = await Task.countDocuments({
      workspace: workspaceId,
      assignees: userId,
      dueDate: { $lt: new Date() },
      status: { $ne: 'done' }
    });

    // 2. Upcoming Deadlines (Next 14 days, assigned to user, incomplete)
    const upcomingDeadlines = await Task.find({
      workspace: workspaceId,
      assignees: userId,
      status: { $ne: 'done' },
      dueDate: { $gte: new Date(), $lte: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) }
    })
      .populate('project', 'name')
      .sort({ dueDate: 1 })
      .limit(5);

    // 3. Active Projects List (Top 4)
    const activeProjects = await Project.find({ workspace: workspaceId, status: { $ne: 'archived' } })
      .populate('members', 'name avatar')
      .sort({ updatedAt: -1 })
      .limit(4);

    const activeProjectsData = await Promise.all(
      activeProjects.map(async (project) => {
        const totalTasks = await Task.countDocuments({ project: project._id });
        const completedTasks = await Task.countDocuments({ project: project._id, status: 'done' });
        const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        return {
          _id: project._id,
          name: project.name,
          status: project.status,
          priority: project.priority,
          progress,
          totalTasks,
          completedTasks
        };
      })
    );

    // 4. Recent Activity Logs (Last 8 activities)
    const recentActivity = await ActivityLog.find({ workspace: workspaceId })
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(8);

    // 5. Productivity Chart Data (Task completions in the last 7 days)
    const chartData = [];
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const startOfDay = new Date(d.setHours(0, 0, 0, 0));
      const endOfDay = new Date(d.setHours(23, 59, 59, 999));

      const dayLabel = daysOfWeek[startOfDay.getDay()];

      const completedOnDay = await Task.countDocuments({
        workspace: workspaceId,
        status: 'done',
        updatedAt: { $gte: startOfDay, $lte: endOfDay }
      });

      const createdOnDay = await Task.countDocuments({
        workspace: workspaceId,
        createdAt: { $gte: startOfDay, $lte: endOfDay }
      });

      chartData.push({
        day: dayLabel,
        completed: completedOnDay,
        created: createdOnDay
      });
    }

    // 6. Team workload statistics
    // Retrieve workspace members and count tasks assigned to each in 'in_progress' or 'todo'
    const teamMembersWorkload = await Promise.all(
      workspace.members.map(async (member) => {
        const activeUser = await User.findById(member.user).select('name email avatar');
        if (!activeUser) return null;

        const taskCount = await Task.countDocuments({
          workspace: workspaceId,
          assignees: member.user,
          status: { $in: ['todo', 'in_progress', 'in_review'] }
        });

        const completedCount = await Task.countDocuments({
          workspace: workspaceId,
          assignees: member.user,
          status: 'done'
        });

        return {
          user: activeUser,
          role: member.role,
          activeTasks: taskCount,
          completedTasks: completedCount
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        summary: {
          activeProjects: activeProjectsCount,
          assignedTasks: assignedTasksCount,
          completedTasks: completedTasksCount,
          overdueTasks: overdueTasksCount
        },
        upcomingDeadlines,
        activeProjects: activeProjectsData,
        recentActivity,
        productivityChart: chartData,
        teamWorkload: teamMembersWorkload.filter(Boolean),
        membersCount: workspace.members.length
      }
    });
  } catch (error) {
    next(error);
  }
};
