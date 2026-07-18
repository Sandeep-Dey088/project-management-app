import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import api from '../services/api';

import {
  User as UserIcon,
  Settings as SettingsIcon,
  Users,
  Lock,
  Plus,
  Trash,
  Mail,
  ShieldAlert,
  Loader
} from 'lucide-react';

const Settings = () => {
  const { user, updateProfile, changePassword } = useAuth();
  const {
    activeWorkspace,
    updateWorkspace,
    inviteMember,
    changeMemberRole,
    removeMember,
  } = useWorkspace();
  const { isDark } = useTheme();
  const { showSuccess, showError } = useNotification();

  // Selected Tabs
  const [activeTab, setActiveTab] = useState('profile');

  // Profile forms state
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileFile, setProfileFile] = useState(null);
  const [submittingProfile, setSubmittingProfile] = useState(false);

  // Password forms state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submittingPassword, setSubmittingPassword] = useState(false);

  // Workspace forms state
  const [wsName, setWsName] = useState(activeWorkspace?.name || '');
  const [wsDesc, setWsDesc] = useState(activeWorkspace?.description || '');
  const [wsLogoFile, setWsLogoFile] = useState(null);
  const [submittingWorkspace, setSubmittingWorkspace] = useState(false);

  // Invites state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviting, setInviting] = useState(false);

  // Check executor role in workspace
  const executorMembership = activeWorkspace?.members.find(
    (m) => m.user?._id === user?._id || m.user === user?._id
  );
  const isWorkspaceManagerOrAbove = ['Owner', 'Admin', 'Manager'].includes(executorMembership?.role);
  const isWorkspaceAdminOrAbove = ['Owner', 'Admin'].includes(executorMembership?.role);

  // Submit Profile update
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!profileName.trim()) return;

    setSubmittingProfile(true);
    const formData = new FormData();
    formData.append('name', profileName);
    if (profileFile) {
      formData.append('avatar', profileFile);
    }

    const success = await updateProfile(formData);
    if (success) {
      setProfileFile(null);
    }
    setSubmittingProfile(false);
  };

  // Submit Password update
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;

    setSubmittingPassword(true);
    const success = await changePassword(currentPassword, newPassword);
    if (success) {
      setCurrentPassword('');
      setNewPassword('');
    }
    setSubmittingPassword(false);
  };

  // Submit Workspace Settings update
  const handleUpdateWorkspace = async (e) => {
    e.preventDefault();
    if (!wsName.trim()) return;

    setSubmittingWorkspace(true);
    const formData = new FormData();
    formData.append('name', wsName);
    formData.append('description', wsDesc);
    if (wsLogoFile) {
      formData.append('logo', wsLogoFile);
    }

    const success = await updateWorkspace(activeWorkspace._id, formData);
    if (success) {
      setWsLogoFile(null);
    }
    setSubmittingWorkspace(false);
  };

  // Submit Invite Member Form
  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setInviting(true);
    const success = await inviteMember(activeWorkspace._id, inviteEmail, inviteRole);
    if (success) {
      setInviteEmail('');
    }
    setInviting(false);
  };

  // Promote / Demote Member Role
  const handleRoleChange = async (targetUserId, newRole) => {
    await changeMemberRole(activeWorkspace._id, targetUserId, newRole);
  };

  // Delete Member from workspace
  const handleRemoveMember = async (targetUserId) => {
    if (!window.confirm('Are you sure you want to remove this member from the workspace?')) return;
    await removeMember(activeWorkspace._id, targetUserId);
  };

  return (
    <div className="p-6 md:p-8 flex flex-col md:flex-row gap-6 select-text h-full min-h-0">
      
      {/* Settings Navigation Sidebar */}
      <aside className="w-full md:w-56 flex-shrink-0 flex flex-row md:flex-col gap-1 border-r border-slate-800/10 md:pr-4 overflow-x-auto pb-2 md:pb-0">
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-3 p-3 rounded-xl text-xs font-semibold w-full text-left transition-colors cursor-pointer
            ${activeTab === 'profile' ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-400 hover:bg-slate-850 hover:text-white'}
          `}
        >
          <UserIcon className="w-4 h-4 flex-shrink-0" />
          My Profile
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-3 p-3 rounded-xl text-xs font-semibold w-full text-left transition-colors cursor-pointer
            ${activeTab === 'security' ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-400 hover:bg-slate-850 hover:text-white'}
          `}
        >
          <Lock className="w-4 h-4 flex-shrink-0" />
          Security Keys
        </button>

        {activeWorkspace && (
          <>
            <button
              onClick={() => setActiveTab('workspace')}
              className={`flex items-center gap-3 p-3 rounded-xl text-xs font-semibold w-full text-left transition-colors cursor-pointer
                ${activeTab === 'workspace' ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-400 hover:bg-slate-850 hover:text-white'}
              `}
            >
              <SettingsIcon className="w-4 h-4 flex-shrink-0" />
              Workspace Details
            </button>

            <button
              onClick={() => setActiveTab('members')}
              className={`flex items-center gap-3 p-3 rounded-xl text-xs font-semibold w-full text-left transition-colors cursor-pointer
                ${activeTab === 'members' ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-400 hover:bg-slate-850 hover:text-white'}
              `}
            >
              <Users className="w-4 h-4 flex-shrink-0" />
              Team Members
            </button>
          </>
        )}
      </aside>

      {/* Main Settings Panel views */}
      <main className="flex-1 max-w-xl">
        
        {/* A. MY PROFILE SETTINGS */}
        {activeTab === 'profile' && user && (
          <div className="space-y-6">
            <div>
              <h3 className="text-md font-bold text-slate-200">Profile Settings</h3>
              <p className="text-slate-500 text-xs mt-1">Configure your personal information and profile picture.</p>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                {user.avatar ? (
                  <img src={user.avatar} alt="avatar" className="w-16 h-16 rounded-2xl object-cover border border-white/10" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center font-bold text-xl text-white">
                    {user.name.substring(0, 1).toUpperCase()}
                  </div>
                )}
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase block">Update Photo</label>
                  <input
                    type="file"
                    onChange={(e) => setProfileFile(e.target.files[0])}
                    className="text-xs text-slate-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[10px] file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 file:cursor-pointer cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Display Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                  `}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Email Address (Read-only)</label>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs bg-slate-950/20 text-slate-500 border-white/5`}
                />
              </div>

              <button
                type="submit"
                disabled={submittingProfile}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md cursor-pointer transition-all"
              >
                {submittingProfile ? 'Saving Changes...' : 'Save Profile'}
              </button>
            </form>
          </div>
        )}

        {/* B. SECURITY & PASSWORD KEYS */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-md font-bold text-slate-200">Security Credentials</h3>
              <p className="text-slate-500 text-xs mt-1">Change your login password to ensure security.</p>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Current Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                  `}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">New Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                  `}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submittingPassword}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md cursor-pointer transition-all"
              >
                {submittingPassword ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}

        {/* C. WORKSPACE SETTINGS */}
        {activeTab === 'workspace' && activeWorkspace && (
          <div className="space-y-6">
            <div>
              <h3 className="text-md font-bold text-slate-200">Workspace Settings</h3>
              <p className="text-slate-500 text-xs mt-1">Configure organization branding and details.</p>
            </div>

            {isWorkspaceAdminOrAbove ? (
              <form onSubmit={handleUpdateWorkspace} className="space-y-4">
                <div className="flex items-center gap-4">
                  {activeWorkspace.logo ? (
                    <img src={activeWorkspace.logo} alt="logo" className="w-14 h-14 rounded-xl object-cover border border-white/10" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg">
                      {activeWorkspace.name.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                  
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase block">Workspace Logo</label>
                    <input
                      type="file"
                      onChange={(e) => setWsLogoFile(e.target.files[0])}
                      className="text-xs text-slate-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[10px] file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 file:cursor-pointer cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400">Workspace Name</label>
                  <input
                    type="text"
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400">Description</label>
                  <textarea
                    value={wsDesc}
                    onChange={(e) => setWsDesc(e.target.value)}
                    rows={3}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none resize-none
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingWorkspace}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md cursor-pointer transition-all"
                >
                  {submittingWorkspace ? 'Saving...' : 'Save Workspace'}
                </button>
              </form>
            ) : (
              <div className="p-4 bg-rose-500/5 border border-rose-500/10 rounded-xl text-xs text-rose-400 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>Workspace changes require Owner/Admin privileges. You hold: <strong>{executorMembership?.role}</strong> role.</p>
              </div>
            )}
          </div>
        )}

        {/* D. TEAM MEMBERS & INVITATIONS */}
        {activeTab === 'members' && activeWorkspace && (
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-md font-bold text-slate-200">Team Members</h3>
                <p className="text-slate-500 text-xs mt-1">Coordinate members and update roles.</p>
              </div>
            </div>

            {/* Email Invite Form */}
            {isWorkspaceManagerOrAbove && (
              <form onSubmit={handleInvite} className="p-4.5 rounded-2xl bg-slate-900/10 border border-white/5 space-y-4">
                <h4 className="text-xs font-bold text-slate-400 tracking-wide uppercase flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-400" />
                  Invite New Contributor
                </h4>
                
                <div className="flex gap-3">
                  <input
                    type="email"
                    placeholder="teammate@email.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                    required
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className={`px-3 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                  >
                    <option value="Admin">Admin</option>
                    <option value="Manager">Manager</option>
                    <option value="Member">Member</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </form>
            )}

            {/* Members Directory */}
            <div className="space-y-4">
              {activeWorkspace.members.map((member) => {
                const userObj = (member.user && typeof member.user === 'object') ? member.user : null;
                const userId = userObj ? userObj._id : (typeof member.user === 'string' ? member.user : member._id);
                const userName = userObj ? userObj.name : 'Pending Invitation';
                const userEmail = userObj ? userObj.email : '';
                const userAvatar = userObj ? userObj.avatar : null;

                const isOwner = member.role === 'Owner';
                const isMe = userId === user?._id;

                return (
                  <div key={member._id || userId} className="flex items-center justify-between p-3.5 rounded-xl border border-white/5 bg-slate-950/20 text-xs">
                    <div className="flex items-center gap-3">
                      {userAvatar ? (
                        <img src={userAvatar} alt="avatar" className="w-8 h-8 rounded-lg object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center font-bold uppercase">
                          {userName.substring(0, 1)}
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-slate-200">{userName} {isMe && '(You)'}</p>
                        {userEmail && <span className="text-[10px] text-slate-500">{userEmail}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Invite Status */}
                      {member.status === 'Invited' && (
                        <span className="text-[9px] font-bold text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                          Pending Invite
                        </span>
                      )}

                      {/* Role selection / display */}
                      {isWorkspaceAdminOrAbove && !isOwner && !isMe ? (
                        <select
                          value={member.role}
                          onChange={(e) => handleRoleChange(userId, e.target.value)}
                          className={`p-1.5 rounded-lg border text-[11px] font-semibold focus:outline-none cursor-pointer
                            ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                          `}
                        >
                          <option value="Admin">Admin</option>
                          <option value="Manager">Manager</option>
                          <option value="Member">Member</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      ) : (
                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wide">
                          {member.role}
                        </span>
                      )}

                      {/* Member ejection button */}
                      {isWorkspaceAdminOrAbove && !isOwner && !isMe && (
                        <button
                          onClick={() => handleRemoveMember(userId)}
                          className="text-slate-500 hover:text-rose-400 transition-colors cursor-pointer p-1"
                        >
                          <Trash className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </main>

    </div>
  );
};

export default Settings;
