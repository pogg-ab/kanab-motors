import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Shield,
  Key,
  UserPlus,
  Search,
  CheckCircle2,
  AlertCircle,
  Lock,
  Mail,
  RefreshCw,
  X,
  Eye,
  EyeOff,
  ArrowLeft,
  RotateCcw,
  Save,
  Check,
  ShieldCheck,
  Edit3,
  Clock,
  Zap,
} from 'lucide-react';
import { api, AppUser, Role, SystemPermission } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { RolePermissionMatrixTab } from './RolePermissionMatrixTab';
import { LivePermissionSimulatorTab } from './LivePermissionSimulatorTab';
import { ModalErrorAlert } from '../../components/ModalErrorAlert';
import { formatApiError } from '../../utils/error';

// Keep WP2 permissions available in the access editor when the connected API
// has not yet been updated with the production permission catalog.
const PRODUCTION_PERMISSION_FALLBACKS: SystemPermission[] = [
  { key: 'INVENTORY_VIEW', label: 'View Inventory Balances', category: 'Vehicle Fleet & Inventory', description: 'View stock levels, availability, reservations, and warehouse balances' },
  { key: 'PRODUCTION_VIEW', label: 'View Production Dashboard', category: 'Production & Assembly', description: 'View production KPIs and shortage summaries' },
  { key: 'PRODUCTION_PLANS_VIEW', label: 'View Production Plans', category: 'Production & Assembly', description: 'View production plans, timelines, and material checks' },
  { key: 'PRODUCTION_PLANS_CREATE', label: 'Create and Submit Production Plans', category: 'Production & Assembly', description: 'Create, edit, submit, and revise production plans' },
  { key: 'PRODUCTION_PLANS_APPROVE', label: 'Approve and Cancel Production Plans', category: 'Production & Assembly', description: 'Approve or cancel submitted production plans' },
  { key: 'BOM_VIEW', label: 'View Bills of Materials', category: 'Production & Assembly', description: 'View BOMs and compare versions' },
  { key: 'BOM_MANAGE', label: 'Create and Edit Draft BOMs', category: 'Production & Assembly', description: 'Create, update, and version draft bills of materials' },
  { key: 'BOM_APPROVE', label: 'Approve and Obsolete BOMs', category: 'Production & Assembly', description: 'Approve BOM versions and mark approved versions obsolete' },
  { key: 'PRODUCTION_ORDERS_VIEW', label: 'View Production Orders', category: 'Production & Assembly', description: 'View production orders, availability, units, and history' },
  { key: 'PRODUCTION_ORDERS_CREATE', label: 'Create and Submit Production Orders', category: 'Production & Assembly', description: 'Create, edit, and submit production orders' },
  { key: 'PRODUCTION_ORDERS_APPROVE', label: 'Approve and Cancel Production Orders', category: 'Production & Assembly', description: 'Approve, reject, and cancel production orders' },
  { key: 'PRODUCTION_ORDERS_RELEASE', label: 'Reserve Materials and Release Orders', category: 'Production & Assembly', description: 'Reserve inventory, record release exceptions, and release orders to assembly' },
  { key: 'JOB_CARDS_VIEW', label: 'View Job Cards and Operation Templates', category: 'Production & Assembly', description: 'View assembly operations, templates, and job cards' },
  { key: 'JOB_CARDS_MANAGE', label: 'Manage Job Cards and Templates', category: 'Production & Assembly', description: 'Create operation templates, assign job cards, and update execution status' },
];

