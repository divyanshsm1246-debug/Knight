import React, { useMemo, useState } from 'react';
import { MessageSquare, Send, Video } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { UserAvatar } from '../components/BrandMark';
import { timeAgo } from '../utils/crypto';

export const CommPage: React.FC = () => {
  const {
    currentUser,
    users,
    data,
    chatPeerId,
    setChatPeerId,
    sendChatMessage,
    startCallWithPeer,
    navigate,
  } = useKnight();

  const [msgText, setMsgText] = useState('');

  const friends = useMemo(
    () => (currentUser?.friends || []).map((id) => users[id]).filter(Boolean),
    [currentUser?.friends, users]
  );

  const selectedPeer = (chatPeerId && users[chatPeerId]) || friends[0] || null;
  const roomKey = currentUser && selectedPeer ? [currentUser.id, selectedPeer.id].sort().join('_') : '';
  const messages = roomKey ? data.messages[roomKey] || [] : [];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !msgText.trim()) return;
    sendChatMessage(selectedPeer.id, msgText);
    setMsgText('');
  };

  return (
    <div className="knight-page">
      <PageTopbar
        title="Communication"
        right={
          <button type="button" className="repo-btn" onClick={() => navigate('socialPage')}>
            Manage Friends
          </button>
        }
      />

      <div className="term-layout">
        <aside className="term-sidebar">
          <div className="font-mono" style={{ fontSize: '.68rem', color: 'var(--text-tertiary)', marginBottom: 8 }}>
            FRIENDS ({friends.length})
          </div>
          {friends.length === 0 ? (
            <p style={{ fontSize: '.8rem', color: 'var(--text-tertiary)' }}>
              Add friends via Social ID in Social & Nearby to start chatting.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {friends.map((f) => {
                const online = Date.now() - (f.lastSeen || 0) < 300000;
                return (
                  <div
                    key={f.id}
                    className={`term-file-row ${selectedPeer?.id === f.id ? 'is-active' : ''}`}
                    onClick={() => setChatPeerId(f.id)}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: online ? '#4fd18f' : '#687076',
                        flexShrink: 0,
                      }}
                    />
                    <UserAvatar user={f} size={24} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.username}</span>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        <div className="term-main">
          {!selectedPeer ? (
            <div style={{ padding: 48, textAlign: 'center', border: '1px solid var(--panel-border)', borderRadius: 18, color: 'var(--text-tertiary)' }}>
              <MessageSquare size={32} style={{ margin: '0 auto 10px' }} />
              Select a friend or add a peer in Social & Nearby to message or start a Video + Code call.
              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="nav-cta"
                  onClick={() => startCallWithPeer(currentUser?.id || 'local')}
                >
                  <Video size={15} /> Test Solo Video + Code Studio
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="friend-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <UserAvatar user={selectedPeer} size={38} />
                  <div>
                    <strong>{selectedPeer.username}</strong>
                    <div style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>{selectedPeer.socialId}</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="nav-cta"
                  onClick={() => startCallWithPeer(selectedPeer.id)}
                >
                  <Video size={15} /> Video + Code
                </button>
              </div>

              <div
                style={{
                  background: 'var(--panel-bg)',
                  border: '1px solid var(--panel-border)',
                  borderRadius: 16,
                  padding: 16,
                  minHeight: 320,
                  maxHeight: '50vh',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {messages.length === 0 ? (
                  <p style={{ color: 'var(--text-tertiary)', margin: 'auto', fontSize: '.86rem' }}>
                    Say hello to {selectedPeer.username}!
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.from === currentUser?.id;
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: mine ? 'flex-end' : 'flex-start',
                          maxWidth: '75%',
                          background: mine ? 'rgba(243,198,35,0.14)' : 'rgba(255,255,255,0.05)',
                          border: '1px solid var(--panel-border)',
                          borderRadius: 14,
                          padding: '9px 13px',
                        }}
                      >
                        <div style={{ fontSize: '.86rem' }}>{m.text}</div>
                        <div style={{ fontSize: '.66rem', color: 'var(--text-tertiary)', marginTop: 4 }}>{timeAgo(m.at)}</div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="k-input"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={`Message ${selectedPeer.username}...`}
                />
                <button type="submit" className="nav-cta">
                  <Send size={14} /> Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
