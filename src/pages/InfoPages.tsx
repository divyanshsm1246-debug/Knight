import React from 'react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';

export const AboutPage: React.FC = () => (
  <div className="knight-page">
    <PageTopbar title="About Knight" />
    <div style={{ maxWidth: 740, margin: '0 auto', background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 20, padding: 28, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
      <h2 style={{ color: 'var(--text-primary)', marginTop: 0 }}>Built for Builders, Tinkerers & Gamers</h2>
      <p>
        Knight unifies a multi-language terminal IDE, versioned project repositories with pull requests and LCS diffs,
        a live inline HTML/CSS/JS preview sandbox, an MNA DC circuit simulator, retro arcade games, notes & mind maps,
        and an Android voice assistant command bridge — all persisted cleanly in your browser.
      </p>
    </div>
  </div>
);

export const AboutAiPage: React.FC = () => (
  <div className="knight-page">
    <PageTopbar title="Knight AI & Voice Bridge" />
    <div style={{ maxWidth: 740, margin: '0 auto', background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 20, padding: 28, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
      <h2 style={{ color: 'var(--accent-gold)', marginTop: 0 }}>Hey Knight Voice Architecture</h2>
      <p>
        Knight&apos;s voice command parser handles device hardware controls (flashlight, volume, alarms, countdown timers,
        media playback, screen lock, and accessibility actions) offline using the same command grammar as the native
        Android <code className="font-mono">Commands.kt</code> and <code className="font-mono">CommandRunner.kt</code> bridge.
      </p>
      <p>
        For open-ended generative code assistance, configure an optional OpenRouter key or Knight backend server in Settings.
      </p>
    </div>
  </div>
);

export const NotFoundPage: React.FC = () => {
  const { navigate } = useKnight();
  return (
    <div className="knight-page">
      <PageTopbar title="Not Found" />
      <div style={{ textAlign: 'center', padding: 60 }}>
        <h2 style={{ fontSize: '2rem', color: 'var(--accent-gold)' }}>404</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>That workspace route does not exist.</p>
        <button type="button" className="btn-primary" onClick={() => navigate('dashboard')}>
          Return to Dashboard
        </button>
      </div>
    </div>
  );
};
