'use client';

import { useState } from 'react';
import PaginationBar, { paginateList } from './PaginationBar';

export default function GiftsTab({ items, grants, players, token, adminApi, onReload, onNotify, prefillUser = '' }) {
  const [giftPage, setGiftPage] = useState(1);
  const [itemId, setItemId] = useState(items?.[0]?.id || 'marble-gold');
  const [targetType, setTargetType] = useState(prefillUser ? 'single' : 'single');
  const [singleTarget, setSingleTarget] = useState(prefillUser);
  const [bulkText, setBulkText] = useState('');
  const [cohortType, setCohortType] = useState('played_game');
  const [cohortSlug, setCohortSlug] = useState('jackaroo');
  const [cohortDays, setCohortDays] = useState(7);
  const [days, setDays] = useState(7);
  const [note, setNote] = useState('');
  const [autoEquip, setAutoEquip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);

  const giftableItems = (items || []).filter((i) => i.status === 'live' || i.status === 'retired');
  const endsPreview = new Date(Date.now() + Number(days || 1) * 86400000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  async function handleGiveGift(e) {
    e.preventDefault();
    try {
      setBusy(true);
      if (targetType === 'everyone') {
        const untilIso = new Date(Date.now() + Number(days) * 86400000).toISOString();
        await adminApi(`/api/admin/shop/items/${itemId}`, {
          token,
          method: 'PATCH',
          body: { global_free_until: untilIso }
        });
        onNotify(`Set ${itemId} free for everyone until ${endsPreview} IST`);
        await onReload();
        return;
      }

      const target = {};
      if (targetType === 'single') {
        const val = singleTarget.trim();
        if (!val) throw new Error('Enter username, email, or user UUID');
        if (/^[0-9a-f-]{36}$/i.test(val)) target.userIds = [val];
        else if (val.includes('@')) target.emails = [val];
        else target.usernames = [val];
      } else if (targetType === 'bulk') {
        const lines = bulkText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).slice(0, 500);
        target.emails = lines.filter((l) => l.includes('@'));
        target.usernames = lines.filter((l) => !l.includes('@') && !/^[0-9a-f-]{36}$/i.test(l));
        target.userIds = lines.filter((l) => /^[0-9a-f-]{36}$/i.test(l));
      } else if (targetType === 'cohort') {
        target.cohort = { type: cohortType, gameSlug: cohortSlug, days: Number(cohortDays) };
      }

      const res = await adminApi('/api/admin/shop/grants', {
        token,
        method: 'POST',
        body: { itemId, days: Number(days), note, autoEquip, target }
      });
      setSummary(res);
      onNotify(`Granted: ${res.granted}, Extended: ${res.extended}, Skipped: ${res.skipped?.length || 0}`);
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Gift failed', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <form onSubmit={handleGiveGift} className="panel" style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Give a Timed Gift</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <select className="input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            {giftableItems.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.category})</option>)}
          </select>
          <select className="input" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
            <option value="single">Single Player</option>
            <option value="bulk">Pasted List (max 500)</option>
            <option value="cohort">Player Cohort</option>
            <option value="everyone">Everyone (global free promo)</option>
          </select>
          <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[1, 3, 7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
          </select>
        </div>

        {targetType === 'single' && (
          <input
            className="input"
            list="admin-players-datalist"
            placeholder="Username, email, or UUID"
            value={singleTarget}
            onChange={(e) => setSingleTarget(e.target.value)}
          />
        )}
        <datalist id="admin-players-datalist">
          {(players || []).slice(0, 100).map((p) => (
            <option key={p.id} value={p.username || p.email || p.id} />
          ))}
        </datalist>

        {targetType === 'bulk' && (
          <textarea className="input" rows={3} placeholder="Paste usernames, emails, or UUIDs (comma or newline separated)" value={bulkText} onChange={(e) => setBulkText(e.target.value)} />
        )}

        {targetType === 'cohort' && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <select className="input" style={{ maxWidth: 200 }} value={cohortType} onChange={(e) => setCohortType(e.target.value)}>
              <option value="played_game">Played Game</option>
              <option value="joined_days">Joined Recently</option>
            </select>
            {cohortType === 'played_game' && (
              <input className="input" style={{ maxWidth: 180 }} placeholder="game slug (e.g. jackaroo)" value={cohortSlug} onChange={(e) => setCohortSlug(e.target.value)} />
            )}
            <input className="input" style={{ maxWidth: 140 }} type="number" min="1" max="90" value={cohortDays} onChange={(e) => setCohortDays(e.target.value)} />
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="input" style={{ flex: 1 }} placeholder="Private admin note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: '0.82rem' }}>
            <input type="checkbox" checked={autoEquip} onChange={(e) => setAutoEquip(e.target.checked)} />
            Auto-equip
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: '0.8rem', opacity: 0.78 }}>Ends: {endsPreview} IST</span>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Sending...' : 'Send Gift'}</button>
        </div>

        {summary && (
          <div style={{ fontSize: '0.82rem', padding: '8px 12px', borderRadius: 8, background: 'rgba(197,243,106,0.12)' }}>
            Granted: <strong>{summary.granted}</strong> · Extended: <strong>{summary.extended}</strong> · Skipped: <strong>{summary.skipped?.length || 0}</strong>
          </div>
        )}
      </form>

      <div className="panel table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Item</th>
              <th>Ends At</th>
              <th>Note</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(() => {
              const pagedGrants = paginateList(grants || [], giftPage);
              return pagedGrants.items.map((g) => (
              <tr key={g.id}>
                <td>{g.player?.username || g.player?.email || g.user_id}</td>
                <td>{g.shop_items?.name || g.item_id}</td>
                <td>{new Date(g.expires_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                <td style={{ fontSize: '0.78rem', opacity: 0.8 }}>{g.note || '—'}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={async () => {
                        await adminApi(`/api/admin/shop/grants/${g.id}`, { token, method: 'PATCH', body: { days: 7 } });
                        onNotify('Extended grant +7 days');
                        await onReload();
                      }}
                    >
                      +7d
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={async () => {
                        await adminApi(`/api/admin/shop/grants/${g.id}`, { token, method: 'DELETE' });
                        onNotify('Grant revoked');
                        await onReload();
                      }}
                    >
                      Revoke
                    </button>
                  </div>
                </td>
              </tr>
              ));
            })()}
          </tbody>
        </table>
        {(() => {
          const pagedGrants = paginateList(grants || [], giftPage);
          return (
            <PaginationBar
              safePage={pagedGrants.safePage}
              totalPages={pagedGrants.totalPages}
              totalCount={pagedGrants.totalCount}
              startNum={pagedGrants.startNum}
              endNum={pagedGrants.endNum}
              onPageChange={setGiftPage}
            />
          );
        })()}
      </div>
    </div>
  );
}
