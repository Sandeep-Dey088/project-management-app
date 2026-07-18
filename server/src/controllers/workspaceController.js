import Workspace from '../models/Workspace.js';
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';
import Notification from '../models/Notification.js';
import { generateUniqueSlug } from '../utils/slug.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { sendEmail } from '../utils/email.js';
import { socketEmitter } from '../config/socket.js';

// @desc    Create workspace
// @route   POST /api/v1/workspaces
// @access  Private
export const createWorkspace = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    const slug = await generateUniqueSlug(name, Workspace);

    const workspace = await Workspace.create({
      name,
      slug,
      description,
      owner: req.user.id,
      members: [
        {
          user: req.user.id,
          role: 'Owner',
          status: 'Active',
        },
      ],
    });

    // Log Activity
    await ActivityLog.create({
      workspace: workspace._id,
      user: req.user.id,
      action: 'created',
      entityType: 'workspace',
      entityId: workspace._id,
      details: { name: workspace.name },
    });

    res.status(201).json({ success: true, workspace });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all workspaces for current user
// @route   GET /api/v1/workspaces
// @access  Private
export const getWorkspaces = async (req, res, next) => {
  try {
    // Find workspaces where user is in members list
    const workspaces = await Workspace.find({
      'members.user': req.user.id,
    }).populate('owner', 'name email avatar');

    res.status(200).json({ success: true, workspaces });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single workspace details by ID or Slug
// @route   GET /api/v1/workspaces/:idOrSlug
// @access  Private
export const getWorkspaceDetails = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;

    let workspace;
    // Check if valid Mongo ObjectId format
    if (idOrSlug.match(/^[0-9a-fA-F]{24}$/)) {
      workspace = await Workspace.findById(idOrSlug);
    } else {
      workspace = await Workspace.findOne({ slug: idOrSlug });
    }

    if (!workspace) {
      return res.status(404).json({ success: false, error: 'Workspace not found' });
    }

    // Verify user is in members list
    const isMember = workspace.members.some(
      (m) => m.user.toString() === req.user.id.toString()
    );

    if (!isMember) {
      return res.status(403).json({ success: false, error: 'Access denied: you are not a member of this workspace' });
    }

    // Populate members details
    await workspace.populate('members.user', 'name email avatar');

    res.status(200).json({ success: true, workspace });
  } catch (error) {
    next(error);
  }
};

// @desc    Update workspace details/logo
// @route   PUT /api/v1/workspaces/:workspaceId
// @access  Private (Owner/Admin)
export const updateWorkspace = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const workspace = req.workspace; // from workspaceAuth middleware

    if (name) {
      workspace.name = name;
      // Re-generate slug? Standard SaaS apps usually keep original slug to prevent breaking links, but we can update it or keep it static. We'll update only name.
    }
    if (description !== undefined) workspace.description = description;

    // Check workspace logo upload
    if (req.file) {
      if (isCloudinaryConfigured) {
        workspace.logo = req.file.path;
      } else {
        workspace.logo = `/uploads/${req.file.filename}`;
      }
    }

    await workspace.save();
    await workspace.populate('members.user', 'name email avatar');

    await ActivityLog.create({
      workspace: workspace._id,
      user: req.user.id,
      action: 'updated',
      entityType: 'workspace',
      entityId: workspace._id,
      details: { name: workspace.name },
    });

    // Broadcast workspace update
    socketEmitter.toWorkspace(workspace._id, 'workspace_updated', workspace);

    res.status(200).json({ success: true, workspace });
  } catch (error) {
    next(error);
  }
};

