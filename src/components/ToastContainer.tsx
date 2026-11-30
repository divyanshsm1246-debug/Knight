import React from 'react';
import { useKnight } from '../context/KnightContext';
import type { PageId } from '../types/knight';

export const ToastContainer: React.FC = () => {
  const { toast } = useKnight();
  if (!toast) return null;

  return (
    <div id="toast" className={toast.isError ? 'is-error' : ''}>
      {toast.message}
    </div>
  );
};

const DASH_PAGES: PageId[] = [
  'terminalPage',
  'studioPage',
  'projectsPage',
  'previewPage',
  'arcadePage',
  'hardwarePage',
  'knightAppPage',
  'commPage',
  'socialPage',
  'notesPage',
  'linkDeployerPage',
  'settingsPage',
];

export const FloatingDeviceControls: React.FC = () => {
  const { prefs, activePage, navigate, dpadIndex, setDpadIndex, showToast } = useKnight();
  const dev = prefs.device || 'Laptop';

  if (dev === 'Tablet') {
    return (
      <div id="tabletEdgeControls" className="floating-controls">
        <button
          type="button"
          className="edge-btn"
          aria-label="Scroll up"
          onClick={() => window.scrollBy({ top: -320, behavior: 'smooth' })}
        >
          ▲
        </button>
        <button
          type="button"
          className="edge-btn"
          aria-label="Scroll down"
          onClick={() => window.scrollBy({ top: 320, behavior: 'smooth' })}
        >
          ▼
        </button>
      </div>
    );
  }

  if (dev === 'Handheld') {
    return (
      <div id="handheldControls" className="floating-controls">
        <button
          type="button"
          className="action-btn btn-b"
          title="Back (B)"
          onClick={() => navigate('dashboard')}
        >
          B
        </button>
        <button
          type="button"
          className="action-btn btn-a"
          title="Launch Highlighted (A)"
          onClick={() => {
            if (activePage === 'dashboard') {
              navigate(DASH_PAGES[dpadIndex % DASH_PAGES.length]);
            } else {
              showToast('A pressed');
            }
          }}
        >
          A
        </button>
      </div>
    );
  }

  if (dev === 'Console') {
    const move = (delta: number) => {
      setDpadIndex((prev) => (prev + delta + DASH_PAGES.length) % DASH_PAGES.length);
    };
    return (
      <div id="consoleDpad" className="floating-controls">
        <button type="button" className="dpad-btn dpad-up" onClick={() => move(-3)} aria-label="D-Pad Up">
          ▲
        </button>
        <button type="button" className="dpad-btn dpad-left" onClick={() => move(-1)} aria-label="D-Pad Left">
          ◀
        </button>
        <button
          type="button"
          className="dpad-btn dpad-center"
          onClick={() => {
            if (activePage === 'dashboard') {
              navigate(DASH_PAGES[dpadIndex % DASH_PAGES.length]);
            } else {
              navigate('dashboard');
            }
          }}
          aria-label="D-Pad Select"
        >
          ●
        </button>
        <button type="button" className="dpad-btn dpad-right" onClick={() => move(1)} aria-label="D-Pad Right">
          ▶
        </button>
        <button type="button" className="dpad-btn dpad-down" onClick={() => move(3)} aria-label="D-Pad Down">
          ▼
        </button>
      </div>
    );
  }

  return null;
};
