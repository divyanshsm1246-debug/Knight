import React, { useState } from 'react';
import { Check, KeyRound } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { SKELETON_AVATARS } from '../utils/crypto';
import type { UserRole } from '../types/knight';
import { BrandMark } from '../components/BrandMark';

export const AuthView: React.FC = () => {
  const { signIn, signUp, continueAsGuest, signInWithPasskey, openModal } = useKnight();
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [role, setRole] = useState<UserRole>('Coder');
  const [avatarIndex, setAvatarIndex] = useState(0);
  const [avatarCustom, setAvatarCustom] = useState<string | undefined>(undefined);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const err =
        tab === 'signin'
          ? await signIn(email, password, remember)
          : await signUp({
              email,
              password,
              username,
              role,
              avatarIndex,
              avatarCustom,
              remember,
            });
      if (err) setError(err);
    } finally {
      setBusy(false);
    }
  };

  const handlePasskey = async () => {
    setError('');
    const err = await signInWithPasskey();
    if (err) setError(err);
  };

  return (
    <section className="auth-section" id="auth">
      <BrandMark large />

      <div className="auth-container" style={{ position: 'relative', zIndex: 10 }}>
        <div className="auth-header">
          <h2>{tab === 'signin' ? 'Welcome back' : 'Create your Knight identity'}</h2>
          <p>
            {tab === 'signin'
              ? 'Enter your credentials to access your persistent workspace.'
              : 'Pick your skeleton emblem, choose your path, and sync locally.'}
          </p>
        </div>

        <div className="auth-tabs">
          <div
            className={`auth-tab ${tab === 'signin' ? 'active' : ''}`}
            onClick={() => {
              setTab('signin');
              setError('');
            }}
          >
            Sign In
          </div>
          <div
            className={`auth-tab ${tab === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setTab('signup');
              setError('');
            }}
          >
            Sign Up
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {tab === 'signup' && (
            <div>
              <div className="field">
                <span className="font-mono field-label">identity matrix ~</span>
                <div className="avatar-setup">
                  <div className="avatar-preview-wrap">
                    {avatarCustom ? (
                      <img src={avatarCustom} alt="Custom avatar" />
                    ) : (
                      <span
                        style={{ width: '56%', height: '56%', color: 'var(--accent-gold)', display: 'flex' }}
                        dangerouslySetInnerHTML={{ __html: SKELETON_AVATARS[avatarIndex] }}
                      />
                    )}
                  </div>
                  <div>
                    <label className="upload-btn">
                      Upload Custom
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
                    <span className="avatar-or">or pick a skeleton emblem</span>
                  </div>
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
                <span className="font-mono field-label">primary path ~</span>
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
                <label className="font-mono" htmlFor="auth-username">
                  username ~
                </label>
                <input
                  id="auth-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="dev_knight"
                  autoComplete="username"
                  required
                />
              </div>
            </div>
          )}

          <div className="field">
            <label className="font-mono" htmlFor="auth-email">
              email ~
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="dev@knight.io"
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label className="font-mono" htmlFor="auth-password">
              passphrase
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          <label className="remember-row">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span className="remember-box">
              <Check size={11} strokeWidth={3.5} />
            </span>
            <span className="remember-text">Remember me on this device</span>
          </label>

          <div className="auth-actions">
            <button type="submit" className="submit-btn" disabled={busy} style={{ width: '100%' }}>
              {busy ? 'Authenticating...' : tab === 'signin' ? 'Authenticate' : 'Create Identity'}
            </button>
          </div>
        </form>

        {error && (
          <p style={{ color: 'var(--accent-coral)', fontSize: '.82rem', marginTop: 12 }}>
            {error}
          </p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 8px' }}>
          <div style={{ flex: 1, height: 1, background: 'var(--panel-border)' }} />
          <span style={{ fontSize: '.72rem', color: 'var(--text-tertiary)' }}>or</span>
          <div style={{ flex: 1, height: 1, background: 'var(--panel-border)' }} />
        </div>

        <button
          type="button"
          className="nav-cta"
          onClick={handlePasskey}
          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          <KeyRound size={15} /> Sign in with a Passkey
        </button>

        <button
          type="button"
          className="nav-cta"
          onClick={() => openModal('accountOpen')}
          style={{ width: '100%', marginTop: 8 }}
        >
          Open by Social ID or Offline Key
        </button>

        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button
            type="button"
            className="nav-cta"
            onClick={() => openModal('business')}
            style={{ flex: 1 }}
          >
            Business Access
          </button>
          <button
            type="button"
            className="nav-cta"
            onClick={() => void continueAsGuest()}
            style={{ flex: 1 }}
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </section>
  );
};
