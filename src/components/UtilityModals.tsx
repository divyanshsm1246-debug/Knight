import React, { useState } from 'react';
import { Gamepad2, Laptop, Monitor, Smartphone, Tablet, Tv, X } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import type { DeviceType } from '../types/knight';

const DEVICES: { type: DeviceType; label: string; desc: string; icon: React.ReactNode }[] = [
  { type: 'Laptop', label: 'Laptop', desc: 'Balanced grid, keyboard shortcuts & full IDE density.', icon: <Laptop size={24} /> },
  { type: 'Desktop', label: 'Desktop', desc: 'Widescreen dual-column workspace & large canvas.', icon: <Monitor size={24} /> },
  { type: 'Smartphone', label: 'Smartphone', desc: '44px touch targets & single-column mobile layout.', icon: <Smartphone size={24} /> },
  { type: 'Tablet', label: 'Tablet', desc: 'Floating edge scroll paddles & padded margins.', icon: <Tablet size={24} /> },
  { type: 'Console', label: 'Console', desc: 'On-screen D-pad & highlighted card focus ring.', icon: <Tv size={24} /> },
  { type: 'Handheld', label: 'Handheld', desc: 'Floating A/B action buttons for quick launch & back.', icon: <Gamepad2 size={24} /> },
];

export const DeviceModal: React.FC = () => {
  const { activeModal, closeModal, prefs, setDeviceMode } = useKnight();
  if (activeModal !== 'device') return null;

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>
        <h2 style={{ marginBottom: 6 }}>Optimize for Device</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '.86rem', marginBottom: 18 }}>
          Adapts layout padding, touch targets, and floating controls for your screen.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12 }}>
          {DEVICES.map((d) => {
            const active = (prefs.device || 'Laptop') === d.type;
            return (
              <button
                key={d.type}
                type="button"
                onClick={() => {
                  setDeviceMode(d.type);
                  closeModal();
                }}
                style={{
                  background: active ? 'rgba(243,198,35,0.1)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${active ? 'var(--accent-gold)' : 'var(--panel-border)'}`,
                  borderRadius: 16,
                  padding: 16,
                  textAlign: 'left',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span style={{ color: active ? 'var(--accent-gold)' : 'var(--text-secondary)' }}>{d.icon}</span>
                <strong style={{ fontSize: '.95rem' }}>{d.label}</strong>
                <span style={{ fontSize: '.76rem', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>{d.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const FeedbackModal: React.FC = () => {
  const { activeModal, closeModal, submitFeedback } = useKnight();
  const [category, setCategory] = useState('Bug / Issue');
  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState('');

  if (activeModal !== 'feedback') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    submitFeedback(category, rating, message);
    setMessage('');
    closeModal();
  };

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>
        <h2 style={{ marginBottom: 8 }}>Send Feedback</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', marginBottom: 16 }}>
          Tell us about a bug, speed bump, or feature you want next.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option>Bug / Issue</option>
              <option>Feature Request</option>
              <option>UX / Design</option>
              <option>Android Bridge</option>
            </select>
          </div>
          <div className="field">
            <span className="field-label">Rating</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`repo-btn ${rating === n ? 'on' : ''}`}
                  onClick={() => setRating(n)}
                >
                  {n} ★
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Message</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your notes here..."
              required
            />
          </div>
          <button type="submit" className="submit-btn" style={{ width: '100%' }}>
            Submit Feedback
          </button>
        </form>
      </div>
    </div>
  );
};

export const AccountOpenModal: React.FC = () => {
  const { activeModal, closeModal, openByAccountInput } = useKnight();
  const [raw, setRaw] = useState('');
  const [err, setErr] = useState('');

  if (activeModal !== 'accountOpen') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = openByAccountInput(raw);
    if (!res.ok) setErr(res.msg);
    else {
      setErr('');
      setRaw('');
    }
  };

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>
        <h2 style={{ marginBottom: 8 }}>Open with Social ID or Offline Key</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', marginBottom: 16 }}>
          Paste a <code className="font-mono">KNT-XXXXXX</code> Social ID (saved on this device) or a full{' '}
          <code className="font-mono">KNIGHT-...</code> Offline Key exported from another device.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Social ID or Offline Key</label>
            <textarea
              rows={3}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="KNT-ABC123 or KNIGHT-..."
              required
            />
          </div>
          {err && <p style={{ color: 'var(--accent-coral)', fontSize: '.82rem', marginBottom: 12 }}>{err}</p>}
          <button type="submit" className="submit-btn" style={{ width: '100%' }}>
            Open Account
          </button>
        </form>
      </div>
    </div>
  );
};

export const BusinessModal: React.FC = () => {
  const { activeModal, closeModal, signInBusiness } = useKnight();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');

  if (activeModal !== 'business') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await signInBusiness(code, name);
    if (res) setErr(res);
    else setErr('');
  };

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>
        <h2 style={{ marginBottom: 8 }}>Knight Business Access</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', marginBottom: 16 }}>
          Enter your organization access token to sign in with admin workspace privileges.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Display Name (optional)</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Team Lead" />
          </div>
          <div className="field">
            <label>Business Code</label>
            <input type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access token" required />
          </div>
          {err && <p style={{ color: 'var(--accent-coral)', fontSize: '.82rem', marginBottom: 12 }}>{err}</p>}
          <button type="submit" className="submit-btn" style={{ width: '100%' }}>
            Unlock Workspace
          </button>
        </form>
      </div>
    </div>
  );
};

export const MicModals: React.FC = () => {
  const { activeModal, closeModal, startPushToTalk } = useKnight();
  if (activeModal !== 'micAsk' && activeModal !== 'micHelp') return null;

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>
        {activeModal === 'micAsk' ? (
          <>
            <h2 style={{ marginBottom: 8 }}>Enable Microphone for Knight</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '.86rem', marginBottom: 18 }}>
              Knight uses the browser Speech Recognition API to listen for commands locally. Audio is not stored.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="submit-btn"
                onClick={() => {
                  closeModal();
                  startPushToTalk();
                }}
              >
                Allow & Listen
              </button>
              <button type="button" className="nav-cta" onClick={closeModal}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 style={{ marginBottom: 8 }}>Voice Input Unavailable</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '.86rem', marginBottom: 18 }}>
              SpeechRecognition is blocked or unsupported in this browser context. You can type any voice command directly into the Knight Bar or Knight HUD at the bottom of the screen.
            </p>
            <button type="button" className="submit-btn" style={{ width: '100%' }} onClick={closeModal}>
              Got it
            </button>
          </>
        )}
      </div>
    </div>
  );
};
