'use client';

import { useEffect, useState, useCallback } from 'react';
import { getAdminSupabase, isSupabaseConfigured, adminApi } from '@/lib/adminClient';
import Icon from '@/components/Icon';
import ShopManagerTab from '@/components/ShopManagerTab';
import GiftsTab from '@/components/GiftsTab';
import PaginationBar, { paginateList } from '@/components/PaginationBar';

const NAV_GROUPS = [
  {
    title: 'Command Center',
    items: [
      { id: 'overview', label: 'Overview & Health', icon: 'cat-all', desc: 'Live platform metrics, system health, and 1-click daily puzzle scheduling.' }
    ]
  },
  {
    title: 'Games & Content',
    items: [
      { id: 'games', label: 'Games Manager', icon: 'nav-games', desc: 'Set any game Live, Under Maintenance, or Hidden, and manage Featured picks.' },
      { id: 'puzzles', label: 'Daily Puzzles', icon: 'nav-daily', desc: 'Schedule custom daily puzzles or auto-fill the next 7 days automatically.' },
      { id: 'content', label: 'Game Content Bank', icon: 'cat-movies', desc: 'Add or edit Emoji Film, Dialogue, Song, Flag, and Country quiz entries.' },
      { id: 'dictionary', label: 'Custom Words', icon: 'cat-word', desc: 'Review and remove auto-added player or dictionary words.' },
      { id: 'blog', label: 'Blog Manager', icon: 'menu-blog', desc: 'Create, edit, publish, and delete SEO blog articles.' },
      { id: 'achievements', label: 'Achievements', icon: 'task-win', desc: 'Create and manage player milestones and badge criteria.' }
    ]
  },
  {
    title: 'Shop & Promotions',
    items: [
      { id: 'shop', label: 'Shop Manager', icon: 'nav-shop', desc: 'Create or schedule shop items, sales, art uploads, and promo banners.' },
      { id: 'gifts', label: 'Gifts', icon: 'ui-gift', desc: 'Give timed free items to players, cohorts, or everyone, and manage active trials.' }
    ]
  },
  {
    title: 'Players & Fair Play',
    items: [
      { id: 'players', label: 'Players', icon: 'nav-multiplayer', desc: 'View registered players, check stats, send gifts, and ban or unban abusive accounts.' },
      { id: 'leaderboards', label: 'Leaderboards', icon: 'nav-leaderboard', desc: 'Inspect top daily and all-time scores and remove suspicious entries.' },
      { id: 'rooms', label: 'Live Rooms', icon: 'lobby-online', desc: 'Monitor active multiplayer rooms and clean up abandoned or stuck rooms.' },
      { id: 'reports', label: 'Reports', icon: 'ui-resign', desc: 'Review and resolve player bug, shop, or contact support tickets.' }
    ]
  },
  {
    title: 'Platform & Security',
    items: [
      { id: 'settings', label: 'Settings', icon: 'ui-settings', desc: 'Configure global platform flags, maintenance mode, and room limits.' },
      { id: 'audit', label: 'Activity Log', icon: 'menu-privacy', desc: 'Audit trail of administrative changes and moderation actions.' }
    ]
  }
];

const ALL_SECTIONS = NAV_GROUPS.flatMap((g) => g.items);

function formatRoleLabel(role) {
  if (role === 'super_admin') return 'Owner';
  if (role === 'admin') return 'Admin';
  if (role === 'editor') return 'Editor';
  return 'Team';
}

function getIstToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

const DAILY_GAME_SLUGS = [
  'shabd-guess', 'connections', 'word-ladder', 'lock-code',
  'sudoku-mini', 'number-wordle', 'emoji-film', 'film-link',
  'dialogue-guess', 'song-guess', 'flag-guess', 'country-guess'
];

