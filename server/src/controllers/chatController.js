import ChatMessage from '../models/ChatMessage.js';
import { socketEmitter } from '../config/socket.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';

// @desc    Get chat message history for workspace
// @route   GET /api/v1/chat/:workspaceId
// @access  Private (Workspace member)
export const getChatMessages = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;

    const messages = await ChatMessage.find({ workspace: workspaceId })
      .populate('user', 'name avatar email')
      .populate('reactions.users', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(50); // Get latest 50 messages

    // Send back in chronological order (oldest first)
    res.status(200).json({ success: true, messages: messages.reverse() });
  } catch (error) {
    next(error);
  }
};

// @desc    Send chat message with optional attachments
// @route   POST /api/v1/chat
// @access  Private (Workspace member)
export const sendChatMessage = async (req, res, next) => {
  try {
    const { workspaceId, content } = req.body;

    if (!content && !req.file) {
      return res.status(400).json({ success: false, error: 'Cannot send an empty message' });
    }

    const attachments = [];
    if (req.file) {
      const fileUrl = isCloudinaryConfigured ? req.file.path : `/uploads/${req.file.filename}`;
      attachments.push({
        name: req.file.originalname,
        url: fileUrl,
      });
    }

    const message = await ChatMessage.create({
      workspace: workspaceId,
      user: req.user.id,
      content: content || '',
      attachments,
    });

    await message.populate('user', 'name avatar email');

    // Broadcast message to workspace socket room
    socketEmitter.toWorkspace(workspaceId, 'chat_message_received', message);

    res.status(201).json({ success: true, message });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle emoji reaction on chat message
// @route   PUT /api/v1/chat/:messageId/react
// @access  Private (Workspace member)
export const toggleChatReaction = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    const message = await ChatMessage.findById(messageId);
    if (!message) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    const reactionIndex = message.reactions.findIndex(r => r.emoji === emoji);

    if (reactionIndex === -1) {
      // Add reaction
      message.reactions.push({
        emoji,
        users: [req.user.id],
      });
    } else {
      const userIndex = message.reactions[reactionIndex].users.indexOf(req.user.id);
      if (userIndex === -1) {
        // User hasn't reacted, add them
        message.reactions[reactionIndex].users.push(req.user.id);
      } else {
        // User has already reacted, remove their reaction
        message.reactions[reactionIndex].users.splice(userIndex, 1);
        if (message.reactions[reactionIndex].users.length === 0) {
          message.reactions.splice(reactionIndex, 1);
        }
      }
    }

    await message.save();
    await message.populate('user', 'name avatar email');
    await message.populate('reactions.users', 'name avatar');

    // Broadcast update
    socketEmitter.toWorkspace(message.workspace, 'chat_reaction_toggled', message);

    res.status(200).json({ success: true, message });
  } catch (error) {
    next(error);
  }
};