// @desc    Invite member to workspace
// @route   POST /api/v1/workspaces/:workspaceId/invite
// @access  Private (Owner/Admin/Manager)
export const inviteMember = async (req, res, next) => {
  try {
    const { email, role } = req.body;
    const workspace = req.workspace; // from workspaceAuth middleware

    // Find if user exists in system
    const invitedUser = await User.findOne({ email });
    if (!invitedUser) {
      // User doesn't exist, we'll send email invite to sign up
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      const emailHtml = `
        <h1>You are invited to Zenith</h1>
        <p>You have been invited to join the workspace <strong>${workspace.name}</strong> on Zenith.</p>
        <p>Please register an account to accept this invitation:</p>
        <a href="${clientUrl}/signup?inviteWorkspace=${workspace._id}" style="background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">Register Account</a>
      `;

      await sendEmail({
        to: email,
        subject: `Join ${workspace.name} on Zenith`,
        html: emailHtml,
        text: `You have been invited to join ${workspace.name} on Zenith. Register here: ${clientUrl}/signup`,
      });

      return res.status(200).json({ 
        success: true, 
        message: 'User is not registered on Zenith. Invitation email to sign up has been sent.' 
      });
    }

    // Check if user is already a member
    const alreadyMember = workspace.members.some(
      (m) => m.user.toString() === invitedUser._id.toString()
    );

    if (alreadyMember) {
      return res.status(400).json({ success: false, error: 'User is already a member of this workspace' });
    }

    // Add user as invited
    workspace.members.push({
      user: invitedUser._id,
      role: role || 'Member',
      status: 'Invited',
    });

    await workspace.save();

    // Create system notification
    const notification = await Notification.create({
      recipient: invitedUser._id,
      sender: req.user.id,
      workspace: workspace._id,
      type: 'workspace_invite',
      content: `You have been invited to join the workspace "${workspace.name}" by ${req.user.name}`,
    });

    // Notify user real-time
    socketEmitter.toUser(invitedUser._id, 'notification_received', notification);

    // Send workspace invite email
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const emailHtml = `
      <h1>Workspace Invitation</h1>
      <p>You have been invited to join the workspace <strong>${workspace.name}</strong> as a <strong>${role || 'Member'}</strong>.</p>
      <a href="${clientUrl}/workspaces" style="background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">View Invitations</a>
    `;

    await sendEmail({
      to: email,
      subject: `Workspace invite: ${workspace.name}`,
      html: emailHtml,
      text: `You have been invited to join workspace ${workspace.name}. View invitations: ${clientUrl}/workspaces`,
    });

    await workspace.populate('members.user', 'name email avatar');

    // Broadcast workspace update
    socketEmitter.toWorkspace(workspace._id, 'workspace_updated', workspace);

    res.status(200).json({ 
      success: true, 
      message: `Invitation successfully sent to ${email}`, 
      workspace 
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Accept/Decline Workspace Invite
// @route   POST /api/v1/workspaces/:workspaceId/respond-invite
// @access  Private
export const respondInvite = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;
    const { action } = req.body; // 'accept' or 'decline'

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, error: 'Workspace not found' });
    }

    const memberIndex = workspace.members.findIndex(
      (m) => m.user.toString() === req.user.id.toString()
    );

    if (memberIndex === -1) {
      return res.status(400).json({ success: false, error: 'You do not have a pending invitation to this workspace' });
    }

    if (workspace.members[memberIndex].status === 'Active') {
      return res.status(400).json({ success: false, error: 'You are already an active member of this workspace' });
    }

    if (action === 'accept') {
      workspace.members[memberIndex].status = 'Active';
      await workspace.save();

      // Log activity
      await ActivityLog.create({
        workspace: workspace._id,
        user: req.user.id,
        action: 'joined',
        entityType: 'user',
        entityId: req.user.id,
        details: { name: req.user.name },
      });

      // Broadcast workspace membership update
      socketEmitter.toWorkspace(workspace._id, 'workspace_updated', workspace);

      return res.status(200).json({ success: true, message: 'Invitation accepted!', workspace });
    } else {
      // Remove user from members list
      workspace.members.splice(memberIndex, 1);
      await workspace.save();
      return res.status(200).json({ success: true, message: 'Invitation declined.' });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update member role
// @route   PUT /api/v1/workspaces/:workspaceId/members/role
// @access  Private (Owner/Admin)
export const updateMemberRole = async (req, res, next) => {
  try {
    const { userId, role } = req.body;
    const workspace = req.workspace; // from workspaceAuth middleware

    // Verify authorized executor: Owner or Admin. Admins cannot change owner's role or role to Owner.
    const executorRole = req.workspaceMember.role;
    
    const targetMember = workspace.members.find(
      (m) => m.user.toString() === userId.toString()
    );

    if (!targetMember) {
      return res.status(404).json({ success: false, error: 'Member not found in workspace' });
    }

    if (targetMember.role === 'Owner' && req.user.id.toString() !== workspace.owner.toString()) {
      return res.status(403).json({ success: false, error: 'Only the Workspace Owner can alter the owner role' });
    }

    if (executorRole === 'Admin' && (role === 'Owner' || targetMember.role === 'Admin')) {
      return res.status(403).json({ success: false, error: 'Admins cannot promote to Owner or edit other Admins' });
    }

    targetMember.role = role;
    
    // If transferring ownership
    if (role === 'Owner') {
      // Demote current owner to Admin
      const currentOwnerIndex = workspace.members.findIndex(
        (m) => m.user.toString() === workspace.owner.toString()
      );
      if (currentOwnerIndex !== -1) {
        workspace.members[currentOwnerIndex].role = 'Admin';
      }
      workspace.owner = userId;
    }

    await workspace.save();

    // Broadcast update
    socketEmitter.toWorkspace(workspace._id, 'workspace_updated', workspace);

    res.status(200).json({ success: true, message: 'Member role updated successfully', workspace });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove member from workspace
// @route   DELETE /api/v1/workspaces/:workspaceId/members/:userId
// @access  Private (Owner/Admin)
export const removeMember = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const workspace = req.workspace; // from workspaceAuth middleware

    const memberIndex = workspace.members.findIndex(
      (m) => m.user.toString() === userId.toString()
    );

    if (memberIndex === -1) {
      return res.status(404).json({ success: false, error: 'Member not found in workspace' });
    }

    const targetMember = workspace.members[memberIndex];

    // Cannot remove Owner
    if (targetMember.role === 'Owner') {
      return res.status(400).json({ success: false, error: 'Cannot remove the workspace owner. Transfer ownership first.' });
    }

    // Admins cannot remove Admins
    if (req.workspaceMember.role === 'Admin' && targetMember.role === 'Admin') {
      return res.status(403).json({ success: false, error: 'Admins cannot remove other workspace administrators' });
    }

    workspace.members.splice(memberIndex, 1);
    await workspace.save();

    // Log Activity
    await ActivityLog.create({
      workspace: workspace._id,
      user: req.user.id,
      action: 'removed_member',
      entityType: 'user',
      entityId: userId,
    });

    // Broadcast update
    socketEmitter.toWorkspace(workspace._id, 'workspace_updated', workspace);

    // Notify user they were removed
    socketEmitter.toUser(userId, 'removed_from_workspace', { workspaceId: workspace._id });

    res.status(200).json({ success: true, message: 'Member removed from workspace', workspace });
  } catch (error) {
    next(error);
  }
};
