import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CircuitBoard,
  Compass,
  Eye,
  FolderGit2,
  Gamepad2,
  Link2,
  MapPin,
  MessageSquare,
  Mic,
  Search,
  Settings,
  Smartphone,
  Terminal,
  Users,
  FileText,
} from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import type { PageId } from '../types/knight';
import { BrandMark, UserAvatar } from '../components/BrandMark';

interface DashCardDef {
  page: PageId;
  theme: 'theme-blue' | 'theme-orange' | 'theme-neutral';
  title: string;
  desc: string;
  cta: string;
  icon: React.ReactNode;
}

const DASH_CARDS: DashCardDef[] = [
  {
    page: 'terminalPage',
    theme: 'theme-blue',
    title: 'Terminal',
    desc: 'Code editor, debugger, version scanner, mini live server & multi-language linter/runner.',
    cta: 'Open Terminal',
    icon: <Terminal size={22} />,
  },
  {
    page: 'studioPage',
    theme: 'theme-blue',
    title: 'Studio Showcase',
    desc: 'Discover trending projects, search by category, star repos, and explore builders near you.',
    cta: 'Explore Studio',
    icon: <Compass size={22} />,
  },
  {
    page: 'projectsPage',
    theme: 'theme-blue',
    title: 'Projects Manager',
    desc: 'Branches, release tags, issues, pull requests, diffs, team roles, and invite keys.',
    cta: 'Manage Repos',
    icon: <FolderGit2 size={22} />,
  },
  {
    page: 'previewPage',
    theme: 'theme-blue',
    title: 'Live Preview',
    desc: 'Inline bundler & multi-viewport sandbox with live runtime console output.',
    cta: 'Launch Preview',
    icon: <Eye size={22} />,
  },
  {
    page: 'arcadePage',
    theme: 'theme-orange',
    title: 'Knight Arcade',
    desc: 'Play Dragon Breath, test your reflexes in Memory Match, and inspect live gamepads.',
    cta: 'Enter Arcade',
    icon: <Gamepad2 size={22} />,
  },
  {
    page: 'hardwarePage',
    theme: 'theme-orange',
    title: 'Hardware Workbench',
    desc: 'Interactive MNA circuit simulator, Web Serial 6-channel plotter & fault analyzer.',
    cta: 'Open Workbench',
    icon: <CircuitBoard size={22} />,
  },
  {
    page: 'knightAppPage',
    theme: 'theme-orange',
    title: 'Knight App & Android',
    desc: 'Hey Knight voice assistant, Android device command simulator, diagnostics & boost modes.',
    cta: 'Open Knight App',
    icon: <Smartphone size={22} />,
  },
  {
    page: 'commPage',
    theme: 'theme-neutral',
    title: 'Communication',
    desc: 'Real-time friend messaging and split-screen Video + Shared Code pair sessions.',
    cta: 'Open Chat',
    icon: <MessageSquare size={22} />,
  },
  {
    page: 'socialPage',
    theme: 'theme-neutral',
    title: 'Social & Nearby',
    desc: 'Share your Social ID, manage friend requests, and scan nearby Knights via GPS.',
    cta: 'Open Social',
    icon: <Users size={22} />,
  },
  {
    page: 'notesPage',
    theme: 'theme-neutral',
    title: 'Notes & Mind Maps',
    desc: 'Markdown notes, live code snippets, draggable SVG mind maps & productivity analytics.',
    cta: 'Open Notes',
    icon: <FileText size={22} />,
  },
  {
    page: 'linkDeployerPage',
    theme: 'theme-neutral',
    title: 'Link Deployer',
    desc: 'Deploy projects to live URLs, inspect builds, or export single-file HTML bundles.',
    cta: 'Deploy Project',
    icon: <Link2 size={22} />,
  },
  {
    page: 'settingsPage',
    theme: 'theme-neutral',
    title: 'Settings & Guides',
    desc: 'Configure AI keys, terminal PIN, passkeys, storage breakdown & keyboard shortcuts.',
    cta: 'Open Settings',
    icon: <Settings size={22} />,
  },
];

