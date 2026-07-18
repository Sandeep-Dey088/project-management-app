import express from 'express';
import { getChatMessages, sendChatMessage, toggleChatReaction } from '../controllers/chatController.js';
import { protect, workspaceAuth } from '../middleware/auth.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect); // Require login for chat

router.get('/:workspaceId', workspaceAuth(), getChatMessages);
router.post('/', upload.single('file'), sendChatMessage);
router.put('/:messageId/react', toggleChatReaction);

export default router;
