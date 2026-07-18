import express from 'express';
import { getAdminStats, getUsers, toggleUserStatus, getWorkspacesList, getActivityAuditLogs } from '../controllers/adminController.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.use(adminOnly); // Require global Admin role for all admin routes

router.get('/stats', getAdminStats);
router.get('/users', getUsers);
router.put('/users/:userId/status', toggleUserStatus);
router.get('/workspaces', getWorkspacesList);
router.get('/logs', getActivityAuditLogs);

export default router;
