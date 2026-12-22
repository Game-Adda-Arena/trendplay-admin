'use client';

import { useState } from 'react';

const GAME_OPTIONS = ['all', 'jackaroo', 'ludo', 'chess', 'tic-tac-toe', 'dots-and-boxes'];
const BADGE_OPTIONS = ['', 'New', 'Hot', 'Limited', 'Popular', 'Festival'];

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export default function ShopManagerTab({ items, banners, token, adminApi, onReload, onNotify }) {
  const [subTab, setSubTab] = useState('items');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bannerForm, setBannerForm] = useState(null);

  const PAGE_SIZE = 10;
  const filteredItems = (items || []).filter((it) => {
    if (catFilter && it.category !== catFilter) return false;
    if (statusFilter && it.status !== statusFilter) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openNewItem(template = null) {
    const now = new Date();
    const in7d = new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 16);
    setIsNew(true);
    setEditing({
      id: '',
      category: 'marble',
      name: '',
      description: '',
      price: 150,
      sale_price: '',
      sale_ends_at: '',
      image_path: '',
      imageUrl: '',
      badge: template === 'festival' ? 'Festival' : template === 'limited' ? 'Limited' : template === 'weekly' ? 'New' : '',
      featured: false,
      daily_offer: false,
      games: ['all'],
      hint_slug: '',
      style: { base: '#FF2EA6', glow: '#00E5FF', ring: '#FFFFFF', shine: 0.6, pattern: 'none' },
      global_free_until: '',
      status: 'draft',
      starts_at: '',
      ends_at: template === 'festival' || template === 'limited' ? in7d : '',
      sort_order: 100
    });
  }

  async function handleUpload(e, kind) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setBusy(true);
        const slug = kind === 'banner' ? `banner-${Date.now()}` : editing?.id || slugify(editing?.name) || `item-${Date.now()}`;
        const res = await adminApi('/api/admin/shop/upload-url', {
          token,
          method: 'POST',
          body: { kind, id: slug, dataUrl: reader.result }
        });
        if (kind === 'banner') {
          setBannerForm((prev) => ({ ...prev, image_path: res.path, imageUrl: res.imageUrl }));
        } else {
          setEditing((prev) => ({ ...prev, image_path: res.path, imageUrl: res.imageUrl }));
        }
        onNotify('Image uploaded & optimized.');
      } catch (err) {
        onNotify(err.message || 'Upload failed', 'err');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    if (!editing) return;
    try {
      setBusy(true);
      const payload = {
        ...(isNew ? { id: editing.id || slugify(editing.name) } : {}),
        category: editing.category,
        name: editing.name,
        description: editing.description || '',
        price: Number(editing.price),
        sale_price: editing.sale_price === '' || editing.sale_price === null ? null : Number(editing.sale_price),
        sale_ends_at: editing.sale_ends_at ? new Date(editing.sale_ends_at).toISOString() : null,
        image_path: editing.image_path || null,
        badge: editing.badge || null,
        featured: Boolean(editing.featured),
        daily_offer: Boolean(editing.daily_offer),
        games: editing.games?.length ? editing.games : ['all'],
        hint_slug: editing.category === 'hint' ? editing.hint_slug || null : null,
        style: editing.style || {},
        global_free_until: editing.global_free_until ? new Date(editing.global_free_until).toISOString() : null,
        status: editing.status,
        starts_at: editing.starts_at ? new Date(editing.starts_at).toISOString() : null,
        ends_at: editing.ends_at ? new Date(editing.ends_at).toISOString() : null,
        sort_order: Number(editing.sort_order || 100)
      };

      if (isNew) {
        await adminApi('/api/admin/shop/items', { token, method: 'POST', body: payload });
        onNotify(`Created item ${payload.name}`);
      } else {
        await adminApi(`/api/admin/shop/items/${editing.id}`, { token, method: 'PATCH', body: payload });
        onNotify(`Updated item ${payload.name}`);
      }
      setEditing(null);
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Save failed', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveBanner(e) {
    e.preventDefault();
    if (!bannerForm) return;
    try {
      setBusy(true);
      const payload = {
        title: bannerForm.title,
        subtitle: bannerForm.subtitle || '',
        image_path: bannerForm.image_path,
        item_id: bannerForm.item_id || null,
        starts_at: bannerForm.starts_at ? new Date(bannerForm.starts_at).toISOString() : null,
        ends_at: bannerForm.ends_at ? new Date(bannerForm.ends_at).toISOString() : null,
        sort_order: Number(bannerForm.sort_order || 100),
        status: bannerForm.status || 'draft'
      };
      if (bannerForm.id) {
        await adminApi(`/api/admin/shop/banners/${bannerForm.id}`, { token, method: 'PATCH', body: payload });
      } else {
        await adminApi('/api/admin/shop/banners', { token, method: 'POST', body: payload });
      }
      setBannerForm(null);
      onNotify('Banner saved');
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Banner save failed', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`btn btn-sm ${subTab === 'items' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSubTab('items')}>
            Items ({items?.length || 0})
          </button>
          <button type="button" className={`btn btn-sm ${subTab === 'banners' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSubTab('banners')}>
            Banners ({banners?.length || 0})
          </button>
        </div>

        {subTab === 'items' ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openNewItem()}>+ New Item</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openNewItem('festival')}>Festival Drop</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openNewItem('limited')}>Limited 7d</button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setBannerForm({ title: '', subtitle: '', image_path: '', item_id: '', starts_at: '', ends_at: '', sort_order: 100, status: 'live' })}
          >
            + New Banner
          </button>
        )}
      </div>

      {subTab === 'items' && (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <select className="input" style={{ maxWidth: 180 }} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              <option value="marble">Marbles</option>
              <option value="board">Boards</option>
              <option value="cardback">Card Backs</option>
              <option value="hint">Hints</option>
            </select>
            <select className="input" style={{ maxWidth: 180 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="live">Live</option>
              <option value="draft">Draft</option>
              <option value="hidden">Hidden</option>
              <option value="retired">Retired</option>
            </select>
          </div>

          <div className="panel table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Games</th>
                  <th>Status</th>
                  <th>Owned / Gifts</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((it) => {
                  const thumb =
                    it.imageUrl ||
                    (it.category === 'avatar'
                      ? `/artwork/avatars/${it.id}-96.webp`
                      : it.category === 'cardback'
                        ? `/artwork/shop/${it.id}.webp`
                        : it.category === 'hint' && !['hint-shabd-guess', 'hint-lock-code', 'hint-emoji-film'].includes(it.id)
                          ? '/artwork/ui/ui-hint-96.webp'
                          : `/artwork/shop/${it.id}.jpg`);
                  return (
                  <tr key={it.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          src={thumb}
                          alt=""
                          width="36"
                          height="36"
                          style={{ borderRadius: 8, objectFit: 'cover', background: '#140D24' }}
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                        <div>
                          <strong>{it.name}</strong>
                          <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>{it.id}</div>
                        </div>
                      </div>
                    </td>
                    <td>{it.category}</td>
                    <td>
                      {it.sale_price !== null && it.sale_price !== undefined ? (
                        <span><s style={{ opacity: 0.6 }}>{it.price}</s> <strong>{it.sale_price}</strong></span>
                      ) : it.price}
                    </td>
                    <td style={{ fontSize: '0.78rem' }}>{(it.games || ['all']).join(', ')}</td>
                    <td><span className="admin-badge">{it.status}</span></td>
                    <td>{it.ownedCount || 0} / {it.activeGrantsCount || 0}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setIsNew(false);
                            setEditing({
                              ...it,
                              sale_price: it.sale_price ?? '',
                              sale_ends_at: it.sale_ends_at ? it.sale_ends_at.slice(0, 16) : '',
                              starts_at: it.starts_at ? it.starts_at.slice(0, 16) : '',
                              ends_at: it.ends_at ? it.ends_at.slice(0, 16) : '',
                              global_free_until: it.global_free_until ? it.global_free_until.slice(0, 16) : '',
                              badge: it.badge || ''
                            });
                          }}
                        >
                          Edit
                        </button>
                        {it.status === 'draft' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await adminApi(`/api/admin/shop/items/${it.id}`, { token, method: 'DELETE' });
                              onNotify(`Deleted draft ${it.id}`);
                              await onReload();
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredItems.length > PAGE_SIZE && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                <span className="muted" style={{ fontSize: '0.82rem' }}>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} items
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    ← Prev
                  </button>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Page {safePage} of {totalPages}
                  </span>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {subTab === 'banners' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {(banners || []).map((b) => (
            <div key={b.id} className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {b.imageUrl && <img src={b.imageUrl} alt="" width="120" height="45" style={{ borderRadius: 8, objectFit: 'cover' }} />}
                <div>
                  <strong>{b.title}</strong>
                  <div style={{ fontSize: '0.78rem', opacity: 0.75 }}>{b.subtitle} · {b.status}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBannerForm({ ...b, starts_at: b.starts_at?.slice(0, 16) || '', ends_at: b.ends_at?.slice(0, 16) || '' })}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await adminApi(`/api/admin/shop/banners/${b.id}`, { token, method: 'DELETE' });
                    onNotify('Banner deleted');
                    await onReload();
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <form onSubmit={handleSaveItem} className="panel" style={{ display: 'grid', gap: 12, borderColor: '#FF2EA6' }}>
          <h3 style={{ margin: 0 }}>{isNew ? 'Create Shop Item' : `Edit: ${editing.id}`}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <input className="input" placeholder="Name (2-40 chars)" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value, ...(isNew ? { id: slugify(e.target.value) } : {}) })} required />
            <input className="input" placeholder="Item ID (slug)" value={editing.id} disabled={!isNew} onChange={(e) => setEditing({ ...editing, id: slugify(e.target.value) })} required />
            <select className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
              <option value="marble">Marble</option>
              <option value="board">Board</option>
              <option value="cardback">Card Back</option>
              <option value="hint">Hint</option>
            </select>
            <select className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
              <option value="draft">Draft</option>
              <option value="live">Live</option>
              <option value="hidden">Hidden</option>
              <option value="retired">Retired</option>
            </select>
            <input className="input" type="number" min="0" max="100000" placeholder="Price" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} required />
            <input className="input" type="number" min="0" max="100000" placeholder="Sale Price (optional)" value={editing.sale_price} onChange={(e) => setEditing({ ...editing, sale_price: e.target.value })} />
            <select className="input" value={editing.badge} onChange={(e) => setEditing({ ...editing, badge: e.target.value })}>
              {BADGE_OPTIONS.map((b) => <option key={b} value={b}>{b || 'No Badge'}</option>)}
            </select>
            <input className="input" type="datetime-local" title="Free for everyone until" value={editing.global_free_until} onChange={(e) => setEditing({ ...editing, global_free_until: e.target.value })} />
          </div>
          <input className="input" placeholder="Short description (<=120 chars)" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>Games:</span>
            {GAME_OPTIONS.map((g) => {
              const checked = (editing.games || []).includes(g);
              return (
                <label key={g} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem' }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      const cur = editing.games || [];
                      const next = checked ? cur.filter((x) => x !== g) : g === 'all' ? ['all'] : [...cur.filter((x) => x !== 'all'), g];
                      setEditing({ ...editing, games: next.length ? next : ['all'] });
                    }}
                  />
                  {g}
                </label>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="btn btn-secondary btn-sm">
              Upload Art (512×512+)
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => handleUpload(e, editing.category === 'cardback' ? 'cardback' : 'item')} />
            </label>
            {editing.imageUrl && <img src={editing.imageUrl} alt="" width="48" height="48" style={{ borderRadius: 10, objectFit: 'cover' }} />}
            <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: '0.82rem' }}>
              <input type="checkbox" checked={Boolean(editing.featured)} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} />
              Featured
            </label>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving...' : 'Save Item'}</button>
          </div>
        </form>
      )}

      {bannerForm && (
        <form onSubmit={handleSaveBanner} className="panel" style={{ display: 'grid', gap: 10, borderColor: '#00E5FF' }}>
          <h3 style={{ margin: 0 }}>{bannerForm.id ? 'Edit Banner' : 'New Promo Banner'}</h3>
          <input className="input" placeholder="Banner Title" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} required />
          <input className="input" placeholder="Subtitle" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="input" style={{ maxWidth: 200 }} value={bannerForm.item_id || ''} onChange={(e) => setBannerForm({ ...bannerForm, item_id: e.target.value })}>
              <option value="">No linked item</option>
              {(items || []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <select className="input" style={{ maxWidth: 140 }} value={bannerForm.status} onChange={(e) => setBannerForm({ ...bannerForm, status: e.target.value })}>
              <option value="live">Live</option>
              <option value="draft">Draft</option>
              <option value="hidden">Hidden</option>
            </select>
            <label className="btn btn-secondary btn-sm">
              Upload 8:3 Banner
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => handleUpload(e, 'banner')} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBannerForm(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Banner</button>
          </div>
        </form>
      )}
    </div>
  );
}
