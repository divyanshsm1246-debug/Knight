import React, { useEffect, useState } from 'react';
import { Copy, Edit2, LogOut, MessageSquare, UserPlus, X } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { SKELETON_AVATARS, makeOfflineKey } from '../utils/crypto';
import type { UserRole } from '../types/knight';
import { UserAvatar } from './BrandMark';

export const ProfileModal: React.FC = () => {
  const {
    activeModal,
    closeModal,
    openModal,
    currentUser,
    data,
    signOut,
    showToast,
    navigate,
    sendFriendRequest,
    respondFriendRequest,
  } = useKnight();
  const [friendCodeInput, setFriendCodeInput] = useState('');

  if (activeModal !== 'profile' || !currentUser) return null;

  const userProjects = Object.values(data.projects).filter((p) => p.ownerId === currentUser.id);
  const incomingReqs = data.friendRequests.filter((r) => r.to === currentUser.id && r.status === 'pending');

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal} aria-label="Close">
          <X size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <UserAvatar user={currentUser} size={64} />
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{currentUser.username}</h2>
              {currentUser.guest && (
                <span className="repo-vis" style={{ color: 'var(--accent-gold)' }}>
                  Guest
                </span>
              )}
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', margin: '4px 0' }}>
              {currentUser.role} · Level {currentUser.level}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
              <span className="social-id-chip">{currentUser.socialId}</span>
              <button
                type="button"
                className="repo-btn small"
                onClick={() => {
                  navigator.clipboard?.writeText(currentUser.socialId);
                  showToast('Social ID copied');
                }}
              >
                <Copy size={12} /> Copy ID
              </button>
            </div>
          </div>
        </div>

        {currentUser.bio && (
          <p style={{ marginTop: 14, color: 'var(--text-secondary)', fontSize: '.86rem', lineHeight: 1.5 }}>
            {currentUser.bio}
          </p>
        )}

        <div className="profile-stats">
          <div className="stat-box" onClick={() => { closeModal(); navigate('projectsPage'); }}>
            <div className="stat-val">{userProjects.length}</div>
            <div className="stat-label">Projects</div>
          </div>
          <div className="stat-box">
            <div className="stat-val">{currentUser.commits || 0}</div>
            <div className="stat-label">Commits</div>
          </div>
          <div className="stat-box" onClick={() => { closeModal(); navigate('socialPage'); }}>
            <div className="stat-val">{currentUser.friends.length}</div>
            <div className="stat-label">Friends</div>
          </div>
        </div>

        {incomingReqs.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div className="font-mono" style={{ fontSize: '.72rem', color: 'var(--text-tertiary)', marginBottom: 8 }}>
              PENDING FRIEND REQUESTS
            </div>
            {incomingReqs.map((req) => (
              <div key={req.id} className="friend-row" style={{ marginBottom: 6 }}>
                <span style={{ fontSize: '.85rem' }}>Request from {req.from}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="repo-btn small on" onClick={() => respondFriendRequest(req.id, true)}>
                    Accept
                  </button>
                  <button type="button" className="repo-btn small danger" onClick={() => respondFriendRequest(req.id, false)}>
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="friend-add-row">
          <input
            type="text"
            className="k-input"
            value={friendCodeInput}
            onChange={(e) => setFriendCodeInput(e.target.value)}
            placeholder="Add friend by Social ID (KNT-XXXXXX)"
          />
          <button
            type="button"
            className="nav-cta"
            onClick={() => {
              const res = sendFriendRequest(friendCodeInput);
              if (!res.ok) showToast(res.msg, true);
              else setFriendCodeInput('');
            }}
          >
            <UserPlus size={14} /> Add
          </button>
        </div>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--panel-border)' }}>
          <div className="font-mono" style={{ fontSize: '.72rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
            OFFLINE PORTABLE KEY
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="text"
              readOnly
              value={makeOfflineKey(currentUser)}
              className="k-input font-mono"
              style={{ fontSize: '.72rem', padding: '8px 10px' }}
            />
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                navigator.clipboard?.writeText(makeOfflineKey(currentUser));
                showToast('Offline key copied');
              }}
            >
              Copy
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" style={{ flex: 1, padding: '11px 16px' }} onClick={() => openModal('editProfile')}>
            <Edit2 size={15} /> Edit Profile
          </button>
          <button type="button" className="btn-secondary" style={{ flex: 1, padding: '11px 16px', color: 'var(--accent-coral)' }} onClick={signOut}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};

export const EditProfileModal: React.FC = () => {
  const { activeModal, openModal, currentUser, updateProfile } = useKnight();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('Coder');
  const [bio, setBio] = useState('');
  const [github, setGithub] = useState('');
  const [instagram, setInstagram] = useState('');
  const [discord, setDiscord] = useState('');
  const [website, setWebsite] = useState('');
  const [avatarIndex, setAvatarIndex] = useState(0);
  const [avatarCustom, setAvatarCustom] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (activeModal === 'editProfile' && currentUser) {
      setUsername(currentUser.username);
      setRole(currentUser.role);
      setBio(currentUser.bio || '');
      setGithub(currentUser.links?.github || '');
      setInstagram(currentUser.links?.instagram || '');
      setDiscord(currentUser.links?.discord || '');
      setWebsite(currentUser.links?.website || '');
      setAvatarIndex(currentUser.avatarIndex || 0);
      setAvatarCustom(currentUser.avatarCustom);
    }
  }, [activeModal, currentUser]);

  if (activeModal !== 'editProfile' || !currentUser) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      username: username.trim() || currentUser.username,
      role,
      bio: bio.trim(),
      avatarIndex,
      avatarCustom,
      links: {
        github: github.trim(),
        instagram: instagram.trim(),
        discord: discord.trim(),
        website: website.trim(),
      },
    });
    openModal('profile');
  };

  return (
    <div className="modal-overlay" onClick={() => openModal('profile')}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={() => openModal('profile')}>
          <X size={20} />
        </button>
        <h2 style={{ marginBottom: 16 }}>Edit Profile</h2>
        <form onSubmit={handleSave}>
          <div className="field">
            <span className="field-label">Emblem or Custom Photo</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <label className="upload-btn">
                Upload Image
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setAvatarCustom(String(r.result || ''));
                    r.readAsDataURL(f);
                  }}
                />
              </label>
              {avatarCustom && (
                <button type="button" className="repo-btn small" onClick={() => setAvatarCustom(undefined)}>
                  Use Skeleton Emblem
                </button>
              )}
            </div>
            <div className="avatar-grid">
              {SKELETON_AVATARS.map((svg, idx) => (
                <div
                  key={idx}
                  className={`avatar-item ${!avatarCustom && avatarIndex === idx ? 'selected' : ''}`}
                  onClick={() => {
                    setAvatarCustom(undefined);
                    setAvatarIndex(idx);
                  }}
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="ep-user">Username</label>
            <input id="ep-user" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="field">
            <span className="field-label">Primary Path</span>
            <div className="role-tabs">
              {(['Coder', 'Gamer', 'Both'] as UserRole[]).map((r) => (
                <div
                  key={r}
                  className={`role-tab ${role === r ? 'active' : ''}`}
                  onClick={() => setRole(r)}
                >
                  {r}
                </div>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="ep-bio">Bio</label>
            <textarea id="ep-bio" rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Builder, gamer, circuit tinkerer..." />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label htmlFor="ep-gh">GitHub</label>
              <input id="ep-gh" value={github} onChange={(e) => setGithub(e.target.value)} placeholder="handle" />
            </div>
            <div className="field">
              <label htmlFor="ep-dc">Discord</label>
              <input id="ep-dc" value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="tag" />
            </div>
            <div className="field">
              <label htmlFor="ep-ig">Instagram</label>
              <input id="ep-ig" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@handle" />
            </div>
            <div className="field">
              <label htmlFor="ep-web">Website</label>
              <input id="ep-web" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="submit-btn">Save Changes</button>
            <button type="button" className="nav-cta" onClick={() => openModal('profile')}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const PublicProfileModal: React.FC = () => {
  const {
    activeModal,
    closeModal,
    publicProfileUserId,
    users,
    currentUser,
    data,
    sendFriendRequest,
    showToast,
    navigate,
  } = useKnight();

  if (activeModal !== 'publicProfile' || !publicProfileUserId) return null;
  const user = users[publicProfileUserId];
  if (!user) return null;

  const isFriend = !!currentUser?.friends.includes(user.id);
  const publicProjects = Object.values(data.projects).filter(
    (p) => p.ownerId === user.id && p.visibility === 'public'
  );

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <UserAvatar user={user} size={60} />
          <div>
            <h2 style={{ margin: 0 }}>{user.username}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', margin: '4px 0' }}>
              {user.role} · Level {user.level}
            </p>
            <span className="social-id-chip">{user.socialId}</span>
          </div>
        </div>

        {user.bio && (
          <p style={{ marginTop: 14, color: 'var(--text-secondary)', fontSize: '.86rem' }}>{user.bio}</p>
        )}

        <div className="profile-stats">
          <div className="stat-box">
            <div className="stat-val">{publicProjects.length}</div>
            <div className="stat-label">Public Projects</div>
          </div>
          <div className="stat-box">
            <div className="stat-val">{user.commits || 0}</div>
            <div className="stat-label">Commits</div>
          </div>
          <div className="stat-box">
            <div className="stat-val">{user.friends.length}</div>
            <div className="stat-label">Friends</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {isFriend ? (
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1, padding: '12px 16px' }}
              onClick={() => {
                closeModal();
                navigate('commPage', { chatPeerId: user.id });
              }}
            >
              <MessageSquare size={16} /> Message Friend
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1, padding: '12px 16px' }}
              onClick={() => {
                const res = sendFriendRequest(user.socialId);
                if (!res.ok) showToast(res.msg, true);
              }}
            >
              <UserPlus size={16} /> Add Friend
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