export const UsersPage: React.FC = () => {
  const { user: currentUser, hasPermission } = useAuth();
  const canCreateUser = hasPermission('USERS_CREATE') || hasPermission('USERS_EDIT');
  const canEditUser = hasPermission('USERS_EDIT');
  const canManageRoles = hasPermission('ROLES_MANAGE');
  const [activeTab, setActiveTab] = useState<'users' | 'matrix' | 'simulator'>('users');
  const [users, setUsers] = useState<AppUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<SystemPermission[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // In-page editing state (when non-null, renders the in-page edit view)
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);

  // Modal state for register
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleForm, setRoleForm] = useState({
    roleName: '',
    displayName: '',
    description: '',
    permissions: [] as string[],
  });

  // Create form state
  const [createForm, setCreateForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    roleId: 1,
    permissions: [] as string[],
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    roleId: 1,
    isActive: true,
    permissions: [] as string[],
    password: '',
  });
  const [showEditPassword, setShowEditPassword] = useState(false);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [uData, rData, pData] = await Promise.all([
        api.getUsers(),
        api.getRoles(),
        api.getPermissions(),
      ]);
      setUsers(uData);
      setRoles(rData);
      const permissionKeys = new Set(pData.map((permission) => permission.key));
      setPermissions([
        ...pData,
        ...PRODUCTION_PERMISSION_FALLBACKS.filter((permission) => !permissionKeys.has(permission.key)),
      ]);
      if (rData.length > 0 && createForm.roleId === 1) {
        setCreateForm((prev) => ({
          ...prev,
          roleId: rData[0].roleId,
          permissions: rData[0].permissions || [],
        }));
      }
    } catch (err: any) {
      showNotification('error', formatApiError(err, 'Failed to fetch user directory'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleToggleStatus = async (user: AppUser) => {
    if (!canEditUser) return;
    if (user.userId === currentUser?.userId) {
      showNotification('error', 'You cannot deactivate your own account.');
      return;
    }
    try {
      const updated = await api.toggleUserStatus(user.userId);
      setUsers((prev) => prev.map((u) => (u.userId === updated.userId ? updated : u)));
      showNotification('success', `User ${user.fullName} is now ${updated.isActive ? 'Active' : 'Suspended'}`);
    } catch (err: any) {
      showNotification('error', formatApiError(err, 'Failed to toggle user status'));
    }
  };

  // Open in-page editing for a user
  const handleStartEdit = (user: AppUser) => {
    if (!canEditUser) return;
    setEditingUser(user);
    const userRole = roles.find((r) => r.roleId === user.roleId || r.roleName === user.role?.roleName);
    let initialPerms = user.permissions && user.permissions.length > 0
      ? user.permissions
      : userRole?.permissions || user.role?.permissions || [];

    // If role is ADMIN or has ALL_PERMISSIONS, include all permissions by default
    if (userRole?.roleName === 'ADMIN' || initialPerms.includes('ALL_PERMISSIONS')) {
      initialPerms = permissions.map((p) => p.key);
    }

    setEditForm({
      fullName: user.fullName,
      email: user.email || '',
      roleId: userRole?.roleId || user.role?.roleId || user.roleId || 1,
      isActive: user.isActive,
      permissions: [...initialPerms],
      password: '',
    });
    // Scroll smoothly to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRoleChangeInEdit = (newRoleId: number) => {
    const selectedRole = roles.find((r) => r.roleId === newRoleId);
    const isSuperAdmin = selectedRole?.roleName === 'ADMIN' || selectedRole?.permissions?.includes('ALL_PERMISSIONS');
    setEditForm((prev) => ({
      ...prev,
      roleId: newRoleId,
      permissions: isSuperAdmin
        ? permissions.map((p) => p.key)
        : selectedRole?.permissions ? [...selectedRole.permissions] : [],
    }));
  };

  const handleResetToRoleDefault = () => {
    const selectedRole = roles.find((r) => r.roleId === editForm.roleId);
    if (selectedRole) {
      const isSuperAdmin = selectedRole.roleName === 'ADMIN' || selectedRole.permissions?.includes('ALL_PERMISSIONS');
      setEditForm((prev) => ({
        ...prev,
        permissions: isSuperAdmin
          ? permissions.map((p) => p.key)
          : [...(selectedRole.permissions || [])],
      }));
      showNotification('success', `Privileges reset to default for ${selectedRole.roleName}`);
    }
  };

  const handleTogglePermissionEdit = (key: string) => {
    setEditForm((prev) => {
      if (key === 'ALL_PERMISSIONS') {
        const currentlyHasAll = prev.permissions.includes('ALL_PERMISSIONS');
        const newPerms = currentlyHasAll
          ? prev.permissions.filter((p) => p !== 'ALL_PERMISSIONS')
          : permissions.map((p) => p.key);
        return { ...prev, permissions: newPerms };
      }
      const exists = prev.permissions.includes(key);
      const newPerms = exists ? prev.permissions.filter((p) => p !== key) : [...prev.permissions, key];
      return { ...prev, permissions: newPerms };
    });
  };

  const handleSelectAllPermissionsEdit = () => {
    setEditForm((prev) => ({
      ...prev,
      permissions: permissions.map((p) => p.key),
    }));
  };

  const handleClearAllPermissionsEdit = () => {
    setEditForm((prev) => ({
      ...prev,
      permissions: [],
    }));
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditUser) return;
    if (!editingUser) return;

    setSaving(true);
    try {
      const payload: any = {
        fullName: editForm.fullName,
        email: editForm.email,
        roleId: editForm.roleId,
        isActive: editForm.isActive,
        permissions: editForm.permissions,
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password.trim();
      }

      const updated = await api.updateUser(editingUser.userId, payload);
      setUsers((prev) => prev.map((u) => (u.userId === updated.userId ? updated : u)));
      setEditingUser(null);
      showNotification('success', `Privileges and details for ${updated.fullName} saved successfully!`);
    } catch (err: any) {
      showNotification('error', formatApiError(err, 'Failed to update user privileges'));
    } finally {
      setSaving(false);
    }
  };

  // Create form handlers
  const handleRoleChangeInCreate = (newRoleId: number) => {
    const selectedRole = roles.find((r) => r.roleId === newRoleId);
    const isSuperAdmin = selectedRole?.roleName === 'ADMIN' || selectedRole?.permissions?.includes('ALL_PERMISSIONS');
    setCreateForm((prev) => ({
      ...prev,
      roleId: newRoleId,
      permissions: isSuperAdmin
        ? permissions.map((p) => p.key)
        : selectedRole?.permissions ? [...selectedRole.permissions] : [],
    }));
  };

  const handleTogglePermissionCreate = (key: string) => {
    setCreateForm((prev) => {
      if (key === 'ALL_PERMISSIONS') {
        const currentlyHasAll = prev.permissions.includes('ALL_PERMISSIONS');
        const newPerms = currentlyHasAll
          ? prev.permissions.filter((p) => p !== 'ALL_PERMISSIONS')
          : permissions.map((p) => p.key);
        return { ...prev, permissions: newPerms };
      }
      const exists = prev.permissions.includes(key);
      const newPerms = exists ? prev.permissions.filter((p) => p !== key) : [...prev.permissions, key];
      return { ...prev, permissions: newPerms };
    });
  };

  const handleSelectAllPermissionsCreate = () => {
    setCreateForm((prev) => ({
      ...prev,
      permissions: permissions.map((p) => p.key),
    }));
  };

  const handleClearAllPermissionsCreate = () => {
    setCreateForm((prev) => ({
      ...prev,
      permissions: [],
    }));
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateUser) return;
    setUserError(null);
    if (!createForm.fullName || !createForm.username || !createForm.email || !createForm.password) {
      setUserError('Please fill in all mandatory fields.');
      return;
    }

    const pw = createForm.password;
    if (pw.length < 8 || !/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[\d\W]/.test(pw)) {
      setUserError(
        'Password does not comply with security policy (minimum 8 characters, 1 uppercase, 1 lowercase, 1 number or special character).',
      );
      return;
    }

    try {
      const newUser = await api.createUser(createForm);
      setUsers((prev) => [newUser, ...prev]);
      setShowCreateModal(false);
      setUserError(null);
      setCreateForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        roleId: roles[0]?.roleId || 1,
        permissions: roles[0]?.permissions || [],
      });
      showNotification('success', `User ${newUser.fullName} registered successfully!`);
    } catch (err: any) {
      setUserError(formatApiError(err, 'Failed to register user'));
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageRoles) return;
    setRoleError(null);
    const roleName = roleForm.roleName.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(roleName)) {
      setRoleError('Use 2–50 uppercase letters, numbers, or underscores, starting with a letter.');
      return;
    }
    try {
      const role = await api.createRole({ ...roleForm, roleName });
      setRoles((current) => [...current, role].sort((a, b) => a.roleId - b.roleId));
      setRoleForm({ roleName: '', displayName: '', description: '', permissions: [] });
      setShowCreateRoleModal(false);
      showNotification('success', `Role ${role.displayName || role.roleName} created successfully.`);
    } catch (err: any) {
      setRoleError(formatApiError(err, 'Failed to create role'));
    }
  };

  const handleToggleRolePermission = (key: string) => {
    setRoleForm((current) => ({
      ...current,
      permissions: current.permissions.includes(key)
        ? current.permissions.filter((permission) => permission !== key)
        : [...current.permissions, key],
    }));
  };

  // Group permissions by category
  const permissionCategories: { [cat: string]: SystemPermission[] } = permissions.reduce(
    (acc, p) => {
      const cat = p.category || 'General';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(p);
      return acc;
    },
    {} as { [cat: string]: SystemPermission[] },
  );

  // Filter users
  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.email && u.email.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchRole =
      roleFilter === 'ALL' ||
      u.role?.roleName === roleFilter ||
      (u as any).roleName === roleFilter;

    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && u.isActive) ||
      (statusFilter === 'SUSPENDED' && !u.isActive);

    return matchSearch && matchRole && matchStatus;
  });

  const getRoleBadgeClass = (roleName?: string) => {
    switch (roleName) {
      case 'ADMIN':
        return 'badge-cyan';
      case 'FINANCE_MANAGER':
        return 'badge-emerald';
      case 'PROCUREMENT_SPECIALIST':
        return 'badge-amber';
      case 'WAREHOUSE_MANAGER':
        return 'badge-indigo';
      case 'SALES_MANAGER':
        return 'badge-subtle';
      default:
        return 'badge-subtle';
    }
  };

  // ==========================================
  // RENDER: IN-PAGE EDIT USER PRIVILEGES VIEW
  // ==========================================
  if (editingUser) {
    const currentRole = roles.find((r) => r.roleId === editForm.roleId);
    const userInitials = editingUser.fullName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    return (
      <div style={{ padding: '1.75rem', maxWidth: '1440px', margin: '0 auto' }}>
        {/* Toast Notification */}
        {notification && (
          <div
            style={{
              position: 'fixed',
              bottom: '24px',
              right: '24px',
              zIndex: 9999,
              padding: '0.85rem 1.25rem',
              borderRadius: 'var(--radius-md)',
              background:
                notification.type === 'success'
                  ? 'rgba(16, 185, 129, 0.95)'
                  : 'rgba(239, 68, 68, 0.95)',
              color: '#ffffff',
              boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              backdropFilter: 'blur(8px)',
            }}
          >
            {notification.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{notification.message}</span>
          </div>
        )}

        {/* Top Navigation Bar with Back Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1.5rem',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: 'var(--accent-cyan)',
                fontSize: '0.78rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '0.35rem',
              }}
            >
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--accent-cyan)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  padding: 0,
                }}
              >
                <ArrowLeft size={14} />
                <span>Back to Directory</span>
              </button>
              <span style={{ color: 'var(--text-muted)' }}>/</span>
              <span>Edit User Privileges</span>
            </div>
            <h1
              style={{
                fontSize: '1.65rem',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                color: 'var(--text-primary)',
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <span>{editingUser.fullName}</span>
              <span className={`badge ${getRoleBadgeClass(currentRole?.roleName)}`} style={{ fontSize: '0.72rem', verticalAlign: 'middle' }}>
                {currentRole?.roleName || 'ROLE'}
              </span>
            </h1>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
              Configure corporate identity, primary system role, active login state, and granular permission overrides on this page.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="btn btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', height: '40px' }}
            >
              <ArrowLeft size={15} />
              <span>Back to Directory</span>
            </button>
            <button
              type="submit"
              form="inpage-edit-user-form"
              disabled={saving}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', height: '40px' }}
            >
              <Save size={16} />
              <span>{saving ? 'Saving Changes...' : 'Save Privileges'}</span>
            </button>
          </div>
        </div>

        {/* User Quick Info Banner */}
        <div
          className="card"
          style={{
            padding: '1.25rem 1.5rem',
            marginBottom: '1.5rem',
            background: 'var(--bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-indigo))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.2rem',
                fontWeight: 800,
                color: '#031726',
                boxShadow: 'var(--glow-cyan)',
              }}
            >
              {userInitials}
            </div>
            <div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                {editingUser.fullName}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                <Mail size={13} />
                <span>{editingUser.email || `${editingUser.username}@kanabmotors.com`}</span>
                <span>•</span>
                <span>@{editingUser.username}</span>
                <span>•</span>
                <span>User ID: #{editingUser.userId}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                Granted Privileges
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                {editForm.permissions.length} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>of {permissions.length} total</span>
              </div>
            </div>
            <div
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: 'var(--radius-full)',
                background: editForm.isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                border: editForm.isActive ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                color: editForm.isActive ? 'var(--accent-emerald)' : 'var(--accent-rose)',
                fontWeight: 700,
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <div
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: editForm.isActive ? 'var(--accent-emerald)' : 'var(--accent-rose)',
                }}
              />
              <span>{editForm.isActive ? 'Account Active' : 'Account Suspended'}</span>
            </div>
          </div>
        </div>

        {/* Main Edit Form on this page */}
        <form id="inpage-edit-user-form" onSubmit={handleSaveEditUser}>
          <div className="inpage-edit-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 380px) 1fr', gap: '1.5rem', alignItems: 'start' }}>
            {/* Left Column: Account Details & Role Selection */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Profile Card */}
              <div className="card" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
                  <Edit3 size={18} color="var(--accent-cyan)" />
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    Profile & Credentials
                  </h3>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Corporate Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Primary Enterprise Role *
                  </label>
                  <select
                    value={editForm.roleId}
                    onChange={(e) => handleRoleChangeInEdit(Number(e.target.value))}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      outline: 'none',
                    }}
                  >
                    {roles.map((r) => (
                      <option key={r.roleId} value={r.roleId}>
                        {r.roleName}
                      </option>
                    ))}
                  </select>
                  {currentRole?.description && (
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.35rem', lineHeight: 1.35 }}>
                      {currentRole.description}
                    </div>
                  )}
                </div>

                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Reset Password <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(leave blank to keep unchanged)</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showEditPassword ? 'text' : 'password'}
                      placeholder="Enter new password..."
                      value={editForm.password}
                      onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.6rem 2.25rem 0.6rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(!showEditPassword)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      {showEditPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Account Status Switch */}
                <div
                  style={{
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      cursor: 'pointer',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={editForm.isActive}
                      onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                      style={{ accentColor: 'var(--accent-emerald)', width: '18px', height: '18px' }}
                    />
                    <span>Account Active & Permitted to Login</span>
                  </label>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.35rem', marginLeft: '1.75rem' }}>
                    Uncheck to temporarily suspend user access without deleting their historical records or audit trail.
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Spacious Granular Privileges Matrix */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1.25rem',
                  borderBottom: '1px solid var(--border-color)',
                  paddingBottom: '0.75rem',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldCheck size={18} color="var(--accent-cyan)" />
                  <div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                      Granular Privileges & Authorization Matrix
                    </h3>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      Explicit permissions assigned to this account across all modules
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <button
                    type="button"
                    onClick={handleResetToRoleDefault}
                    className="btn btn-secondary"
                    style={{ fontSize: '0.72rem', padding: '0.35rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    title="Revert customized permissions to match default role template"
                  >
                    <RotateCcw size={12} />
                    <span>Reset to Role Defaults</span>
                  </button>
                  <span style={{ color: 'var(--border-color)' }}>|</span>
                  <button
                    type="button"
                    onClick={handleSelectAllPermissionsEdit}
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--accent-cyan)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    Select All
                  </button>
                  <span style={{ color: 'var(--border-color)' }}>|</span>
                  <button
                    type="button"
                    onClick={handleClearAllPermissionsEdit}
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--text-muted)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Categorized Permissions Grid */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {Object.entries(permissionCategories).map(([category, perms]) => {
                  const activeCountInCategory = perms.filter((p) => editForm.permissions.includes(p.key)).length;
                  return (
                    <div
                      key={category}
                      style={{
                        padding: '1rem',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--bg-tertiary)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '0.75rem',
                          borderBottom: '1px solid var(--border-color)',
                          paddingBottom: '0.4rem',
                        }}
                      >
                        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {category}
                        </div>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          {activeCountInCategory} of {perms.length} enabled
                        </span>
                      </div>

                      <div
                        className="permissions-category-grid"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                          gap: '0.65rem',
                        }}
                      >
                        {perms.map((p) => {
                          const checked = editForm.permissions.includes(p.key);
                          return (
                            <label
                              key={p.key}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '0.65rem',
                                padding: '0.65rem 0.75rem',
                                borderRadius: 'var(--radius-sm)',
                                background: checked ? 'rgba(0, 210, 211, 0.08)' : 'var(--bg-secondary)',
                                border: checked ? '1px solid rgba(0, 210, 211, 0.35)' : '1px solid var(--border-color)',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleTogglePermissionEdit(p.key)}
                                style={{
                                  accentColor: 'var(--accent-cyan)',
                                  width: '16px',
                                  height: '16px',
                                  marginTop: '2px',
                                  flexShrink: 0,
                                }}
                              />
                              <div style={{ flex: 1 }}>
                                <div
                                  style={{
                                    fontSize: '0.78rem',
                                    fontWeight: checked ? 700 : 600,
                                    color: checked ? 'var(--text-primary)' : 'var(--text-secondary)',
                                  }}
                                >
                                  {p.label}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.15rem', lineHeight: 1.25 }}>
                                  {p.description}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Sticky Action Bar */}
              <div
                style={{
                  marginTop: '1.75rem',
                  paddingTop: '1.25rem',
                  borderTop: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: '0.85rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn btn-secondary"
                  style={{ padding: '0.6rem 1.25rem', fontSize: '0.82rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary"
                  style={{
                    padding: '0.6rem 1.75rem',
                    fontSize: '0.82rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <Save size={16} />
                  <span>{saving ? 'Saving Changes...' : 'Save Privileges'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ==========================================
  // RENDER: USER DIRECTORY LIST VIEW (DEFAULT)
  // ==========================================
  return (
    <div style={{ padding: '1.75rem', maxWidth: '1440px', margin: '0 auto' }}>
      {/* Toast Notification */}
      {notification && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 9999,
            padding: '0.85rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            background:
              notification.type === 'success'
                ? 'rgba(16, 185, 129, 0.95)'
                : 'rgba(239, 68, 68, 0.95)',
            color: '#ffffff',
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            fontSize: '0.85rem',
            fontWeight: 600,
            backdropFilter: 'blur(8px)',
          }}
        >
          {notification.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Header & Title */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              color: 'var(--accent-cyan)',
              fontSize: '0.78rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '0.35rem',
            }}
          >
            <Shield size={16} />
            <span>Identity & Access Management (IAM)</span>
          </div>
          <h1
            style={{
              fontSize: '1.65rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              margin: 0,
            }}
          >
            User Directory & Access Control
          </h1>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
            Enterprise Role-Based Access Control (RBAC) with granular privileges and session tokens.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            onClick={fetchData}
            className="btn btn-secondary"
            title="Refresh Directory"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', height: '40px' }}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          {canManageRoles && (
            <button
              onClick={() => {
                setRoleError(null);
                setShowCreateRoleModal(true);
              }}
              className="btn btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', height: '40px' }}
            >
              <Shield size={16} />
              <span>Create Role</span>
            </button>
          )}
          {canCreateUser && (
          <button
            onClick={() => {
              setUserError(null);
              setShowCreateModal(true);
            }}
            className="btn btn-cyan"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', height: '40px' }}
          >
            <UserPlus size={16} />
            <span>Register New User</span>
          </button>
          )}
        </div>
      </div>

      {/* KMSICAMS-9 Tabs Navigation */}
      <div
        style={{
          display: 'flex',
          gap: '0.65rem',
          marginBottom: '1.5rem',
          borderBottom: '1px solid var(--border-color)',
          paddingBottom: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 1.15rem', fontSize: '0.84rem' }}
        >
          <Users size={16} />
          <span>Corporate Users ({users.length})</span>
        </button>

        {canManageRoles && (
        <button
          type="button"
          onClick={() => setActiveTab('matrix')}
          className={`btn ${activeTab === 'matrix' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 1.15rem', fontSize: '0.84rem' }}
        >
          <Shield size={16} />
          <span>Role & Permission Matrix (18 × 9)</span>
        </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('simulator')}
          className={`btn ${activeTab === 'simulator' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 1.15rem', fontSize: '0.84rem' }}
        >
          <Zap size={16} />
          <span>Live RBAC Evaluator & QA</span>
        </button>
      </div>

      {activeTab === 'matrix' && canManageRoles && (
        <RolePermissionMatrixTab roles={roles} onNotification={showNotification} />
      )}

      {activeTab === 'simulator' && (
        <LivePermissionSimulatorTab users={users} roles={roles} />
      )}

      {activeTab === 'users' && (
        <>
          {/* 4 Metric KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                Total Accounts
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.3rem' }}>
                {users.length}
              </div>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(0, 210, 211, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-cyan)',
              }}
            >
              <Users size={20} />
            </div>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            {users.filter((u) => u.isActive).length} active, {users.filter((u) => !u.isActive).length} suspended
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                Configured Roles
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.3rem' }}>
                {roles.length}
              </div>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(99, 102, 241, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-indigo)',
              }}
            >
              <Shield size={20} />
            </div>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--accent-indigo)', marginTop: '0.5rem', fontWeight: 600 }}>
            ADMIN, FINANCE, PROC, WH, SALES
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                Granular Permissions
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--accent-emerald)', marginTop: '0.3rem' }}>
                {permissions.length}
              </div>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(16, 185, 129, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-emerald)',
              }}
            >
              <Key size={20} />
            </div>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Categorized by module security scope
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                Security Enforcement
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-cyan)', marginTop: '0.45rem' }}>
                Bcrypt + JWT
              </div>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(245, 158, 11, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-amber)',
              }}
            >
              <Lock size={20} />
            </div>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Audit log tracks user mutations
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className="card"
        style={{
          padding: '0.85rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        {/* Search */}
        <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Search by name, email, or username..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem 0.55rem 2.25rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              outline: 'none',
            }}
          />
        </div>

        {/* Role Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Role:</span>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: '0.8rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="ALL">All Roles</option>
            {roles.map((r) => (
              <option key={r.roleId} value={r.roleName}>
                {r.roleName}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: '0.8rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="SUSPENDED">Suspended Only</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ background: 'var(--bg-tertiary)', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '0.85rem 1.25rem', fontWeight: 700, color: 'var(--text-muted)' }}>USER PROFILE</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, color: 'var(--text-muted)' }}>ROLE & DESCRIPTION</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, color: 'var(--text-muted)' }}>PERMISSIONS OVERVIEW</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, color: 'var(--text-muted)' }}>LAST LOGIN</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, color: 'var(--text-muted)' }}>STATUS</th>
                <th style={{ padding: '0.85rem 1.25rem', fontWeight: 700, color: 'var(--text-muted)', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem auto' }} />
                    <div>Loading system user directory...</div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const roleName = u.role?.roleName || (u as any).roleName || 'USER';
                  const displayName = u.role?.displayName || roleName;
                  const initials = u.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);
                  const isCurrent = u.userId === currentUser?.userId;
                  const perms =
                    u.permissions && u.permissions.length > 0
                      ? u.permissions
                      : u.role?.permissions || [];

                  return (
                    <tr
                      key={u.userId}
                      style={{
                        borderBottom: '1px solid var(--border-color)',
                        transition: 'background 0.15s ease',
                      }}
                      className="table-row-hover"
                    >
                      {/* Profile */}
                      <td style={{ padding: '0.85rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div
                            style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-indigo))',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.85rem',
                              fontWeight: 800,
                              color: '#031726',
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span>{u.fullName}</span>
                              {isCurrent && (
                                <span className="badge badge-cyan" style={{ fontSize: '0.62rem', padding: '0.1rem 0.4rem' }}>
                                  You
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem' }}>
                              <Mail size={12} />
                              <span>{u.email || `${u.username}@kanabmotors.com`}</span>
                              <span>•</span>
                              <span>@{u.username}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span className={`badge ${getRoleBadgeClass(roleName)}`} style={{ fontWeight: 700 }}>
                            {displayName}
                          </span>
                          {u.role?.isSystemRole && (
                            <span
                              title="Protected Built-in System Role"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                fontSize: '0.62rem',
                                padding: '0.1rem 0.35rem',
                                borderRadius: '4px',
                                background: 'rgba(56, 189, 248, 0.1)',
                                color: 'var(--accent-cyan)',
                                border: '1px solid rgba(56, 189, 248, 0.25)',
                              }}
                            >
                              <Lock size={9} /> SYSTEM
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                          {u.role?.description || 'Enterprise role profile'}
                        </div>
                      </td>

                      {/* Permissions overview */}
                      <td style={{ padding: '0.85rem 1rem' }}>
                        {roleName === 'ADMIN' ? (
                          <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
                            Full Superuser Access (All Modules)
                          </span>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                                background: 'var(--bg-secondary)',
                                padding: '0.2rem 0.5rem',
                                borderRadius: 'var(--radius-sm)',
                                border: '1px solid var(--border-color)',
                              }}
                            >
                              {perms.length} Privileges
                            </span>
                            {perms.slice(0, 2).map((p) => (
                              <span
                                key={p}
                                style={{
                                  fontSize: '0.65rem',
                                  color: 'var(--text-muted)',
                                  background: 'var(--bg-tertiary)',
                                  padding: '0.15rem 0.4rem',
                                  borderRadius: 'var(--radius-sm)',
                                }}
                              >
                                {p.replace(/_/g, ' ')}
                              </span>
                            ))}
                            {perms.length > 2 && (
                              <span style={{ fontSize: '0.65rem', color: 'var(--accent-cyan)' }}>
                                +{perms.length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Last Login */}
                      <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                        {u.lastLoginAt ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                            <Clock size={13} style={{ color: 'var(--accent-cyan)' }} />
                            <span>{new Date(u.lastLoginAt).toLocaleString()}</span>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            Never logged in
                          </span>
                        )}
                        {u.mustChangePassword && (
                          <div style={{ fontSize: '0.65rem', color: 'var(--accent-amber)', marginTop: '0.15rem', fontWeight: 600 }}>
                            Must change password
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td style={{ padding: '0.85rem 1rem' }}>
                        {canEditUser && (
                        <button
                          onClick={() => handleToggleStatus(u)}
                          disabled={isCurrent}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.25rem 0.65rem',
                            borderRadius: 'var(--radius-full)',
                            border: u.isActive
                              ? '1px solid rgba(16, 185, 129, 0.3)'
                              : '1px solid rgba(239, 68, 68, 0.3)',
                            background: u.isActive
                              ? 'rgba(16, 185, 129, 0.1)'
                              : 'rgba(239, 68, 68, 0.1)',
                            color: u.isActive ? 'var(--accent-emerald)' : 'var(--accent-rose)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: isCurrent ? 'not-allowed' : 'pointer',
                            transition: 'all 0.2s ease',
                          }}
                          title={isCurrent ? 'Cannot deactivate self' : 'Click to toggle active status'}
                        >
                          {u.isActive ? (
                            <>
                              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent-emerald)' }} />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent-rose)' }} />
                              <span>Suspended</span>
                            </>
                          )}
                        </button>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>
                        {canEditUser && (
                        <button
                          onClick={() => handleStartEdit(u)}
                          className="btn btn-secondary"
                          style={{
                            padding: '0.4rem 0.85rem',
                            fontSize: '0.75rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontWeight: 600,
                          }}
                        >
                          <Edit3 size={13} />
                          <span>Edit Privileges</span>
                        </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* CREATE USER MODAL */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div
            className="modal-content"
            style={{
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--bg-secondary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(0, 210, 211, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-cyan)',
                  }}
                >
                  <UserPlus size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    Register Enterprise User
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Create account credentials and configure RBAC authorization
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
              <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
                <ModalErrorAlert error={userError} onDismiss={() => setUserError(null)} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dawit Tadesse"
                      value={createForm.fullName}
                      onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Username *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. dawit_t"
                      value={createForm.username}
                      onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Corporate Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="dawit@kanabmotors.com"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Initial Password *
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showCreatePassword ? 'text' : 'password'}
                        required
                        placeholder="••••••••"
                        value={createForm.password}
                        onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '0.55rem 2.25rem 0.55rem 0.75rem',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-input)',
                          color: 'var(--text-primary)',
                          fontSize: '0.82rem',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePassword(!showCreatePassword)}
                        style={{
                          position: 'absolute',
                          right: '8px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        {showCreatePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>

                    {/* Password Policy Real-time Verification */}
                    <div
                      style={{
                        marginTop: '0.5rem',
                        padding: '0.45rem 0.65rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-tertiary)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.68rem',
                      }}
                    >
                      <div style={{ fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
                        Security Policy:
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.2rem' }}>
                        <span style={{ color: createForm.password.length >= 8 ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                          {createForm.password.length >= 8 ? '✓' : '○'} Min 8 characters
                        </span>
                        <span style={{ color: /[A-Z]/.test(createForm.password) ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                          {/[A-Z]/.test(createForm.password) ? '✓' : '○'} 1+ Uppercase
                        </span>
                        <span style={{ color: /[a-z]/.test(createForm.password) ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                          {/[a-z]/.test(createForm.password) ? '✓' : '○'} 1+ Lowercase
                        </span>
                        <span style={{ color: /[\d\W]/.test(createForm.password) ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                          {/[\d\W]/.test(createForm.password) ? '✓' : '○'} 1+ Number / Symbol
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Force Password Change on First Login */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.78rem',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={(createForm as any).mustChangePassword || false}
                      onChange={(e) =>
                        setCreateForm((prev: any) => ({ ...prev, mustChangePassword: e.target.checked }))
                      }
                      style={{ accentColor: 'var(--accent-cyan)' }}
                    />
                    <span>Force user to change password upon first login</span>
                  </label>
                </div>

                {/* Role Selection */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Assigned Primary Role *
                  </label>
                  <select
                    value={createForm.roleId}
                    onChange={(e) => handleRoleChangeInCreate(Number(e.target.value))}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      outline: 'none',
                    }}
                  >
                    {roles.map((r) => (
                      <option key={r.roleId} value={r.roleId}>
                        {r.roleName} — {r.description || 'System Role'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Granular Permissions Matrix */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                      Granular Privileges ({createForm.permissions.length} selected)
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={handleSelectAllPermissionsCreate}
                        style={{ fontSize: '0.68rem', color: 'var(--accent-cyan)', background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                      >
                        Select All
                      </button>
                      <span style={{ color: 'var(--border-color)' }}>|</span>
                      <button
                        type="button"
                        onClick={handleClearAllPermissionsCreate}
                        style={{ fontSize: '0.68rem', color: 'var(--text-muted)', background: 'transparent', border: 'none', cursor: 'pointer' }}
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      maxHeight: '220px',
                      overflowY: 'auto',
                      border: '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0.75rem',
                      background: 'var(--bg-tertiary)',
                    }}
                  >
                    {Object.entries(permissionCategories).map(([category, perms]) => (
                      <div key={category} style={{ marginBottom: '0.85rem' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-cyan)', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                          {category}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                          {perms.map((p) => {
                            const checked = createForm.permissions.includes(p.key);
                            return (
                              <label
                                key={p.key}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  fontSize: '0.73rem',
                                  color: checked ? 'var(--text-primary)' : 'var(--text-muted)',
                                  background: checked ? 'rgba(0, 210, 211, 0.08)' : 'var(--bg-secondary)',
                                  padding: '0.35rem 0.5rem',
                                  borderRadius: 'var(--radius-sm)',
                                  border: checked ? '1px solid rgba(0, 210, 211, 0.3)' : '1px solid var(--border-color)',
                                  cursor: 'pointer',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleTogglePermissionCreate(p.key)}
                                  style={{ accentColor: 'var(--accent-cyan)' }}
                                />
                                <span>{p.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: '1rem 1.5rem',
                  borderTop: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '0.75rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn btn-secondary"
                  style={{ padding: '0.5rem 1rem', fontSize: '0.82rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0.5rem 1.25rem', fontSize: '0.82rem' }}
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showCreateRoleModal && createPortal((
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            background: 'rgba(5, 10, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <form
            onSubmit={handleCreateRole}
            className="card"
            style={{ width: 'min(760px, 100%)', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
          >
            <div style={{ padding: '1.1rem 1.4rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Create Custom Role</h2>
                <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.78rem' }}>Create a reusable role and set its default permissions.</p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreateRoleModal(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.4rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <ModalErrorAlert error={roleError} onDismiss={() => setRoleError(null)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Role Code *
                  <input required maxLength={50} value={roleForm.roleName} onChange={(e) => setRoleForm({ ...roleForm, roleName: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })} placeholder="e.g. PRODUCTION_PLANNER" style={{ display: 'block', width: '100%', marginTop: '0.35rem', padding: '0.6rem 0.7rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-primary)' }} />
                </label>
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Display Name
                  <input maxLength={100} value={roleForm.displayName} onChange={(e) => setRoleForm({ ...roleForm, displayName: e.target.value })} placeholder="e.g. Production Planner" style={{ display: 'block', width: '100%', marginTop: '0.35rem', padding: '0.6rem 0.7rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-primary)' }} />
                </label>
              </div>
              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                Description
                <input maxLength={255} value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} placeholder="Describe what this role is responsible for" style={{ display: 'block', width: '100%', marginTop: '0.35rem', padding: '0.6rem 0.7rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-primary)' }} />
              </label>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <strong style={{ fontSize: '0.8rem' }}>Default Permissions ({roleForm.permissions.length})</strong>
                  <button type="button" className="btn btn-secondary" style={{ padding: '0.3rem 0.55rem', fontSize: '0.72rem' }} onClick={() => setRoleForm((current) => ({ ...current, permissions: permissions.filter((p) => p.key !== 'ALL_PERMISSIONS').map((p) => p.key) }))}>Select all</button>
                </div>
                <div style={{ maxHeight: '38vh', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem' }}>
                  {Object.entries(permissionCategories).map(([category, categoryPermissions]) => (
                    <div key={category} style={{ marginBottom: '0.75rem' }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--accent-cyan)', textTransform: 'uppercase', marginBottom: '0.4rem' }}>{category}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.35rem' }}>
                        {categoryPermissions.filter((permission) => permission.key !== 'ALL_PERMISSIONS').map((permission) => (
                          <label key={permission.key} title={permission.description} style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', padding: '0.35rem', borderRadius: 'var(--radius-sm)', background: roleForm.permissions.includes(permission.key) ? 'rgba(0, 210, 211, 0.08)' : 'transparent', fontSize: '0.72rem', cursor: 'pointer' }}>
                            <input type="checkbox" checked={roleForm.permissions.includes(permission.key)} onChange={() => handleToggleRolePermission(permission.key)} />
                            <span>{permission.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.7rem', margin: '0.4rem 0 0' }}>Super Admin Access is reserved for the built-in ADMIN role.</p>
              </div>
            </div>
            <div style={{ padding: '0.9rem 1.4rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreateRoleModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>Create Role</button>
            </div>
          </form>
        </div>
      ), document.body)}
    </div>
  );
};