export default function AdminDashboardPage() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [games, setGames] = useState([]);
  const [puzzles, setPuzzles] = useState([]);
  const [players, setPlayers] = useState([]);
  const [reports, setReports] = useState([]);
  const [settings, setSettings] = useState([]);
  const [editingSettingKey, setEditingSettingKey] = useState(null);
  const [editingSettingValue, setEditingSettingValue] = useState('');
  const [savingSetting, setSavingSetting] = useState(false);
  const [logs, setLogs] = useState([]);
  const [contentItems, setContentItems] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [leaderboardEntries, setLeaderboardEntries] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [queuedPlayers, setQueuedPlayers] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [gameSearch, setGameSearch] = useState('');
  const [gameCategory, setGameCategory] = useState('all');
  const [selectedSlugs, setSelectedSlugs] = useState([]);
  const [statusModal, setStatusModal] = useState(null); // { mode: 'single'|'bulk', game?, slugs?, status, message, until }
  const [shopItems, setShopItems] = useState([]);
  const [shopBanners, setShopBanners] = useState([]);
  const [shopGrants, setShopGrants] = useState([]);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [giftPrefillUser, setGiftPrefillUser] = useState('');
  const [reportFilterStatus, setReportFilterStatus] = useState('');
  const [reportFilterSource, setReportFilterSource] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [customWords, setCustomWords] = useState([]);
  const [showTechKeys, setShowTechKeys] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [dictFilterSource, setDictFilterSource] = useState('');
  const [dictSearch, setDictSearch] = useState('');
  const [tablePages, setTablePages] = useState({});
  const getPage = (key) => tablePages[key] || 1;
  const setTabPage = (key, p) => setTablePages((prev) => ({ ...prev, [key]: p }));
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerFilter, setPlayerFilter] = useState('all');
  const [lbGameFilter, setLbGameFilter] = useState('all');
  const [blogSubTab, setBlogSubTab] = useState('list');
  const [blogPosts, setBlogPosts] = useState([]);
  const [blogForm, setBlogForm] = useState({
    slug: '',
    title: '',
    description: '',
    category: 'Guides',
    cover_slug: 'shabd-guess',
    read_minutes: 4,
    related_games: 'shabd-guess',
    body: '',
    published: true
  });
  const [mpPauseStep, setMpPauseStep] = useState(0);
  const [contentForm, setContentForm] = useState({
    gameSlug: 'emoji-film',
    contentType: 'clue_pack',
    title: '',
    publicJson: '{}',
    secretJson: '{}',
    isActive: true
  });
  const [achForm, setAchForm] = useState({
    id: '',
    code: '',
    title: '',
    description: '',
    iconKey: 'ui-trophy',
    points: 100
  });
  const [achSubTab, setAchSubTab] = useState('list'); // 'list' | 'form'
  const [showAchCodes, setShowAchCodes] = useState(false);
  const [achUploading, setAchUploading] = useState(false);
  const [puzzleForm, setPuzzleForm] = useState(() => ({
    gameSlug: 'shabd-guess',
    puzzleDate: getIstToday(),
    difficulty: 'standard',
    publicJson: '{"hint":"Arena word"}',
    solutionJson: '{"answer":"ARENA"}',
    isPublished: true
  }));

  useEffect(() => {
    const sb = getAdminSupabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data?.session || null));
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      setSession(s);
    });
    return () => sub?.subscription?.unsubscribe();
  }, []);

  const loadAll = useCallback(async (token) => {
    setStatusMsg('');
    setErrorMsg('');
    setLoadingData(true);
    try {
      const ov = await adminApi('/api/admin/overview', { token });
      setOverview(ov);
      const [g, p, pl, r, st, lg, ct, ach, lb, rm, si, sb, sg, dw, bl] = await Promise.allSettled([
        adminApi('/api/admin/games', { token }),
        adminApi('/api/admin/puzzles', { token }),
        adminApi('/api/admin/players', { token }),
        adminApi('/api/admin/reports', { token }),
        adminApi('/api/admin/settings', { token }),
        adminApi('/api/admin/audit-logs', { token }),
        adminApi('/api/admin/content', { token }),
        adminApi('/api/admin/achievements', { token }),
        adminApi('/api/admin/leaderboards', { token }),
        adminApi('/api/admin/rooms', { token }),
        adminApi('/api/admin/shop/items', { token }),
        adminApi('/api/admin/shop/banners', { token }),
        adminApi('/api/admin/shop/grants?active=1', { token }),
        adminApi('/api/admin/dictionary', { token }),
        adminApi('/api/admin/blog', { token })
      ]);
      if (g.status === 'fulfilled') setGames(g.value.games || []);
      if (p.status === 'fulfilled') setPuzzles(p.value.puzzles || []);
      if (pl.status === 'fulfilled') setPlayers(pl.value.players || []);
      if (r.status === 'fulfilled') setReports(r.value.reports || []);
      if (st.status === 'fulfilled') setSettings(st.value.settings || []);
      if (lg.status === 'fulfilled') setLogs(lg.value.logs || []);
      if (ct.status === 'fulfilled') setContentItems(ct.value.content || []);
      if (ach.status === 'fulfilled') setAchievements(ach.value.achievements || []);
      if (lb.status === 'fulfilled') setLeaderboardEntries(lb.value.entries || []);
      if (rm.status === 'fulfilled') {
        setRooms(rm.value.rooms || []);
        setQueuedPlayers(rm.value.queuedPlayers || 0);
      }
      if (si.status === 'fulfilled') setShopItems(si.value.items || []);
      else setErrorMsg((prev) => prev || `Shop API unavailable: ${si.reason?.message || 'deploy or restart backend'}`);
      if (sb.status === 'fulfilled') setShopBanners(sb.value.banners || []);
      if (sg.status === 'fulfilled') setShopGrants(sg.value.grants || []);
      if (dw.status === 'fulfilled') setCustomWords(dw.value.words || []);
      if (bl.status === 'fulfilled') setBlogPosts(bl.value.posts || []);
    } catch (err) {
      setOverview(null);
      setErrorMsg(err.message);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (session?.access_token) loadAll(session.access_token);
  }, [session, loadAll]);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const sb = getAdminSupabase();
    if (!sb) {
      setAuthError('Supabase env variables are not configured.');
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  }

  async function handleForgotPassword() {
    setAuthError('');
    setAuthNotice('');
    const cleaned = email.trim();
    if (!cleaned) {
      setAuthError('Enter your admin email address first to receive a recovery link.');
      return;
    }
    const sb = getAdminSupabase();
    if (!sb) {
      setAuthError('Supabase env variables are not configured.');
      return;
    }
    const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
    const { error } = await sb.auth.resetPasswordForEmail(cleaned, { redirectTo });
    if (error) setAuthError(error.message);
    else setAuthNotice('Password reset link sent if the account exists.');
  }

  async function handleUpdatePassword(e) {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    if (newPassword.length < 12) {
      setAuthError('Password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    const sb = getAdminSupabase();
    if (!sb) return;
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) {
      setAuthError(error.message);
    } else {
      setRecoveryMode(false);
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg('Admin password updated successfully.');
    }
  }

  async function handleSignOut() {
    const sb = getAdminSupabase();
    if (sb) await sb.auth.signOut();
    setOverview(null);
    setRecoveryMode(false);
    setErrorMsg('');
  }

  async function toggleGameField(game, field) {
    if (!session?.access_token) return;
    try {
      await adminApi('/api/admin/games', {
        token: session.access_token,
        method: 'PATCH',
        body: { id: game.id, [field]: !game[field] }
      });
      await loadAll(session.access_token);
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  function openStatusModal(game, nextStatus) {
    setStatusModal({
      mode: 'single',
      game,
      status: nextStatus,
      message: game.maintenance_message || "We're improving this game. Please check back soon.",
      until: game.maintenance_until ? game.maintenance_until.slice(0, 16) : ''
    });
  }

  function openBulkStatusModal(slugs, nextStatus) {
    setStatusModal({
      mode: 'bulk',
      slugs,
      status: nextStatus,
      message: "We're improving this game. Please check back soon.",
      until: ''
    });
  }

  async function confirmStatusModal(e) {
    e.preventDefault();
    if (!session?.access_token || !statusModal) return;
    const untilIso = statusModal.until ? new Date(`${statusModal.until}:00+05:30`).toISOString() : null;
    const msgVal = statusModal.status === 'live' ? null : (statusModal.message?.trim() || null);

    try {
      if (statusModal.mode === 'single') {
        const g = statusModal.game;
        // Optimistic update
        setGames((prev) => prev.map((item) => (item.id === g.id ? { ...item, status: statusModal.status, maintenance_message: msgVal, maintenance_until: untilIso } : item)));
        await adminApi('/api/admin/games', {
          token: session.access_token,
          method: 'PATCH',
          body: {
            id: g.id,
            status: statusModal.status,
            maintenance_message: msgVal,
            maintenance_until: untilIso
          }
        });
        setStatusMsg(`Updated ${g.title} → ${statusModal.status}`);
      } else {
        await adminApi('/api/admin/games/bulk-status', {
          token: session.access_token,
          method: 'POST',
          body: {
            slugs: statusModal.slugs,
            status: statusModal.status,
            message: msgVal,
            until: untilIso
          }
        });
        setSelectedSlugs([]);
        setMpPauseStep(0);
        setStatusMsg(`Updated ${statusModal.slugs.length} games → ${statusModal.status}`);
      }
      setStatusModal(null);
      await loadAll(session.access_token);
    } catch (err) {
      setStatusMsg(err.message);
      await loadAll(session.access_token);
    }
  }

  async function savePuzzle(e) {
    e.preventDefault();
    setStatusMsg('');
    try {
      const publicPayload = JSON.parse(puzzleForm.publicJson);
      const solutionPayload = JSON.parse(puzzleForm.solutionJson);
      if (!solutionPayload || !String(solutionPayload.answer || '').trim()) {
        setStatusMsg('Validation error: solutionPayload JSON must include a non-empty "answer" key.');
        return;
      }
      await adminApi('/api/admin/puzzles', {
        token: session.access_token,
        method: 'POST',
        body: {
          gameSlug: puzzleForm.gameSlug,
          puzzleDate: puzzleForm.puzzleDate,
          difficulty: puzzleForm.difficulty,
          publicPayload,
          solutionPayload,
          isPublished: puzzleForm.isPublished
        }
      });
      setStatusMsg('Daily puzzle saved & audit-logged.');
      await loadAll(session.access_token);
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function updateReport(id, status) {
    try {
      await adminApi('/api/admin/reports', {
        token: session.access_token,
        method: 'PATCH',
        body: { id, status }
      });
      await loadAll(session.access_token);
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  function startEditSetting(setting) {
    setStatusMsg('');
    setEditingSettingKey(setting.key);
    setEditingSettingValue(JSON.stringify(setting.value));
  }

  function cancelEditSetting() {
    setEditingSettingKey(null);
    setEditingSettingValue('');
  }

  async function saveSetting(key) {
    if (!session?.access_token) return;
    let parsedValue;
    try {
      parsedValue = JSON.parse(editingSettingValue);
    } catch {
      setStatusMsg(`Validation error: "${key}" must be valid JSON (e.g. true, 50, or "Asia/Kolkata").`);
      return;
    }

    setSavingSetting(true);
    setStatusMsg('');
    try {
      await adminApi('/api/admin/settings', {
        token: session.access_token,
        method: 'PATCH',
        body: { key, value: parsedValue }
      });
      setEditingSettingKey(null);
      setEditingSettingValue('');
      setStatusMsg(`Setting "${key}" updated & audit-logged.`);
      await loadAll(session.access_token);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingSetting(false);
    }
  }

  async function createContent(e) {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      const publicData = JSON.parse(contentForm.publicJson);
      const secretData = JSON.parse(contentForm.secretJson);
      await adminApi('/api/admin/content', {
        token: session.access_token,
        method: 'POST',
        body: {
          gameSlug: contentForm.gameSlug,
          contentType: contentForm.contentType,
          title: contentForm.title,
          publicData,
          secretData,
          isActive: contentForm.isActive
        }
      });
      setContentForm({ ...contentForm, title: '' });
      setStatusMsg('Game content item created & audit-logged.');
      await loadAll(session.access_token);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function toggleContent(item) {
    setErrorMsg('');
    try {
      await adminApi('/api/admin/content', {
        token: session.access_token,
        method: 'PATCH',
        body: { id: item.id, is_active: !item.is_active }
      });
      setStatusMsg(`Content "${item.title}" updated.`);
      await loadAll(session.access_token);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  function deleteContent(item) {
    setConfirmModal({
      title: 'Delete Content Item',
      message: `Delete content item "${item.title}" permanently?`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        setErrorMsg('');
        try {
          await adminApi(`/api/admin/content?id=${item.id}`, { token: session.access_token, method: 'DELETE' });
          setStatusMsg(`Content "${item.title}" deleted & audit-logged.`);
          await loadAll(session.access_token);
        } catch (err) {
          setErrorMsg(err.message);
        }
      }
    });
  }

  async function createAchievement(e) {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    const autoCode = (achForm.code || achForm.title)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || `ach_${Date.now().toString(36)}`;
    try {
      if (achForm.id) {
        await adminApi('/api/admin/achievements', {
          token: session.access_token,
          method: 'PATCH',
          body: {
            id: achForm.id,
            title: achForm.title.trim(),
            description: achForm.description.trim(),
            icon_key: achForm.iconKey.trim() || 'ui-trophy',
            points: Number(achForm.points) || 50
          }
        });
        setStatusMsg(`Achievement "${achForm.title}" updated & audit-logged.`);
      } else {
        await adminApi('/api/admin/achievements', {
          token: session.access_token,
          method: 'POST',
          body: {
            code: autoCode,
            title: achForm.title.trim(),
            description: achForm.description.trim(),
            iconKey: achForm.iconKey.trim() || 'ui-trophy',
            points: Number(achForm.points) || 50
          }
        });
        setStatusMsg('Achievement created & audit-logged.');
      }
      setAchForm({ id: '', code: '', title: '', description: '', iconKey: 'ui-trophy', points: 100 });
      setAchSubTab('list');
      await loadAll(session.access_token);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function toggleAchievement(ach) {
    setErrorMsg('');
    try {
      await adminApi('/api/admin/achievements', {
        token: session.access_token,
        method: 'PATCH',
        body: { id: ach.id, is_active: !ach.is_active }
      });
      setStatusMsg(`Achievement "${ach.code}" updated.`);
      await loadAll(session.access_token);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  function deleteAchievement(ach) {
    setConfirmModal({
      title: 'Delete Achievement',
      message: `Delete achievement "${ach.title}" (${ach.code}) permanently?`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        setErrorMsg('');
        try {
          await adminApi(`/api/admin/achievements?id=${ach.id}`, { token: session.access_token, method: 'DELETE' });
          setStatusMsg(`Achievement "${ach.code}" deleted & audit-logged.`);
          await loadAll(session.access_token);
        } catch (err) {
          setErrorMsg(err.message);
        }
      }
    });
  }

  function toggleResultVerified(entry) {
    const actionLabel = entry.verified_server ? 'Invalidate (remove from verified leaderboards)' : 'Restore verification for';
    setConfirmModal({
      title: entry.verified_server ? 'Invalidate Score' : 'Restore Verification',
      message: `${actionLabel} score ${entry.score} by ${entry.profiles?.display_name || 'Player'}?`,
      confirmLabel: entry.verified_server ? 'Invalidate' : 'Restore',
      danger: Boolean(entry.verified_server),
      onConfirm: async () => {
        setErrorMsg('');
        try {
          await adminApi('/api/admin/leaderboards', {
            token: session.access_token,
            method: 'PATCH',
            body: { id: entry.id, verified_server: !entry.verified_server }
          });
          setStatusMsg(`Leaderboard entry ${!entry.verified_server ? 'verified' : 'invalidated'} & audit-logged.`);
          await loadAll(session.access_token);
        } catch (err) {
          setErrorMsg(err.message);
        }
      }
    });
  }

  function deleteLeaderboardResult(entry) {
    setConfirmModal({
      title: 'Delete Leaderboard Result',
      message: `Permanently delete result (${entry.games?.title || 'Game'} · Score ${entry.score})?`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        setErrorMsg('');
        try {
          await adminApi(`/api/admin/leaderboards?id=${entry.id}`, { token: session.access_token, method: 'DELETE' });
          setStatusMsg('Leaderboard entry deleted & audit-logged.');
          await loadAll(session.access_token);
        } catch (err) {
          setErrorMsg(err.message);
        }
      }
    });
  }

  function cancelRoom(room) {
    setConfirmModal({
      title: 'Force-Cancel Room',
      message: `Force-cancel room ${room.room_code} (${room.status})?`,
      confirmLabel: 'Force Cancel',
      danger: true,
      onConfirm: async () => {
        setErrorMsg('');
        try {
          await adminApi('/api/admin/rooms', {
            token: session.access_token,
            method: 'PATCH',
            body: { id: room.id, reason: 'Admin cancelled via console' }
          });
          setStatusMsg(`Room ${room.room_code} cancelled & audit-logged.`);
          await loadAll(session.access_token);
        } catch (err) {
          setErrorMsg(err.message);
        }
      }
    });
  }

  function cleanupRooms() {
    setConfirmModal({
      title: 'Expire Abandoned Rooms',
      message: 'Expire all abandoned rooms and stale matchmaking queue entries?',
      confirmLabel: 'Expire All',
      danger: false,
      onConfirm: async () => {
        setErrorMsg('');
        try {
          const res = await adminApi('/api/admin/rooms', { token: session.access_token, method: 'POST' });
          setStatusMsg(`Cleanup complete: ${res.cleaned?.expired_rooms ?? 0} rooms, ${res.cleaned?.expired_queue ?? 0} queue entries expired.`);
          await loadAll(session.access_token);
        } catch (err) {
          setErrorMsg(err.message);
        }
      }
    });
  }

  if (!session) {
    return (
      <div className="admin-shell" style={{ maxWidth: 440, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div
          className="panel"
          style={{
            width: '100%',
            padding: '32px 26px',
            borderRadius: 20,
            border: '1px solid #2A243D',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <img
              src="/brand/trendplay-logo.png"
              alt="TRENDPLAY"
              style={{ height: 68, width: 'auto', objectFit: 'contain', borderRadius: 14 }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <span
              style={{
                color: '#00E5FF',
                background: 'rgba(0, 229, 255, 0.1)',
                border: '1px solid rgba(0, 229, 255, 0.28)',
                borderRadius: 999,
                padding: '4px 12px',
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase'
              }}
            >
              Admin Portal
            </span>
          </div>
          <h1 style={{ fontSize: '1.55rem', margin: '8px 0 6px', textAlign: 'center', letterSpacing: '0.04em' }}>
            TREND<span style={{ color: 'var(--cyan)' }}>PLAY</span>
          </h1>
          <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 22, textAlign: 'center', lineHeight: 1.5 }}>
            Authorized team access only. Sign in to manage platform operations.
          </p>
          {!isSupabaseConfigured() && (
            <p style={{ color: 'var(--amber)', fontSize: '0.85rem', textAlign: 'center' }}>
              Service configuration is pending. Please check environment settings.
            </p>
          )}
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Admin email" required />
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
            <button type="submit" className="btn btn-primary" style={{ marginTop: 4 }}>Sign In</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleForgotPassword}>
              Reset Password
            </button>
          </form>
          {authNotice && <p style={{ color: 'var(--lime)', marginTop: 12, fontSize: '0.88rem', textAlign: 'center' }}>{authNotice}</p>}
          {authError && <p style={{ color: 'var(--danger)', marginTop: 12, fontSize: '0.88rem', textAlign: 'center' }}>{authError}</p>}
        </div>
      </div>
    );
  }

  if (recoveryMode) {
    return (
      <div className="admin-shell" style={{ maxWidth: 440, paddingTop: 90 }}>
        <div className="panel">
          <h1 style={{ fontSize: '1.5rem', marginBottom: 8 }}>Set New Admin Password</h1>
          <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 16 }}>
            Choose a strong password (minimum 12 characters).
          </p>
          <form onSubmit={handleUpdatePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" type="password" minLength={12} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (12+ chars)" required />
            <input className="input" type="password" minLength={12} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" required />
            <button type="submit" className="btn btn-primary">Save Password</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>Cancel &amp; Sign Out</button>
          </form>
          {authError && <p style={{ color: 'var(--danger)', marginTop: 12, fontSize: '0.88rem' }}>{authError}</p>}
        </div>
      </div>
    );
  }

  if (!loadingData && !overview?.adminRole && errorMsg) {
    return (
      <div className="admin-shell" style={{ maxWidth: 520, paddingTop: 90 }}>
        <div className="panel" style={{ borderColor: 'rgba(248, 113, 113, 0.5)' }}>
          <h1 style={{ fontSize: '1.5rem', marginBottom: 8, color: 'var(--danger)' }}>Access Forbidden (403)</h1>
          <p className="muted" style={{ fontSize: '0.92rem', marginBottom: 16 }}>
            {errorMsg}. This account does not have active administrator permissions.
          </p>
          <button type="button" className="btn btn-secondary" onClick={handleSignOut}>Sign Out</button>
        </div>
      </div>
    );
  }

  async function autoScheduleNext7Days() {
    if (!session?.access_token) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await adminApi('/api/cron/daily-puzzles?days=7', {
        token: session.access_token,
        method: 'POST'
      });
      setStatusMsg(`Auto-scheduled next 7 days (${res.summary?.created ?? 0} created, ${res.summary?.already_exists ?? 0} already scheduled).`);
      await loadAll(session.access_token);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  return (
    <div className="admin-shell">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 22, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img
            src="/brand/trendplay-logo.png"
            alt="TRENDPLAY"
            style={{ height: 42, width: 'auto', borderRadius: 10, objectFit: 'contain' }}
          />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ fontSize: '1.35rem', letterSpacing: '0.04em' }}>
                TREND<span style={{ color: 'var(--cyan)' }}>PLAY</span> <span style={{ color: 'var(--lime)' }}>ADMIN</span>
              </h1>
              {overview?.adminRole && (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', padding: '3px 9px', borderRadius: 999, background: 'rgba(0, 229, 255, 0.12)', color: 'var(--cyan)', border: '1px solid rgba(0, 229, 255, 0.3)' }}>
                  {formatRoleLabel(overview.adminRole)}
                </span>
              )}
            </div>
            <div className="muted" style={{ fontSize: '0.82rem' }}>{session.user.email}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={autoScheduleNext7Days}>
            Auto-Schedule 7 Days
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>Sign Out</button>
        </div>
      </header>

      {errorMsg && (
        <div className="panel" style={{ marginBottom: 16, borderColor: 'rgba(248, 113, 113, 0.5)', color: 'var(--danger)' }}>
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="panel" style={{ marginBottom: 16, borderColor: 'rgba(197, 243, 106, 0.35)' }}>
          {statusMsg}
        </div>
      )}

      {loadingData && (
        <div className="muted" style={{ marginBottom: 12, fontSize: '0.86rem' }}>
          Loading dashboard...
        </div>
      )}

      <div className="admin-layout">
        <aside className="admin-sidebar" aria-label="Admin Navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="admin-nav-group-title">{group.title}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`admin-nav-btn${activeTab === item.id ? ' active' : ''}`}
                    onClick={() => setActiveTab(item.id)}
                  >
                    <Icon name={item.icon} size={18} alt="" />
                    <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
                    {item.id === 'reports' && reports.filter((r) => r.status === 'open').length > 0 && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 7px', borderRadius: 99, background: '#FF2EA6', color: '#fff' }}>
                        {reports.filter((r) => r.status === 'open').length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </aside>

        <div style={{ minWidth: 0 }}>
          {(() => {
            const cur = ALL_SECTIONS.find((s) => s.id === activeTab);
            if (!cur) return null;
            return (
              <div className="panel" style={{ marginBottom: 16, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon name={cur.icon} size={22} alt="" />
                    <span>{cur.label}</span>
                  </h2>
                  <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.84rem' }}>{cur.desc}</p>
                </div>
              </div>
            );
          })()}

      {activeTab === 'overview' && (
        <div>
          <div className="kpi-grid">
            <div className="panel"><div className="kpi-val">{games.filter((g) => (g.status || (g.is_active ? 'live' : 'hidden')) === 'live').length}</div><div className="kpi-label">Live Games</div></div>
            <div className="panel"><div className="kpi-val" style={{ color: '#F59E0B' }}>{games.filter((g) => g.status === 'maintenance').length}</div><div className="kpi-label">Maintenance</div></div>
            <div className="panel"><div className="kpi-val" style={{ color: '#9CA3AF' }}>{games.filter((g) => (g.status || (g.is_active ? 'live' : 'hidden')) === 'hidden').length}</div><div className="kpi-label">Hidden</div></div>
            <div className="panel"><div className="kpi-val">{overview?.metrics?.totalPlayers ?? '—'}</div><div className="kpi-label">Total Players</div></div>
            <div className="panel"><div className="kpi-val">{overview?.metrics?.resultsToday ?? '—'}</div><div className="kpi-label">Plays Today</div></div>
            <div className="panel"><div className="kpi-val">{overview?.metrics?.publishedPuzzlesToday ?? '—'}</div><div className="kpi-label">Today&apos;s Puzzles</div></div>
            <div className="panel"><div className="kpi-val">{overview?.metrics?.openReports ?? reports.filter((r) => r.status === 'open').length}</div><div className="kpi-label">Open Reports</div></div>
            <div className="panel"><div className="kpi-val" style={{ color: '#C5F36A' }}>{shopItems.filter((i) => i.status === 'live').length}</div><div className="kpi-label">Live Shop Items</div></div>
            <div className="panel"><div className="kpi-val" style={{ color: '#00E5FF' }}>{shopGrants.length}</div><div className="kpi-label">Active Gifts</div></div>
            <div className="panel"><div className="kpi-val" style={{ color: '#FDE047' }}>{shopGrants.filter((g) => new Date(g.expires_at).getTime() - Date.now() <= 86400000).length}</div><div className="kpi-label">Expiring &lt;24h</div></div>
            <div className="panel"><div className="kpi-val">{shopBanners.filter((b) => b.status === 'live').length}</div><div className="kpi-label">Live Banners</div></div>
          </div>
          <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            <div>
              <h3 style={{ fontSize: '1rem', marginBottom: 4 }}>Platform Operations &amp; Daily Automation</h3>
              <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                API Gateway, Database, Email, and Daily Puzzle Engine are connected. Use the button to pre-fill the next 7 days of daily challenges without overwriting custom puzzles.
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={autoScheduleNext7Days}>
              Auto-Fill Next 7 Days
            </button>
          </div>
        </div>
      )}

      {activeTab === 'games' && (() => {
        const filteredGames = games.filter((g) => {
          const catOk = gameCategory === 'all' || g.category === gameCategory;
          const q = gameSearch.trim().toLowerCase();
          const qOk = !q || g.title.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q);
          return catOk && qOk;
        });
        const mpSlugs = games.filter((g) => g.supports_multiplayer).map((g) => g.slug);
        return (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ width: 220 }}
                  placeholder={`Search ${games.length} games...`}
                  value={gameSearch}
                  onChange={(e) => setGameSearch(e.target.value)}
                />
                {['all', 'word', 'logic', 'movies', 'world', 'quick', 'board'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-sm ${gameCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setGameCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {selectedSlugs.length > 0 && (
                  <>
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => openBulkStatusModal(selectedSlugs, 'live')}>
                      Set {selectedSlugs.length} Live
                    </button>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => openBulkStatusModal(selectedSlugs, 'maintenance')}>
                      Pause {selectedSlugs.length}
                    </button>
                  </>
                )}
                {mpSlugs.length > 0 && (
                  mpPauseStep === 0 ? (
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => setMpPauseStep(1)}>
                      Pause all multiplayer
                    </button>
                  ) : (
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => openBulkStatusModal(mpSlugs, 'maintenance')}>
                      Confirm pause {mpSlugs.length} MP games?
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="panel table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={filteredGames.length > 0 && filteredGames.every((g) => selectedSlugs.includes(g.slug))}
                        onChange={(e) => setSelectedSlugs(e.target.checked ? filteredGames.map((g) => g.slug) : [])}
                        aria-label="Select all"
                      />
                    </th>
                    <th>Game ({filteredGames.length}/{games.length})</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Featured</th>
                  </tr>
                </thead>
                <tbody>
                  {paginateList(filteredGames, getPage('games')).items.map((g) => {
                    const st = g.status || (g.is_active ? 'live' : 'hidden');
                    const pillColor = st === 'live' ? '#22C55E' : st === 'maintenance' ? '#F59E0B' : '#9CA3AF';
                    const lastLog = logs.find((l) => l.entity_id === g.id && l.action === 'game.update');
                    const tip = lastLog ? `Last updated: ${new Date(lastLog.created_at).toLocaleString()} by ${lastLog.admin_user_id}` : (g.status_updated_at ? `Updated ${new Date(g.status_updated_at).toLocaleString()}` : '');
                    return (
                      <tr key={g.id} title={tip}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedSlugs.includes(g.slug)}
                            onChange={(e) => setSelectedSlugs((prev) => e.target.checked ? [...prev, g.slug] : prev.filter((s) => s !== g.slug))}
                            aria-label={`Select ${g.title}`}
                          />
                        </td>
                        <td>
                          <strong>{g.title}</strong>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>{g.slug}{g.maintenance_message ? ` · "${g.maintenance_message}"` : ''}</div>
                        </td>
                        <td>{g.category}</td>
                        <td>
                          <select
                            className="input"
                            style={{ width: 155, borderColor: pillColor, color: pillColor, fontWeight: 700 }}
                            value={st}
                            onChange={(e) => openStatusModal(g, e.target.value)}
                            aria-label={`Status for ${g.title}`}
                          >
                            <option value="live">● Live</option>
                            <option value="maintenance">● Under Maintenance</option>
                            <option value="hidden">● Hidden</option>
                          </select>
                        </td>
                        <td>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleGameField(g, 'is_featured')}>
                            {g.is_featured ? 'Featured' : 'Normal'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <PaginationBar {...paginateList(filteredGames, getPage('games'))} onPageChange={(p) => setTabPage('games', p)} />
            </div>

            {statusModal && (
              <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 90, display: 'grid', placeItems: 'center', padding: 16 }}>
                <form onSubmit={confirmStatusModal} className="panel" style={{ maxWidth: 440, width: '100%', display: 'grid', gap: 12 }}>
                  <h3 style={{ margin: 0 }}>
                    {statusModal.mode === 'single' ? `${statusModal.game.title} → ${statusModal.status}` : `Bulk update (${statusModal.slugs.length} games) → ${statusModal.status}`}
                  </h3>
                  <p className="muted" style={{ margin: 0, fontSize: '0.82rem', color: '#FDE047' }}>
                    Players will see this within about a minute.
                  </p>
                  {statusModal.status !== 'live' && (
                    <>
                      <label style={{ fontSize: '0.82rem' }}>
                        Message shown to players
                        <textarea
                          className="textarea"
                          rows={3}
                          maxLength={280}
                          value={statusModal.message}
                          onChange={(e) => setStatusModal({ ...statusModal, message: e.target.value })}
                        />
                      </label>
                      <label style={{ fontSize: '0.82rem' }}>
                        Back by (IST, optional)
                        <input
                          className="input"
                          type="datetime-local"
                          value={statusModal.until}
                          onChange={(e) => setStatusModal({ ...statusModal, until: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setStatusModal(null); setMpPauseStep(0); }}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm">
                      Confirm
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        );
      })()}

      {activeTab === 'puzzles' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <form onSubmit={savePuzzle} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: '1.2rem' }}>Schedule Daily Puzzle (IST)</h2>
            <select className="input" value={puzzleForm.gameSlug} onChange={(e) => setPuzzleForm({ ...puzzleForm, gameSlug: e.target.value })} aria-label="Game slug">
              {DAILY_GAME_SLUGS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input className="input" type="date" value={puzzleForm.puzzleDate} onChange={(e) => setPuzzleForm({ ...puzzleForm, puzzleDate: e.target.value })} required />
            <select className="input" value={puzzleForm.difficulty} onChange={(e) => setPuzzleForm({ ...puzzleForm, difficulty: e.target.value })} aria-label="Difficulty">
              <option value="easy">Easy</option>
              <option value="standard">Standard</option>
              <option value="hard">Hard</option>
            </select>
            <textarea className="textarea" rows={3} value={puzzleForm.publicJson} onChange={(e) => setPuzzleForm({ ...puzzleForm, publicJson: e.target.value })} placeholder="Public payload JSON (no answers!)" />
            <textarea className="textarea" rows={3} value={puzzleForm.solutionJson} onChange={(e) => setPuzzleForm({ ...puzzleForm, solutionJson: e.target.value })} placeholder="Server-only solution JSON" />
            <label style={{ fontSize: '0.9rem', display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={puzzleForm.isPublished} onChange={(e) => setPuzzleForm({ ...puzzleForm, isPublished: e.target.checked })} />
              Publish immediately for IST date
            </label>
            <button type="submit" className="btn btn-primary">Save Puzzle</button>
          </form>

          <div className="panel table-wrap">
            <h2 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Recent Scheduled Puzzles</h2>
            <table>
              <thead><tr><th>Date</th><th>Game</th><th>Status</th></tr></thead>
              <tbody>
                {paginateList(puzzles, getPage('puzzles')).items.map((p) => (
                  <tr key={p.id}>
                    <td>{p.puzzle_date}</td>
                    <td>{p.games?.title || p.id}</td>
                    <td style={{ color: p.is_published ? 'var(--lime)' : 'var(--muted)' }}>{p.is_published ? 'Published' : 'Draft'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationBar {...paginateList(puzzles, getPage('puzzles'))} onPageChange={(p) => setTabPage('puzzles', p)} />
          </div>
        </div>
      )}

      {activeTab === 'content' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <form onSubmit={createContent} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: '1.2rem' }}>Add Game Content</h2>
            <select className="input" value={contentForm.gameSlug} onChange={(e) => setContentForm({ ...contentForm, gameSlug: e.target.value })} aria-label="Content game">
              {games.map((g) => <option key={g.slug} value={g.slug}>{g.title}</option>)}
            </select>
            <input className="input" value={contentForm.contentType} onChange={(e) => setContentForm({ ...contentForm, contentType: e.target.value })} placeholder="Content type (e.g. clue_pack)" required />
            <input className="input" value={contentForm.title} onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })} placeholder="Title" required />
            <textarea className="textarea" rows={2} value={contentForm.publicJson} onChange={(e) => setContentForm({ ...contentForm, publicJson: e.target.value })} placeholder="Public JSON" />
            <textarea className="textarea" rows={2} value={contentForm.secretJson} onChange={(e) => setContentForm({ ...contentForm, secretJson: e.target.value })} placeholder="Server-only secret JSON" />
            <button type="submit" className="btn btn-primary" disabled={overview?.adminRole === 'moderator'}>Create Content</button>
          </form>

          <div className="panel table-wrap">
            <h2 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Game Content ({contentItems.length})</h2>
            {contentItems.length === 0 ? (
              <p className="muted">No game content items found.</p>
            ) : (
              <>
              <table>
                <thead><tr><th>Title</th><th>Game / Type</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {paginateList(contentItems, getPage('content')).items.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.title}</strong></td>
                      <td>{c.games?.title || '—'} · <code>{c.content_type}</code></td>
                      <td>{c.is_active ? 'Active' : 'Disabled'}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleContent(c)}>{c.is_active ? 'Disable' : 'Enable'}</button>
                        {(!overview?.adminRole || ['super_admin', 'admin'].includes(overview.adminRole)) && (
                          <button type="button" className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} onClick={() => deleteContent(c)}>Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar {...paginateList(contentItems, getPage('content'))} onPageChange={(p) => setTabPage('content', p)} />
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'achievements' && (() => {
        const ACH_ICONS = [
          { key: 'ach-first-blood', label: 'First Blood' },
          { key: 'ach-on-fire', label: 'On Fire' },
          { key: 'ach-trigger-discipline', label: 'Trigger' },
          { key: 'ach-room-champion', label: 'Champion' },
          { key: 'ach-unstoppable', label: 'Unstoppable' },
          { key: 'ach-arena-specialist', label: 'Specialist' },
          { key: 'ui-trophy', label: 'Trophy' },
          { key: 'ui-streak', label: 'Streak' },
          { key: 'task-win', label: 'Medal' },
          { key: 'lobby-online', label: 'Multiplayer' },
          { key: 'ui-coin', label: 'Coins' },
          { key: 'ui-gift', label: 'Gift' },
          { key: 'nav-daily', label: 'Daily' },
          { key: 'cat-trending', label: 'Trending' }
        ];
        const resolveAchIcon = (k) => {
          if (!k) return 'ach-first-blood';
          if (ACH_ICONS.some((i) => i.key === k)) return k;
          if (/streak_7|unstoppable/i.test(k)) return 'ach-unstoppable';
          if (/streak|fire/i.test(k)) return 'ach-on-fire';
          if (/reflex|trigger|bolt|fast/i.test(k)) return 'ach-trigger-discipline';
          if (/multi|room|friend|champion/i.test(k)) return 'ach-room-champion';
          if (/specialist|category|explorer/i.test(k)) return 'ach-arena-specialist';
          if (/first|victory|blood/i.test(k)) return 'ach-first-blood';
          if (/coin/i.test(k)) return 'ui-coin';
          if (/gift/i.test(k)) return 'ui-gift';
          if (/daily/i.test(k)) return 'nav-daily';
          return 'ach-first-blood';
        };
        return (
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${achSubTab === 'list' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setAchSubTab('list')}
                >
                  Manage &amp; Edit ({achievements.length})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${achSubTab === 'form' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setAchForm({ id: '', code: '', title: '', description: '', iconKey: 'ui-trophy', points: 100 });
                    setAchSubTab('form');
                  }}
                >
                  {achForm.id ? 'Edit Achievement' : '+ Create Achievement'}
                </button>
              </div>
              {achSubTab === 'list' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', cursor: 'pointer' }} className="muted">
                  <input type="checkbox" checked={showAchCodes} onChange={(e) => setShowAchCodes(e.target.checked)} />
                  <span>Show Technical Codes</span>
                </label>
              )}
            </div>

            {achSubTab === 'form' ? (
              <form onSubmit={createAchievement} className="panel" style={{ display: 'grid', gap: 14, maxWidth: 620 }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                  {achForm.id ? `Edit: ${achForm.title}` : 'Create New Achievement'}
                </h2>
                <div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 6 }}>Choose Badge Icon or Upload Custom Art</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    {ACH_ICONS.map((ic) => {
                      const active = resolveAchIcon(achForm.iconKey) === ic.key;
                      return (
                        <button
                          key={ic.key}
                          type="button"
                          onClick={() => setAchForm({ ...achForm, iconKey: ic.key })}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 10px',
                            borderRadius: 10,
                            border: active ? '2px solid var(--magenta)' : '1px solid var(--border)',
                            background: active ? 'rgba(255,46,166,0.14)' : 'var(--bg)',
                            color: '#fff',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          <Icon name={ic.key} size={22} alt="" />
                          <span>{ic.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                      {achUploading ? 'Uploading…' : 'Upload Custom Badge Image'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        hidden
                        disabled={achUploading}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setAchUploading(true);
                          try {
                            const idSlug = (achForm.code || achForm.title || `ach-${Date.now()}`).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
                            const res = await adminApi('/api/admin/shop/upload-url', {
                              token: session.access_token,
                              method: 'POST',
                              body: { kind: 'item', itemId: `ach-${idSlug}`, contentType: file.type, size: file.size }
                            });
                            if (res?.signedUrl) {
                              await fetch(res.signedUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
                              setAchForm((prev) => ({ ...prev, iconKey: res.imageUrl || res.path || prev.iconKey }));
                              setStatusMsg('Badge image uploaded!');
                            }
                          } catch (err) {
                            setErrorMsg(err.message);
                          } finally {
                            setAchUploading(false);
                          }
                        }}
                      />
                    </label>
                    {/^https?:\/\//.test(achForm.iconKey) && (
                      <img src={achForm.iconKey} alt="Uploaded badge" width="32" height="32" style={{ borderRadius: 8, objectFit: 'cover' }} />
                    )}
                  </div>
                </div>
                <label style={{ display: 'grid', gap: 4, fontSize: '0.8rem' }}>
                  <span>Title</span>
                  <input className="input" value={achForm.title} onChange={(e) => setAchForm({ ...achForm, title: e.target.value })} placeholder="e.g. First Victory" required />
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: '0.8rem' }}>
                  <span>Description</span>
                  <input className="input" value={achForm.description} onChange={(e) => setAchForm({ ...achForm, description: e.target.value })} placeholder="e.g. Win your first verified game in the Arena." required />
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: '0.8rem', maxWidth: 220 }}>
                  <span>Reward Points</span>
                  <input className="input" type="number" min={0} max={5000} value={achForm.points} onChange={(e) => setAchForm({ ...achForm, points: e.target.value })} required />
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={overview?.adminRole && !['super_admin', 'admin'].includes(overview.adminRole)}>
                    {achForm.id ? 'Save Changes' : 'Add Achievement'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setAchSubTab('list')}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="panel table-wrap">
                {achievements.length === 0 ? (
                  <p className="muted">No achievements configured.</p>
                ) : (
                  <>
                  <table>
                    <thead>
                      <tr>
                        <th>Badge &amp; Title</th>
                        {showAchCodes && <th>Code</th>}
                        <th>Points</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginateList(achievements, getPage('achievements')).items.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              {/^https?:\/\//.test(a.icon_key || '') ? (
                                <img src={a.icon_key} alt="" width="32" height="32" style={{ borderRadius: 8, objectFit: 'cover' }} />
                              ) : (
                                <Icon name={resolveAchIcon(a.icon_key)} size={32} alt="" />
                              )}
                              <div>
                                <strong>{a.title}</strong>
                                <div className="muted" style={{ fontSize: '0.78rem' }}>{a.description}</div>
                              </div>
                            </div>
                          </td>
                          {showAchCodes && <td><code>{a.code}</code></td>}
                          <td><strong>{a.points} pts</strong></td>
                          <td>
                            <span style={{ color: a.is_active ? 'var(--lime)' : 'var(--muted)', fontWeight: 700, fontSize: '0.82rem' }}>
                              {a.is_active ? 'Active' : 'Disabled'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setAchForm({
                                    id: a.id,
                                    code: a.code,
                                    title: a.title,
                                    description: a.description,
                                    iconKey: resolveAchIcon(a.icon_key),
                                    points: a.points
                                  });
                                  setAchSubTab('form');
                                }}
                              >
                                Edit
                              </button>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleAchievement(a)}>
                                {a.is_active ? 'Disable' : 'Enable'}
                              </button>
                              <button type="button" className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} onClick={() => deleteAchievement(a)}>
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <PaginationBar {...paginateList(achievements, getPage('achievements'))} onPageChange={(p) => setTabPage('achievements', p)} />
                  </>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {activeTab === 'leaderboards' && (() => {
        const filteredLb = leaderboardEntries.filter((e) => lbGameFilter === 'all' || e.games?.slug === lbGameFilter || e.game_id === lbGameFilter);
        const pagedLb = paginateList(filteredLb, getPage('leaderboards'));
        return (
          <div className="panel table-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Leaderboard Moderation ({filteredLb.length})</h2>
              <select className="input" style={{ width: 'auto', minWidth: 180 }} value={lbGameFilter} onChange={(e) => { setLbGameFilter(e.target.value); setTabPage('leaderboards', 1); }}>
                <option value="all">All Games</option>
                {games.map((g) => <option key={g.slug} value={g.slug}>{g.title}</option>)}
              </select>
            </div>
            {filteredLb.length === 0 ? (
              <p className="muted">No submitted game results yet.</p>
            ) : (
              <>
              <table>
                <thead><tr><th>Player</th><th>Game</th><th>Mode</th><th>Score</th><th>Verified</th><th>Actions</th></tr></thead>
                <tbody>
                  {pagedLb.items.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.profiles?.display_name || 'Player'}</td>
                      <td>{entry.games?.title || '—'}</td>
                      <td>{entry.mode}</td>
                      <td><strong>{entry.score}</strong></td>
                      <td style={{ color: entry.verified_server ? 'var(--lime)' : 'var(--danger)' }}>{entry.verified_server ? 'Verified' : 'Unverified'}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleResultVerified(entry)}>
                          {entry.verified_server ? 'Invalidate' : 'Verify'}
                        </button>
                        {(!overview?.adminRole || ['super_admin', 'admin'].includes(overview.adminRole)) && (
                          <button type="button" className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} onClick={() => deleteLeaderboardResult(entry)}>Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar {...pagedLb} onPageChange={(p) => setTabPage('leaderboards', p)} />
              </>
            )}
          </div>
        );
      })()}

      {activeTab === 'rooms' && (
        <div className="panel table-wrap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Multiplayer Room Monitoring ({rooms.length})</h2>
              <div className="muted" style={{ fontSize: '0.84rem' }}>Active matchmaking queue: <strong>{queuedPlayers}</strong></div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={cleanupRooms}>Expire Abandoned Rooms</button>
          </div>
          {rooms.length === 0 ? (
            <p className="muted">No multiplayer rooms recorded yet.</p>
          ) : (
            <>
            <table>
              <thead><tr><th>Code</th><th>Game</th><th>Status</th><th>Players</th><th>Round</th><th>Action</th></tr></thead>
              <tbody>
                {paginateList(rooms, getPage('rooms')).items.map((rm) => (
                  <tr key={rm.id}>
                    <td><code>{rm.room_code}</code></td>
                    <td>{rm.games?.title || '—'}</td>
                    <td>{rm.status}</td>
                    <td>{rm.room_players?.length || 0} / {rm.max_players}</td>
                    <td>{rm.current_round} / {rm.total_rounds}</td>
                    <td>
                      {['waiting', 'active'].includes(rm.status) ? (
                        <button type="button" className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} onClick={() => cancelRoom(rm)}>
                          Force Cancel
                        </button>
                      ) : (
                        <span className="muted">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationBar {...paginateList(rooms, getPage('rooms'))} onPageChange={(p) => setTabPage('rooms', p)} />
            </>
          )}
        </div>
      )}

      {activeTab === 'shop' && (
        <ShopManagerTab
          items={shopItems}
          banners={shopBanners}
          token={session?.access_token}
          adminApi={adminApi}
          onReload={() => loadAll(session.access_token)}
          onNotify={(msg, type) => (type === 'err' ? setErrorMsg(msg) : setStatusMsg(msg))}
        />
      )}

      {activeTab === 'gifts' && (
        <GiftsTab
          items={shopItems}
          grants={shopGrants}
          players={players}
          token={session?.access_token}
          adminApi={adminApi}
          onReload={() => loadAll(session.access_token)}
          onNotify={(msg, type) => (type === 'err' ? setErrorMsg(msg) : setStatusMsg(msg))}
          prefillUser={giftPrefillUser}
        />
      )}

      {activeTab === 'players' && (() => {
        const filteredPlayers = players.filter((pl) => {
          if (playerFilter === 'linked' && pl.is_guest) return false;
          if (playerFilter === 'guest' && !pl.is_guest) return false;
          if (playerSearch.trim()) {
            const q = playerSearch.trim().toLowerCase();
            if (!`${pl.display_name || ''} ${pl.username || ''} ${pl.email || ''} ${pl.id || ''}`.toLowerCase().includes(q)) return false;
          }
          return true;
        });
        const pagedPlayers = paginateList(filteredPlayers, getPage('players'));
        return (
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <input
              className="input"
              style={{ maxWidth: 280 }}
              placeholder="Search name, username, or ID..."
              value={playerSearch}
              onChange={(e) => { setPlayerSearch(e.target.value); setTabPage('players', 1); }}
            />
            <div style={{ display: 'flex', gap: 6 }}>
              {[['all', 'All'], ['linked', 'Linked'], ['guest', 'Guest']].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`btn btn-sm ${playerFilter === val ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => { setPlayerFilter(val); setTabPage('players', 1); }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="panel table-wrap">
            <table>
              <thead><tr><th>Display Name</th><th>Username</th><th>Guest</th><th>Joined</th><th>Actions</th></tr></thead>
              <tbody>
                {pagedPlayers.items.map((pl) => (
                  <tr key={pl.id} onClick={() => setSelectedPlayer(pl)} style={{ cursor: 'pointer' }}>
                    <td>{pl.display_name}</td>
                    <td>{pl.username || '—'}</td>
                    <td>{pl.is_guest ? 'Guest' : 'Linked'}</td>
                    <td className="muted">{new Date(pl.created_at).toLocaleDateString('en-IN')}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setGiftPrefillUser(pl.username || pl.email || pl.id);
                          setActiveTab('gifts');
                        }}
                      >
                        Give Gift
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationBar {...pagedPlayers} onPageChange={(p) => setTabPage('players', p)} />
          </div>
          {selectedPlayer && (
            <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <strong>{selectedPlayer.display_name}</strong> ({selectedPlayer.username || selectedPlayer.id})
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  Active gifts: {shopGrants.filter((g) => g.user_id === selectedPlayer.id).length}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setGiftPrefillUser(selectedPlayer.username || selectedPlayer.email || selectedPlayer.id);
                    setActiveTab('gifts');
                  }}
                >
                  Give a Gift
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedPlayer(null)}>Close</button>
              </div>
            </div>
          )}
        </div>
        );
      })()}

      {activeTab === 'dictionary' && (() => {
        const filteredWords = customWords.filter((w) => {
          if (dictFilterSource && w.source !== dictFilterSource) return false;
          if (dictSearch.trim() && !String(w.word || '').includes(dictSearch.trim().toUpperCase())) return false;
          return true;
        });
        return (
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Custom Dictionary Words ({filteredWords.length})</h2>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
                  Auto-added words from players, Datamuse, and DictionaryAPI. Delete any invalid words below.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select className="input" style={{ width: 'auto' }} value={dictFilterSource} onChange={(e) => setDictFilterSource(e.target.value)}>
                  <option value="">All Sources</option>
                  <option value="player_submitted">player_submitted</option>
                  <option value="datamuse">datamuse</option>
                  <option value="dictionaryapi">dictionaryapi</option>
                </select>
                <input
                  className="input"
                  style={{ width: 170 }}
                  placeholder="Search word..."
                  value={dictSearch}
                  onChange={(e) => setDictSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Word</th><th>Length</th><th>Source</th><th>Added</th><th /></tr>
                </thead>
                <tbody>
                  {paginateList(filteredWords, getPage('dictionary')).items.map((w) => (
                    <tr key={w.word}>
                      <td><strong>{w.word}</strong></td>
                      <td>{w.word_length}</td>
                      <td><span className="pill">{w.source}</span></td>
                      <td className="muted" style={{ fontSize: '0.8rem' }}>{w.created_at ? new Date(w.created_at).toLocaleString() : '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#FB7185', borderColor: 'rgba(251,113,133,0.45)' }}
                          onClick={async () => {
                            try {
                              await adminApi(`/api/admin/dictionary/${encodeURIComponent(w.word)}`, { token: session?.access_token, method: 'DELETE' });
                              setCustomWords((prev) => prev.filter((item) => item.word !== w.word));
                            } catch (err) {
                              setErrorMsg(err.message);
                            }
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredWords.length === 0 && (
                    <tr><td colSpan={5} className="muted" style={{ textAlign: 'center' }}>No custom words found.</td></tr>
                  )}
                </tbody>
              </table>
              <PaginationBar {...paginateList(filteredWords, getPage('dictionary'))} onPageChange={(p) => setTabPage('dictionary', p)} />
            </div>
          </div>
        );
      })()}

      {activeTab === 'blog' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn ${blogSubTab === 'list' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setBlogSubTab('list')}
            >
              Manage &amp; Edit ({blogPosts.length})
            </button>
            <button
              type="button"
              className={`btn ${blogSubTab === 'form' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setBlogSubTab('form')}
            >
              + Create / Edit Post
            </button>
          </div>

          {blogSubTab === 'form' && (
          <form
            className="panel"
            style={{ display: 'grid', gap: 10 }}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await adminApi('/api/admin/blog', {
                  token: session?.access_token,
                  method: 'POST',
                  body: {
                    ...blogForm,
                    read_minutes: Number(blogForm.read_minutes) || 4
                  }
                });
                if (res?.post) {
                  setBlogPosts((prev) => [res.post, ...prev.filter((item) => item.slug !== res.post.slug)]);
                  setStatusMsg(`Saved blog post: ${res.post.slug}`);
                  setBlogSubTab('list');
                }
              } catch (err) {
                setErrorMsg(err.message);
              }
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Create / Edit Blog Post</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
              <input className="input" placeholder="Slug (e.g. shabd-guess-tips)" value={blogForm.slug} onChange={(e) => setBlogForm((f) => ({ ...f, slug: e.target.value }))} required />
              <input className="input" placeholder="Title" value={blogForm.title} onChange={(e) => setBlogForm((f) => ({ ...f, title: e.target.value }))} required />
              <select className="input" value={blogForm.category} onChange={(e) => setBlogForm((f) => ({ ...f, category: e.target.value }))}>
                <option value="Guides">Guides</option>
                <option value="Strategy">Strategy</option>
                <option value="How to Play">How to Play</option>
                <option value="News">News</option>
              </select>
              <input className="input" placeholder="Cover game slug (e.g. shabd-guess)" value={blogForm.cover_slug} onChange={(e) => setBlogForm((f) => ({ ...f, cover_slug: e.target.value }))} />
            </div>
            <input className="input" placeholder="SEO Meta Description" value={blogForm.description} onChange={(e) => setBlogForm((f) => ({ ...f, description: e.target.value }))} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px auto', gap: 10, alignItems: 'center' }}>
              <input className="input" placeholder="Related game slugs (comma separated)" value={blogForm.related_games} onChange={(e) => setBlogForm((f) => ({ ...f, related_games: e.target.value }))} />
              <input className="input" type="number" min={1} max={30} placeholder="Read min" value={blogForm.read_minutes} onChange={(e) => setBlogForm((f) => ({ ...f, read_minutes: e.target.value }))} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
                <input type="checkbox" checked={blogForm.published} onChange={(e) => setBlogForm((f) => ({ ...f, published: e.target.checked }))} />
                Published
              </label>
            </div>
            <textarea
              className="input"
              rows={6}
              placeholder='Article body (plain paragraphs separated by blank lines, or JSON sections [{"heading":"...","paragraphs":["..."]}])'
              value={blogForm.body}
              onChange={(e) => setBlogForm((f) => ({ ...f, body: e.target.value }))}
              required
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary btn-sm">Save &amp; Publish</button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setBlogForm({ slug: '', title: '', description: '', category: 'Guides', cover_slug: 'shabd-guess', read_minutes: 4, related_games: 'shabd-guess', body: '', published: true })}
              >
                Clear
              </button>
            </div>
          </form>
          )}

          {blogSubTab === 'list' && (
          <div className="panel">
            <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>All Blog Posts ({blogPosts.length})</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Title</th><th>Slug</th><th>Category</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {paginateList(blogPosts, getPage('blog')).items.map((post) => (
                    <tr key={post.slug}>
                      <td><strong>{post.title}</strong></td>
                      <td className="muted" style={{ fontSize: '0.82rem' }}>{post.slug}</td>
                      <td><span className="pill">{post.category}</span></td>
                      <td>{post.published ? 'Published' : 'Draft'}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setBlogForm({
                              slug: post.slug,
                              title: post.title,
                              description: post.description || '',
                              category: post.category || 'Guides',
                              cover_slug: post.cover_slug || 'shabd-guess',
                              read_minutes: post.read_minutes || 4,
                              related_games: Array.isArray(post.related_games) ? post.related_games.join(', ') : '',
                              body: typeof post.body === 'string' ? post.body : JSON.stringify(post.body || [], null, 2),
                              published: post.published !== false
                            });
                            setBlogSubTab('form');
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#FB7185', borderColor: 'rgba(251,113,133,0.45)' }}
                          onClick={async () => {
                            try {
                              await adminApi(`/api/admin/blog/${encodeURIComponent(post.slug)}`, { token: session?.access_token, method: 'DELETE' });
                              setBlogPosts((prev) => prev.filter((item) => item.slug !== post.slug));
                            } catch (err) {
                              setErrorMsg(err.message);
                            }
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {blogPosts.length === 0 && (
                    <tr><td colSpan={5} className="muted" style={{ textAlign: 'center' }}>No blog posts yet.</td></tr>
                  )}
                </tbody>
              </table>
              <PaginationBar {...paginateList(blogPosts, getPage('blog'))} onPageChange={(p) => setTabPage('blog', p)} />
            </div>
          </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (() => {
        const filteredReports = reports.filter((r) => {
          if (reportFilterStatus && r.status !== reportFilterStatus) return false;
          if (reportFilterSource && r.source !== reportFilterSource) return false;
          if (reportSearch.trim()) {
            const q = reportSearch.trim().toLowerCase();
            if (!`${r.reason || ''} ${r.email || ''} ${r.game_slug || ''} ${r.page_url || ''}`.toLowerCase().includes(q)) return false;
          }
          return true;
        });
        return (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="panel" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input className="input" style={{ maxWidth: 220 }} placeholder="Search reports..." value={reportSearch} onChange={(e) => setReportSearch(e.target.value)} />
              <select className="input" style={{ maxWidth: 160 }} value={reportFilterStatus} onChange={(e) => setReportFilterStatus(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
              <select className="input" style={{ maxWidth: 160 }} value={reportFilterSource} onChange={(e) => setReportFilterSource(e.target.value)}>
                <option value="">All Sources</option>
                <option value="footer">Footer</option>
                <option value="contact">Contact</option>
                <option value="game">In-Game</option>
                <option value="shop">Shop</option>
              </select>
            </div>
            <div className="panel table-wrap">
              <table>
                <thead><tr><th>Source / Type</th><th>Game / Page</th><th>Message</th><th>Email</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {paginateList(filteredReports, getPage('reports')).items.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.source || 'site'}</strong><div className="muted" style={{ fontSize: '0.75rem' }}>{r.target_type}</div></td>
                      <td style={{ fontSize: '0.8rem' }}>{r.game_slug || r.games?.slug || '—'}<div className="muted" style={{ fontSize: '0.72rem' }}>{r.page_url || ''}</div></td>
                      <td style={{ maxWidth: 320, whiteSpace: 'pre-wrap' }}>{r.reason}</td>
                      <td style={{ fontSize: '0.8rem' }}>
                        {r.email ? <a href={`mailto:${r.email}?subject=${encodeURIComponent(`TRENDPLAY Support #${r.id}`)}`}>{r.email}</a> : '—'}
                      </td>
                      <td>{r.status}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateReport(r.id, 'in_progress')}>In Progress</button>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => updateReport(r.id, 'resolved')}>Resolve</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar {...paginateList(filteredReports, getPage('reports'))} onPageChange={(p) => setTabPage('reports', p)} />
            </div>
          </div>
        );
      })()}

      {activeTab === 'settings' && (
        <div className="panel table-wrap">
          {(() => {
            const adsSetting = settings.find((s) => s.key === 'rewarded_ads');
            const val = adsSetting?.value || {};
            const adsEnabled = Boolean(val.enabled);
            const adClientId = String(val.adClientId || '');
            const adSlotId = String(val.adSlotId || '');
            const rewardCoins = Number(val.rewardCoins ?? 20);
            const dailyLimit = Number(val.dailyLimit ?? 5);
            const cooldownSec = Number(val.cooldownSec ?? 60);
            const canEdit = !overview?.adminRole || ['super_admin', 'admin'].includes(overview.adminRole);
            const isReady = adsEnabled && /^ca-pub-\d+$/.test(adClientId);
            return (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  setSavingSetting(true);
                  try {
                    await apiFetch('/api/admin/settings', {
                      token,
                      method: 'PATCH',
                      body: {
                        key: 'rewarded_ads',
                        value: {
                          enabled: fd.get('enabled') === 'on',
                          adClientId: String(fd.get('adClientId') || '').trim(),
                          adSlotId: String(fd.get('adSlotId') || '').trim(),
                          rewardCoins: Number(fd.get('rewardCoins') || 20),
                          dailyLimit: Number(fd.get('dailyLimit') ?? 5),
                          cooldownSec: Number(fd.get('cooldownSec') ?? 60)
                        }
                      }
                    });
                    setNotice('Rewarded Ads settings saved.');
                    await loadAll(token);
                  } catch (err) {
                    setNotice(err.message);
                  } finally {
                    setSavingSetting(false);
                  }
                }}
                style={{ padding: 16, borderRadius: 14, background: 'var(--bg)', border: `1px solid ${isReady ? 'var(--lime)' : 'var(--border)'}`, marginBottom: 18, display: 'grid', gap: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1rem' }}>Rewarded Ads (H5 Games Ads)</div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      Status: <strong style={{ color: isReady ? 'var(--lime)' : 'var(--amber)' }}>{isReady ? 'Ready' : 'Ads script not loaded'}</strong>
                    </div>
                  </div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <input type="checkbox" name="enabled" defaultChecked={adsEnabled} />
                    <span>Enabled</span>
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <label style={{ fontSize: '0.78rem' }}>
                    AdSense Publisher ID
                    <input className="input" name="adClientId" defaultValue={adClientId} placeholder="ca-pub-1234567890123456" />
                  </label>
                  <label style={{ fontSize: '0.78rem' }}>
                    Ad Slot ID (optional)
                    <input className="input" name="adSlotId" defaultValue={adSlotId} placeholder="1234567890" />
                  </label>
                  <label style={{ fontSize: '0.78rem' }}>
                    Reward Coins (1–100)
                    <input className="input" type="number" min={1} max={100} name="rewardCoins" defaultValue={rewardCoins} />
                  </label>
                  <label style={{ fontSize: '0.78rem' }}>
                    Daily Limit (0–20)
                    <input className="input" type="number" min={0} max={20} name="dailyLimit" defaultValue={dailyLimit} />
                  </label>
                  <label style={{ fontSize: '0.78rem' }}>
                    Cooldown (sec, 0–3600)
                    <input className="input" type="number" min={0} max={3600} name="cooldownSec" defaultValue={cooldownSec} />
                  </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={!canEdit || savingSetting}>
                    {savingSetting ? 'Saving…' : 'Save Ads Settings'}
                  </button>
                </div>
              </form>
            );
          })()}
          {overview?.adminRole && !['super_admin', 'admin'].includes(overview.adminRole) && (
            <p className="muted" style={{ marginBottom: 12, fontSize: '0.86rem' }}>
              Settings modifications require <code>super_admin</code> or <code>admin</code> role (enforced server-side).
            </p>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>Platform Controls</div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', cursor: 'pointer' }} className="muted">
              <input type="checkbox" checked={showTechKeys} onChange={(e) => setShowTechKeys(e.target.checked)} />
              <span>Show Technical Keys</span>
            </label>
          </div>
          <table>
            <thead>
              <tr>
                <th>{showTechKeys ? 'Setting / Key' : 'Setting'}</th>
                <th>{showTechKeys ? 'Value (JSON)' : 'Value'}</th>
                <th>Visibility</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {settings
                .filter((s) => showTechKeys || s.key !== 'rewarded_ads')
                .map((s) => {
                const SETTING_LABELS = {
                  daily_reset_timezone: 'Daily Reset Timezone',
                  guest_play_enabled: 'Guest Play',
                  leaderboard_max_limit: 'Leaderboard Max Limit',
                  maintenance_mode: 'Maintenance Mode',
                  multiplayer_enabled: 'Multiplayer Rooms',
                  rewarded_ads: 'Rewarded Ads (Raw JSON)'
                };
                const friendlyLabel = SETTING_LABELS[s.key] || s.key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
                const isEditing = editingSettingKey === s.key;
                const canEdit = !overview?.adminRole || ['super_admin', 'admin'].includes(overview.adminRole);
                return (
                  <tr key={s.key}>
                    <td>
                      <strong>{friendlyLabel}</strong>
                      {showTechKeys && <code style={{ marginLeft: 8, fontSize: '0.74rem', opacity: 0.75 }}>{s.key}</code>}
                      {s.description && <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>{s.description}</div>}
                    </td>
                    <td style={{ maxWidth: 320, wordBreak: 'break-word' }}>
                      {isEditing ? (
                        <input
                          className="input"
                          value={editingSettingValue}
                          onChange={(e) => setEditingSettingValue(e.target.value)}
                          aria-label={`Edit ${s.key}`}
                          disabled={savingSetting}
                          style={{ width: '100%', minWidth: 160 }}
                        />
                      ) : typeof s.value === 'boolean' ? (
                        <button
                          type="button"
                          className={`btn btn-sm ${s.value ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={!canEdit || savingSetting}
                          onClick={async () => {
                            try {
                              setSavingSetting(true);
                              await adminApi('/api/admin/settings', {
                                token: session.access_token,
                                method: 'PATCH',
                                body: { key: s.key, value: !s.value }
                              });
                              setStatusMsg(`Updated ${s.key} to ${!s.value}`);
                              await loadAll(session.access_token);
                            } catch (err) {
                              setErrorMsg(err.message);
                            } finally {
                              setSavingSetting(false);
                            }
                          }}
                        >
                          {s.value ? 'ON (true)' : 'OFF (false)'}
                        </button>
                      ) : (
                        <code style={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.78rem' }}>
                          {JSON.stringify(s.value)}
                        </code>
                      )}
                    </td>
                    <td>{s.is_public ? 'Yes' : 'Private'}</td>
                    <td>
                      {isEditing ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-primary btn-sm" disabled={savingSetting} onClick={() => saveSetting(s.key)}>
                            {savingSetting ? 'Saving...' : 'Save'}
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" disabled={savingSetting} onClick={cancelEditSetting}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={!canEdit} onClick={() => startEditSetting(s)}>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Metadata</th></tr></thead>
            <tbody>
              {paginateList(logs, getPage('audit')).items.map((l) => (
                <tr key={l.id}>
                  <td className="muted">{new Date(l.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                  <td><code>{l.action}</code></td>
                  <td>{l.entity_type}</td>
                  <td><code>{JSON.stringify(l.metadata)}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar {...paginateList(logs, getPage('audit'))} onPageChange={(p) => setTabPage('audit', p)} />
        </div>
      )}
        </div>
      </div>

      {confirmModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(6, 5, 10, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setConfirmModal(null)}
        >
          <div
            className="panel"
            style={{ width: '100%', maxWidth: 420, padding: 20, border: '1px solid rgba(255, 46, 166, 0.45)', boxShadow: '0 24px 64px rgba(0,0,0,0.75)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', fontSize: '1.08rem' }}>{confirmModal.title}</h3>
            <p className="muted" style={{ margin: '0 0 18px', fontSize: '0.88rem', lineHeight: 1.5 }}>{confirmModal.message}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={confirmModal.danger ? { background: '#E11D48', borderColor: '#FB7185' } : undefined}
                onClick={async () => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  if (fn) await fn();
                }}
              >
                {confirmModal.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
