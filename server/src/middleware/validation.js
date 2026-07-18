import { z } from 'zod';

export const validate = (schema) => (req, res, next) => {
  try {
    schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const message = error.errors
        .map((err) => `${err.path.slice(1).join('.') || 'input'}: ${err.message}`)
        .join(', ');
      return res.status(400).json({
        success: false,
        error: `Validation error: ${message}`,
      });
    }
    next(error);
  }
};

// Common Schemas
export const authSchemas = {
  signup: z.object({
    body: z.object({
      name: z.string().min(2, 'Name must be at least 2 characters'),
      email: z.string().email('Please provide a valid email'),
      password: z.string().min(6, 'Password must be at least 6 characters'),
    }),
  }),
  login: z.object({
    body: z.object({
      email: z.string().email('Please provide a valid email'),
      password: z.string().min(1, 'Password is required'),
    }),
  }),
  forgotPassword: z.object({
    body: z.object({
      email: z.string().email('Please provide a valid email'),
    }),
  }),
  resetPassword: z.object({
    params: z.object({
      token: z.string().min(1, 'Token is required'),
    }),
    body: z.object({
      password: z.string().min(6, 'Password must be at least 6 characters'),
    }),
  }),
  changePassword: z.object({
    body: z.object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    }),
  }),
};

export const workspaceSchemas = {
  create: z.object({
    body: z.object({
      name: z.string().min(2, 'Workspace name must be at least 2 characters').max(50),
      description: z.string().max(200).optional(),
    }),
  }),
  invite: z.object({
    body: z.object({
      email: z.string().email('Please provide a valid email to invite'),
      role: z.enum(['Admin', 'Manager', 'Member', 'Viewer']).default('Member'),
    }),
  }),
  updateRole: z.object({
    body: z.object({
      userId: z.string().min(1, 'User ID is required'),
      role: z.enum(['Admin', 'Manager', 'Member', 'Viewer']),
    }),
  }),
};

export const projectSchemas = {
  create: z.object({
    body: z.object({
      name: z.string().min(2, 'Project name must be at least 2 characters').max(100),
      description: z.string().optional(),
      workspaceId: z.string().min(1, 'Workspace ID is required'),
      status: z.enum(['planning', 'active', 'paused', 'completed', 'archived']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      startDate: z.string().datetime({ precision: 3 }).or(z.string().date()).optional().nullable(),
      endDate: z.string().datetime({ precision: 3 }).or(z.string().date()).optional().nullable(),
    }),
  }),
  update: z.object({
    body: z.object({
      name: z.string().min(2, 'Project name must be at least 2 characters').optional(),
      description: z.string().optional(),
      status: z.enum(['planning', 'active', 'paused', 'completed', 'archived']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      startDate: z.any().optional().nullable(),
      endDate: z.any().optional().nullable(),
      members: z.array(z.string()).optional(),
    }),
  }),
};

export const taskSchemas = {
  create: z.object({
    body: z.object({
      title: z.string().min(1, 'Task title is required').max(200),
      description: z.string().optional(),
      projectId: z.string().min(1, 'Project ID is required'),
      workspaceId: z.string().min(1, 'Workspace ID is required'),
      status: z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      startDate: z.string().datetime().or(z.string().date()).optional().nullable(),
      dueDate: z.string().datetime().or(z.string().date()).optional().nullable(),
      assignees: z.array(z.string()).optional(),
      labels: z.array(z.string()).optional(),
    }),
  }),
  update: z.object({
    body: z.object({
      title: z.string().min(1).optional(),
      description: z.string().optional(),
      status: z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      startDate: z.any().optional().nullable(),
      dueDate: z.any().optional().nullable(),
      assignees: z.array(z.string()).optional(),
      labels: z.array(z.string()).optional(),
      position: z.number().optional(),
    }),
  }),
};
