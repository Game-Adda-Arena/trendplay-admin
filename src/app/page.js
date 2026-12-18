'use client';

import { useEffect, useState, useCallback } from 'react';
import { getAdminSupabase, isSupabaseConfigured, adminApi } from '@/lib/adminClient';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'games', label: 'Games' },
  { id: 'puzzles', label: 'Daily Puzzles' },
  { id: 'players', label: 'Players' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
  { id: 'audit', label: 'Audit Logs' }
];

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
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [games, setGames] = useState([]);
  const [puzzles, setPuzzles] = useState([]);
  const [players, setPlayers] = useState([]);
  const [reports, setReports] = useState([]);
  const [settings, setSettings] = useState([]);
  const [logs, setLogs] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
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
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub?.subscription?.unsubscribe();
  }, []);

  const loadAll = useCallback(async (token) => {
    setStatusMsg('');
    try {
      const ov = await adminApi('/api/admin/overview', { token });
      setOverview(ov);
      const [g, p, pl, r, st, lg] = await Promise.allSettled([
        adminApi('/api/admin/games', { token }),
        adminApi('/api/admin/puzzles', { token }),
        adminApi('/api/admin/players', { token }),
        adminApi('/api/admin/reports', { token }),
        adminApi('/api/admin/settings', { token }),
        adminApi('/api/admin/audit-logs', { token })
      ]);
      if (g.status === 'fulfilled') setGames(g.value.games || []);
      if (p.status === 'fulfilled') setPuzzles(p.value.puzzles || []);
      if (pl.status === 'fulfilled') setPlayers(pl.value.players || []);
      if (r.status === 'fulfilled') setReports(r.value.reports || []);
      if (st.status === 'fulfilled') setSettings(st.value.settings || []);
      if (lg.status === 'fulfilled') setLogs(lg.value.logs || []);
    } catch (err) {
      setOverview(null);
      setStatusMsg(err.message);
    }
  }, []);

  useEffect(() => {
    if (session?.access_token) loadAll(session.access_token);
  }, [session, loadAll]);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    const sb = getAdminSupabase();
    if (!sb) {
      setAuthError('Supabase env variables are not configured.');
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  }

  async function handleSignOut() {
    const sb = getAdminSupabase();
    if (sb) await sb.auth.signOut();
    setOverview(null);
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

  if (!session) {
    return (
      <div className="admin-shell" style={{ maxWidth: 440, paddingTop: 90 }}>
        <div className="panel">
          <div style={{ color: 'var(--lime)', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
            Restricted Console
          </div>
          <h1 style={{ fontSize: '1.9rem', margin: '8px 0 6px' }}>GAMEADDA ADMIN</h1>
          <p className="muted" style={{ fontSize: '0.9rem', marginBottom: 20 }}>
            Every request is verified server-side against <code>public.admin_users</code>.
          </p>
          {!isSupabaseConfigured() && (
            <p style={{ color: 'var(--amber)', fontSize: '0.85rem' }}>
              Set <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and <code>NEXT_PUBLIC_API_URL</code> to sign in.
            </p>
          )}
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Admin email" required />
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
            <button type="submit" className="btn btn-primary">Sign In Securely</button>
          </form>
          {authError && <p style={{ color: 'var(--danger)', marginTop: 12, fontSize: '0.88rem' }}>{authError}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>GAMEADDA <span style={{ color: 'var(--lime)' }}>ADMIN</span></h1>
          <div className="muted" style={{ fontSize: '0.86rem' }}>
            {session.user.email} {overview?.adminRole ? `· Role: ${overview.adminRole}` : ''}
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>Sign Out</button>
      </header>

      {statusMsg && (
        <div className="panel" style={{ marginBottom: 16, borderColor: 'rgba(197, 243, 106, 0.35)' }}>
          {statusMsg}
        </div>
      )}

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`tab${activeTab === t.id ? ' active' : ''}`} onClick={() => setActiveTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="kpi-grid">
          <div className="panel"><div className="kpi-val">{overview?.metrics?.activeGames ?? '—'}</div><div className="kpi-label">Active Games</div></div>
          <div className="panel"><div className="kpi-val">{overview?.metrics?.totalPlayers ?? '—'}</div><div className="kpi-label">Total Players</div></div>
          <div className="panel"><div className="kpi-val">{overview?.metrics?.resultsToday ?? '—'}</div><div className="kpi-label">Results Today (IST)</div></div>
          <div className="panel"><div className="kpi-val">{overview?.metrics?.publishedPuzzlesToday ?? '—'}</div><div className="kpi-label">Published Puzzles</div></div>
          <div className="panel"><div className="kpi-val">{overview?.metrics?.openReports ?? '—'}</div><div className="kpi-label">Open Reports</div></div>
        </div>
      )}

      {activeTab === 'games' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Game</th><th>Category</th><th>Daily</th><th>Active</th><th>Featured</th></tr></thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.id}>
                  <td><strong>{g.title}</strong><div className="muted" style={{ fontSize: '0.8rem' }}>{g.slug}</div></td>
                  <td>{g.category}</td>
                  <td>{g.has_daily ? 'Yes' : 'No'}</td>
                  <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleGameField(g, 'is_active')}>{g.is_active ? 'Active' : 'Disabled'}</button></td>
                  <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleGameField(g, 'is_featured')}>{g.is_featured ? 'Featured' : 'Normal'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
                {puzzles.map((p) => (
                  <tr key={p.id}>
                    <td>{p.puzzle_date}</td>
                    <td>{p.games?.title || p.id}</td>
                    <td style={{ color: p.is_published ? 'var(--lime)' : 'var(--muted)' }}>{p.is_published ? 'Published' : 'Draft'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'players' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Display Name</th><th>Username</th><th>Guest</th><th>Joined</th></tr></thead>
            <tbody>
              {players.map((pl) => (
                <tr key={pl.id}>
                  <td>{pl.display_name}</td>
                  <td>{pl.username || '—'}</td>
                  <td>{pl.is_guest ? 'Guest' : 'Linked'}</td>
                  <td className="muted">{new Date(pl.created_at).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Type</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td>{r.target_type}</td>
                  <td>{r.reason}</td>
                  <td>{r.status}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateReport(r.id, 'resolved')}>Resolve</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Key</th><th>Value</th><th>Public</th></tr></thead>
            <tbody>
              {settings.map((s) => (
                <tr key={s.key}>
                  <td><code>{s.key}</code></td>
                  <td><code>{JSON.stringify(s.value)}</code></td>
                  <td>{s.is_public ? 'Yes' : 'Private'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Metadata</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="muted">{new Date(l.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                  <td><code>{l.action}</code></td>
                  <td>{l.entity_type}</td>
                  <td><code>{JSON.stringify(l.metadata)}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
