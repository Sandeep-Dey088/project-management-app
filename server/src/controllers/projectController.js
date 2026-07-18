import Project from '../models/Project.js';
import Task from '../models/Task.js';
import ActivityLog from '../models/ActivityLog.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { socketEmitter } from '../config/socket.js';

// @desc    Create project
// @route   POST /api/v1/projects
// @access  Private (Owner/Admin/Manager)
export const createProject = async (req, res, next) => {
  try {
    const { name, description, workspaceId, status, priority, startDate, endDate, members } = req.body;

    // Check cover image upload
    let coverImage = '';
    if (req.file) {
      if (isCloudinaryConfigured) {
        coverImage = req.file.path;
      } else {
        coverImage = `/uploads/${req.file.filename}`;
      }
    }

    // Parse members array
    let projectMembers = [];
    if (members) {
      projectMembers = typeof members === 'string' ? JSON.parse(members) : members;
    }
    // Creator is always added as a member
    if (!projectMembers.includes(req.user.id)) {
      projectMembers.push(req.user.id);
    }

    const project = await Project.create({
      name,
      description,
      workspace: workspaceId,
      coverImage,
      status: status || 'active',
      priority: priority || 'medium',
      startDate,
      endDate,
      members: projectMembers,
      createdBy: req.user.id,
    });

    // Log Activity
    await ActivityLog.create({
      workspace: workspaceId,
      user: req.user.id,
      action: 'created',
      entityType: 'project',
      entityId: project._id,
      details: { name: project.name },
    });

    // Broadcast project update to workspace
    socketEmitter.toWorkspace(workspaceId, 'project_created', project);

    res.status(201).json({ success: true, project });
  } catch (error) {
    next(error);
  }
};

// @desc    Get workspace projects
// @route   GET /api/v1/projects/workspace/:workspaceId
// @access  Private (Workspace members)
export const getProjects = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;
    const { includeArchived } = req.query;

    const query = { workspace: workspaceId };
    
    // Default: exclude archived
    if (includeArchived !== 'true') {
      query.status = { $ne: 'archived' };
    }

    const projects = await Project.find(query)
      .populate('members', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .sort({ createdAt: -1 });

    // For each project, compute task counts to calculate progress
    const projectsWithProgress = await Promise.all(
      projects.map(async (project) => {
        const totalTasks = await Task.countDocuments({ project: project._id });
        const completedTasks = await Task.countDocuments({ project: project._id, status: 'done' });
        
        const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        
        return {
          ...project.toObject(),
          totalTasks,
          completedTasks,
          progress,
        };
      })
    );

    res.status(200).json({ success: true, projects: projectsWithProgress });
  } catch (error) {
    next(error);
  }
};

// @desc    Get project details
// @route   GET /api/v1/projects/:projectId
// @access  Private (Workspace members)
export const getProjectDetails = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId)
      .populate('members', 'name email avatar')
      .populate('createdBy', 'name email avatar');

    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    // Task aggregation
    const totalTasks = await Task.countDocuments({ project: project._id });
    const completedTasks = await Task.countDocuments({ project: project._id, status: 'done' });
    const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    res.status(200).json({ 
      success: true, 
      project: { 
        ...project.toObject(), 
        totalTasks, 
        completedTasks, 
        progress 
      } 
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update project
// @route   PUT /api/v1/projects/:projectId
// @access  Private (Owner/Admin/Manager of workspace)
export const updateProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { name, description, status, priority, startDate, endDate, members } = req.body;

    let project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    // Set cover image if updated
    if (req.file) {
      if (isCloudinaryConfigured) {
        project.coverImage = req.file.path;
      } else {
        project.coverImage = `/uploads/${req.file.filename}`;
      }
    }

    if (name) project.name = name;
    if (description !== undefined) project.description = description;
    if (status) project.status = status;
    if (priority) project.priority = priority;
    if (startDate !== undefined) project.startDate = startDate;
    if (endDate !== undefined) project.endDate = endDate;

    if (members) {
      const parsedMembers = typeof members === 'string' ? JSON.parse(members) : members;
      project.members = parsedMembers;
    }

    await project.save();
    await project.populate('members', 'name email avatar');

    // Log Activity
    await ActivityLog.create({
      workspace: project.workspace,
      user: req.user.id,
      action: 'updated',
      entityType: 'project',
      entityId: project._id,
      details: { name: project.name, status: project.status },
    });

    // Broadcast project update to workspace
    socketEmitter.toWorkspace(project.workspace, 'project_updated', project);

    res.status(200).json({ success: true, project });
  } catch (error) {
    next(error);
  }
};

// @desc    Archive project
// @route   PUT /api/v1/projects/:projectId/archive
// @access  Private (Owner/Admin/Manager)
export const archiveProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    project.status = 'archived';
    await project.save();

    // Log Activity
    await ActivityLog.create({
      workspace: project.workspace,
      user: req.user.id,
      action: 'archived',
      entityType: 'project',
      entityId: project._id,
      details: { name: project.name },
    });

    // Broadcast update
    socketEmitter.toWorkspace(project.workspace, 'project_archived', { projectId: project._id });

    res.status(200).json({ success: true, message: 'Project archived successfully', project });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete project
// @route   DELETE /api/v1/projects/:projectId
// @access  Private (Owner/Admin only)
export const deleteProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    const workspaceId = project.workspace;

    // Delete all tasks associated with this project
    await Task.deleteMany({ project: projectId });

    // Delete project
    await Project.findByIdAndDelete(projectId);

    // Log Activity
    await ActivityLog.create({
      workspace: workspaceId,
      user: req.user.id,
      action: 'deleted',
      entityType: 'project',
      entityId: projectId,
      details: { name: project.name },
    });

    // Broadcast deletion
    socketEmitter.toWorkspace(workspaceId, 'project_deleted', { projectId });

    res.status(200).json({ success: true, message: 'Project and all associated tasks deleted permanently' });
  } catch (error) {
    next(error);
  }
};
