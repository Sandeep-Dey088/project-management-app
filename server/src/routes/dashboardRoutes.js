import express from 'express';
import { getDashboardData } from '../controllers/dashboardController.js';
import { protect, workspaceAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(protect); // Require login

router.get('/:workspaceId', workspaceAuth(), getDashboardData);

export default router;
