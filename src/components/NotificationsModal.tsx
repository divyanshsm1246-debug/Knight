import React, { useState } from 'react';
import { Bell, BellOff, X } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { timeAgo } from '../utils/crypto';
import type { NotificationItem, PageId } from '../types/knight';

function notifCategory(n: NotificationItem): { tag: string; accent: string } {
  const s = `${n.title} ${n.desc}`.toLowerCase();
  if (s.includes('friend') || s.includes('request')) return { tag: 'Social', accent: '#6C9A8B' };
  if (s.includes('message') || s.includes('chat')) return { tag: 'Message', accent: '#5B8FB9' };
  if (s.includes('error') || s.includes('fail')) return { tag: 'Alert', accent: '#D96C5B' };
  if (s.includes('project') || s.includes('deploy') || s.includes('timer')) return { tag: 'Workspace', accent: '#F3C623' };
  return { tag: 'System', accent: '#F3C623' };
}

export const NotificationsModal: React.FC = () => {
  const {
    activeModal,
    closeModal,
    currentUser,
    data,
    markAllNotifsRead,
    deleteNotif,
    clearNotifs,
    navigate,
  } = useKnight();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (activeModal !== 'notifications' || !currentUser) return null;

  const list = data.notifications[currentUser.id] || [];
  const unreadCount = list.filter((n) => !n.read).length;
  const shown = filter === 'unread' ? list.filter((n) => !n.read) : list;

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" style={{ maxWidth: 520, padding: '26px 28px' }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal} aria-label="Close">
          <X size={20} />
        </button>

        <div className="notif-head">
          <h2 className="notif-h2">Notifications</h2>
          <p className="notif-sub">
            {list.length === 0
              ? 'All quiet across your workspace'
              : `${unreadCount} unread · ${list.length} total`}
          </p>
        </div>

        <div className="notif-filters">
          <button
            type="button"
            className={`notif-filter ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            type="button"
            className={`notif-filter ${filter === 'unread' ? 'active' : ''}`}
            onClick={() => setFilter('unread')}
          >
            Unread {unreadCount > 0 && <span className="notif-filter-count">{unreadCount}</span>}
          </button>
          <div className="notif-head-actions">
            <button type="button" className="notif-action" onClick={markAllNotifsRead}>
              Mark all read
            </button>
            <button type="button" className="notif-action danger" onClick={clearNotifs}>
              Clear
            </button>
          </div>
        </div>

        <div className="notif-list">
          {shown.length === 0 ? (
            <div className="notif-empty">
              <BellOff size={28} />
              <p>{filter === 'unread' ? 'No unread notifications' : "You're all caught up"}</p>
            </div>
          ) : (
            shown.map((n) => {
              const cat = notifCategory(n);
              return (
                <div
                  key={n.id}
                  className={`notif-card ${n.read ? '' : 'is-unread'}`}
                  style={{ '--notif-accent': cat.accent } as React.CSSProperties}
                  onClick={() => {
                    if (n.route) {
                      closeModal();
                      navigate(n.route as PageId);
                    }
                  }}
                >
                  <div className="notif-icon">
                    <Bell size={16} />
                  </div>
                  <div className="notif-body">
                    <div className="notif-title-row">
                      <span className="notif-title">{n.title}</span>
                      <span className="notif-tag">{cat.tag}</span>
                      {!n.read && <span className="notif-dot" />}
                    </div>
                    <div className="notif-desc">{n.desc}</div>
                    <div className="notif-time">{timeAgo(n.at)}</div>
                  </div>
                  <button
                    type="button"
                    className="notif-x"
                    aria-label="Dismiss notification"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotif(n.id);
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
