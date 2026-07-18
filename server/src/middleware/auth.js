import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';

// Protect routes
export const protect = async (req, res, next) => {
  let token;

  // Read JWT from HTTP-only cookie
  if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  // Backup for Authorization header (Bearer token)
  else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, error: 'Not authorized to access this route' });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from database
    const user = await User.findById(decoded.id).select('+password'); // select password to allow change-password checks

    if (!user) {
      return res.status(401).json({ success: false, error: 'User no longer exists' });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({ success: false, error: 'Your account has been suspended' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, error: 'Authentication failed' });
  }
};

// Admin only access (Global role)
export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    return res.status(403).json({ success: false, error: 'Access denied: global admin privilege required' });
  }
};

// Workspace Authorization Middleware (Role-Based Access Control)
export const workspaceAuth = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      const workspaceId = req.params.workspaceId || req.body.workspaceId || req.query.workspaceId;

      if (!workspaceId) {
        return res.status(400).json({ success: false, error: 'Workspace ID is required' });
      }

      const workspace = await Workspace.findById(workspaceId);
      if (!workspace) {
        return res.status(404).json({ success: false, error: 'Workspace not found' });
      }

      // Check if user is a member of the workspace
      const member = workspace.members.find(
        (m) => m.user.toString() === req.user.id.toString()
      );

      if (!member) {
        return res.status(403).json({ 
          success: false, 
          error: 'Access denied: You are not a member of this workspace' 
        });
      }

      if (member.status !== 'Active') {
        return res.status(403).json({ 
          success: false, 
          error: 'Access denied: Your workspace invitation is pending confirmation' 
        });
      }

      // If allowedRoles is defined and not empty, check if member's role matches
      if (allowedRoles.length > 0 && !allowedRoles.includes(member.role)) {
        return res.status(403).json({ 
          success: false, 
          error: `Access denied: Action requires workspace permissions: [${allowedRoles.join(', ')}] (Your role: ${member.role})` 
        });
      }

      // Attach workspace and membership details to request object
      req.workspace = workspace;
      req.workspaceMember = member;
      next();
    } catch (error) {
      console.error('Workspace Auth Middleware Error:', error);
      res.status(500).json({ success: false, error: 'Workspace authorization check failed' });
    }
  };
};
