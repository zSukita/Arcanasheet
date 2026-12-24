// ============================================
// AdminPage
//
// Platform administration — Admin role only.
// Protected by ProtectedRoute requireRole={PlatformRole.ADMIN} in App.tsx.
//
// Tabs: Dashboard | Users | Settings | Activity
// ============================================

import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { useAssetDelete } from '@/hooks/useAssetDelete';
import { useLiveConnectionCheck } from '@/hooks/useLiveConnectionCheck';
import { useNavigate } from 'react-router';
import {
  Users,
  Settings,
  Activity,
  BarChart3,
  ChevronLeft,
  Copy,
  Check,
  Loader2,
  Trash2,
  RefreshCw,
  Search,
  Shield,
  Database,
  FolderOpen,
  CalendarDays,
  UserPlus,
  Wifi,
  Clock,
  X,
  BookUser,
  Download,
  HardDrive,
  Mail,
  AlertCircle,
  Layers,
  Globe,
  FileText,
  User as UserIcon,
  MapPin,
  FileAudio,
  Image as ImageIcon,
  ArrowRightLeft,
  ChevronRight,
  Upload,
  RotateCcw,
  Palette,
  LockOpen,
  Package,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { copyText } from '@/utils/clipboard';
import { adminService } from '@/services/admin.service';
import type {
  User,
  AdminListedUser,
  SystemStats,
  AdminHealth,
  AdminSystemSettings,
  AdminActivityData,
  AdminOnlineUser,
  AdminSystemLog,
  AdminServerConfig,
  ServerUploadLimits,
  AdminBackup,
  Asset,
  Campaign,
  DeletionBlocker,
} from '@/types';
import { PlatformRole, AssetType, AssetScope } from '@/types';
import { api, type RestoreReply } from '@/services/api';
import { useTheme } from '@/contexts/ThemeContext';
import {
  PRESET_THEMES,
  FONT_OPTIONS,
  applyThemeColors,
  applyFont,
} from '@/themes';
import ThemePicker from '@/components/appearance/ThemePicker';
import TableSkeleton from '@/components/skeletons/TableSkeleton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import Button from '@/components/ui/Button';
import Switch from '@/components/ui/Switch';
import { apiErrorMessage, apiErrorStatus, apiDeletionBlockers } from '@/utils/errors';
import Modal from '@/components/ui/Modal';
import { ScrollChevrons, scrollFade, useScrollMore } from '@/components/ui/ScrollCue';
import { cn } from '@/utils/cn';
import { assetScopeLabel } from '@/utils/assetUrl';
import DeletionBlockers from '@/components/admin/DeletionBlockers';
import OrphanedFilesPanel from '@/components/admin/OrphanedFilesPanel';
import ApiKeysPanel from '@/components/admin/ApiKeysPanel';
import SignInPanel from '@/components/admin/SignInPanel';
import { LogActor, LogChanges } from '@/components/admin/AdminLogDetails';
import { formatDuration, formatFileSize, formatRelativeTime, type FileSizeOptions } from '@/utils/format';
import { tabKeyTarget } from '@/utils/tabKeys';

/** The four colours the appearance form edits. */
interface AppearanceColors {
  primary: string;
  accent: string;
  background: string;
  text: string;
}

// ============================================
// Helpers
// ============================================

/** How long a new backup's warning that the restore would refuse it stays up: long enough to read. */
const BACKUP_WARNING_MS = 20_000;

/** How the Admin Panel writes a size: "512.0 B", "1.5 KB", up to TB. */
const ADMIN_SIZES: FileSizeOptions = { byteDecimals: 1, largest: 'TB' };

/**
 * Body size a reverse proxy must accept: the largest upload limit plus a few MB
 * of multipart overhead (mirrors UPLOAD_OVERHEAD_BYTES in the backend).
 */
function requiredProxyBodyMB(uploadLimits: ServerUploadLimits): number {
  const largest = Math.max(...Object.values(uploadLimits));
  return Math.ceil((largest + 5 * 1024 * 1024) / (1024 * 1024));
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Scroll a strip that scrolls sideways, as the row of tabs does on a narrow
 * screen, just far enough to show `item` inside its padding. Only the strip
 * moves: scrollIntoView would scroll the page too.
 */
function keepInStrip(strip: HTMLElement, item: HTMLElement) {
  const style = getComputedStyle(strip);
  const box = strip.getBoundingClientRect();
  const left = box.left + (parseFloat(style.paddingLeft) || 0);
  const right = box.right - (parseFloat(style.paddingRight) || 0);
  const shown = item.getBoundingClientRect();
  if (shown.left < left) strip.scrollLeft -= left - shown.left;
  else if (shown.right > right) strip.scrollLeft += shown.right - right;
}

/** The time of day a sign-in lock ends, as the user list shows it. */
function formatLockTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function formatExpiry(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  const diff = new Date(dateStr).getTime() - Date.now();
  if (diff <= 0) return 'expirada';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `em ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `em ${hours}h ${minutes % 60}m`;
  return new Date(dateStr).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

const LOG_LEVEL_COLORS: Record<string, string> = {
  INFO: 'bg-info/10 text-info-ink',
  WARNING: 'bg-warning/10 text-warning-ink',
  ERROR: 'bg-danger/10 text-danger-ink',
  CRITICAL: 'bg-danger/15 text-danger-ink font-bold',
};

type Tab = 'dashboard' | 'users' | 'settings' | 'appearance' | 'activity' | 'backups' | 'assets' | 'gameSystems';

// The Game Systems tab draws a package's sheet; it is loaded when opened.
const GameSystemsTab = lazy(() => import('@/components/admin/GameSystemsTab'));

// ============================================
// AdminPage
// ============================================

export default function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  // The open tab stays in view in a row of tabs scrolled sideways, however
  // it was opened (Assets also opens from a link in Delete User).
  const tabStripRef = useRef<HTMLDivElement>(null);
  // Set by a control in one tab that opens another (Open Backups): the
  // control goes with the tab it was in, so focus moves to the tab opened.
  const focusOpenedTab = useRef(false);
  useEffect(() => {
    const strip = tabStripRef.current;
    const tab = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (strip && tab) keepInStrip(strip, tab);
    if (tab && focusOpenedTab.current) tab.focus();
    focusOpenedTab.current = false;
  }, [activeTab]);
  const openTabFromPanel = useCallback((tab: Tab) => {
    focusOpenedTab.current = true;
    setActiveTab(tab);
  }, []);

  // Which ends of the row have tabs past them, as it scrolls or resizes.
  const { ref: tabStripCue, more: tabStripMore } = useScrollMore(tabStripRef);

  // ---- Dashboard ----
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  // What the server says about itself, for the status card; when it could
  // not be asked, whether the request reached the server at all.
  const [health, setHealth] = useState<AdminHealth | null>(null);
  const [healthFailed, setHealthFailed] = useState<{ reachedServer: boolean } | null>(null);
  // Counts the answers, so the card checks live connections after each one:
  // a check open while the server counts them would be counted.
  const [healthAnswers, setHealthAnswers] = useState(0);

  // ---- Users ----
  const [users, setUsers] = useState<AdminListedUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const debouncedUserSearch = useDebounce(userSearch, 250);

  // Delete flow
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deleteEmail, setDeleteEmail] = useState('');
  const [deleteError, setDeleteError] = useState('');
  // Campaigns the user runs, which the server says must be handed over or deleted first.
  const [deleteBlockers, setDeleteBlockers] = useState<DeletionBlocker[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset password flow
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [isSendingResetLink, setIsSendingResetLink] = useState(false);
  const [resetLinkSent, setResetLinkSent] = useState(false);
  const [resetLinkError, setResetLinkError] = useState('');
  const [copied, setCopied] = useState(false);

  // Role change
  const [roleChangingId, setRoleChangingId] = useState<string | null>(null);
  // The user whose role chip was clicked, until the change is confirmed or cancelled.
  const [roleChangeTarget, setRoleChangeTarget] = useState<User | null>(null);

  // Create user modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [createUserForm, setCreateUserForm] = useState({ email: '', displayName: '', platformRole: 'USER' });
  const [creatingUser, setCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPasswordCopied, setNewUserPasswordCopied] = useState(false);
  // 'create' generates a temporary password; 'invite' emails a set-password link
  const [createUserMode, setCreateUserMode] = useState<'create' | 'invite'>('create');
  // Success message shown after an invite or an emailed create
  const [createUserSuccess, setCreateUserSuccess] = useState('');
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(null);
  const [resendInviteResult, setResendInviteResult] = useState<{ id: string; message: string } | null>(null);

  // MFA reset per-row (inline confirm)
  const [resetMfaConfirmId, setResetMfaConfirmId] = useState<string | null>(null);
  const [isResettingMfa, setIsResettingMfa] = useState(false);
  const [resetMfaError, setResetMfaError] = useState('');

  // User approval
  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  // Clearing a sign-in lock, after the confirmation
  const [lockToClear, setLockToClear] = useState<AdminListedUser | null>(null);
  const [clearingLock, setClearingLock] = useState(false);

  // ---- Settings ----
  const [settings, setSettings] = useState<AdminSystemSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    instanceName: '',
    allowRegistration: false,
    requireAdminApproval: true,
    // Off until an administrator allows keys, as the server starts.
    apiKeysEnabled: false,
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  // Why the settings could not be loaded. Until they are, the Settings and
  // Appearance tabs show this and Retry, never a form: one filled with
  // placeholders would save them over the real settings.
  const [settingsLoadError, setSettingsLoadError] = useState('');

  // ---- Appearance ----
  const { refreshAppearance } = useTheme();
  const [appearanceForm, setAppearanceForm] = useState<{
    themeId: string;
    fontId: string;
    customColors: AppearanceColors;
  }>({
    themeId: 'cozy-default',
    fontId: 'default',
    customColors: {
      primary: '#4A5D4E',
      accent: '#D4A574',
      background: '#FFF9E6',
      text: '#1F2937',
    },
  });
  const [appearanceSaving, setAppearanceSaving] = useState(false);
  const [appearanceError, setAppearanceError] = useState('');

  // ---- Server Config (read-only) ----
  const [serverConfig, setServerConfig] = useState<AdminServerConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // ---- Backups ----
  const [backups, setBackups] = useState<AdminBackup[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsError, setBackupsError] = useState('');
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [backupCreateError, setBackupCreateError] = useState('');
  const [deletingBackupFile, setDeletingBackupFile] = useState<string | null>(null);
  // The backup whose bin was clicked, until the delete is confirmed or cancelled.
  const [backupToDelete, setBackupToDelete] = useState<string | null>(null);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [restoreError, setRestoreError] = useState('');
  const [restoreResult, setRestoreResult] = useState<RestoreReply | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  // ---- Activity ----
  const [activity, setActivity] = useState<AdminActivityData | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');

  // ---- Admin Assets ----
  const [adminAssets, setAdminAssets] = useState<Asset[]>([]);
  const [adminAssetsLoading, setAdminAssetsLoading] = useState(false);
  const [adminAssetsError, setAdminAssetsError] = useState('');
  const [adminAssetsTotal, setAdminAssetsTotal] = useState(0);
  const [adminAssetsTotalPages, setAdminAssetsTotalPages] = useState(0);
  const [adminAssetsPage, setAdminAssetsPage] = useState(1);
  const [adminAssetsScope, setAdminAssetsScope] = useState('');
  const [adminAssetsType, setAdminAssetsType] = useState('');
  // 'none': only assets whose uploader's account was deleted.
  const [adminAssetsOwner, setAdminAssetsOwner] = useState('');
  const [adminAssetsSearch, setAdminAssetsSearch] = useState('');
  const debouncedAdminAssetsSearch = useDebounce(adminAssetsSearch, 300);
  const [adminCampaigns, setAdminCampaigns] = useState<Campaign[]>([]);
  // Which asset list request is the newest: an older answer is ignored.
  const adminAssetsRequestRef = useRef(0);
  // Per-row scope change: if set, this asset's row shows the campaign picker
  const [assetScopePicker, setAssetScopePicker] = useState<{ assetId: string; campaignId: string } | null>(null);
  const [assetScopeChanging, setAssetScopeChanging] = useState<string | null>(null);
  const [assetDeleting, setAssetDeleting] = useState<string | null>(null);
  // The asset whose bin was clicked, until the delete is confirmed or cancelled.
  const [assetToDelete, setAssetToDelete] = useState<Asset | null>(null);

  // ---- Global Asset Manager toggle ----
  const [togglingGlobalAssets, setTogglingGlobalAssets] = useState<string | null>(null);
  const [togglingTemplateEditor, setTogglingTemplateEditor] = useState<string | null>(null);
  const [togglingApiKeys, setTogglingApiKeys] = useState<string | null>(null);

  // ---- Delete user — asset warning ----
  const [deletingUserAssetCount, setDeletingUserAssetCount] = useState<number>(0);
  const [loadingDeleteWarning, setLoadingDeleteWarning] = useState<string | null>(null);

  // ============================================
  // Data loaders
  // ============================================

  const loadHealth = useCallback(async () => {
    try {
      setHealth(await adminService.getHealth());
      setHealthFailed(null);
    } catch (err: unknown) {
      setHealth(null);
      setHealthFailed({ reachedServer: apiErrorStatus(err) !== undefined });
    } finally {
      setHealthAnswers((answers) => answers + 1);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    void loadHealth();
    try {
      setStats(await adminService.getStats());
    } catch (err: unknown) {
      setStatsError(apiErrorMessage(err) ?? (err instanceof Error ? err.message : 'Falha ao carregar estatísticas'));
    } finally {
      setStatsLoading(false);
    }
  }, [loadHealth]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError('');
    try {
      setUsers(await adminService.getUsers());
    } catch (err: unknown) {
      setUsersError(err instanceof Error ? err.message : 'Falha ao carregar usuários');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    setSettingsLoadError('');
    try {
      setSettings(await adminService.getSettings());
    } catch (err: unknown) {
      setSettingsLoadError(apiErrorMessage(err) ?? 'Não foi possível carregar as configurações.');
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  const loadServerConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      setServerConfig(await adminService.getConfig());
    } catch {
      // non-fatal — config panel just won't show
    } finally {
      setConfigLoading(false);
    }
  }, []);

  const loadBackups = useCallback(async () => {
    setBackupsLoading(true);
    setBackupsError('');
    try {
      setBackups(await adminService.listBackups());
    } catch (err: unknown) {
      setBackupsError(apiErrorMessage(err) ?? 'Falha ao carregar backups');
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    setActivityError('');
    try {
      setActivity(await adminService.getActivity());
    } catch (err: unknown) {
      setActivityError(err instanceof Error ? err.message : 'Falha ao carregar atividades');
    } finally {
      setActivityLoading(false);
    }
  }, []);

  const loadAdminAssets = useCallback(async (
    page: number,
    scope: string,
    type: string,
    search: string,
    owner: string,
  ) => {
    const request = ++adminAssetsRequestRef.current;
    setAdminAssetsLoading(true);
    setAdminAssetsError('');
    try {
      const resp = await api.listAssets({
        page,
        limit: 25,
        scope: scope || undefined,
        type: type || undefined,
        search: search || undefined,
        uploadedBy: owner || undefined,
      });
      if (request !== adminAssetsRequestRef.current) return;
      setAdminAssets(resp.assets);
      setAdminAssetsTotal(resp.pagination.total);
      setAdminAssetsTotalPages(resp.pagination.totalPages);
    } catch (err: unknown) {
      if (request !== adminAssetsRequestRef.current) return;
      setAdminAssetsError(apiErrorMessage(err) ?? (err instanceof Error ? err.message : 'Falha ao carregar recursos'));
    } finally {
      if (request === adminAssetsRequestRef.current) setAdminAssetsLoading(false);
    }
  }, []);

  const loadAdminCampaigns = useCallback(async () => {
    try {
      const { campaigns } = await api.adminListAllCampaigns();
      setAdminCampaigns(campaigns);
    } catch {
      // non-fatal
    }
  }, []);

  // Populate forms when settings load
  useEffect(() => {
    if (settings) {
      setSettingsForm({
        instanceName: settings.instanceName,
        allowRegistration: settings.allowRegistration,
        requireAdminApproval: settings.requireAdminApproval,
        // An older server sends none: it has no keys, and the server's own
        // default is off.
        apiKeysEnabled: settings.apiKeysEnabled ?? false,
      });
      setAppearanceForm({
        themeId: settings.themeId || 'cozy-default',
        fontId: settings.fontId || 'default',
        customColors: (settings.customThemeColors as AppearanceColors | null) || {
          primary: '#4A5D4E',
          accent: '#D4A574',
          background: '#FFF9E6',
          text: '#1F2937',
        },
      });
    }
  }, [settings]);

  // Lazy-load per tab
  useEffect(() => {
    if (activeTab === 'dashboard' && !stats && !statsLoading) loadStats();
    if (activeTab === 'users' && users.length === 0 && !usersLoading) loadUsers();
    // The Users tab needs smtp.configured to decide whether inviting is possible
    if (activeTab === 'users' && !serverConfig && !configLoading) loadServerConfig();
    if (activeTab === 'settings' || activeTab === 'appearance') {
      if (!settings && !settingsLoading) loadSettings();
      if (activeTab === 'settings' && !serverConfig && !configLoading) loadServerConfig();
    }
    if (activeTab === 'activity' && !activity && !activityLoading) loadActivity();
    if (activeTab === 'backups' && backups.length === 0 && !backupsLoading) loadBackups();
    if (activeTab === 'assets') {
      // With the filters the tab still shows, kept from the last visit.
      loadAdminAssets(adminAssetsPage, adminAssetsScope, adminAssetsType, debouncedAdminAssetsSearch, adminAssetsOwner);
      if (adminCampaigns.length === 0) loadAdminCampaigns();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- loads what a tab needs as it is opened, not as its data arrives
  }, [activeTab]);

  // Reload assets when filters/page change
  useEffect(() => {
    if (activeTab !== 'assets') return;
    loadAdminAssets(adminAssetsPage, adminAssetsScope, adminAssetsType, debouncedAdminAssetsSearch, adminAssetsOwner);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reloads the assets when a filter or the page changes; opening the tab loads them above
  }, [adminAssetsPage, adminAssetsScope, adminAssetsType, debouncedAdminAssetsSearch, adminAssetsOwner]);

  // Reset page when filters change
  useEffect(() => {
    setAdminAssetsPage(1);
  }, [adminAssetsScope, adminAssetsType, debouncedAdminAssetsSearch, adminAssetsOwner]);

  // ============================================
  // User management actions
  // ============================================

  const handleToggleApiKeys = async (u: User) => {
    setTogglingApiKeys(u.id);
    const next = !u.apiKeysEnabled;
    // Optimistic update
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, apiKeysEnabled: next } : x));
    try {
      const updated = await adminService.updateUser(u.id, { apiKeysEnabled: next });
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, ...updated } : x));
      showToast(`Chaves de API ${next ? 'ativadas' : 'desativadas'} para ${u.displayName}`, 'success');
    } catch (err: unknown) {
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, apiKeysEnabled: !next } : x));
      showToast(apiErrorMessage(err) ?? 'Falha ao atualizar permissão', 'error');
    } finally {
      setTogglingApiKeys(null);
    }
  };

  const handleToggleTemplateEditor = async (u: User) => {
    setTogglingTemplateEditor(u.id);
    const next = !u.templateEditor;
    // Optimistic update
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, templateEditor: next } : x));
    try {
      const updated = await adminService.updateUser(u.id, { templateEditor: next });
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, ...updated } : x));
      showToast(`Edição de modelos ${next ? 'ativada' : 'desativada'} para ${u.displayName}`, 'success');
    } catch (err: unknown) {
      // Revert on error
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, templateEditor: !next } : x));
      const e = err as { response?: { data?: { message?: string } } };
      showToast(apiErrorMessage(e) ?? 'Falha ao atualizar permissão', 'error');
    } finally {
      setTogglingTemplateEditor(null);
    }
  };

  const handleToggleGlobalAssets = async (u: User) => {
    setTogglingGlobalAssets(u.id);
    const next = !u.globalAssetManager;
    // Optimistic update
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, globalAssetManager: next } : x));
    try {
      const updated = await adminService.updateUser(u.id, { globalAssetManager: next });
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, ...updated } : x));
      showToast(`Recursos Globais ${next ? 'ativados' : 'desativados'} para ${u.displayName}`, 'success');
    } catch (err: unknown) {
      // Revert on error
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, globalAssetManager: !next } : x));
      const e = err as { response?: { data?: { message?: string } } };
      showToast(apiErrorMessage(e) ?? 'Falha ao atualizar permissão', 'error');
    } finally {
      setTogglingGlobalAssets(null);
    }
  };

  const handleRoleChange = async (u: User) => {
    setRoleChangeTarget(null);
    setRoleChangingId(u.id);
    try {
      const newRole = u.platformRole === PlatformRole.ADMIN
        ? PlatformRole.USER
        : PlatformRole.ADMIN;
      const updated = await adminService.updateUser(u.id, { platformRole: newRole });
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, ...updated } : x));
      showToast(`Papel atualizado para ${newRole === PlatformRole.ADMIN ? 'Administrador' : 'Usuário'}`, 'success');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      showToast(apiErrorMessage(e) ?? 'Falha ao alterar papel', 'error');
    } finally {
      setRoleChangingId(null);
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    setIsResetting(true);
    setResetError('');
    try {
      const pwd = await adminService.resetUserPassword(resetTarget.id);
      setTempPassword(pwd);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setResetError(apiErrorMessage(e) ?? 'Falha ao redefinir senha');
    } finally {
      setIsResetting(false);
    }
  };

  const handleSendPasswordResetLink = async () => {
    if (!resetTarget) return;
    setIsSendingResetLink(true);
    setResetLinkError('');
    try {
      await adminService.sendPasswordResetLink(resetTarget.id);
      setResetLinkSent(true);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setResetLinkError(apiErrorMessage(e) ?? 'Falha ao enviar link de redefinição');
    } finally {
      setIsSendingResetLink(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      const deletedName = deletingUser.displayName;
      await adminService.deleteUser(deletingUser.id);
      setUsers(prev => prev.filter(u => u.id !== deletingUser.id));
      setDeletingUser(null);
      setDeleteEmail('');
      showToast(`Usuário "${deletedName}" excluído`, 'success');
    } catch (err: unknown) {
      setDeleteError(apiErrorMessage(err) ?? 'Falha ao excluir usuário');
      setDeleteBlockers(apiDeletionBlockers(err) ?? []);
    } finally {
      setIsDeleting(false);
    }
  };

  const clearDeleteBlocker = (campaignId: string) => {
    const left = deleteBlockers.filter((c) => c.id !== campaignId);
    setDeleteBlockers(left);
    if (left.length === 0) setDeleteError('');
  };

  // copyText also works over plain HTTP, where navigator.clipboard is missing.
  const handleCopyToClipboard = async (text: string, setCopiedFn: (v: boolean) => void) => {
    if (await copyText(text)) {
      setCopiedFn(true);
      setTimeout(() => setCopiedFn(false), 2000);
    } else {
      showToast('Não foi possível copiar a senha. Selecione-a e copie manualmente.', 'warning');
    }
  };

  const closeResetModal = () => {
    setResetTarget(null);
    setTempPassword('');
    setResetError('');
    setCopied(false);
    setResetLinkSent(false);
    setResetLinkError('');
  };

  const closeDeleteModal = () => {
    setDeletingUser(null);
    setDeleteEmail('');
    setDeleteError('');
    setDeleteBlockers([]);
    setDeletingUserAssetCount(0);
  };

  const openDeleteModal = async (u: User) => {
    closeResetModal();
    setResetMfaConfirmId(null);
    setDeleteEmail('');
    setDeleteError('');
    setDeletingUserAssetCount(0);
    setLoadingDeleteWarning(u.id);
    try {
      // A list with no type leaves documents out, so they are counted apart.
      const [files, documents] = await Promise.all([
        api.listAssets({ uploadedBy: u.id, scope: 'USER', limit: 1 }),
        api.listAssets({ uploadedBy: u.id, scope: 'USER', type: 'DOCUMENT', limit: 1 }),
      ]);
      setDeletingUserAssetCount(files.pagination.total + documents.pagination.total);
    } catch {
      // non-fatal — just proceed without warning
    } finally {
      setLoadingDeleteWarning(null);
    }
    setDeletingUser(u);
  };

  const handleCreateUser = async () => {
    setCreatingUser(true);
    setCreateUserError('');
    try {
      const payload = {
        email: createUserForm.email.trim(),
        displayName: createUserForm.displayName.trim() || undefined,
        platformRole: createUserForm.platformRole,
      };

      if (createUserMode === 'invite') {
        const { user: newUser, expiresInDays } = await adminService.inviteUser(payload);
        setCreateUserSuccess(
          `Convite enviado para ${newUser.email}. O link expira em ${expiresInDays} dias.`
        );
        setUsers(prev => [newUser, ...prev]);
      } else {
        const { user: newUser, emailSent, temporaryPassword } = await adminService.createUser(payload);
        if (emailSent) {
          // The user has their password by email; the admin doesn't need it
          setCreateUserSuccess(`Usuário criado. Os dados de acesso foram enviados por e-mail para ${newUser.email}.`);
        } else {
          setNewUserPassword(temporaryPassword ?? '');
        }
        setUsers(prev => [newUser, ...prev]);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setCreateUserError(
        apiErrorMessage(e) ??
          (createUserMode === 'invite' ? 'Falha ao enviar convite' : 'Falha ao criar usuário')
      );
    } finally {
      setCreatingUser(false);
    }
  };

  const handleResendInvite = async (userId: string) => {
    setResendingInviteId(userId);
    setResendInviteResult(null);
    try {
      const { message } = await adminService.resendInvite(userId);
      setResendInviteResult({ id: userId, message });
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setResendInviteResult({
        id: userId,
        message: apiErrorMessage(e) ?? 'Falha ao reenviar convite',
      });
    } finally {
      setResendingInviteId(null);
    }
  };

  const closeCreateUserModal = () => {
    setCreateUserOpen(false);
    setCreateUserForm({ email: '', displayName: '', platformRole: 'USER' });
    setCreateUserError('');
    setNewUserPassword('');
    setNewUserPasswordCopied(false);
    setCreateUserSuccess('');
  };

  const handleResetMfa = async (userId: string) => {
    setIsResettingMfa(true);
    setResetMfaError('');
    try {
      await adminService.resetMfa(userId);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, mfaEnabled: false } : u));
      setResetMfaConfirmId(null);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setResetMfaError(apiErrorMessage(e) ?? 'Falha ao redefinir MFA');
    } finally {
      setIsResettingMfa(false);
    }
  };

  const handleClearSignInLock = async (target: AdminListedUser) => {
    setClearingLock(true);
    try {
      await adminService.clearSignInLock(target.id);
      setUsers(prev => prev.map(u => u.id === target.id ? { ...u, signInLockedUntil: null } : u));
      showToast(`Bloqueio de acesso removido para ${target.displayName}`, 'success');
    } catch (err: unknown) {
      showToast(apiErrorMessage(err) ?? 'Falha ao remover o bloqueio de acesso', 'error');
    } finally {
      setClearingLock(false);
      setLockToClear(null);
    }
  };

  const handleApproveUser = async (userId: string) => {
    setApprovingUserId(userId);
    try {
      await adminService.approveUser(userId);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, isApproved: true } : u));
      showToast('Usuário aprovado!', 'success');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      showToast(apiErrorMessage(e) ?? 'Falha ao aprovar usuário', 'error');
    } finally {
      setApprovingUserId(null);
    }
  };

  // ============================================
  // Admin asset management
  // ============================================

  const handleAdminAssetScopeChange = async (asset: Asset, newScope: string, campaignId?: string) => {
    if (newScope === AssetScope.CAMPAIGN && !campaignId) return;
    setAssetScopeChanging(asset.id);
    try {
      const result = await api.patchAssetScope(asset.id, newScope, campaignId);
      setAdminAssets(prev => prev.map(a => a.id === asset.id ? result.asset : a));
      setAssetScopePicker(null);
      showToast('Escopo do recurso atualizado', 'success');
    } catch (err: unknown) {
      showToast(apiErrorMessage(err) ?? 'Falha ao atualizar escopo', 'error');
    } finally {
      setAssetScopeChanging(null);
    }
  };

  // Deleting an asset takes two questions: this tab asks "delete this?", and if
  // the server says something still uses it, the hook's dialog shows where and
  // asks again before forcing it.
  const assetDelete = useAssetDelete({
    onDeleted: ({ id: assetId }) => {
      setAdminAssets(prev => prev.filter(a => a.id !== assetId));
      setAdminAssetsTotal(prev => prev - 1);
    },
    onError: (message) => showToast(message, 'error'),
  });

  const handleAdminDeleteAsset = async () => {
    const asset = assetToDelete;
    if (!asset) return;
    setAssetToDelete(null);
    setAssetDeleting(asset.id);
    try {
      await assetDelete.deleteAsset(asset);
    } finally {
      setAssetDeleting(null);
    }
  };

  // ============================================
  // SMTP test
  // ============================================

  const handleSmtpTest = async () => {
    setSmtpTesting(true);
    setSmtpTestResult(null);
    try {
      const message = await adminService.testSmtp();
      setSmtpTestResult({ ok: true, message });
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setSmtpTestResult({ ok: false, message: apiErrorMessage(e) ?? 'Falha no teste' });
    } finally {
      setSmtpTesting(false);
    }
  };

  // ============================================
  // Backup actions
  // ============================================

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBackupCreateError('');
    try {
      const { warning, ...backup } = await adminService.createBackup();
      setBackups(prev => [backup, ...prev]);
      // Made and kept, but past what the restore takes: said now, not on the
      // day it is needed.
      if (warning) showToast(warning, 'warning', BACKUP_WARNING_MS);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setBackupCreateError(apiErrorMessage(e) ?? 'Falha ao criar backup');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleDeleteBackup = async (filename: string) => {
    setBackupToDelete(null);
    setDeletingBackupFile(filename);
    try {
      await adminService.deleteBackup(filename);
      setBackups(prev => prev.filter(b => b.filename !== filename));
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      showToast(apiErrorMessage(e) ?? 'Falha ao excluir backup', 'error');
    } finally {
      setDeletingBackupFile(null);
    }
  };

  const handleRestoreBackup = () => {
    if (!restoreFile) return;
    setShowRestoreConfirm(true);
  };

  const handleRestoreBackupConfirmed = async () => {
    setShowRestoreConfirm(false);
    if (!restoreFile) return;
    setRestoring(true);
    setRestoreError('');
    try {
      setRestoreResult(await adminService.restoreBackup(restoreFile));
      setRestoreFile(null);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setRestoreError(apiErrorMessage(e) ?? 'Falha na restauração. Verifique os registros do servidor para mais detalhes.');
    } finally {
      setRestoring(false);
    }
  };

  // ============================================
  // Settings actions
  // ============================================

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    setSettingsError('');
    try {
      const updated = await adminService.updateSettings(settingsForm);
      setSettings(updated);
      showToast('Configurações salvas!', 'success');
      // The instance name is the browser tab's title.
      void refreshAppearance();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setSettingsError(apiErrorMessage(e) ?? 'Falha ao salvar configurações');
    } finally {
      setSettingsSaving(false);
    }
  };

  // ============================================
  // Filtered users (client-side search)
  // ============================================

  const filteredUsers = useMemo(() => {
    const q = debouncedUserSearch.toLowerCase();
    if (!q) return users;
    return users.filter(u =>
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q)
    );
  }, [users, debouncedUserSearch]);

  // ============================================
  // Tab bar config
  // ============================================

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Painel', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'users',     label: 'Usuários',     icon: <Users className="w-4 h-4" /> },
    { id: 'assets',    label: 'Recursos',    icon: <Layers className="w-4 h-4" /> },
    { id: 'settings',  label: 'Configurações',  icon: <Settings className="w-4 h-4" /> },
    { id: 'appearance', label: 'Aparência', icon: <Palette className="w-4 h-4" /> },
    { id: 'backups',   label: 'Backups',   icon: <HardDrive className="w-4 h-4" /> },
    { id: 'activity',  label: 'Atividade',  icon: <Activity className="w-4 h-4" /> },
    { id: 'gameSystems', label: 'Sistemas de Jogo', icon: <Package className="w-4 h-4" /> },
  ];

  // The open tab is the one stop for Tab; the arrows, Home and End open
  // another and move the focus to it (tabKeyTarget).
  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = tabKeyTarget(event.key, index, tabs.length);
    if (target === null) return;
    event.preventDefault();
    setActiveTab(tabs[target].id);
    document.getElementById(`tab-${tabs[target].id}`)?.focus();
  };

  // ============================================
  // Render
  // ============================================

  return (
    <div className="min-h-page bg-linear-to-br/srgb from-soft-cream via-parchment to-warm-amber/20">

      {/* ---- Header ---- */}
      <header className="bg-moss-green/10 border-b border-moss-green/20">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                aria-label="Voltar para o Painel"
                className="flex items-center gap-1 text-sm text-warm-gray hover:text-brand-ink transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Painel
              </button>
              <div>
                <h1 className="text-2xl font-bold text-brand-ink font-heading flex items-center gap-2">
                  <Shield className="w-6 h-6" aria-hidden="true" />
                  Painel do Administrador
                </h1>
                <p className="text-xs text-warm-gray mt-0.5">Administração da plataforma</p>
              </div>
            </div>
            {/* A name of one long word breaks where it must, so on a phone
                it never pushes the header past the screen's edge. */}
            <span className="min-w-0 wrap-anywhere text-sm text-warm-gray">
              Conectado como{' '}
              <span className="font-medium text-brand-ink">{user?.displayName}</span>
            </span>
          </div>

          {/* Tab Navigation */}
          <nav aria-label="Seções do painel do administrador" className={tabStripMore === 'none' ? undefined : 'relative'}>
            {/* The eight tabs are wider than a phone. Below 1024 px they scroll
                sideways in their own strip, which runs to the screen's
                edges, so the page never does; from 1024 px they wrap onto
                a second row where the strip is too narrow for all eight.
                The strip's padding keeps a focus
                ring and the open tab's lower edge inside it, and an end
                with more tabs past it fades under a chevron that is only
                for the eye (ScrollCue.tsx). */}
            <div
              ref={tabStripCue}
              role="tablist"
              aria-label="Abas do administrador"
              className={cn(
                'flex gap-1 mt-4 lg:flex-wrap max-lg:-mx-4 max-lg:px-4 max-lg:py-1 max-lg:overflow-x-auto max-lg:overscroll-x-contain no-scrollbar',
                scrollFade(tabStripMore, { belowLg: true })
              )}
            >
              {tabs.map((tab, index) => (
                <button
                  key={tab.id}
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`tabpanel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  // A tab reached with the keyboard comes wholly into view;
                  // the browser stops at one partly shown.
                  onFocus={(e) => { if (tabStripRef.current) keepInStrip(tabStripRef.current, e.currentTarget); }}
                  className={`flex items-center gap-2 shrink-0 px-4 py-2 pointer-coarse:min-h-11 rounded-t-lg text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-paper text-brand-ink border border-b-paper border-moss-green/20 -mb-px'
                      : 'text-warm-gray hover:text-brand-ink hover:bg-paper/50'
                  }`}
                >
                  <span aria-hidden="true">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
            <ScrollChevrons more={tabStripMore} start="-left-3" end="-right-3" className="text-warm-gray lg:hidden" />
          </nav>
        </div>
      </header>

      {/* ---- Main ---- */}
      <main id="main-content" className="max-w-7xl mx-auto px-4 py-8">

        {/* ===== DASHBOARD TAB ===== */}
        {activeTab === 'dashboard' && (
          <div role="tabpanel" id="tabpanel-dashboard" aria-labelledby="tab-dashboard">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-brand-ink">Visão Geral do Sistema</h2>
              <Button
                onClick={loadStats}
                disabled={statsLoading}
                variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
                Atualizar
              </Button>
            </div>

            {statsError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 mb-6 text-sm">
                {statsError}
              </div>
            )}

            {statsLoading && !stats ? (
              <div className="glass-panel overflow-hidden">
                {/* Stat card skeletons */}
                <div className="p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 animate-pulse">
                  {[...Array(7)].map((_, i) => (
                    <div key={i} className="flex flex-col items-center p-4 space-y-2">
                      <div className="w-7 h-7 bg-moss-green/10 rounded-full" />
                      <div className="h-8 w-10 bg-moss-green/15 rounded-sm" />
                      <div className="h-3 w-14 bg-stone-gray/10 rounded-sm" />
                    </div>
                  ))}
                </div>
                <TableSkeleton rows={6} columns={3} />
              </div>
            ) : (
              <div className="space-y-6">
                {/* No per-user storage quota is enforced: this warning is the
                    check, before uploads, backups or the database fail. */}
                {stats?.uploadsDisk?.warning && (
                  <div
                    role="alert"
                    aria-label="Disco quase cheio"
                    className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 text-sm flex items-start gap-3"
                  >
                    <HardDrive className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        O disco que armazena seus uploads está {stats.uploadsDisk.usedPercent}% cheio ({formatFileSize(stats.uploadsDisk.freeBytes, ADMIN_SIZES)} livres).
                      </p>
                      <p className="mt-1">
                        Quando encher, novos envios falharão, e os backups e o banco de dados também deixarão de funcionar se estiverem no mesmo disco.
                        Exclua arquivos desnecessários na aba Recursos, remova backups antigos ou mova a pasta de uploads para um disco maior.
                      </p>
                    </div>
                  </div>
                )}

                {/* Stat Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                  <div className="glass-panel p-5 flex flex-col items-center text-center">
                    <Users className="w-7 h-7 text-brand-ink mb-2" />
                    <p className="text-3xl font-bold text-brand-ink">{stats?.userCount ?? '\u2014'}</p>
                    <p className="text-xs text-warm-gray mt-1">Usuários</p>
                  </div>

                  <div className="glass-panel p-5 flex flex-col items-center text-center">
                    <FolderOpen className="w-7 h-7 text-accent-ink mb-2" />
                    <p className="text-3xl font-bold text-brand-ink">{stats?.campaignCount ?? '\u2014'}</p>
                    <p className="text-xs text-warm-gray mt-1">Campanhas</p>
                    {stats && (
                      <p className="text-xs text-success-ink mt-0.5">{stats.activeCampaignCount} {stats.activeCampaignCount === 1 ? 'ativa' : 'ativas'}</p>
                    )}
                  </div>

                  <div className="glass-panel p-5 flex flex-col items-center text-center">
                    <CalendarDays className="w-7 h-7 text-info-ink mb-2" />
                    <p className="text-3xl font-bold text-brand-ink">{stats?.sessionCount ?? '\u2014'}</p>
                    <p className="text-xs text-warm-gray mt-1">Sessões</p>
                    {stats && (
                      <p className="text-xs text-success-ink mt-0.5">{stats.activeSessionCount} ao vivo</p>
                    )}
                  </div>

                  <div className="glass-panel p-5 flex flex-col items-center text-center">
                    <BookUser className="w-7 h-7 text-info-ink mb-2" />
                    <p className="text-3xl font-bold text-brand-ink">{stats?.characterCount ?? '\u2014'}</p>
                    <p className="text-xs text-warm-gray mt-1">Personagens</p>
                  </div>

                  <div className="glass-panel p-5 flex flex-col items-center text-center">
                    <Database className="w-7 h-7 text-token-friendly-ink mb-2" />
                    <p className="text-3xl font-bold text-brand-ink">{stats?.mapCount ?? '\u2014'}</p>
                    <p className="text-xs text-warm-gray mt-1">Mapas</p>
                  </div>

                  <div className="glass-panel p-5 flex flex-col items-center text-center">
                    <Database className="w-7 h-7 text-spirit-ink mb-2" />
                    <p className="text-2xl font-bold text-brand-ink break-all">
                      {stats ? formatFileSize(stats.totalStorageBytes, ADMIN_SIZES) : '\u2014'}
                    </p>
                    <p className="text-xs text-warm-gray mt-1">Armazenamento</p>
                    {stats?.uploadsDisk && (
                      <p className={`text-xs mt-0.5 ${stats.uploadsDisk.warning ? 'text-danger-ink' : 'text-success-ink'}`}>
                        {formatFileSize(stats.uploadsDisk.freeBytes, ADMIN_SIZES)} livres no disco
                      </p>
                    )}
                  </div>

                  <HealthCard health={health} failed={healthFailed} answers={healthAnswers} />
                </div>

                {/* Asset Breakdown Table */}
                {stats && stats.assetBreakdown.length > 0 && (
                  <section className="glass-panel overflow-hidden">
                    <div className="px-4 py-3 border-b border-warm-gray/20 flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-accent-ink" />
                      <h3 className="font-semibold text-brand-ink text-sm">Resumo de Recursos</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm min-w-[560px]">
                        <thead>
                          <tr className="border-b border-warm-gray/10 bg-moss-green/5">
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Tipo</th>
                            <th className="text-right px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Quantidade</th>
                            <th className="text-right px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Armazenamento</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stats.assetBreakdown.map(row => (
                            <tr key={row.type} className="border-b border-warm-gray/10 hover:bg-moss-green/5">
                              <td className="px-4 py-2 font-medium text-stone-gray">{row.type}</td>
                              <td className="px-4 py-2 text-right text-warm-gray">{row.count}</td>
                              <td className="px-4 py-2 text-right text-warm-gray">{formatFileSize(row.sizeBytes, ADMIN_SIZES)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-moss-green/5 font-medium">
                            <td className="px-4 py-2 text-stone-gray">Total</td>
                            <td className="px-4 py-2 text-right text-stone-gray">
                              {stats.assetBreakdown.reduce((s, r) => s + r.count, 0)}
                            </td>
                            <td className="px-4 py-2 text-right text-stone-gray">
                              {formatFileSize(stats.totalStorageBytes, ADMIN_SIZES)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== USERS TAB ===== */}
        {activeTab === 'users' && (
          <div role="tabpanel" id="tabpanel-users" aria-labelledby="tab-users">
            {/* On a phone the buttons wrap below the heading, and onto a
                second row if they must, so the page is never wider than the
                screen. */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <h2 className="text-xl font-semibold text-brand-ink">Gerenciamento de Usuários</h2>
              <div className="flex flex-wrap items-center gap-2">
                {/* Only offered when email can actually be delivered — the
                    invitation link is the sole way into an invited account */}
                {serverConfig?.smtp.configured && (
                  <Button
                    onClick={() => { setCreateUserMode('invite'); setCreateUserOpen(true); }}
                    className="flex items-center gap-2 text-sm py-1.5 px-3"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Convidar Usuário
                  </Button>
                )}
                <Button
                  onClick={() => { setCreateUserMode('create'); setCreateUserOpen(true); }}
                  variant={serverConfig?.smtp.configured ? 'secondary' : 'primary'}
                  className="flex items-center gap-2 text-sm py-1.5 px-3"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Criar Usuário
                </Button>
                <Button
                  onClick={loadUsers}
                  disabled={usersLoading}
                  variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                  Atualizar
                </Button>
              </div>
            </div>

            {usersError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 mb-4 text-sm">
                {usersError}
              </div>
            )}

            {/* Search */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-gray" />
              <input
                type="text"
                placeholder="Buscar por nome ou e-mail..."
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="input-cozy pl-9 w-full max-w-sm"
              />
            </div>

            {usersLoading && users.length === 0 ? (
              <div className="glass-panel overflow-hidden">
                <TableSkeleton rows={8} columns={6} />
              </div>
            ) : (
              <div className="glass-panel overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="border-b border-warm-gray/20 bg-moss-green/5">
                        <th className="text-left px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Usuário</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">E-mail</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Papel</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">MFA</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Cadastro</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Último Acesso</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-10 text-warm-gray">
                            {userSearch ? 'Nenhum usuário corresponde à busca.' : 'Nenhum usuário encontrado.'}
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map(u => {
                          const isSelf = u.id === user?.id;
                          const isRoleChanging = roleChangingId === u.id;
                          const isDeleteExpanded = deletingUser?.id === u.id;
                          const isResetExpanded = resetTarget?.id === u.id;
                          const isMfaConfirm = resetMfaConfirmId === u.id;
                          const isPending = u.isApproved === false;
                          const isApproving = approvingUserId === u.id;

                          return (
                            <React.Fragment key={u.id}>
                              <tr className="border-b border-warm-gray/10 hover:bg-moss-green/5 transition-colors">
                                {/* User */}
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-full bg-moss-green/15 flex items-center justify-center text-brand-ink font-medium text-xs shrink-0">
                                      {u.displayName.charAt(0).toUpperCase()}
                                    </div>
                                    <span className="font-medium text-stone-gray">{u.displayName}</span>
                                    {isSelf && (
                                      <span className="text-xs text-warm-gray">(você)</span>
                                    )}
                                    {isPending && (
                                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-warning/10 text-warning-ink font-medium">Pendente</span>
                                    )}
                                    {u.signInLockedUntil && (
                                      <span
                                        className="text-xs px-1.5 py-0.5 rounded-full bg-danger/10 text-danger-ink font-medium whitespace-nowrap"
                                        title="Muitas senhas ou códigos de acesso incorretos. A conta não pode entrar até esse horário ou até o bloqueio ser removido."
                                      >
                                        Bloqueado até {formatLockTime(u.signInLockedUntil)}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                {/* Email */}
                                <td className="px-4 py-3 text-warm-gray">{u.email}</td>
                                {/* Role */}
                                <td className="px-4 py-3">
                                  {/* On a touch screen the badges are 44 pixels tall and keep one line: the table scrolls sideways. */}
                                  <div className="flex items-center gap-2 flex-wrap pointer-coarse:flex-nowrap pointer-coarse:whitespace-nowrap">
                                    <button
                                      onClick={() => !isSelf && !isRoleChanging && setRoleChangeTarget(u)}
                                      disabled={isSelf || isRoleChanging}
                                      aria-label={`Alterar papel de ${u.displayName} (atualmente ${u.platformRole === PlatformRole.ADMIN ? 'Administrador' : 'Usuário'})`}
                                      title={isSelf ? 'Não é possível alterar seu próprio papel' : 'Alterar papel (solicita confirmação)'}
                                      className={`touch-target inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                                        u.platformRole === PlatformRole.ADMIN
                                          ? 'bg-moss-green/15 text-brand-ink hover:bg-moss-green/30'
                                          : 'bg-warm-gray/20 text-warm-gray hover:bg-warm-gray/30'
                                      } ${isSelf ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
                                    >
                                      {isRoleChanging && <Loader2 className="w-3 h-3 animate-spin" />}
                                      {u.platformRole === PlatformRole.ADMIN ? 'Administrador' : 'Usuário'}
                                    </button>
                                    {/* Global Assets toggle — only for non-admin users */}
                                    {u.platformRole !== PlatformRole.ADMIN && (
                                      <button
                                        onClick={() => !isSelf && togglingGlobalAssets !== u.id && handleToggleGlobalAssets(u)}
                                        disabled={isSelf || togglingGlobalAssets === u.id}
                                        title="Pode enviar e excluir recursos globais"
                                        aria-label={`Recursos Globais, ${u.displayName}`}
                                        aria-pressed={!!u.globalAssetManager}
                                        className={`touch-target inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                                          u.globalAssetManager
                                            ? 'bg-warm-amber/15 text-accent-ink hover:bg-warm-amber/30'
                                            : 'bg-warm-gray/10 text-warm-gray/60 hover:bg-warm-gray/20'
                                        } ${isSelf ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
                                      >
                                        {togglingGlobalAssets === u.id
                                          ? <Loader2 className="w-3 h-3 animate-spin" />
                                          : <Globe className="w-3 h-3" />
                                        }
                                        Recursos Globais
                                      </button>
                                    )}
                                    {/* Template editor toggle — only for non-admin users */}
                                    {u.platformRole !== PlatformRole.ADMIN && (
                                      <button
                                        onClick={() => !isSelf && togglingTemplateEditor !== u.id && handleToggleTemplateEditor(u)}
                                        disabled={isSelf || togglingTemplateEditor === u.id}
                                        title="Pode editar e excluir o modelo de personagem de qualquer usuário"
                                        aria-label={`Modelos, ${u.displayName}`}
                                        aria-pressed={!!u.templateEditor}
                                        className={`touch-target inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                                          u.templateEditor
                                            ? 'bg-spirit-purple/15 text-spirit-ink hover:bg-spirit-purple/30'
                                            : 'bg-warm-gray/10 text-warm-gray/60 hover:bg-warm-gray/20'
                                        } ${isSelf ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
                                      >
                                        {togglingTemplateEditor === u.id
                                          ? <Loader2 className="w-3 h-3 animate-spin" />
                                          : <FileText className="w-3 h-3" />
                                        }
                                        Modelos
                                      </button>
                                    )}
                                    {/* API key toggle — admins hold keys regardless; shown while keys are on */}
                                    {u.platformRole !== PlatformRole.ADMIN && settings?.apiKeysEnabled !== false && (
                                      <button
                                        onClick={() => !isSelf && togglingApiKeys !== u.id && handleToggleApiKeys(u)}
                                        disabled={isSelf || togglingApiKeys === u.id}
                                        title="Pode criar chaves de API para scripts e outras ferramentas"
                                        aria-label={`Chaves de API, ${u.displayName}`}
                                        aria-pressed={!!u.apiKeysEnabled}
                                        className={`touch-target inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                                          u.apiKeysEnabled
                                            ? 'bg-moss-green/15 text-brand-ink hover:bg-moss-green/30'
                                            : 'bg-warm-gray/10 text-warm-gray/60 hover:bg-warm-gray/20'
                                        } ${isSelf ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
                                      >
                                        {togglingApiKeys === u.id
                                          ? <Loader2 className="w-3 h-3 animate-spin" />
                                          : <KeyRound className="w-3 h-3" />
                                        }
                                        Chaves de API
                                      </button>
                                    )}
                                  </div>
                                </td>
                                {/* MFA */}
                                <td className="px-4 py-3">
                                  <span className={`text-xs font-medium ${u.mfaEnabled ? 'text-success-ink' : 'text-warm-gray'}`}>
                                    {u.mfaEnabled ? 'Ativo' : 'Desativado'}
                                  </span>
                                </td>
                                {/* Joined */}
                                <td className="px-4 py-3 text-warm-gray text-xs">{formatDate(u.createdAt)}</td>
                                {/* Last Login */}
                                <td className="px-4 py-3 text-warm-gray text-xs">
                                  {u.lastLoginAt ? (
                                    formatDate(u.lastLoginAt)
                                  ) : (
                                    <span className="inline-flex items-center rounded-full bg-warm-amber/15 text-accent-ink px-2 py-0.5 text-[10px] font-medium">
                                      Nunca entrou
                                    </span>
                                  )}
                                </td>
                                {/* Actions */}
                                <td className="px-4 py-3">
                                  <div className="flex items-center justify-end gap-1.5">
                                    {/* Resend invite: before a first sign-in, for an account with a password to set */}
                                    {!u.lastLoginAt && u.hasPassword !== false && serverConfig?.smtp.configured && (
                                      <button
                                        onClick={() => handleResendInvite(u.id)}
                                        disabled={resendingInviteId === u.id}
                                        title="Enviar um novo link de convite por e-mail (invalida o anterior)"
                                        className="touch-target text-xs py-1 px-2 flex items-center justify-center gap-1 rounded-sm border border-moss-green/30 text-brand-ink hover:bg-moss-green/5 transition-colors disabled:opacity-50"
                                      >
                                        {resendingInviteId === u.id
                                          ? <Loader2 className="w-3 h-3 animate-spin" />
                                          : <Mail className="w-3 h-3" />}
                                        Convite
                                      </button>
                                    )}
                                    {/* Clear lock: only while the account's sign-in is locked */}
                                    {u.signInLockedUntil && (
                                      <button
                                        onClick={() => setLockToClear(u)}
                                        title="Permitir que esta conta entre novamente agora (solicita confirmação)"
                                        className="touch-target text-xs py-1 px-2 flex items-center justify-center gap-1 rounded-sm border border-danger/30 text-danger-ink hover:bg-danger/10 transition-colors whitespace-nowrap"
                                      >
                                        <LockOpen className="w-3 h-3" />
                                        Desbloquear
                                      </button>
                                    )}
                                    {/* Approve — only when pending */}
                                    {isPending && (
                                      <button
                                        onClick={() => handleApproveUser(u.id)}
                                        disabled={isApproving}
                                        title="Aprovar esta conta"
                                        className="touch-target text-xs py-1 px-2 flex items-center justify-center gap-1 rounded-sm border border-success/30 text-success-ink hover:bg-success/10 transition-colors disabled:opacity-50"
                                      >
                                        {isApproving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                        Aprovar
                                      </button>
                                    )}
                                    {/* Reset MFA — only when MFA enabled */}
                                    {u.mfaEnabled && (
                                      <button
                                        onClick={() => {
                                          if (isMfaConfirm) {
                                            setResetMfaConfirmId(null);
                                            setResetMfaError('');
                                          } else {
                                            closeResetModal();
                                            closeDeleteModal();
                                            setResetMfaConfirmId(u.id);
                                            setResetMfaError('');
                                          }
                                        }}
                                        disabled={isSelf}
                                        title={isSelf ? 'Não é possível redefinir seu próprio MFA aqui' : 'Redefinir MFA'}
                                        className={`touch-target text-xs py-1 px-2 flex items-center justify-center gap-1 rounded border transition-colors ${
                                          isSelf
                                            ? 'opacity-40 cursor-not-allowed border-warm-gray/20 text-warm-gray'
                                            : 'border-warning/30 text-warning-ink hover:bg-warning/10'
                                        }`}
                                      >
                                        <Shield className="w-3 h-3" />
                                        MFA
                                      </button>
                                    )}
                                    {/* Reset Password */}
                                    <Button
                                      onClick={() => {
                                      if (isResetExpanded) {
                                      closeResetModal();
                                      } else {
                                      closeDeleteModal();
                                      setResetMfaConfirmId(null);
                                      setResetTarget(u);
                                      setTempPassword('');
                                      setResetError('');
                                      }
                                      }}
                                      disabled={isSelf}
                                      title={isSelf ? 'Não é possível redefinir sua própria senha aqui' : 'Redefinir senha'}
                                      variant="secondary" className={`touch-target text-xs py-1 px-2 flex items-center justify-center gap-1 ${isSelf ? 'opacity-40 cursor-not-allowed' : ''}`}
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      Senha
                                    </Button>
                                    {/* Delete */}
                                    <button
                                      onClick={() => {
                                        if (isDeleteExpanded) {
                                          closeDeleteModal();
                                        } else {
                                          openDeleteModal(u);
                                        }
                                      }}
                                      disabled={isSelf || loadingDeleteWarning === u.id}
                                      title={isSelf ? 'Não é possível excluir sua própria conta' : 'Excluir usuário'}
                                      className={`touch-target text-xs py-1 px-2 flex items-center justify-center gap-1 rounded border transition-colors ${
                                        isSelf
                                          ? 'opacity-40 cursor-not-allowed border-warm-gray/20 text-warm-gray'
                                          : 'border-danger/30 text-danger-ink hover:bg-danger/10'
                                      }`}
                                    >
                                      {loadingDeleteWarning === u.id
                                        ? <Loader2 className="w-3 h-3 animate-spin" />
                                        : <Trash2 className="w-3 h-3" />
                                      }
                                    </button>
                                  </div>
                                </td>
                              </tr>

                              {/* MFA Reset Inline Confirm */}
                              {isMfaConfirm && (
                                <tr className="bg-warning/10 border-b border-warm-gray/10">
                                  <td colSpan={7} className="px-6 py-4">
                                    <div className="max-w-md">
                                      <p className="text-sm font-medium text-warning-ink mb-1">
                                        Redefinir MFA de <strong>{u.displayName}</strong>?
                                      </p>
                                      <p className="text-xs text-warning-ink mb-3">
                                        Isso remove o cadastro do aplicativo autenticador. O usuário entrará apenas com a senha até configurar novamente; administradores precisam reconfigurar em até 7 dias.
                                      </p>
                                      {resetMfaError && (
                                        <p className="text-xs text-danger-ink mb-2">{resetMfaError}</p>
                                      )}
                                      <div className="flex items-center gap-2">
                                        <button
                                          onClick={() => handleResetMfa(u.id)}
                                          disabled={isResettingMfa}
                                          className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium bg-warning/15 border border-warning/30 text-warning-ink hover:bg-warning/25 disabled:opacity-50 transition-colors"
                                        >
                                          {isResettingMfa && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                          Confirmar redefinição
                                        </button>
                                        <Button
                                          onClick={() => { setResetMfaConfirmId(null); setResetMfaError(''); }}
                                          variant="secondary" className="text-sm py-1.5 px-4"
                                        >
                                          Cancelar
                                        </Button>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}

                              {/* Resend invite result */}
                              {resendInviteResult?.id === u.id && (
                                <tr className="bg-moss-green/5 border-b border-warm-gray/10">
                                  <td colSpan={7} className="px-6 py-2">
                                    <p className="text-xs text-stone-gray">{resendInviteResult.message}</p>
                                  </td>
                                </tr>
                              )}
                              {/* Reset Password Inline Panel */}
                              {isResetExpanded && (
                                <tr className="bg-info/10 border-b border-warm-gray/10">
                                  <td colSpan={7} className="px-6 py-4">
                                    <div className="max-w-md">
                                      <p className="text-sm font-medium text-stone-gray mb-3">
                                        Redefinir senha de <strong>{u.displayName}</strong>
                                      </p>
                                      {tempPassword ? (
                                        <div>
                                          <p className="text-xs text-warm-gray mb-2">
                                            Senha temporária gerada. Compartilhe com segurança — o usuário deverá trocá-la no próximo login.
                                          </p>
                                          <div className="flex items-center gap-2">
                                            <code className="flex-1 bg-paper border border-warm-gray/30 rounded-sm px-3 py-2 text-sm font-mono text-ink-secondary select-all">
                                              {tempPassword}
                                            </code>
                                            <Button
                                              onClick={() => handleCopyToClipboard(tempPassword, setCopied)}
                                              variant="secondary" className="flex items-center gap-1 text-xs py-2 px-3"
                                            >
                                              {copied ? <Check className="w-3.5 h-3.5 text-success-ink" /> : <Copy className="w-3.5 h-3.5" />}
                                              {copied ? 'Copiada' : 'Copiar'}
                                            </Button>
                                          </div>
                                          <button
                                            onClick={closeResetModal}
                                            className="mt-3 text-xs text-warm-gray hover:text-stone-gray"
                                          >
                                            Fechar
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="space-y-3">
                                          {/* Option 1: Generate temporary password */}
                                          <div>
                                            <p className="text-xs text-warm-gray mb-1.5">Gere uma senha temporária para compartilhar diretamente com o usuário:</p>
                                            {resetError && (
                                              <p className="text-xs text-danger-ink mb-1.5">{resetError}</p>
                                            )}
                                            <Button
                                              onClick={handleResetPassword}
                                              disabled={isResetting || isSendingResetLink}
                                              className="flex items-center gap-2 text-sm py-1.5 px-4"
                                            >
                                              {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                              Gerar Senha Temporária
                                            </Button>
                                          </div>

                                          {/* Option 2: Send reset link via email */}
                                          <div>
                                            <p className="text-xs text-warm-gray mb-1.5">Ou envie um link de redefinição de senha para o e-mail dele:</p>
                                            {resetLinkSent ? (
                                              <p className="text-xs text-success-ink flex items-center gap-1">
                                                <Check className="w-3.5 h-3.5" /> Link de redefinição enviado para {resetTarget?.email}
                                              </p>
                                            ) : (
                                              <>
                                                {resetLinkError && (
                                                  <p className="text-xs text-danger-ink mb-1.5">{resetLinkError}</p>
                                                )}
                                                <Button
                                                  onClick={handleSendPasswordResetLink}
                                                  disabled={isSendingResetLink || isResetting}
                                                  variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-4"
                                                >
                                                  {isSendingResetLink ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                                                  Enviar Link de Redefinição
                                                </Button>
                                              </>
                                            )}
                                          </div>

                                          <button
                                            onClick={closeResetModal}
                                            className="text-xs text-warm-gray hover:text-stone-gray"
                                          >
                                            Cancelar
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}

                              {/* Delete Inline Panel */}
                              {isDeleteExpanded && (
                                <tr className="bg-danger/10 border-b border-warm-gray/10">
                                  <td colSpan={7} className="px-6 py-4">
                                    <div className="max-w-md">
                                      <p className="text-sm font-medium text-danger-ink mb-1">
                                        Excluir <strong>{u.displayName}</strong>?
                                      </p>
                                      <p className="text-xs text-warm-gray mb-3">
                                        Esta ação é permanente. Digite o endereço de e-mail para confirmar.
                                      </p>
                                      {deletingUserAssetCount > 0 && (
                                        <div className="flex items-start gap-2 mb-3 p-2.5 bg-warning/10 border border-warning/30 rounded-lg text-xs text-warning-ink">
                                          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-warning-ink" />
                                          <span>
                                            Este usuário possui <strong>{deletingUserAssetCount}</strong> {deletingUserAssetCount === 1 ? 'arquivo pessoal' : 'arquivos pessoais'}. O avatar e os arquivos que não estão em uso nem compartilhados em campanhas serão excluídos com a conta.
                                            Os demais permanecerão sem dono, e arquivos usados em campanhas só poderão ser vistos por administradores.
                                            Para mantê-los utilizáveis, mova-os para Global ou para a campanha na <button onClick={() => { closeDeleteModal(); setActiveTab('assets'); }} className="underline hover:no-underline">aba Recursos</button> primeiro.
                                          </span>
                                        </div>
                                      )}
                                      {deleteError && (
                                        <p className="text-xs text-danger-ink mb-2">{deleteError}</p>
                                      )}
                                      {deleteBlockers.length > 0 && (
                                        <DeletionBlockers campaigns={deleteBlockers} onCleared={clearDeleteBlocker} onError={setDeleteError} />
                                      )}
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="email"
                                          placeholder={u.email}
                                          value={deleteEmail}
                                          onChange={e => setDeleteEmail(e.target.value)}
                                          className="input-cozy text-sm flex-1"
                                        />
                                        <button
                                          onClick={handleDeleteUser}
                                          disabled={deleteEmail !== u.email || isDeleting}
                                          className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium bg-danger-fill text-white hover:bg-danger-fill disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                          {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                          Excluir
                                        </button>
                                        <Button
                                          onClick={closeDeleteModal}
                                          variant="secondary" className="text-sm py-2 px-4"
                                        >
                                          Cancelar
                                        </Button>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {users.length > 0 && (
                  <div className="px-4 py-2 border-t border-warm-gray/10 text-xs text-warm-gray">
                    {filteredUsers.length} de {users.length} {users.length === 1 ? 'usuário' : 'usuários'}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== ASSETS TAB ===== */}
        {activeTab === 'assets' && (
          <div role="tabpanel" id="tabpanel-assets" aria-labelledby="tab-assets">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-brand-ink">Gerenciamento de Recursos</h2>
              <Button
                onClick={() => loadAdminAssets(adminAssetsPage, adminAssetsScope, adminAssetsType, debouncedAdminAssetsSearch, adminAssetsOwner)}
                disabled={adminAssetsLoading}
                variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${adminAssetsLoading ? 'animate-spin' : ''}`} />
                Atualizar
              </Button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
              {/* Search */}
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-gray" />
                <input
                  type="text"
                  placeholder="Buscar por nome…"
                  value={adminAssetsSearch}
                  onChange={e => setAdminAssetsSearch(e.target.value)}
                  className="input-cozy pl-9 w-full"
                />
                {adminAssetsSearch && (
                  <button
                    onClick={() => setAdminAssetsSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-warm-gray hover:text-stone-gray"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Scope filter */}
              <select
                value={adminAssetsScope}
                onChange={e => setAdminAssetsScope(e.target.value)}
                className="input-cozy text-sm"
              >
                <option value="">Todos os escopos</option>
                <option value="GLOBAL">Global</option>
                <option value="USER">Pessoal</option>
                <option value="CAMPAIGN">Campanha</option>
              </select>

              {/* Type filter */}
              <select
                value={adminAssetsType}
                onChange={e => setAdminAssetsType(e.target.value)}
                className="input-cozy text-sm"
                aria-label="Tipo"
              >
                <option value="">Todos os tipos</option>
                <option value="MAP">Mapa</option>
                <option value="TOKEN">Token</option>
                <option value="AUDIO">Áudio</option>
                <option value="AVATAR">Avatar</option>
                <option value="DOCUMENT">Documento</option>
              </select>

              {/* Uploader filter: an asset whose uploader was deleted, in no
                  campaign, is readable by admins alone */}
              <select
                value={adminAssetsOwner}
                onChange={e => setAdminAssetsOwner(e.target.value)}
                className="input-cozy text-sm"
                aria-label="Enviado por"
              >
                <option value="">Qualquer remetente</option>
                <option value="none">Sem remetente (conta excluída)</option>
              </select>
            </div>

            {adminAssetsError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 mb-4 text-sm">
                {adminAssetsError}
              </div>
            )}

            <div className="glass-panel overflow-hidden">
              {adminAssetsLoading && adminAssets.length === 0 ? (
                <TableSkeleton rows={8} columns={7} />
              ) : adminAssets.length === 0 ? (
                <div className="text-center py-12 text-warm-gray">
                  <Layers className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Nenhum recurso encontrado.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="border-b border-warm-gray/20 bg-moss-green/5">
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide w-14">Prévia</th>
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Nome</th>
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Tipo</th>
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Escopo</th>
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Enviado por</th>
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Campanha</th>
                        <th className="text-left px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Tamanho</th>
                        <th className="text-right px-3 py-3 text-xs font-semibold text-warm-gray uppercase tracking-wide">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminAssets.map(asset => {
                        const isScopePickerOpen = assetScopePicker?.assetId === asset.id;
                        const isChangingScope = assetScopeChanging === asset.id;
                        const isDeleting = assetDeleting === asset.id;

                        // Thumb URL
                        const thumbUrl = asset.type === AssetType.AVATAR
                          ? (asset.uploadedById ? api.getAssetUrl(asset.uploadedById, 'avatars') : '')
                          : asset.type === AssetType.MAP
                            ? api.getAssetUrl(asset.id, 'maps')
                            : asset.type === AssetType.TOKEN
                              ? api.getAssetUrl(asset.id, 'tokens')
                              : null;

                        return (
                          <React.Fragment key={asset.id}>
                            <tr className={`border-b border-warm-gray/10 hover:bg-moss-green/5 transition-colors ${isDeleting ? 'opacity-50' : ''}`}>
                              {/* Thumb */}
                              <td className="px-3 py-2">
                                <div className="w-10 h-10 rounded-sm bg-moss-green/10 overflow-hidden flex items-center justify-center shrink-0">
                                  {thumbUrl ? (
                                    <img src={thumbUrl} alt="" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                                  ) : asset.type === AssetType.AUDIO ? (
                                    <FileAudio className="w-5 h-5 text-spirit-ink" />
                                  ) : asset.type === AssetType.DOCUMENT ? (
                                    <FileText className="w-5 h-5 text-stone-gray/60" />
                                  ) : (
                                    <ImageIcon className="w-5 h-5 text-stone-gray/40" />
                                  )}
                                </div>
                              </td>
                              {/* Name */}
                              <td className="px-3 py-2 max-w-[180px]">
                                <p className="font-medium text-stone-gray truncate" title={asset.description ?? asset.name}>
                                  {asset.name}
                                </p>
                                {asset.description && (
                                  <p className="text-xs text-warm-gray truncate">{asset.description}</p>
                                )}
                              </td>
                              {/* Type */}
                              <td className="px-3 py-2">
                                <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full bg-parchment border border-moss-green/20 text-stone-gray">
                                  {asset.type === AssetType.MAP && <MapPin className="w-3 h-3 text-accent-ink" />}
                                  {asset.type === AssetType.TOKEN && <UserIcon className="w-3 h-3 text-brand-ink" />}
                                  {asset.type === AssetType.AUDIO && <FileAudio className="w-3 h-3 text-spirit-ink" />}
                                  {asset.type === AssetType.AVATAR && <UserIcon className="w-3 h-3 text-accent-ink" />}
                                  {asset.type === AssetType.DOCUMENT && <FileText className="w-3 h-3 text-stone-gray" />}
                                  {asset.type}
                                </span>
                              </td>
                              {/* Scope */}
                              <td className="px-3 py-2">
                                <span className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full font-medium ${
                                  asset.scope === AssetScope.GLOBAL
                                    ? 'bg-spirit/10 text-spirit-ink'
                                    : asset.scope === AssetScope.USER
                                      ? 'bg-moss-green/15 text-brand-ink'
                                      : 'bg-warm-amber/15 text-accent-ink'
                                }`}>
                                  {asset.scope === AssetScope.GLOBAL && <Globe className="w-3 h-3" />}
                                  {asset.scope === AssetScope.USER && <UserIcon className="w-3 h-3" />}
                                  {asset.scope === AssetScope.CAMPAIGN && <Users className="w-3 h-3" />}
                                  {assetScopeLabel(asset.scope)}
                                </span>
                              </td>
                              {/* Uploader */}
                              <td className="px-3 py-2 text-warm-gray text-xs">
                                {asset.uploadedBy?.displayName ?? 'Ninguém'}
                              </td>
                              {/* Campaign */}
                              <td className="px-3 py-2 text-warm-gray text-xs">
                                {asset.campaign?.name ?? '—'}
                              </td>
                              {/* Size */}
                              <td className="px-3 py-2 text-warm-gray text-xs whitespace-nowrap">
                                {formatFileSize(asset.fileSize, ADMIN_SIZES)}
                              </td>
                              {/* Actions */}
                              <td className="px-3 py-2">
                                <div className="flex items-center justify-end gap-1.5">
                                  {/* Scope change dropdown */}
                                  <div className="relative">
                                    <select
                                      value={asset.scope}
                                      disabled={isChangingScope || isDeleting}
                                      onChange={e => {
                                        const newScope = e.target.value;
                                        if (newScope === AssetScope.CAMPAIGN) {
                                          setAssetScopePicker({ assetId: asset.id, campaignId: '' });
                                        } else if (newScope !== asset.scope) {
                                          handleAdminAssetScopeChange(asset, newScope);
                                        }
                                      }}
                                      className="text-xs py-1 px-2 pr-6 rounded-sm border border-moss-green/30 text-stone-gray bg-paper-white hover:border-moss-green/60 cursor-pointer disabled:opacity-50 appearance-none"
                                      title="Alterar escopo"
                                    >
                                      <option value={AssetScope.GLOBAL}>Global</option>
                                      <option value={AssetScope.USER}>Pessoal</option>
                                      <option value={AssetScope.CAMPAIGN}>Campanha…</option>
                                    </select>
                                    {isChangingScope && (
                                      <Loader2 className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 animate-spin text-brand-ink pointer-events-none" />
                                    )}
                                    {!isChangingScope && (
                                      <ArrowRightLeft className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-warm-gray/60 pointer-events-none" />
                                    )}
                                  </div>
                                  {/* Delete */}
                                  <button
                                    onClick={() => setAssetToDelete(asset)}
                                    disabled={isDeleting || isChangingScope}
                                    className="text-xs py-1 px-2 flex items-center gap-1 rounded-sm border border-danger/30 text-danger-ink hover:bg-danger/10 transition-colors disabled:opacity-50"
                                    title="Excluir recurso"
                                    aria-label={`Excluir recurso ${asset.name}`}
                                  >
                                    {isDeleting
                                      ? <Loader2 className="w-3 h-3 animate-spin" />
                                      : <Trash2 className="w-3 h-3" />
                                    }
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* Campaign picker row */}
                            {isScopePickerOpen && (
                              <tr className="bg-warm-amber/5 border-b border-warm-gray/10">
                                <td colSpan={8} className="px-6 py-3">
                                  <div className="flex items-center gap-3 max-w-lg">
                                    <Users className="w-4 h-4 text-accent-ink shrink-0" />
                                    <p className="text-xs text-stone-gray font-medium whitespace-nowrap">Mover para campanha:</p>
                                    <select
                                      value={assetScopePicker?.campaignId ?? ''}
                                      onChange={e => setAssetScopePicker(p => p ? { ...p, campaignId: e.target.value } : null)}
                                      className="input-cozy text-xs flex-1"
                                      autoFocus
                                    >
                                      <option value="">- selecione a campanha -</option>
                                      {adminCampaigns.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                      ))}
                                    </select>
                                    <Button
                                      onClick={() => {
                                      if (assetScopePicker?.campaignId) {
                                      handleAdminAssetScopeChange(asset, AssetScope.CAMPAIGN, assetScopePicker.campaignId);
                                      }
                                      }}
                                      disabled={!assetScopePicker?.campaignId || isChangingScope}
                                      className="text-xs py-1 px-3 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      {isChangingScope && <Loader2 className="w-3 h-3 animate-spin" />}
                                      Mover
                                    </Button>
                                    <Button
                                      onClick={() => setAssetScopePicker(null)}
                                      variant="secondary" className="text-xs py-1 px-3"
                                    >
                                      Cancelar
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Footer: count + pagination */}
              {adminAssetsTotal > 0 && (
                <div className="px-4 py-3 border-t border-warm-gray/10 flex items-center justify-between text-xs text-warm-gray">
                  <span>
                    {adminAssetsTotal} {adminAssetsTotal === 1 ? 'recurso' : 'recursos'} no total
                    {(adminAssetsScope || adminAssetsType || adminAssetsSearch || adminAssetsOwner) ? ' (filtrado)' : ''}
                  </span>
                  {adminAssetsTotalPages > 1 && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAdminAssetsPage(p => Math.max(1, p - 1))}
                        disabled={adminAssetsPage <= 1 || adminAssetsLoading}
                        className="p-1 rounded-sm hover:bg-moss-green/10 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span>Página {adminAssetsPage} de {adminAssetsTotalPages}</span>
                      <button
                        onClick={() => setAdminAssetsPage(p => Math.min(adminAssetsTotalPages, p + 1))}
                        disabled={adminAssetsPage >= adminAssetsTotalPages || adminAssetsLoading}
                        className="p-1 rounded-sm hover:bg-moss-green/10 disabled:opacity-40"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <OrphanedFilesPanel />
          </div>
        )}

        {/* ===== SETTINGS TAB ===== */}
        {activeTab === 'settings' && (
          <div role="tabpanel" id="tabpanel-settings" aria-labelledby="tab-settings" className="max-w-2xl space-y-6">
            <h2 className="text-xl font-semibold text-brand-ink">Configurações do Sistema</h2>

            {settingsLoading && !settings ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-brand-ink animate-spin" />
              </div>
            ) : !settings ? (
              <SettingsLoadFailed message={settingsLoadError} onRetry={loadSettings} />
            ) : (
              <section className="glass-panel p-6 space-y-6">
                {/* Instance Name */}
                <div>
                  <label htmlFor="admin-instance-name" className="block text-sm font-medium text-stone-gray mb-1">
                    Nome da Instância
                  </label>
                  <input
                    id="admin-instance-name"
                    type="text"
                    value={settingsForm.instanceName}
                    maxLength={100}
                    onChange={e => setSettingsForm(f => ({ ...f, instanceName: e.target.value }))}
                    className="input-cozy w-full"
                    placeholder="Arcanasheet"
                  />
                  <p className="text-xs text-warm-gray mt-1">
                    Exibido na aba do navegador e nos e-mails enviados pela instância.
                  </p>
                </div>

                <SettingSwitch
                  id="settings-allow-registration"
                  label="Permitir Cadastro Público"
                  description="Quando ativado, qualquer pessoa pode criar uma conta pela página de cadastro."
                  checked={settingsForm.allowRegistration}
                  onChange={allowRegistration => setSettingsForm(f => ({ ...f, allowRegistration }))}
                />

                <SettingSwitch
                  id="settings-require-approval"
                  label="Exigir Aprovação do Administrador"
                  description="Novas contas precisam ser aprovadas por um administrador antes de poderem entrar."
                  checked={settingsForm.requireAdminApproval}
                  onChange={requireAdminApproval => setSettingsForm(f => ({ ...f, requireAdminApproval }))}
                />

                <SettingSwitch
                  id="settings-allow-api-keys"
                  label="Permitir Chaves de API"
                  description="Administradores e usuários autorizados podem criar chaves para scripts e outras ferramentas. Quando desativado (padrão inicial), todas as chaves deixam de funcionar."
                  checked={settingsForm.apiKeysEnabled}
                  onChange={apiKeysEnabled => setSettingsForm(f => ({ ...f, apiKeysEnabled }))}
                />

                <div className="pt-2 border-t border-warm-gray/20 flex items-center gap-3">
                  {settingsError && (
                    <p className="text-sm text-danger-ink flex-1">{settingsError}</p>
                  )}
                  <Button
                    onClick={handleSaveSettings}
                    disabled={settingsSaving}
                    className="flex items-center gap-2 ml-auto"
                  >
                    {settingsSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Salvar Configurações
                  </Button>
                </div>

              </section>
            )}

            {settings && (
              <section className="glass-panel p-6">
                <SignInPanel />
              </section>
            )}

            {/* ---- Every account's API keys, shown while keys are off too, so a
                 leaked one can be revoked before they go on again ---- */}
            {settings && (
              <section className="glass-panel p-6">
                <ApiKeysPanel />
              </section>
            )}

            {/* ---- SMTP Configuration (read-only) ---- */}
            <section className="glass-panel p-6 space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-warm-gray/20">
                <Mail className="w-4 h-4 text-accent-ink" />
                <h3 className="font-semibold text-brand-ink text-sm">Configuração SMTP</h3>
                <span className="ml-auto text-xs text-warm-gray">Somente leitura — definido via variáveis de ambiente</span>
              </div>

              {configLoading ? (
                <div className="flex items-center gap-2 text-sm text-warm-gray">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Carregando...
                </div>
              ) : serverConfig ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                      serverConfig.smtp.configured
                        ? 'bg-success/10 text-success-ink'
                        : 'bg-warning/10 text-warning-ink'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${serverConfig.smtp.configured ? 'bg-success' : 'bg-warning'}`} />
                      {serverConfig.smtp.configured ? 'Configurado' : 'Não configurado'}
                    </span>
                    {serverConfig.smtp.configured && (
                      <span className="text-xs text-warm-gray">
                        {serverConfig.smtp.host}:{serverConfig.smtp.port}
                        {serverConfig.smtp.secure ? ' (TLS)' : ' (STARTTLS)'}
                        {serverConfig.smtp.user ? ` · ${serverConfig.smtp.user}` : ''}
                      </span>
                    )}
                  </div>

                  {serverConfig.smtp.configured && (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleSmtpTest}
                        disabled={smtpTesting}
                        className="flex items-center gap-2 text-sm py-1.5 px-3 rounded-lg border border-moss-green/30 text-brand-ink hover:bg-moss-green/10 transition-colors disabled:opacity-50"
                      >
                        {smtpTesting
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Mail className="w-3.5 h-3.5" />
                        }
                        Enviar E-mail de Teste
                      </button>
                      {smtpTestResult && (
                        <span className={`text-xs ${smtpTestResult.ok ? 'text-success-ink' : 'text-danger-ink'}`}>
                          {smtpTestResult.ok ? '✓' : '✗'} {smtpTestResult.message}
                        </span>
                      )}
                    </div>
                  )}

                  {!serverConfig.smtp.configured && (
                    <p className="text-xs text-warm-gray">
                      Defina <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">SMTP_HOST</code>,{' '}
                      <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">SMTP_USER</code> e{' '}
                      <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">SMTP_PASS</code>{' '}
                      no seu <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">.env</code> para habilitar o envio de e-mails.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-warm-gray">Não foi possível carregar a configuração SMTP.</p>
              )}
            </section>

            {/* ---- Upload Size Limits (read-only) ---- */}
            <section className="glass-panel p-6 space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-warm-gray/20">
                <FolderOpen className="w-4 h-4 text-accent-ink" />
                <h3 className="font-semibold text-brand-ink text-sm">Limites de Tamanho de Upload</h3>
                <span className="ml-auto text-xs text-warm-gray">Somente leitura — definido via variáveis de ambiente</span>
              </div>

              {configLoading ? (
                <div className="flex items-center gap-2 text-sm text-warm-gray">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Carregando...
                </div>
              ) : serverConfig ? (
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className="w-full text-sm min-w-[420px]">
                    <tbody>
                      {(Object.entries(serverConfig.uploadLimits) as [string, number][]).map(([type, bytes]) => (
                        <tr key={type} className="border-b border-warm-gray/10 last:border-0">
                          <td className="py-1.5 text-stone-gray font-medium w-24">{type}</td>
                          <td className="py-1.5 text-warm-gray">{formatFileSize(bytes, ADMIN_SIZES)}</td>
                          <td className="py-1.5 text-right text-xs text-warm-gray/60">
                            <code className="font-mono">MAX_{type}_SIZE_MB</code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-warm-gray/70 mt-3">
                    Seu proxy reverso deve aceitar requisições de pelo menos{' '}
                    <strong>{requiredProxyBodyMB(serverConfig.uploadLimits)} MB</strong>, ou envios maiores
                    falharão com HTTP 413 antes de chegar à API. No Nginx incluso, defina{' '}
                    <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">
                      NGINX_MAX_BODY_SIZE={requiredProxyBodyMB(serverConfig.uploadLimits)}M
                    </code>{' '}
                    no seu <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">.env</code> e
                    aplique com{' '}
                    <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">docker compose up -d</code>
                    ; <code className="font-mono bg-warm-gray/10 px-1 rounded-sm">docker compose restart</code>{' '}
                    mantém o valor antigo. Configurações com proxy Cloudflare (incluindo Tunnels) também limitam
                    requisições a 100 MB nos planos Free/Pro.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-warm-gray">Não foi possível carregar os limites de upload.</p>
              )}
            </section>

            {/* ---- Session Timeouts (read-only) ---- */}
            <section className="glass-panel p-6 space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-warm-gray/20">
                <Clock className="w-4 h-4 text-accent-ink" />
                <h3 className="font-semibold text-brand-ink text-sm">Tempos Limite de Sessão</h3>
                <span className="ml-auto text-xs text-warm-gray">Somente leitura — definido via variáveis de ambiente</span>
              </div>

              {configLoading ? (
                <div className="flex items-center gap-2 text-sm text-warm-gray">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Carregando...
                </div>
              ) : serverConfig ? (
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className="w-full text-sm min-w-[420px]">
                    <tbody>
                      <tr className="border-b border-warm-gray/10">
                        <td className="py-1.5 text-stone-gray font-medium">Duração da sessão</td>
                        <td className="py-1.5 text-warm-gray">
                          {formatDuration(serverConfig.sessionTimeoutMs, 'largest')}
                        </td>
                        <td className="py-1.5 text-right text-xs text-warm-gray/60">
                          <code className="font-mono">SESSION_MAX_AGE</code>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-stone-gray font-medium">Lembrar de mim</td>
                      <td className="py-1.5 text-warm-gray">
                        {formatDuration(serverConfig.rememberMeTimeoutMs, 'largest')}
                      </td>
                      <td className="py-1.5 text-right text-xs text-warm-gray/60">
                        <code className="font-mono">REMEMBER_ME_MAX_AGE</code>
                      </td>
                    </tr>
                  </tbody>
                </table>
                </div>
              ) : (
                <p className="text-xs text-warm-gray">Não foi possível carregar a configuração de sessão.</p>
              )}
            </section>
          </div>
        )}

        {/* ===== APPEARANCE TAB ===== */}
        {activeTab === 'appearance' && (
          <div role="tabpanel" id="tabpanel-appearance" aria-labelledby="tab-appearance" className="max-w-4xl bg-canvas rounded-cozy p-1 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-brand-ink">Tema Padrão e Identidade Visual</h2>
              <p className="text-sm text-ink-secondary mt-1">
                O tema padrão é exibido na página de login e aplicado a novos usuários.
                Cada usuário pode escolher seu próprio tema em seu <span className="font-medium">Perfil</span>.
                Logo, favicon e mascote continuam válidos para toda a instância.
              </p>
            </div>

            {settingsLoading && !settings ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-brand-ink animate-spin" />
              </div>
            ) : !settings ? (
              <SettingsLoadFailed message={settingsLoadError} onRetry={loadSettings} />
            ) : (
              <>
                <ThemePicker
                  themeId={appearanceForm.themeId}
                  fontId={appearanceForm.fontId}
                  customColors={appearanceForm.customColors}
                  onChange={(next) => {
                    setAppearanceForm(f => ({
                      ...f,
                      themeId: next.themeId,
                      fontId: next.fontId,
                      customColors: next.customColors,
                    }));
                  }}
                />
                {/* Save Appearance */}
                <div className="flex items-center gap-3">
                  {appearanceError && (
                    <p className="text-sm text-danger-ink flex-1">{appearanceError}</p>
                  )}
                  <Button
                    onClick={async () => {
                    setAppearanceSaving(true);
                    setAppearanceError('');
                    try {
                    const updateData: Record<string, unknown> = {
                    themeId: appearanceForm.themeId,
                    fontId: appearanceForm.fontId,
                    };
                    if (appearanceForm.themeId === 'custom') {
                    updateData.customThemeColors = appearanceForm.customColors;
                    }
                    await adminService.updateSettings(updateData);
                    await refreshAppearance();
                    showToast('Aparência salva!', 'success');
                    } catch (err: unknown) {
                    setAppearanceError(apiErrorMessage(err) || 'Falha ao salvar aparência');
                    } finally {
                    setAppearanceSaving(false);
                    }
                    }}
                    disabled={appearanceSaving}
                    className="flex items-center gap-2 ml-auto"
                  >
                    {appearanceSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Salvar Tema Padrão
                  </Button>
                  <Button
                    onClick={() => {
                    const defaultTheme = PRESET_THEMES[0];
                    setAppearanceForm(f => ({ ...f, themeId: 'cozy-default', fontId: 'default' }));
                    applyThemeColors(defaultTheme.colors);
                    applyFont(FONT_OPTIONS[0]);
                    }}
                    variant="secondary" className="text-sm"
                  >
                    Restaurar Padrão
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ===== GAME SYSTEMS TAB ===== */}
        {activeTab === 'gameSystems' && (
          <div role="tabpanel" id="tabpanel-gameSystems" aria-labelledby="tab-gameSystems">
            <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 text-brand-ink animate-spin" aria-label="Carregando" /></div>}>
              <GameSystemsTab onOpenBackups={() => openTabFromPanel('backups')} />
            </Suspense>
          </div>
        )}

        {/* ===== BACKUPS TAB ===== */}
        {activeTab === 'backups' && (
          <div role="tabpanel" id="tabpanel-backups" aria-labelledby="tab-backups" className="max-w-3xl space-y-6">
            {/* Wraps on a phone as Users' row does. */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-brand-ink">Backups da Instância</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={handleCreateBackup}
                  disabled={creatingBackup}
                  className="flex items-center gap-2 text-sm py-1.5 px-3"
                >
                  {creatingBackup
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <HardDrive className="w-3.5 h-3.5" />
                  }
                  Criar Backup
                </Button>
                <Button
                  onClick={loadBackups}
                  disabled={backupsLoading}
                  variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${backupsLoading ? 'animate-spin' : ''}`} />
                  Atualizar
                </Button>
              </div>
            </div>

            {backupCreateError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{backupCreateError}</span>
              </div>
            )}

            {backupsError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 text-sm">
                {backupsError}
              </div>
            )}

            <section className="glass-panel overflow-hidden">
              <div className="px-4 py-3 border-b border-warm-gray/20 flex items-center gap-2">
                <Database className="w-4 h-4 text-brand-ink" />
                <h3 className="font-semibold text-brand-ink text-sm">Backups Disponíveis</h3>
                {backups.length > 0 && (
                  <span className="ml-auto text-xs text-warm-gray">{backups.length} {backups.length === 1 ? 'backup' : 'backups'}</span>
                )}
              </div>

              {backupsLoading && backups.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-brand-ink animate-spin" />
                </div>
              ) : backups.length === 0 ? (
                <div className="text-center py-10 text-warm-gray">
                  <HardDrive className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Nenhum backup ainda.</p>
                  <p className="text-xs mt-1">Clique em <strong>Criar Backup</strong> para gerar seu primeiro backup.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="border-b border-warm-gray/10 bg-moss-green/5">
                        <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Arquivo</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Tamanho</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Criado</th>
                        <th className="text-right px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {backups.map(b => (
                        <tr key={b.filename} className="border-b border-warm-gray/10 hover:bg-moss-green/5">
                          <td className="px-4 py-2.5 font-mono text-xs text-stone-gray">{b.filename}</td>
                          <td className="px-4 py-2.5 text-warm-gray text-xs">{formatFileSize(b.sizeBytes, ADMIN_SIZES)}</td>
                          <td className="px-4 py-2.5 text-warm-gray text-xs">{formatRelativeTime(b.createdAt)}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <a
                                href={adminService.getBackupDownloadUrl(b.filename)}
                                download={b.filename}
                                className="text-xs py-1 px-2 flex items-center gap-1 rounded-sm border border-moss-green/30 text-brand-ink hover:bg-moss-green/10 transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                Baixar
                              </a>
                              <button
                                onClick={() => setBackupToDelete(b.filename)}
                                disabled={deletingBackupFile === b.filename}
                                className="text-xs py-1 px-2 flex items-center gap-1 rounded-sm border border-danger/30 text-danger-ink hover:bg-danger/10 transition-colors disabled:opacity-50"
                                title="Excluir backup"
                                aria-label={`Excluir backup ${b.filename}`}
                              >
                                {deletingBackupFile === b.filename
                                  ? <Loader2 className="w-3 h-3 animate-spin" />
                                  : <Trash2 className="w-3 h-3" />
                                }
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="glass-panel overflow-hidden border border-danger/40">
              <div className="px-4 py-3 border-b border-danger/30 flex items-center gap-2 bg-danger/10">
                <RotateCcw className="w-4 h-4 text-danger-ink" />
                <h3 className="font-semibold text-danger-ink text-sm">Restaurar de um Backup</h3>
              </div>
              <div className="p-5 space-y-4">
                {restoreResult ? (
                  <div className="bg-moss-green/10 border border-moss-green/30 rounded-lg p-4 text-center space-y-2">
                    <p className="text-sm font-semibold text-brand-ink">Restauração concluída!</p>
                    <p className="text-xs text-warm-gray">
                      O banco de dados e os arquivos foram restaurados. O banco de dados anterior foi salvo como{' '}
                      <span className="font-mono">{restoreResult.safetyBackup}</span> na lista de backups, caso este
                      não tenha sido o arquivo correto.
                    </p>
                    <p className="text-xs text-warm-gray">Sua sessão foi encerrada. Faça login novamente.</p>
                    <p className="text-xs text-warm-gray">{restoreResult.apiKeys}</p>
                    {/* A full page load: this session went with the old database. */}
                    <a
                      href="/auth/login"
                      className="inline-block text-xs py-1.5 px-4 rounded-lg bg-moss-green text-brand-text hover:bg-brand-hover transition-colors font-medium"
                    >
                      Ir para o Login
                    </a>
                  </div>
                ) : (
                  <>
                    <div className="bg-danger/10 border border-danger/60 rounded-lg p-3 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-danger-ink mt-0.5 shrink-0" />
                      <p className="text-xs text-danger-ink">
                        A restauração <strong>substitui o banco de dados atual</strong> pelo do backup e sobrescreve os
                        arquivos enviados pelos do backup. Um backup do banco de dados atual é salvo na lista antes,
                        permitindo reverter caso este não seja o arquivo correto.{' '}
                        <strong>Restaure apenas backups gerados por este painel ou pelo script de backup em uma instância confiável:</strong>{' '}
                        o banco de dados executa as instruções do arquivo com privilégios totais.
                      </p>
                    </div>

                    <div>
                      <input
                        ref={restoreInputRef}
                        type="file"
                        accept=".zip"
                        className="hidden"
                        onChange={(e) => {
                          setRestoreFile(e.target.files?.[0] ?? null);
                          setRestoreError('');
                        }}
                      />
                      <Button
                        onClick={() => restoreInputRef.current?.click()}
                        variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {restoreFile ? 'Trocar arquivo' : 'Selecionar arquivo de backup (.zip)'}
                      </Button>
                      {restoreFile && (
                        <p className="text-xs text-warm-gray mt-1.5 font-mono">
                          {restoreFile.name} ({formatFileSize(restoreFile.size, ADMIN_SIZES)})
                        </p>
                      )}
                    </div>

                    {restoreError && (
                      <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-3 text-xs flex items-start gap-2">
                        <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        {restoreError}
                      </div>
                    )}

                    {restoreFile && (
                      <button
                        onClick={handleRestoreBackup}
                        disabled={restoring}
                        className="flex items-center gap-2 text-sm py-1.5 px-4 rounded-lg bg-danger-fill text-white hover:bg-danger-fill disabled:opacity-50 transition-colors font-medium"
                      >
                        {restoring
                          ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Restaurando…</>
                          : <><RotateCcw className="w-3.5 h-3.5" /> Restaurar Instância</>
                        }
                      </button>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ===== ACTIVITY TAB ===== */}
        {activeTab === 'activity' && (
          <div role="tabpanel" id="tabpanel-activity" aria-labelledby="tab-activity">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-brand-ink">Atividade da Plataforma</h2>
              <Button
                onClick={loadActivity}
                disabled={activityLoading}
                variant="secondary" className="flex items-center gap-2 text-sm py-1.5 px-3"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${activityLoading ? 'animate-spin' : ''}`} />
                Atualizar
              </Button>
            </div>

            {activityError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 mb-6 text-sm">
                {activityError}
              </div>
            )}

            {activityLoading && !activity ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="glass-panel overflow-hidden">
                    <TableSkeleton rows={4} columns={4} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-8">

                {/* Currently Online */}
                <section className="glass-panel overflow-hidden">
                  <div className="px-4 py-3 border-b border-warm-gray/20 flex items-center gap-2">
                    <Wifi className="w-4 h-4 text-success-ink" />
                    <h3 className="font-semibold text-brand-ink text-sm">Online Agora</h3>
                    {activity?.onlineUsers && (
                      <span className="ml-auto text-xs font-medium text-success-ink">
                        {activity.onlineUsers.length} {activity.onlineUsers.length === 1 ? 'sessão ativa' : 'sessões ativas'}
                      </span>
                    )}
                  </div>
                  {!activity?.onlineUsers?.length ? (
                    <p className="text-sm text-warm-gray text-center py-6">Nenhuma sessão ativa no momento.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm min-w-[560px]">
                        <thead>
                          <tr className="border-b border-warm-gray/10 bg-moss-green/5">
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Usuário</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">E-mail</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Papel</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Último Acesso</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Sessão Expira</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activity.onlineUsers.map((u: AdminOnlineUser) => (
                            <tr key={u.id} className="border-b border-warm-gray/10 hover:bg-moss-green/5">
                              <td className="px-4 py-2">
                                <div className="flex items-center gap-2">
                                  <span className="inline-block w-2 h-2 rounded-full bg-success shrink-0" />
                                  <span className="font-medium text-stone-gray">{u.displayName}</span>
                                </div>
                              </td>
                              <td className="px-4 py-2 text-warm-gray">{u.email}</td>
                              <td className="px-4 py-2">
                                <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                                  u.platformRole === PlatformRole.ADMIN
                                    ? 'bg-moss-green/15 text-brand-ink'
                                    : 'bg-warm-gray/20 text-warm-gray'
                                }`}>
                                  {u.platformRole === PlatformRole.ADMIN ? 'Administrador' : 'Usuário'}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-warm-gray text-xs">{u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : '\u2014'}</td>
                              <td className="px-4 py-2 text-xs text-warm-gray">{formatExpiry(u.sessionExpiry)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Recent Admin Actions */}
                <section className="glass-panel overflow-hidden">
                  <div className="px-4 py-3 border-b border-warm-gray/20 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-accent-ink" />
                    <h3 className="font-semibold text-brand-ink text-sm">Ações Recentes de Administradores</h3>
                    <span className="text-xs text-warm-gray ml-auto">últimas 100</span>
                  </div>
                  {!activity?.recentLogs?.length ? (
                    <p className="text-sm text-warm-gray text-center py-6">Nenhuma ação de administrador registrada ainda.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm min-w-[560px]">
                        <thead>
                          <tr className="border-b border-warm-gray/10 bg-moss-green/5">
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Horário</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Nível</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Por</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Ação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activity.recentLogs.map((log: AdminSystemLog) => (
                            <tr key={log.id} className="border-b border-warm-gray/10 hover:bg-moss-green/5">
                              <td className="px-4 py-2 text-warm-gray text-xs whitespace-nowrap">{formatRelativeTime(log.createdAt)}</td>
                              <td className="px-4 py-2">
                                <span className={`text-xs px-1.5 py-0.5 rounded-full ${LOG_LEVEL_COLORS[log.level] ?? 'bg-warm-gray/20 text-warm-gray'}`}>
                                  {log.level}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-sm"><LogActor log={log} /></td>
                              <td className="px-4 py-2 text-stone-gray">
                                {log.message}
                                <LogChanges context={log.context} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Recent Registrations */}
                <section className="glass-panel overflow-hidden">
                  <div className="px-4 py-3 border-b border-warm-gray/20 flex items-center gap-2">
                    <Users className="w-4 h-4 text-brand-ink" />
                    <h3 className="font-semibold text-brand-ink text-sm">Cadastros Recentes</h3>
                    <span className="text-xs text-warm-gray ml-auto">50 mais recentes</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[560px]">
                      <thead>
                        <tr className="border-b border-warm-gray/10 bg-moss-green/5">
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Usuário</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">E-mail</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Papel</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">MFA</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Cadastro</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Último Acesso</th>
                        </tr>
                      </thead>
                      <tbody>
                        {!activity?.recentUsers.length ? (
                          <tr>
                            <td colSpan={6} className="text-center py-8 text-warm-gray">Nenhum usuário ainda.</td>
                          </tr>
                        ) : (
                          activity.recentUsers.map(u => (
                            <tr key={u.id} className="border-b border-warm-gray/10 hover:bg-moss-green/5">
                              <td className="px-4 py-2 font-medium text-stone-gray">{u.displayName}</td>
                              <td className="px-4 py-2 text-warm-gray">{u.email}</td>
                              <td className="px-4 py-2">
                                <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                                  u.platformRole === PlatformRole.ADMIN
                                    ? 'bg-moss-green/15 text-brand-ink'
                                    : 'bg-warm-gray/20 text-warm-gray'
                                }`}>
                                  {u.platformRole === PlatformRole.ADMIN ? 'Administrador' : 'Usuário'}
                                </span>
                              </td>
                              <td className="px-4 py-2">
                                <span className={`text-xs ${u.mfaEnabled ? 'text-success-ink' : 'text-warm-gray'}`}>
                                  {u.mfaEnabled ? 'Ativo' : 'Desativado'}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-warm-gray text-xs">{formatDate(u.createdAt)}</td>
                              <td className="px-4 py-2 text-warm-gray text-xs">{formatDate(u.lastLoginAt)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Recent Game Sessions */}
                <section className="glass-panel overflow-hidden">
                  <div className="px-4 py-3 border-b border-warm-gray/20 flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-info-ink" />
                    <h3 className="font-semibold text-brand-ink text-sm">Sessões de Jogo Recentes</h3>
                    <span className="text-xs text-warm-gray ml-auto">20 mais recentes</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[560px]">
                      <thead>
                        <tr className="border-b border-warm-gray/10 bg-moss-green/5">
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Campanha</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide"># Sessão</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Início</th>
                          <th className="text-left px-4 py-2 text-xs font-semibold text-warm-gray uppercase tracking-wide">Término</th>
                        </tr>
                      </thead>
                      <tbody>
                        {!activity?.recentSessions.length ? (
                          <tr>
                            <td colSpan={4} className="text-center py-8 text-warm-gray">Nenhuma sessão jogada ainda.</td>
                          </tr>
                        ) : (
                          activity.recentSessions.map(s => (
                            <tr key={s.id} className="border-b border-warm-gray/10 hover:bg-moss-green/5">
                              <td className="px-4 py-2 font-medium text-stone-gray">{s.campaign.name}</td>
                              <td className="px-4 py-2 text-warm-gray">#{s.sessionNumber}</td>
                              <td className="px-4 py-2 text-warm-gray text-xs">{formatDate(s.startedAt)}</td>
                              <td className="px-4 py-2 text-xs">
                                {s.endedAt
                                  ? <span className="text-warm-gray">{formatDate(s.endedAt)}</span>
                                  : <span className="text-success-ink font-medium">Em andamento</span>
                                }
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

              </div>
            )}
          </div>
        )}

      </main>

      {/* ===== CREATE USER MODAL ===== */}
      {/* While the temporary password is on screen it closes only with Done,
          so nobody loses the one look they get at it. */}
      <Modal
        open={createUserOpen}
        onClose={closeCreateUserModal}
        title={createUserMode === 'invite' ? 'Convidar Usuário' : 'Criar Usuário'}
        icon={createUserMode === 'invite' ? Mail : UserPlus}
        closeDisabled={!!newUserPassword || creatingUser}
      >
        {createUserSuccess ? (
          /* Invited, or created with the details emailed — no password to show */
          <div className="space-y-4">
            <div className="flex items-start gap-2">
              <Check className="w-4 h-4 text-success-ink mt-0.5 shrink-0" />
              <p className="text-sm text-success-ink font-medium">{createUserSuccess}</p>
            </div>
            <p className="text-xs text-warm-gray">
              O usuário escolherá a própria senha, então ninguém mais terá acesso a ela.
            </p>
            <Button onClick={closeCreateUserModal} className="w-full">
              Concluir
            </Button>
          </div>
        ) : newUserPassword ? (
          /* Success — show temp password */
          <div>
            <p className="text-sm text-success-ink font-medium mb-1">Usuário criado com sucesso!</p>
            <p className="text-xs text-warm-gray mb-4">
              Compartilhe esta senha temporária com segurança — ela é exibida apenas uma vez e o usuário
              deverá trocá-la antes de usar a conta.
            </p>
            <div className="flex items-center gap-2 mb-4">
              <code className="flex-1 bg-warm-amber/10 border border-warm-amber/30 rounded-sm px-3 py-2 text-sm font-mono text-stone-gray select-all">
                {newUserPassword}
              </code>
              <Button
                onClick={() => handleCopyToClipboard(newUserPassword, setNewUserPasswordCopied)}
                variant="secondary" className="flex items-center gap-1 text-xs py-2 px-3"
              >
                {newUserPasswordCopied ? <Check className="w-3.5 h-3.5 text-success-ink" /> : <Copy className="w-3.5 h-3.5" />}
                {newUserPasswordCopied ? 'Copiada' : 'Copiar'}
              </Button>
            </div>
            <Button onClick={closeCreateUserModal} className="w-full">
              Concluir
            </Button>
          </div>
        ) : (
          /* Form */
          <div className="space-y-4">
            <p className="text-xs text-warm-gray">
              {createUserMode === 'invite'
                ? 'O usuário receberá um e-mail com um link para definir a própria senha. Nenhuma senha é criada previamente.'
                : serverConfig?.smtp.configured
                  ? 'Uma senha temporária será gerada e enviada por e-mail. O usuário precisará trocá-la antes de usar a conta.'
                  : 'Uma senha temporária será gerada para você repassar. O usuário precisará trocá-la antes de usar a conta.'}
            </p>

            {createUserError && (
              <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-3 text-sm">
                {createUserError}
              </div>
            )}

            <div>
              <label htmlFor="create-user-email" className="block text-sm font-medium text-stone-gray mb-1">
                E-mail <span className="text-danger-ink">*</span>
              </label>
              <input
                id="create-user-email"
                type="email"
                value={createUserForm.email}
                onChange={e => setCreateUserForm(f => ({ ...f, email: e.target.value }))}
                className="input-cozy w-full"
                placeholder="usuario@exemplo.com"
                data-autofocus
              />
            </div>

            <div>
              <label htmlFor="create-user-name" className="block text-sm font-medium text-stone-gray mb-1">
                Nome de Exibição <span className="text-warm-gray text-xs">(opcional)</span>
              </label>
              <input
                id="create-user-name"
                type="text"
                value={createUserForm.displayName}
                onChange={e => setCreateUserForm(f => ({ ...f, displayName: e.target.value }))}
                className="input-cozy w-full"
                placeholder="Usa o nome do e-mail por padrão"
                maxLength={50}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-gray mb-2">Papel na Plataforma</label>
              <div className="flex gap-2">
                {(['USER', 'ADMIN'] as const).map(role => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setCreateUserForm(f => ({ ...f, platformRole: role }))}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      createUserForm.platformRole === role
                        ? role === 'ADMIN'
                          ? 'bg-moss-green text-brand-text border-moss-green'
                          : 'bg-stone-gray/20 text-stone-gray border-stone-gray/40'
                        : 'border-warm-gray/30 text-warm-gray hover:border-warm-gray/60'
                    }`}
                  >
                    {role === 'ADMIN' ? 'Administrador' : 'Usuário'}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <Button
                onClick={handleCreateUser}
                disabled={creatingUser || !createUserForm.email.trim()}
                className="flex-1 flex items-center justify-center gap-2"
              >
                {creatingUser && <Loader2 className="w-4 h-4 animate-spin" />}
                {createUserMode === 'invite' ? 'Enviar Convite' : 'Criar Usuário'}
              </Button>
              <Button
                onClick={closeCreateUserModal}
                disabled={creatingUser}
                variant="secondary" className="flex-1"
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete asset confirmation; the in-use question follows if the server asks it */}
      <ConfirmDialog
        isOpen={assetToDelete !== null}
        title="Excluir Recurso"
        message={
          assetToDelete
            ? `Excluir "${assetToDelete.name}" (${assetScopeLabel(assetToDelete.scope)} · ${assetToDelete.type.toLowerCase()}), enviado por ${assetToDelete.uploadedBy?.displayName ?? 'uma conta excluída'}${assetToDelete.campaign ? ` na campanha "${assetToDelete.campaign.name}"` : ''}? O arquivo será removido do servidor e não poderá ser recuperado. Se algum mapa, token ou outro item ainda o utilizar, você verá onde antes de excluí-lo.`
            : ''
        }
        confirmLabel="Excluir"
        variant="danger"
        onConfirm={handleAdminDeleteAsset}
        onCancel={() => setAssetToDelete(null)}
      />
      {assetDelete.inUseDialog}

      {/* Delete backup confirmation */}
      <ConfirmDialog
        isOpen={backupToDelete !== null}
        title="Excluir Backup"
        message={`Excluir o backup "${backupToDelete ?? ''}"? O arquivo será removido do servidor e não poderá ser recuperado.`}
        confirmLabel="Excluir Backup"
        variant="danger"
        onConfirm={() => backupToDelete && handleDeleteBackup(backupToDelete)}
        onCancel={() => setBackupToDelete(null)}
      />

      {/* Role change confirmation */}
      <ConfirmDialog
        isOpen={roleChangeTarget !== null}
        title={roleChangeTarget?.platformRole === PlatformRole.ADMIN ? 'Remover Privilégios de Administrador' : 'Tornar Administrador'}
        message={
          roleChangeTarget?.platformRole === PlatformRole.ADMIN
            ? `Remover os privilégios de administrador de ${roleChangeTarget.displayName}? A conta passará a ser de usuário comum e não poderá mais acessar o Painel do Administrador.`
            : `Tornar ${roleChangeTarget?.displayName ?? ''} administrador? Administradores podem gerenciar todos os usuários, campanhas, recursos e configurações desta instância, inclusive excluir dados de outras pessoas e restaurar backups. A conta terá 7 dias para configurar a autenticação em dois fatores.`
        }
        confirmLabel={roleChangeTarget?.platformRole === PlatformRole.ADMIN ? 'Remover privilégios' : 'Tornar administrador'}
        variant="warning"
        onConfirm={() => roleChangeTarget && handleRoleChange(roleChangeTarget)}
        onCancel={() => setRoleChangeTarget(null)}
      />

      {/* Clear sign-in lock confirmation */}
      <ConfirmDialog
        isOpen={lockToClear !== null}
        title="Remover Bloqueio de Acesso"
        message={
          lockToClear?.signInLockedUntil
            ? `Remover o bloqueio de acesso de ${lockToClear.displayName} (${lockToClear.email})? Muitas senhas ou códigos incorretos bloquearam a conta até ${formatLockTime(lockToClear.signInLockedUntil)}. Remover o bloqueio permite entrar imediatamente com a senha correta. Se não foi o próprio usuário quem tentou, alguém pode estar tentando adivinhar a senha: considere redefini-la também.`
            : ''
        }
        confirmLabel="Remover bloqueio"
        variant="warning"
        isLoading={clearingLock}
        onConfirm={() => lockToClear && handleClearSignInLock(lockToClear)}
        onCancel={() => setLockToClear(null)}
      />

      {/* Restore backup confirmation */}
      <ConfirmDialog
        isOpen={showRestoreConfirm}
        title="Restaurar Backup"
        message="Isto substituirá todo o banco de dados pelo do backup, sobrescreverá os arquivos enviados pelos do backup e encerrará a sessão de todos, incluindo você. Um backup do banco de dados atual é salvo na lista antes para permitir reverter. Continuar?"
        confirmLabel="Restaurar Backup"
        variant="danger"
        isLoading={restoring}
        onConfirm={handleRestoreBackupConfirmed}
        onCancel={() => setShowRestoreConfirm(false)}
      />
    </div>
  );
}

// ============================================
// Status card
// ============================================

type PartState = 'working' | 'polling only' | 'down' | 'not known' | 'checking';

const PART_TEXT: Record<PartState, string> = {
  working: 'Funcionando',
  'polling only': 'Apenas polling',
  down: 'Fora do ar',
  'not known': 'Desconhecido',
  checking: 'Verificando…',
};

const PART_COLOUR: Record<PartState, string> = {
  working: 'text-success-ink',
  'polling only': 'text-warning-ink',
  down: 'text-danger-ink',
  'not known': 'text-warm-gray',
  checking: 'text-warm-gray',
};

/** The deployment guide, where the card's hints send a self-hoster. */
const DEPLOYMENT_GUIDE = 'https://github.com/CheekyChinchilla/CozyVTT/blob/main/docs/DEPLOYMENT.md';

/**
 * The dashboard's status card. API and DB are as GET /api/admin/health says;
 * when that could not be asked, the API is down if the request never reached
 * the server, and the database is not known. WS is this browser's own check
 * of live connections, made after each of those answers: the server can only
 * say that its live-connection service runs, which stays true behind a proxy
 * that refuses WebSocket connections.
 */
function HealthCard({ health, failed, answers }: { health: AdminHealth | null; failed: { reachedServer: boolean } | null; answers: number }) {
  const live = useLiveConnectionCheck(answers);
  const api: PartState = health || failed?.reachedServer ? 'working' : failed ? 'down' : 'not known';
  const database = health?.services.database;
  const parts: [string, PartState][] = [
    ['API', api],
    ['DB', database === 'ok' ? 'working' : database === 'error' ? 'down' : 'not known'],
    ['WS', live],
  ];
  const status = !health
    ? failed ? 'Desconhecido' : 'Verificando…'
    : health.status === 'degraded' || live === 'down' || live === 'polling only'
      ? 'Degradado'
      : live === 'checking' ? 'Verificando…' : 'Saudável';
  const tone = status === 'Saudável' ? 'text-success-ink' : status === 'Degradado' ? 'text-danger-ink' : 'text-warm-gray';
  // The last answer of the WS check, kept while the next one runs, so a
  // screen reader hears it once and not again when a check ends the same.
  const [heard, setHeard] = useState<PartState | null>(null);
  if (live !== 'checking' && live !== heard) setHeard(live);

  return (
    <div className="glass-panel p-5 flex flex-col items-center text-center">
      <p role="status" className="sr-only">{heard ? `WS: ${PART_TEXT[heard]}` : ''}</p>
      <Shield className={`w-7 h-7 mb-2 ${tone}`} aria-hidden="true" />
      <p className={`text-sm font-bold ${tone}`}>{status}</p>
      <p className="text-xs text-warm-gray mt-1">Status</p>
      <dl className="mt-2 space-y-1 text-left w-full">
        {parts.map(([label, state]) => (
          <div key={label} className="flex items-center justify-between gap-2 text-xs">
            <dt className="text-stone-gray">{label}</dt>
            <dd className={`font-medium text-right ${PART_COLOUR[state]}`}>{PART_TEXT[state]}</dd>
          </div>
        ))}
      </dl>
      {health && (
        <p className="text-[10px] text-warm-gray mt-1">
          {health.connections} {health.connections === 1 ? 'conexão ativa' : 'conexões ativas'}
        </p>
      )}
      {live === 'polling only' && (
        <p className="text-[11px] text-warm-gray mt-2 text-left w-full">
          As mesas funcionam, mas mais devagar.{' '}
          <GuideLink section="minimum-proxy-requirements">Verifique as configurações de WebSocket do proxy</GuideLink>
        </p>
      )}
      {live === 'down' && (
        <p className="text-[11px] text-warm-gray mt-2 text-left w-full">
          As mesas não conseguem se conectar.{' '}
          <GuideLink section="live-features-dont-work-dice-token-movement-chat">Solucionar conexões em tempo real</GuideLink>
        </p>
      )}
    </div>
  );
}

/** A link to a section of the deployment guide, opened in a new tab. */
function GuideLink({ section, children }: { section: string; children: React.ReactNode }) {
  return (
    <a href={`${DEPLOYMENT_GUIDE}#${section}`} target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-ink">
      {children}
      <span className="sr-only"> (abre em uma nova aba)</span>
    </a>
  );
}

/** A setting on the Settings tab: its name and description, and its switch. */
function SettingSwitch({ id, label, description, checked, onChange }: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id={id} className="text-sm font-medium text-stone-gray">{label}</p>
        <p className="text-xs text-warm-gray mt-0.5">{description}</p>
      </div>
      <Switch checked={checked} onChange={onChange} labelledBy={id} />
    </div>
  );
}

/** What the Settings and Appearance tabs show when the settings could not be loaded. */
function SettingsLoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="glass-panel p-6 space-y-3">
      <div className="bg-danger/10 border border-danger/30 text-danger-ink rounded-lg p-4 text-sm flex items-start gap-2">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message || 'Não foi possível carregar as configurações.'}</span>
      </div>
      <p className="text-xs text-warm-gray">Nada pode ser alterado aqui até que elas carreguem, para evitar sobrescrevê-las.</p>
      <Button onClick={onRetry} variant="secondary" className="flex items-center gap-2 text-sm">
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        Tentar novamente
      </Button>
    </section>
  );
}
