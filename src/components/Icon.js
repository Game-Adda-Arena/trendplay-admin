'use client';

import { useState } from 'react';

const ICON_MAP = {
  'cat-all': { path: 'categories/cat-all', emoji: '📊' },
  'cat-trending': { path: 'categories/cat-trending', emoji: '🔥' },
  'nav-games': { path: 'nav/nav-games', emoji: '🎮' },
  'nav-daily': { path: 'nav/nav-daily', emoji: '📅' },
  'cat-movies': { path: 'categories/cat-movies', emoji: '🎬' },
  'cat-word': { path: 'categories/cat-word', emoji: '🔤' },
  'menu-blog': { path: 'menu/menu-blog', emoji: '📝' },
  'task-win': { path: 'tasks/task-win', emoji: '🏅' },
  'nav-multiplayer': { path: 'nav/nav-multiplayer', emoji: '👤' },
  'nav-leaderboard': { path: 'nav/nav-leaderboard', emoji: '🏆' },
  'lobby-online': { path: 'lobby/lobby-online', emoji: '👥' },
  'ui-resign': { path: 'ui/ui-resign', emoji: '🚩' },
  'ui-settings': { path: 'ui/ui-settings', emoji: '⚙️' },
  'menu-privacy': { path: 'menu/menu-privacy', emoji: '🛡️' },
  'nav-shop': { path: 'nav/nav-shop', emoji: '🛒' },
  'ui-gift': { path: 'ui/ui-gift', emoji: '🎁' },
  'ui-coin': { path: 'ui/ui-coin', emoji: '🪙' },
  'ui-trophy': { path: 'ui/ui-trophy', emoji: '🏆' },
  'ach-first-blood': { path: 'achievements/ach-first-blood', emoji: '⚔️' },
  'ach-on-fire': { path: 'achievements/ach-on-fire', emoji: '🔥' },
  'ach-trigger-discipline': { path: 'achievements/ach-trigger-discipline', emoji: '⚡' },
  'ach-room-champion': { path: 'achievements/ach-room-champion', emoji: '🏆' },
  'ach-unstoppable': { path: 'achievements/ach-unstoppable', emoji: '🦅' },
  'ach-arena-specialist': { path: 'achievements/ach-arena-specialist', emoji: '💎' },
  'ui-streak': { path: 'ui/ui-streak', emoji: '🔥' },
  'task-lock': { path: 'tasks/task-lock', emoji: '🔒' }
};

export default function Icon({ name, size = 20, alt = '', className = '', style }) {
  const [failed, setFailed] = useState(false);
  const entry = ICON_MAP[name];
  if (!entry || failed) {
    return (
      <span
        className={className}
        aria-hidden={alt === '' ? 'true' : undefined}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, fontSize: Math.round(size * 0.8), lineHeight: 1, ...style }}
      >
        {entry?.emoji || '•'}
      </span>
    );
  }
  const px = size <= 48 ? 96 : 192;
  return (
    <img
      src={entry.path.startsWith('http') ? entry.path : `/artwork/${entry.path}-${px}.webp`}
      alt={alt}
      aria-hidden={alt === '' ? 'true' : undefined}
      width={size}
      height={size}
      draggable={false}
      loading="lazy"
      className={className}
      style={{ width: size, height: size, objectFit: 'cover', borderRadius: '20%', display: 'inline-block', flexShrink: 0, ...style }}
      onError={() => setFailed(true)}
    />
  );
}
