import Comment from '../models/Comment.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { socketEmitter } from '../config/socket.js';

// Helper to extract and notify mentioned users
const handleMentions = async (content, task, sender, workspaceId) => {
  // Regex to match @Username
  const mentionRegex = /\B@([\w\s]+?)(?=\s|$|\b)/g;
  let match;
  const usernames = [];
  
  while ((match = mentionRegex.exec(content)) !== null) {
    usernames.push(match[1].trim());
  }

  if (usernames.length === 0) return;

  // Find users whose name matches the mentions
  const matchedUsers = await User.find({
    name: { $in: usernames.map(name => new RegExp(`^${name}$`, 'i')) }
  });

  await Promise.all(
    matchedUsers.map(async (recipient) => {
      // Don't notify self
      if (recipient._id.toString() === sender.id.toString()) return;

      const notification = await Notification.create({
        recipient: recipient._id,
        sender: sender._id,
        workspace: workspaceId,
        type: 'mention',
        task: task._id,
        project: task.project,
        content: `${sender.name} mentioned you in a comment on "${task.title}"`,
      });

      // Notify real-time
      socketEmitter.toUser(recipient._id, 'notification_received', notification);
    })
  );
};

// @desc    Get all comments for a task
// @route   GET /api/v1/comments/task/:taskId
// @access  Private
export const getComments = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    const comments = await Comment.find({ task: taskId })
      .populate('user', 'name avatar email')
      .populate('reactions.users', 'name avatar')
      .sort({ createdAt: 1 });

    res.status(200).json({ success: true, comments });
  } catch (error) {
    next(error);
  }
};

// @desc    Add comment to task
// @route   POST /api/v1/comments
// @access  Private
export const addComment = async (req, res, next) => {
  try {
    const { taskId, content, attachments } = req.body;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    const comment = await Comment.create({
      task: taskId,
      user: req.user.id,
      content,
      attachments: attachments || [],
    });

    await comment.populate('user', 'name avatar email');

    // Notify mentioned users
    await handleMentions(content, task, req.user, task.workspace);

    // Broadcast updated comment list to task room
    socketEmitter.toWorkspace(task.workspace, 'comment_added', comment);

    res.status(201).json({ success: true, comment });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle emoji reaction on comment
// @route   PUT /api/v1/comments/:commentId/react
// @access  Private
export const toggleReaction = async (req, res, next) => {
  try {
    const { commentId } = req.params;
    const { emoji } = req.body;

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, error: 'Comment not found' });
    }

    const task = await Task.findById(comment.task);
    const workspaceId = task ? task.workspace : null;

    // Check if user already reacted with this emoji
    const reactionIndex = comment.reactions.findIndex(r => r.emoji === emoji);

    if (reactionIndex === -1) {
      // Add reaction
      comment.reactions.push({
        emoji,
        users: [req.user.id],
      });
    } else {
      const userIndex = comment.reactions[reactionIndex].users.indexOf(req.user.id);
      if (userIndex === -1) {
        // User hasn't reacted yet, add them
        comment.reactions[reactionIndex].users.push(req.user.id);
      } else {
        // User has already reacted, remove their reaction
        comment.reactions[reactionIndex].users.splice(userIndex, 1);
        
        // If no users left, clear reaction category
        if (comment.reactions[reactionIndex].users.length === 0) {
          comment.reactions.splice(reactionIndex, 1);
        }
      }
    }

    await comment.save();
    await comment.populate('user', 'name avatar email');
    await comment.populate('reactions.users', 'name avatar');

    if (workspaceId) {
      socketEmitter.toWorkspace(workspaceId, 'comment_reaction_toggled', comment);
    }

    res.status(200).json({ success: true, comment });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a comment
// @route   DELETE /api/v1/comments/:commentId
// @access  Private
export const deleteComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, error: 'Comment not found' });
    }

    // Only allow comment creator to delete
    if (comment.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, error: 'You are not authorized to delete this comment' });
    }

    const task = await Task.findById(comment.task);
    const workspaceId = task ? task.workspace : null;

    await Comment.findByIdAndDelete(commentId);

    if (workspaceId) {
      socketEmitter.toWorkspace(workspaceId, 'comment_deleted', { commentId });
    }

    res.status(200).json({ success: true, message: 'Comment removed successfully' });
  } catch (error) {
    next(error);
  }
};
