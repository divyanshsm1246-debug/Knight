import React, { useMemo, useState } from 'react';
import { Copy, MapPin, MessageSquare, Radar, UserPlus } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { UserAvatar } from '../components/BrandMark';
import { formatDistance, haversineMeters } from '../utils/crypto';

export const SocialPage: React.FC = () => {
  const {
    currentUser,
    users,
    data,
    sendFriendRequest,
    respondFriendRequest,
    updatePresence,
    navigate,
    openModal,
    showToast,
  } = useKnight();

  const [lookup, setLookup] = useState('');
  const [myLoc, setMyLoc] = useState<{ lat: number; lng: number } | null>(null);

  if (!currentUser) return null;

  const incoming = data.friendRequests.filter((r) => r.to === currentUser.id && r.status === 'pending');
  const friends = currentUser.friends.map((id) => users[id]).filter(Boolean);

  const nearbyUsers = useMemo(() => {
    if (!myLoc) return [];
    return Object.entries(data.presence)
      .filter(([uid]) => uid !== currentUser.id && users[uid])
      .map(([uid, pres]) => ({
        user: users[uid],
        dist: haversineMeters(myLoc.lat, myLoc.lng, pres.lat, pres.lng),
      }))
      .sort((a, b) => a.dist - b.dist);
  }, [currentUser.id, data.presence, myLoc, users]);

  const scanNearby = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation unsupported', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setMyLoc(coords);
        updatePresence(coords.lat, coords.lng, pos.coords.accuracy);
        showToast('Nearby radar updated');
      },
      () => showToast('Location permission denied', true)
    );
  };

  return (
    <div className="knight-page">
      <PageTopbar title="Social & Nearby Knights" />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        {/* My Identity + Add Friend */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 10px' }}>Your Social ID</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <span className="social-id-chip" style={{ fontSize: '1rem', padding: '6px 14px' }}>
              {currentUser.socialId}
            </span>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                navigator.clipboard?.writeText(currentUser.socialId);
                showToast('Copied Social ID');
              }}
            >
              <Copy size={14} /> Copy
            </button>
          </div>

          <h4 style={{ margin: '0 0 8px', fontSize: '.9rem' }}>Send Friend Request</h4>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="k-input font-mono"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder="KNT-XXXXXX"
            />
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                const res = sendFriendRequest(lookup);
                if (!res.ok) showToast(res.msg, true);
                else setLookup('');
              }}
            >
              <UserPlus size={14} /> Add
            </button>
          </div>

          {incoming.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div className="font-mono" style={{ fontSize: '.7rem', color: 'var(--accent-gold)', marginBottom: 8 }}>
                INCOMING REQUESTS ({incoming.length})
              </div>
              {incoming.map((r) => (
                <div key={r.id} className="friend-row" style={{ marginBottom: 6 }}>
                  <span>{users[r.from]?.username || r.from}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="repo-btn small on" onClick={() => respondFriendRequest(r.id, true)}>
                      Accept
                    </button>
                    <button type="button" className="repo-btn small danger" onClick={() => respondFriendRequest(r.id, false)}>
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Friends List */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 12px' }}>Friends ({friends.length})</h3>
          {friends.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '.85rem' }}>
              Share your Social ID with collaborators to connect across Knight.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {friends.map((f) => (
                <div key={f.id} className="friend-row">
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                    onClick={() => openModal('publicProfile', { publicUserId: f.id })}
                  >
                    <UserAvatar user={f} size={32} />
                    <div>
                      <strong>{f.username}</strong>
                      <div style={{ fontSize: '.72rem', color: 'var(--text-tertiary)' }}>{f.socialId}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => navigate('commPage', { chatPeerId: f.id })}
                  >
                    <MessageSquare size={13} /> Chat
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Nearby Knights GPS Radar */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Radar size={18} style={{ color: 'var(--accent-green)' }} /> Nearby Knights
            </h3>
            <button type="button" className="nav-cta" onClick={scanNearby}>
              <MapPin size={14} /> Scan GPS
            </button>
          </div>
          {!myLoc ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '.84rem' }}>
              Tap Scan GPS to broadcast your session presence and find nearby Knights.
            </p>
          ) : nearbyUsers.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '.84rem' }}>
              Your coordinates ({myLoc.lat.toFixed(3)}, {myLoc.lng.toFixed(3)}) are active. No other peers nearby yet.
            </p>
          ) : (
            nearbyUsers.map(({ user, dist }) => (
              <div key={user.id} className="friend-row" style={{ marginBottom: 8 }}>
                <span>{user.username}</span>
                <span className="social-id-chip">{formatDistance(dist)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
