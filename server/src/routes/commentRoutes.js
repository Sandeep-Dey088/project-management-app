import express from 'express';
import { getComments, addComment, toggleReaction, deleteComment } from '../controllers/commentController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect); // Require login for comments

router.get('/task/:taskId', getComments);
router.post('/', addComment);
router.put('/:commentId/react', toggleReaction);
router.delete('/:commentId', deleteComment);

export default router;
