import { aiService } from '../config/gemini.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import Workspace from '../models/Workspace.js';

// @desc    AI Generate Task Description
// @route   POST /api/v1/ai/generate-description
// @access  Private
export const generateDescription = async (req, res, next) => {
  try {
    const { title, context } = req.body;
    
    if (!title) {
      return res.status(400).json({ success: false, error: 'Task title is required' });
    }

    const description = await aiService.generateTaskDescription(title, context);
    res.status(200).json({ success: true, description });
  } catch (error) {
    next(error);
  }
};

// @desc    AI Suggest Task Priority
// @route   POST /api/v1/ai/suggest-priority
// @access  Private
export const suggestPriority = async (req, res, next) => {
  try {
    const { title, description, dueDate } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, error: 'Task title is required' });
    }

    const suggestion = await aiService.suggestTaskPriority(title, description, dueDate);
    res.status(200).json({ success: true, suggestion });
  } catch (error) {
    next(error);
  }
};

// @desc    AI Summarize Project Progress
// @route   POST /api/v1/ai/summarize-project/:projectId
// @access  Private
export const summarizeProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    // Dynamic stats
    const totalTasks = await Task.countDocuments({ project: projectId });
    const completedTasks = await Task.countDocuments({ project: projectId, status: 'done' });
    const activeMembersCount = project.members.length;

    const summary = await aiService.summarizeProjectProgress(
      project.name,
      completedTasks,
      totalTasks,
      activeMembersCount
    );

    res.status(200).json({ success: true, summary });
  } catch (error) {
    next(error);
  }
};

// @desc    AI Interactive Assistant Chat
// @route   POST /api/v1/ai/chat
// @access  Private
export const chatAssistant = async (req, res, next) => {
  try {
    const { message, chatHistory, workspaceId } = req.body;

    if (!message) {
      return res.status(400).json({ success: false, error: 'Message content is required' });
    }

    // Build real workspace context metadata to feed into LLM
    let context = {};
    if (workspaceId) {
      const workspace = await Workspace.findById(workspaceId);
      if (workspace) {
        const projectsCount = await Project.countDocuments({ workspace: workspaceId, status: { $ne: 'archived' } });
        const totalTasks = await Task.countDocuments({ workspace: workspaceId });
        const completedTasks = await Task.countDocuments({ workspace: workspaceId, status: 'done' });
        const overdueTasks = await Task.countDocuments({
          workspace: workspaceId,
          dueDate: { $lt: new Date() },
          status: { $ne: 'done' }
        });
        const backlogTasks = await Task.countDocuments({ workspace: workspaceId, status: 'backlog' });
        const todoTasks = await Task.countDocuments({ workspace: workspaceId, status: 'todo' });
        const progressTasks = await Task.countDocuments({ workspace: workspaceId, status: 'in_progress' });
        const reviewTasks = await Task.countDocuments({ workspace: workspaceId, status: 'in_review' });

        const highPriority = await Task.countDocuments({ workspace: workspaceId, priority: 'high' });
        const urgentPriority = await Task.countDocuments({ workspace: workspaceId, priority: 'urgent' });

        context = {
          workspaceName: workspace.name,
          activeProjectsCount: projectsCount,
          tasksCount: {
            total: totalTasks,
            completed: completedTasks,
            overdue: overdueTasks,
            backlog: backlogTasks,
            todo: todoTasks,
            inProgress: progressTasks,
            inReview: reviewTasks
          },
          priorityCounts: {
            high: highPriority,
            urgent: urgentPriority
          }
        };
      }
    }

    // Add current user name to context
    context.user = { name: req.user.name };

    const aiResponse = await aiService.chatWithAssistant(chatHistory, message, context);
    res.status(200).json({ success: true, response: aiResponse });
  } catch (error) {
    next(error);
  }
};
