import express from 'express';
import { signup, verifyEmail, login, logout, getMe, forgotPassword, resetPassword, changePassword, updateProfile } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate, authSchemas } from '../middleware/validation.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

router.post('/signup', validate(authSchemas.signup), signup);
router.post('/login', validate(authSchemas.login), login);
router.post('/logout', logout);
router.post('/verify-email', verifyEmail);
router.post('/forgot-password', validate(authSchemas.forgotPassword), forgotPassword);
router.post('/reset-password/:token', validate(authSchemas.resetPassword), resetPassword);

// Protected routes
router.get('/me', protect, getMe);
router.put('/change-password', protect, validate(authSchemas.changePassword), changePassword);
router.put('/profile', protect, upload.single('avatar'), updateProfile);

export default router;
