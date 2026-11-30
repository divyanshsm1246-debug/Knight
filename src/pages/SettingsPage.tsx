import React, { useMemo, useRef, useState } from 'react';
import { Camera, Copy, KeyRound, ShieldAlert, Trash2 } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { computeStorageBreakdown } from '../utils/storage';
import { formatBytes, makeOfflineKey } from '../utils/crypto';
import type { PageId } from '../types/knight';

export const SettingsPage: React.FC = () => {
  const {
    currentUser,
    prefs,
    updatePrefs,
    openModal,
    addPasskey,
    removePasskey,
    purgeGuests,
    wipeAllStorage,
    data,
    showToast,
  } = useKnight();

  const [testingCam, setTestingCam] = useState(false);
  const camRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);

  const storageRows = useMemo(() => computeStorageBreakdown(), [data, currentUser, prefs]);
  const totalBytes = storageRows.reduce((s, r) => s + r.bytes, 0);

  const toggleCamTest = async () => {
    if (testingCam) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setTestingCam(false);
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      camStreamRef.current = s;
      setTestingCam(true);
      window.setTimeout(() => {
        if (camRef.current) camRef.current.srcObject = s;
      }, 50);
    } catch {
      showToast('Camera / microphone access denied', true);
    }
  };

  if (!currentUser) return null;
  const offlineKey = makeOfflineKey(currentUser);

  return (
    <div className="knight-page">
      <PageTopbar title="Settings & Workspace Guides" />

      <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Workspace Preferences */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 14px' }}>Workspace & Behavior</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Default Landing Page</label>
              <select
                value={prefs.defaultPage || 'dashboard'}
                onChange={(e) => updatePrefs({ defaultPage: e.target.value as PageId })}
              >
                <option value="dashboard">Dashboard</option>
                <option value="terminalPage">Terminal IDE</option>
                <option value="studioPage">Studio</option>
                <option value="projectsPage">Projects Manager</option>
                <option value="knightAppPage">Knight App</option>
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Terminal Lock PIN</label>
              <input
                type="text"
                value={prefs.terminalPin || '1234'}
                onChange={(e) => updatePrefs({ terminalPin: e.target.value })}
                placeholder="1234"
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 14 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={prefs.errorSound !== false}
                onChange={(e) => updatePrefs({ errorSound: e.target.checked })}
              />
              Error Sound Alerts
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={!!prefs.compactCards}
                onChange={(e) => updatePrefs({ compactCards: e.target.checked })}
              />
              Compact Dashboard Cards
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={!!prefs.reduceMotion}
                onChange={(e) => updatePrefs({ reduceMotion: e.target.checked })}
              />
              Reduce Motion
            </label>
            <button type="button" className="repo-btn" onClick={() => openModal('device')}>
              Device Mode: {prefs.device || 'Laptop'}
            </button>
          </div>
        </div>

        {/* AI & Cloud Backend Config */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 12px' }}>AI Assistant & Optional Backend</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>OpenRouter API Key (Optional, local browser only)</label>
              <input
                type="password"
                value={prefs.openrouterKey || ''}
                onChange={(e) => updatePrefs({ openrouterKey: e.target.value })}
                placeholder="sk-or-..."
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>AI Model</label>
              <input
                value={prefs.aiModel || 'openai/gpt-4o-mini'}
                onChange={(e) => updatePrefs({ aiModel: e.target.value })}
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Knight Backend URL (Optional)</label>
              <input
                value={prefs.apiBase || ''}
                onChange={(e) => updatePrefs({ apiBase: e.target.value })}
                placeholder="https://your-knight-server"
              />
            </div>
          </div>
        </div>

        {/* Passkeys */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Passkeys</h3>
            <button type="button" className="nav-cta" onClick={() => void addPasskey()}>
              <KeyRound size={14} /> Register Passkey
            </button>
          </div>
          {(currentUser.passkeys || []).length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '.84rem', margin: 0 }}>
              No passkeys registered for {currentUser.username}.
            </p>
          ) : (
            (currentUser.passkeys || []).map((pk) => (
              <div key={pk.id} className="friend-row" style={{ marginBottom: 6 }}>
                <span style={{ fontSize: '.84rem' }}>{pk.label}</span>
                <button type="button" className="repo-btn small danger" onClick={() => removePasskey(pk.id)}>
                  Remove
                </button>
              </div>
            ))
          )}
        </div>

        {/* Camera & Mic Tester */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Camera & Mic Tester</h3>
            <button type="button" className="repo-btn" onClick={toggleCamTest}>
              <Camera size={14} /> {testingCam ? 'Stop Test' : 'Test Devices'}
            </button>
          </div>
          {testingCam && (
            <video
              ref={camRef}
              autoPlay
              muted
              playsInline
              style={{ marginTop: 12, width: 280, borderRadius: 12, border: '1px solid var(--panel-border)' }}
            />
          )}
        </div>

        {/* Account ID & Offline Key + Feedback */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 10px' }}>Portable Identity & Feedback</h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <input className="k-input font-mono" readOnly value={offlineKey} style={{ fontSize: '.74rem' }} />
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                navigator.clipboard?.writeText(offlineKey);
                showToast('Offline key copied');
              }}
            >
              <Copy size={14} /> Copy
            </button>
          </div>
          <button type="button" className="repo-btn" onClick={() => openModal('feedback')}>
            Submit Feedback
          </button>
        </div>

        {/* Storage Inspector */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Local Storage ({formatBytes(totalBytes)})</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="repo-btn small" onClick={purgeGuests}>
                Purge Guests
              </button>
              <button type="button" className="repo-btn small danger" onClick={wipeAllStorage}>
                <Trash2 size={13} /> Wipe Storage
              </button>
            </div>
          </div>
          {storageRows.map((r) => (
            <div key={r.label} className="friend-row" style={{ marginBottom: 6 }}>
              <span style={{ fontSize: '.84rem' }}>{r.label} ({r.count})</span>
              <span className="font-mono" style={{ fontSize: '.78rem', color: 'var(--accent-gold)' }}>
                {formatBytes(r.bytes)}
              </span>
            </div>
          ))}
        </div>

        {/* Keyboard Shortcuts Guide */}
        <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldAlert size={16} style={{ color: 'var(--accent-gold)' }} /> Keyboard Shortcuts
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, fontSize: '.82rem' }}>
            <div className="friend-row"><span>Command Palette</span><kbd className="social-id-chip">Ctrl / ⌘ + K</kbd></div>
            <div className="friend-row"><span>Close Modal / HUD</span><kbd className="social-id-chip">Esc</kbd></div>
          </div>
        </div>
      </div>
    </div>
  );
};