export const Dashboard: React.FC = () => {
  const {
    currentUser,
    prefs,
    data,
    navigate,
    openModal,
    knightWakeOn,
    knightListening,
    startPushToTalk,
    runVoiceCommand,
    updatePresence,
    showToast,
    dpadIndex,
  } = useKnight();
  const [barInput, setBarInput] = useState('');

  if (!currentUser) return null;

  const unread = (data.notifications[currentUser.id] || []).filter((n) => !n.read).length;

  const handleBarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = barInput.trim();
    if (!q) return;
    setBarInput('');
    await runVoiceCommand(q, { fromHud: true });
  };

  const handleLocate = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation unsupported', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updatePresence(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        showToast('Location updated');
        navigate('socialPage');
      },
      () => showToast('Location permission denied', true)
    );
  };

  return (
    <section id="dashboard">
      <header className="dash-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandMark />
          <span className="live-pill is-on">Online</span>
          <button
            type="button"
            className="device-badge"
            style={{ cursor: 'pointer' }}
            onClick={() => openModal('device')}
            title="Change Device Optimization Mode"
          >
            {prefs.device || 'Laptop'} Mode
          </button>
        </div>

        <form className="knight-bar" onSubmit={handleBarSubmit}>
          <Search size={16} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          <input
            type="text"
            value={barInput}
            onChange={(e) => setBarInput(e.target.value)}
            placeholder='Search Studio or say "Hey Knight"...'
          />
          <button type="button" className="kb-btn" title="Locate me" onClick={handleLocate}>
            <MapPin size={16} />
          </button>
          <button
            type="button"
            className={`kb-btn ${knightWakeOn ? 'armed' : ''} ${knightListening ? 'listening' : ''}`}
            title="Voice Command (Push to Talk)"
            onClick={startPushToTalk}
          >
            <Mic size={16} />
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="nav-cta font-mono"
            style={{ padding: '7px 12px', fontSize: '.76rem' }}
            onClick={() => openModal('commandPalette')}
            title="Command Palette (Ctrl/Cmd + K)"
          >
            ⌘K
          </button>

          <button
            type="button"
            className="notification-bell"
            aria-label="Notifications"
            onClick={() => openModal('notifications')}
          >
            <Bell size={18} />
            {unread > 0 && <span className="notification-badge">{unread > 99 ? '99+' : unread}</span>}
          </button>

          <button
            type="button"
            onClick={() => openModal('profile')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              background: 'var(--btn-bg)',
              border: '1px solid var(--panel-border)',
              borderRadius: 24,
              padding: '4px 12px 4px 5px',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            <UserAvatar user={currentUser} size={32} />
            <span style={{ fontSize: '.85rem', fontWeight: 500 }}>{currentUser.username}</span>
          </button>
        </div>
      </header>

      <div className="dash-grid">
        {DASH_CARDS.map((c, idx) => {
          const isDpadFocused =
            (prefs.device === 'Console' || prefs.device === 'Handheld') &&
            dpadIndex % DASH_CARDS.length === idx;
          return (
            <div
              key={c.page}
              className={`dash-card ${c.theme} ${isDpadFocused ? 'dpad-focus' : ''}`}
              onClick={() => navigate(c.page)}
            >
              <div className="icon-box">{c.icon}</div>
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
              <div className="enter-btn">
                <span>{c.cta}</span>
                <ArrowRight size={16} />
              </div>
            </div>
          );
        })}
      </div>

      <footer id="knightFooter">
        <div className="kf-inner">
          <div style={{ fontWeight: 600 }}>Knight Workspace</div>
          <div className="kf-links">
            <button type="button" onClick={() => navigate('aboutPage')}>
              About Us
            </button>
            <button type="button" onClick={() => navigate('aboutAiPage')}>
              Knight AI
            </button>
            <button type="button" onClick={() => openModal('feedback')}>
              Feedback
            </button>
            <button type="button" onClick={() => openModal('device')}>
              Device Mode
            </button>
          </div>
          <div className="kf-copy">
            Knight — Local-first coding, hardware workbench, arcade & Android voice bridge.
          </div>
        </div>
      </footer>
    </section>
  );
};
