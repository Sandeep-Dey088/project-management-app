import express from 'express';
import { createWorkspace, getWorkspaces, getWorkspaceDetails, updateWorkspace, inviteMember, respondInvite, updateMemberRole, removeMember } from '../controllers/workspaceController.js';
import { protect, workspaceAuth } from '../middleware/auth.js';
import { validate, workspaceSchemas } from '../middleware/validation.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect); // All workspace routes require login

router.post('/', validate(workspaceSchemas.create), createWorkspace);
router.get('/', getWorkspaces);
router.get('/:idOrSlug', getWorkspaceDetails);
router.post('/:workspaceId/respond-invite', respondInvite);

// Workspace specific role limits
router.put('/:workspaceId', workspaceAuth(['Owner', 'Admin']), upload.single('logo'), updateWorkspace);
router.post('/:workspaceId/invite', workspaceAuth(['Owner', 'Admin', 'Manager']), validate(workspaceSchemas.invite), inviteMember);
router.put('/:workspaceId/members/role', workspaceAuth(['Owner', 'Admin']), validate(workspaceSchemas.updateRole), updateMemberRole);
router.delete('/:workspaceId/members/:userId', workspaceAuth(['Owner', 'Admin']), removeMember);

export default router;
