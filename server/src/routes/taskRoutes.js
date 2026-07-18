import express from 'express';
import { 
  createTask, getTasks, getTaskDetails, updateTask, updateTaskPosition, deleteTask,
  addSubtask, toggleSubtask, deleteSubtask,
  addChecklistItem, toggleChecklistItem, deleteChecklistItem,
  addAttachment, removeAttachment
} from '../controllers/taskController.js';
import { protect } from '../middleware/auth.js';
import { validate, taskSchemas } from '../middleware/validation.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect); // Require login for all task routes

router.post('/', validate(taskSchemas.create), createTask);
router.get('/', getTasks);

router.get('/:taskId', getTaskDetails);
router.put('/:taskId', validate(taskSchemas.update), updateTask);
router.put('/:taskId/position', updateTaskPosition);
router.delete('/:taskId', deleteTask);

// Subtask Routes
router.post('/:taskId/subtasks', addSubtask);
router.put('/:taskId/subtasks/:subtaskId', toggleSubtask);
router.delete('/:taskId/subtasks/:subtaskId', deleteSubtask);

// Checklist Routes
router.post('/:taskId/checklists', addChecklistItem);
router.put('/:taskId/checklists/:checklistItemId', toggleChecklistItem);
router.delete('/:taskId/checklists/:checklistItemId', deleteChecklistItem);

// Attachment Routes
router.post('/:taskId/attachments', upload.single('file'), addAttachment);
router.delete('/:taskId/attachments/:attachmentId', removeAttachment);

export default router;
