import React, { useMemo, useState } from 'react';
import {
  Bell,
  Cpu,
  Flashlight,
  Inbox,
  Lock,
  Mic,
  Pause,
  Play,
  Send,
  Smartphone,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import type { BoostMode, PageId } from '../types/knight';
import { timeAgo } from '../utils/crypto';

type KnightAppTab = 'inbox' | 'hey' | 'ai' | 'previews' | 'device';

const QUICK_ANDROID_COMMANDS = [
  'turn on flashlight',
  'turn off flashlight',
  'set a timer for 10 seconds',
  'set an alarm for 7:30 am',
  'volume up',
  'pause the music',
  'next track',
  'take a screenshot',
  'read my screen',
  'scroll down',
  'go home',
  'open settings',
];

export const KnightAppPage: React.FC = () => {
  const {
    prefs,
    setBoostMode,
    appInbox,
    saveAppInbox,
    appChat,
    saveAppChat,
    askKnightAi,
    runVoiceCommand,
    startPushToTalk,
    androidState,
    toggleAndroidPref,
    setAndroidState,
    navigate,
    showToast,
  } = useKnight();

  const [tab, setTab] = useState<KnightAppTab>('hey');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [voiceHistory, setVoiceHistory] = useState<{ q: string; a: string; at: number }[]>([]);
  const [previewDev, setPreviewDev] = useState<'desktop' | 'tablet' | 'phone'>('phone');
  const [benchScore, setBenchScore] = useState<string | null>(null);

  const diag = useMemo(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string } };
    return {
      cores: navigator.hardwareConcurrency || 4,
      memGb: nav.deviceMemory || 'N/A',
      network: nav.connection?.effectiveType || (navigator.onLine ? 'Online' : 'Offline'),
      platform: navigator.platform,
      lang: navigator.language,
      viewport: `${window.innerWidth} x ${window.innerHeight}`,
    };
  }, []);

  const handleVoiceExec = async (cmdText: string) => {
    if (!cmdText.trim()) return;
    const reply = await runVoiceCommand(cmdText, { fromAppTab: true });
    setVoiceHistory((prev) => [{ q: cmdText, a: reply, at: Date.now() }, ...prev.slice(0, 20)]);
  };

  const handleAiSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiInput.trim();
    if (!q || aiBusy) return;
    setAiInput('');
    const nextChat = [...appChat, { role: 'user' as const, content: q }];
    saveAppChat(nextChat);
    setAiBusy(true);
    const reply = await askKnightAi(q);
    setAiBusy(false);
    saveAppChat([...nextChat, { role: 'assistant' as const, content: reply }]);
  };

  const runBenchmark = () => {
    const t0 = performance.now();
    let ops = 0;
    while (performance.now() - t0 < 200) {
      Math.sqrt(ops++ * 1.337);
    }
    setBenchScore(`${Math.round(ops / 1000)}k ops / 200ms`);
    showToast('Device benchmark complete');
  };

  return (
    <div className="knight-page">
      <PageTopbar
        title="Knight App & Android Bridge"
        right={<span className="live-pill is-on">Cross-Tab Bridge Ready</span>}
      />

      <div className="proj-tabs" style={{ marginBottom: 20 }}>
        {(
          [
            ['hey', 'Hey Knight & Android'],
            ['inbox', `Inbox (${appInbox.length})`],
            ['ai', 'Ask Knight AI'],
            ['previews', 'App Previews'],
            ['device', 'This Device & Boost'],
          ] as [KnightAppTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`proj-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'hey' && (
        <div className="hw-cols">
          {/* LEFT: Voice Orb, Command Input & Android Permissions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14 }}>
                <button
                  type="button"
                  onClick={startPushToTalk}
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, #ff8a2a, #B8860B)',
                    border: 'none',
                    color: '#100f11',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 24px rgba(243,198,35,0.35)',
                    flexShrink: 0,
                  }}
                  title="Tap to speak command"
                >
                  <Mic size={26} />
                </button>
                <div>
                  <h3 style={{ margin: 0 }}>Hey Knight Voice Bridge</h3>
                  <p style={{ margin: '4px 0 0', fontSize: '.82rem', color: 'var(--text-secondary)' }}>
                    Mirrors Android <code className="font-mono">Commands.kt</code> + <code className="font-mono">CommandRunner.kt</code> rules. Try hardware, alarm, timer, media, or navigation commands.
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleVoiceExec(voiceInput);
                  setVoiceInput('');
                }}
                style={{ display: 'flex', gap: 8 }}
              >
                <input
                  className="k-input"
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                  placeholder='e.g. "Hey Knight, turn on flashlight" or "set a timer for 15 seconds"'
                />
                <button type="submit" className="nav-cta">
                  Run
                </button>
              </form>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                {QUICK_ANDROID_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    className="repo-btn small"
                    onClick={() => void handleVoiceExec(cmd)}
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>

            {/* Android Permissions Matrix (port of MainActivity.kt / Prefs.kt) */}
            <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
              <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Smartphone size={18} style={{ color: 'var(--accent-gold)' }} /> Android Permissions & Service Toggles
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                {(
                  [
                    ['control', 'Let Knight control my device'],
                    ['accessibility', 'Accessibility Service (scroll/tap/lock)'],
                    ['screenshots', 'Let Knight take screenshots'],
                    ['background', 'Keep listening in background'],
                    ['autostart', 'Start after phone restart'],
                    ['overlay', 'Floating Voice Overlay'],
                  ] as [keyof typeof androidState.prefs, string][]
                ).map(([key, label]) => (
                  <label
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--panel-border)',
                      cursor: 'pointer',
                      fontSize: '.8rem',
                    }}
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={androidState.prefs[key]}
                      onChange={() => toggleAndroidPref(key)}
                    />
                  </label>
                ))}
              </div>
            </div>

            {voiceHistory.length > 0 && (
              <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 16 }}>
                <div className="font-mono" style={{ fontSize: '.72rem', color: 'var(--text-tertiary)', marginBottom: 8 }}>
                  COMMAND EXECUTION LOG
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto' }}>
                  {voiceHistory.map((h, i) => (
                    <div key={i} style={{ fontSize: '.82rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6 }}>
                      <div style={{ color: 'var(--accent-gold)' }}>&gt; {h.q}</div>
                      <div style={{ color: 'var(--text-secondary)' }}>{h.a}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Live Simulated Android Device HUD */}
          <div style={{ background: '#0c0c10', border: '1px solid var(--panel-border-hover)', borderRadius: 24, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>Simulated Android Handset</div>
                <div className="font-mono" style={{ fontSize: '.72rem', color: '#7be0b1' }}>
                  Vosk Offline Model: vosk-model-small-en-us-0.15
                </div>
              </div>
              {androidState.locked ? (
                <button
                  type="button"
                  className="repo-btn small on"
                  onClick={() => setAndroidState((s) => ({ ...s, locked: false }))}
                >
                  <Unlock size={13} /> Unlock
                </button>
              ) : (
                <span className="repo-vis is-public">Awake</span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 14, border: '1px solid var(--panel-border)', background: androidState.torchOn ? 'rgba(243,198,35,0.18)' : 'rgba(255,255,255,0.02)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.82rem' }}>
                  <Flashlight size={16} style={{ color: androidState.torchOn ? '#F3C623' : 'var(--text-tertiary)' }} />
                  Flashlight: <strong>{androidState.torchOn ? 'ON' : 'OFF'}</strong>
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.02)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.82rem' }}>
                  {androidState.muted ? <VolumeX size={16} color="#D96C5B" /> : <Volume2 size={16} color="#6C9A8B" />}
                  Volume: <strong>{androidState.muted ? 'Muted' : `${androidState.volume}%`}</strong>
                </div>
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 14, border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: '.82rem' }}>
                <div style={{ color: 'var(--text-tertiary)', fontSize: '.7rem' }}>MEDIA PLAYER</div>
                <div>{androidState.mediaTrack}</div>
              </div>
              <button
                type="button"
                className="repo-btn small"
                onClick={() => setAndroidState((s) => ({ ...s, mediaPlaying: !s.mediaPlaying }))}
              >
                {androidState.mediaPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>
            </div>

            <div style={{ padding: 12, borderRadius: 14, border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.02)', fontSize: '.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: 'var(--text-tertiary)' }}>Screen State</span>
                <span className="font-mono" style={{ color: 'var(--accent-gold)' }}>
                  {androidState.locked ? 'LOCKED' : androidState.activeExternalApp || androidState.currentScreen.toUpperCase()}
                </span>
              </div>
              {androidState.lastIntent && (
                <div className="font-mono" style={{ fontSize: '.72rem', color: '#7be0b1' }}>
                  Intent: {androidState.lastIntent}
                </div>
              )}
              {androidState.lastScreenshotAt && (
                <div style={{ fontSize: '.72rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                  Last Screenshot: {timeAgo(androidState.lastScreenshotAt)}
                </div>
              )}
            </div>

            {(androidState.alarms.length > 0 || androidState.timers.length > 0) && (
              <div style={{ padding: 12, borderRadius: 14, border: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="font-mono" style={{ fontSize: '.7rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
                  ACTIVE ALARMS & TIMERS
                </div>
                {androidState.alarms.map((a) => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', padding: '3px 0' }}>
                    <span><Bell size={12} style={{ display: 'inline', marginRight: 6 }} />{a.label}</span>
                  </div>
                ))}
                {androidState.timers.map((t) => (
                  <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', padding: '3px 0' }}>
                    <span>Timer ({t.totalSec}s)</span>
                    <span className="font-mono" style={{ color: t.done ? '#7be0b1' : 'var(--accent-gold)' }}>
                      {t.done ? 'DONE!' : `${t.remainingSec}s`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {androidState.locked && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-coral)', fontSize: '.8rem' }}>
                <Lock size={14} /> Handset screen is locked via GLOBAL_ACTION_LOCK_SCREEN.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'inbox' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 740 }}>
          {appInbox.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', border: '1px solid var(--panel-border)', borderRadius: 16, color: 'var(--text-tertiary)' }}>
              <Inbox size={28} style={{ margin: '0 auto 8px' }} />
              No inbox messages yet. Actions across projects and Android timers appear here.
            </div>
          ) : (
            appInbox.map((item) => (
              <div key={item.id} style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong>{item.title}</strong>
                  <span style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>{timeAgo(item.at)}</span>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '.85rem', color: 'var(--text-secondary)' }}>{item.text}</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="k-input"
                    value={replyDrafts[item.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Reply or ask Knight about this item..."
                    style={{ padding: '6px 10px', fontSize: '.8rem' }}
                  />
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={async () => {
                      const txt = (replyDrafts[item.id] || '').trim();
                      if (!txt) return;
                      const aiReply = await askKnightAi(`${item.title}: ${txt}`);
                      const updated = appInbox.map((x) =>
                        x.id === item.id
                          ? {
                              ...x,
                              read: true,
                              thread: [
                                ...x.thread,
                                { who: 'You', text: txt, at: Date.now() },
                                { who: 'Knight', text: aiReply, at: Date.now() },
                              ],
                            }
                          : x
                      );
                      saveAppInbox(updated);
                      setReplyDrafts((prev) => ({ ...prev, [item.id]: '' }));
                    }}
                  >
                    Reply
                  </button>
                  {item.route && (
                    <button type="button" className="repo-btn small on" onClick={() => navigate(item.route as PageId)}>
                      Open
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'ai' && (
        <div style={{ maxWidth: 740, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 16, minHeight: 280, maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {appChat.length === 0 ? (
              <div style={{ color: 'var(--text-tertiary)', textAlign: 'center', margin: 'auto' }}>
                <Sparkles size={28} style={{ color: 'var(--accent-gold)', margin: '0 auto 8px' }} />
                Ask Knight AI anything about code, circuits, or device automation.
              </div>
            ) : (
              appChat.map((m, i) => (
                <div
                  key={i}
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '82%',
                    padding: '10px 14px',
                    borderRadius: 14,
                    background: m.role === 'user' ? 'rgba(243,198,35,0.14)' : 'rgba(255,255,255,0.05)',
                    border: '1px solid var(--panel-border)',
                    fontSize: '.86rem',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {m.content}
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAiSend} style={{ display: 'flex', gap: 8 }}>
            <input
              className="k-input"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Ask Knight AI..."
            />
            <button type="submit" className="nav-cta" disabled={aiBusy}>
              <Send size={14} /> {aiBusy ? '...' : 'Send'}
            </button>
          </form>
        </div>
      )}

      {tab === 'previews' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['phone', 'tablet', 'desktop'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`studio-category-pill ${previewDev === d ? 'active' : ''}`}
                onClick={() => setPreviewDev(d)}
              >
                {d.toUpperCase()}
              </button>
            ))}
          </div>
          <div
            style={{
              width: previewDev === 'phone' ? 360 : previewDev === 'tablet' ? 680 : '100%',
              maxWidth: '100%',
              margin: '0 auto',
              background: '#0d0d11',
              border: '2px solid var(--panel-border-hover)',
              borderRadius: 24,
              padding: 20,
              transition: 'width .25s ease',
            }}
          >
            <h3 style={{ margin: '0 0 8px', color: 'var(--accent-gold)' }}>Knight Responsive Shell ({previewDev})</h3>
            <p style={{ fontSize: '.84rem', color: 'var(--text-secondary)' }}>
              Grid columns, bottom HUD, and touch targets automatically adapt to {previewDev} viewports.
            </p>
          </div>
        </div>
      )}

      {tab === 'device' && (
        <div className="hw-cols">
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
            <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cpu size={18} style={{ color: 'var(--accent-blue)' }} /> Browser Hardware Diagnostics
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '.85rem' }}>
              <div className="friend-row"><span>CPU Logical Cores</span><strong className="font-mono">{diag.cores}</strong></div>
              <div className="friend-row"><span>Device Memory</span><strong className="font-mono">{String(diag.memGb)} GB</strong></div>
              <div className="friend-row"><span>Network Status</span><strong className="font-mono">{diag.network}</strong></div>
              <div className="friend-row"><span>Viewport</span><strong className="font-mono">{diag.viewport}</strong></div>
              <div className="friend-row"><span>Platform</span><strong className="font-mono">{diag.platform}</strong></div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
              <button type="button" className="nav-cta" onClick={runBenchmark}>
                <Zap size={14} /> Run 200ms CPU Benchmark
              </button>
              {benchScore && <span className="social-id-chip">{benchScore}</span>}
            </div>
          </div>

          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 20 }}>
            <h3 style={{ margin: '0 0 12px' }}>7 Knight Boost Modes</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(
                [
                  ['balanced', 'Balanced'],
                  ['performance', 'Performance'],
                  ['saver', 'Battery Saver'],
                  ['gaming', 'Gaming'],
                  ['coding', 'Deep Coding'],
                  ['editing', 'Media Editing'],
                  ['night', 'Night Shield'],
                ] as [BoostMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  className={`repo-btn ${(prefs.boostMode || 'balanced') === mode ? 'on' : ''}`}
                  style={{ justifyContent: 'center', padding: '10px 12px' }}
                  onClick={() => setBoostMode(mode)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
