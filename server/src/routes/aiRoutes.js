import express from 'express';
import { generateDescription, suggestPriority, summarizeProject, chatAssistant } from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect); // Require login for AI helpers

router.post('/generate-description', generateDescription);
router.post('/suggest-priority', suggestPriority);
router.post('/summarize-project/:projectId', summarizeProject);
router.post('/chat', chatAssistant);

export default router;
