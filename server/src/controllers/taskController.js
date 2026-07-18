import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { socketEmitter } from '../config/socket.js';

// Helper: Get next position index in a column
const getNextPosition = async (projectId, status) => {
  const lastTask = await Task.findOne({ project: projectId, status })
    .sort({ position: -1 })
    .select('position');
  return lastTask ? lastTask.position + 1000 : 1000;
};

// @desc    Create a task
// @route   POST /api/v1/tasks
// @access  Private (Workspace member)
export const createTask = async (req, res, next) => {
  try {
    const { title, description, projectId, workspaceId, status, priority, startDate, dueDate, assignees, labels } = req.body;

    const taskStatus = status || 'todo';
    const position = await getNextPosition(projectId, taskStatus);

    const task = await Task.create({
      title,
      description,
      project: projectId,
      workspace: workspaceId,
      status: taskStatus,
      priority: priority || 'medium',
      startDate,
      dueDate,
      assignees: assignees || [],
      labels: labels || [],
      position,
      createdBy: req.user.id,
    });

    // Populate fields
    await task.populate('assignees', 'name email avatar');
    await task.populate('createdBy', 'name email avatar');

    // Create activity log
    await ActivityLog.create({
      workspace: workspaceId,
      user: req.user.id,
      action: 'created',
      entityType: 'task',
      entityId: task._id,
      details: { title: task.title },
    });

    // Trigger Notifications for assignees
    if (assignees && assignees.length > 0) {
      const project = await Project.findById(projectId);
      await Promise.all(
        assignees.map(async (assigneeId) => {
          // Don't notify self
          if (assigneeId.toString() === req.user.id.toString()) return;

          const notification = await Notification.create({
            recipient: assigneeId,
            sender: req.user.id,
            workspace: workspaceId,
            type: 'task_assigned',
            task: task._id,
            project: projectId,
            content: `You have been assigned to task "${task.title}" in project "${project?.name}"`,
          });

          // Notify in real-time
          socketEmitter.toUser(assigneeId, 'notification_received', notification);
        })
      );
    }

    // Broadcast creation
    socketEmitter.toWorkspace(workspaceId, 'task_created', task);

    res.status(201).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

// @desc    Get workspace/project tasks with global filtering
// @route   GET /api/v1/tasks
// @access  Private
export const getTasks = async (req, res, next) => {
  try {
    const { workspaceId, projectId, assignee, priority, status, dueDate, label, search } = req.query;

    const query = {};
    if (workspaceId) query.workspace = workspaceId;
    if (projectId) query.project = projectId;
    if (assignee) query.assignees = assignee;
    if (priority) query.priority = priority;
    if (status) query.status = status;
    
    // Date ranges
    if (dueDate) {
      const today = new Date();
      if (dueDate === 'overdue') {
        query.dueDate = { $lt: today, $ne: null };
        query.status = { $ne: 'done' };
      } else if (dueDate === 'today') {
        const startOfToday = new Date(today.setHours(0, 0, 0, 0));
        const endOfToday = new Date(today.setHours(23, 59, 59, 999));
        query.dueDate = { $gte: startOfToday, $lte: endOfToday };
      } else if (dueDate === 'week') {
        const endOfWeek = new Date(today.setDate(today.getDate() + 7));
        query.dueDate = { $gte: new Date(), $lte: endOfWeek };
      }
    }

    if (label) {
      query.labels = label;
    }

    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    const tasks = await Task.find(query)
      .populate('assignees', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .sort({ position: 1 });

    res.status(200).json({ success: true, tasks });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single task details
// @route   GET /api/v1/tasks/:taskId
// @access  Private
export const getTaskDetails = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId)
      .populate('assignees', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('project', 'name coverImage status')
      .populate('attachments.uploadedBy', 'name avatar');

    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

// @desc    Update task details
// @route   PUT /api/v1/tasks/:taskId
// @access  Private
export const updateTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { title, description, status, priority, startDate, dueDate, assignees, labels } = req.body;

    let task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    const oldStatus = task.status;
    const oldAssignees = task.assignees.map(id => id.toString());

    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (priority) task.priority = priority;
    if (startDate !== undefined) task.startDate = startDate;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (labels) task.labels = labels;

    if (assignees) {
      task.assignees = assignees;
    }

    // If status changes through normal update, calculate dynamic append position
    if (status && status !== task.status) {
      task.status = status;
      task.position = await getNextPosition(task.project, status);
    }

    await task.save();
    await task.populate('assignees', 'name email avatar');
    await task.populate('createdBy', 'name email avatar');

    // Create activity details
    const changes = {};
    if (status && status !== oldStatus) changes.status = { from: oldStatus, to: status };
    if (priority && priority !== task.priority) changes.priority = { to: priority };

    await ActivityLog.create({
      workspace: task.workspace,
      user: req.user.id,
      action: 'updated',
      entityType: 'task',
      entityId: task._id,
      details: { title: task.title, changes },
    });

    // Check for newly assigned members to notify
    if (assignees) {
      const project = await Project.findById(task.project);
      const newAssignees = assignees.filter(id => !oldAssignees.includes(id.toString()));
      
      await Promise.all(
        newAssignees.map(async (assigneeId) => {
          if (assigneeId.toString() === req.user.id.toString()) return;

          const notification = await Notification.create({
            recipient: assigneeId,
            sender: req.user.id,
            workspace: task.workspace,
            type: 'task_assigned',
            task: task._id,
            project: task.project,
            content: `You have been assigned to task "${task.title}" in project "${project?.name}"`,
          });
          socketEmitter.toUser(assigneeId, 'notification_received', notification);
        })
      );
    }

    // Broadcast update
    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);

    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

// @desc    Drag-and-Drop Move / Reorder Tasks
// @route   PUT /api/v1/tasks/:taskId/position
// @access  Private
export const updateTaskPosition = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { status, position } = req.body; // coordinates passed from dnd-kit

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    const oldStatus = task.status;
    task.status = status;
    task.position = position;

    await task.save();
    await task.populate('assignees', 'name email avatar');

    // Audit trailing log
    if (oldStatus !== status) {
      await ActivityLog.create({
        workspace: task.workspace,
        user: req.user.id,
        action: 'moved',
        entityType: 'task',
        entityId: task._id,
        details: { title: task.title, from: oldStatus, to: status },
      });
    }

    // Broadcast position update instantly to project workspace for active collaboration sync
    socketEmitter.toWorkspace(task.workspace, 'task_position_updated', {
      taskId: task._id,
      projectId: task.project,
      status,
      position,
    });

    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete task
// @route   DELETE /api/v1/tasks/:taskId
// @access  Private
export const deleteTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    const workspaceId = task.workspace;

    await Task.findByIdAndDelete(taskId);

    // Log Activity
    await ActivityLog.create({
      workspace: workspaceId,
      user: req.user.id,
      action: 'deleted',
      entityType: 'task',
      entityId: taskId,
      details: { title: task.title },
    });

    // Broadcast deletion
    socketEmitter.toWorkspace(workspaceId, 'task_deleted', { taskId, projectId: task.project });

    res.status(200).json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// SUBTASKS ENDPOINTS
// ==========================================

export const addSubtask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { title } = req.body;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    task.subtasks.push({ title, isCompleted: false });
    await task.save();

    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

export const toggleSubtask = async (req, res, next) => {
  try {
    const { taskId, subtaskId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    const subtask = task.subtasks.id(subtaskId);
    if (!subtask) return res.status(404).json({ success: false, error: 'Subtask not found' });

    subtask.isCompleted = !subtask.isCompleted;
    subtask.completedAt = subtask.isCompleted ? new Date() : undefined;

    await task.save();
    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

export const deleteSubtask = async (req, res, next) => {
  try {
    const { taskId, subtaskId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    task.subtasks.pull({ _id: subtaskId });
    await task.save();

    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// CHECKLISTS ENDPOINTS
// ==========================================

export const addChecklistItem = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { item } = req.body;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    task.checklists.push({ item, isCompleted: false });
    await task.save();

    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

export const toggleChecklistItem = async (req, res, next) => {
  try {
    const { taskId, checklistItemId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    const checklistItem = task.checklists.id(checklistItemId);
    if (!checklistItem) return res.status(404).json({ success: false, error: 'Checklist item not found' });

    checklistItem.isCompleted = !checklistItem.isCompleted;

    await task.save();
    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

export const deleteChecklistItem = async (req, res, next) => {
  try {
    const { taskId, checklistItemId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    task.checklists.pull({ _id: checklistItemId });
    await task.save();

    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// ATTACHMENTS FILE MANAGEMENT
// ==========================================

export const addAttachment = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Please upload a file' });
    }

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    let fileUrl = '';
    if (isCloudinaryConfigured) {
      fileUrl = req.file.path; // cloudinary secure URL
    } else {
      fileUrl = `/uploads/${req.file.filename}`; // local path
    }

    const attachment = {
      name: req.file.originalname,
      url: fileUrl,
      type: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user.id,
    };

    task.attachments.push(attachment);
    await task.save();
    await task.populate('attachments.uploadedBy', 'name avatar');

    // Broadcast file uploaded
    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);

    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};

export const removeAttachment = async (req, res, next) => {
  try {
    const { taskId, attachmentId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    task.attachments.pull({ _id: attachmentId });
    await task.save();

    socketEmitter.toWorkspace(task.workspace, 'task_updated', task);
    res.status(200).json({ success: true, task });
  } catch (error) {
    next(error);
  }
};
