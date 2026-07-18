import express from 'express';
import { createProject, getProjects, getProjectDetails, updateProject, archiveProject, deleteProject } from '../controllers/projectController.js';
import { protect, workspaceAuth } from '../middleware/auth.js';
import { validate, projectSchemas } from '../middleware/validation.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect); // All project routes require login

// Create project requires Manager status or above in target workspace
router.post('/', upload.single('coverImage'), validate(projectSchemas.create), createProject);

// Get workspace projects
router.get('/workspace/:workspaceId', workspaceAuth(), getProjects);

// Specific Project ID paths
router.get('/:projectId', getProjectDetails);
router.put('/:projectId', upload.single('coverImage'), validate(projectSchemas.update), updateProject);
router.put('/:projectId/archive', archiveProject);
router.delete('/:projectId', deleteProject);

export default router;
