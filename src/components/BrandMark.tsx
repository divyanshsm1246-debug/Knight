import React, { useEffect, useState } from 'react';
import { useKnight } from '../context/KnightContext';
import type { User } from '../types/knight';

export const BrandMark: React.FC<{ large?: boolean; showClock?: boolean }> = ({
  large = false,
  showClock = true,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!showClock) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [showClock]);

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <div
      className="brand"
      style={
        large
          ? { marginBottom: 32, justifyContent: 'center', position: 'relative', zIndex: 10, fontSize: '1.5rem' }
          : undefined
      }
    >
      <svg
        className="brand-icon"
        style={large ? { width: 34, height: 34 } : undefined}
        viewBox="0 0 100 100"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M50 6 L94 27 L94 73 L50 94 L6 73 L6 27 Z" />
        <path d="M6 27 L50 48 L94 27" />
        <path d="M50 48 L50 94" />
        <path d="M50 6 L50 48" strokeWidth="2.4" strokeOpacity=".38" />
        <path d="M28 16.5 L28 58" strokeWidth="2.4" strokeOpacity=".3" />
        <path d="M72 16.5 L72 58" strokeWidth="2.4" strokeOpacity=".3" />
        <circle cx="50" cy="6" r="2.6" fill="currentColor" stroke="none" />
        <circle cx="94" cy="27" r="2.2" fill="currentColor" stroke="none" opacity=".7" />
        <circle cx="6" cy="27" r="2.2" fill="currentColor" stroke="none" opacity=".7" />
      </svg>
      <span>Knight</span>
      {showClock && (
        <span className="knight-clock" aria-label="Current time">
          {timeStr}
          <small>{dateStr}</small>
        </span>
      )}
    </div>
  );
};

export const UserAvatar: React.FC<{ user: User | null | undefined; size?: number }> = ({ user, size = 34 }) => {
  const { userAvatarMarkup } = useKnight();
  const av = userAvatarMarkup(user);

  if (av.type === 'img') {
    return (
      <img
        src={av.src}
        alt={user?.username || 'Knight'}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      />
    );
  }
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'rgba(255,255,255,0.06)',
        border: '1px solid var(--panel-border)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--accent-gold)',
        flexShrink: 0,
        padding: Math.max(4, Math.floor(size * 0.18)),
      }}
      dangerouslySetInnerHTML={{ __html: av.src }}
    />
  );
};
