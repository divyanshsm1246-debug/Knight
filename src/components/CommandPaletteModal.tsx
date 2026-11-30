import React, { useMemo, useState } from 'react';
import { Command, FolderGit2, Plus, Search, Terminal, User, Wrench, X } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import type { PageId } from '../types/knight';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPaletteModal: React.FC = () => {
  const { activeModal, closeModal, navigate, openModal, data, canViewProject } = useKnight();
  const [query, setQuery] = useState('');

  const items: CommandItem[] = useMemo(() => {
    const pages: { id: PageId; label: string; hint: string; kw: string }[] = [
      { id: 'dashboard', label: 'Dashboard', hint: 'Main hub', kw: 'home hub main' },
      { id: 'terminalPage', label: 'Terminal IDE', hint: 'Code editor, compiler & debugger', kw: 'code run compile lint' },
      { id: 'studioPage', label: 'Studio Showcase', hint: 'Discover & filter projects', kw: 'explore discover trending near' },
      { id: 'projectsPage', label: 'Projects Manager', hint: 'Repos, branches, issues & PRs', kw: 'repo git branch merge' },
      { id: 'previewPage', label: 'Live Preview', hint: 'Sandbox HTML/CSS/JS runner', kw: 'website iframe runtime' },
      { id: 'arcadePage', label: 'Knight Arcade', hint: 'Dragon Breath, Memory & Gamepad', kw: 'game dragon memory controller' },
      { id: 'hardwarePage', label: 'Hardware Workbench', hint: 'Circuit MNA simulator & Serial plotter', kw: 'circuit electronics serial arduino' },
      { id: 'knightAppPage', label: 'Knight App & Android Bridge', hint: 'Voice AI, Android device simulator & boost', kw: 'android voice diagnostics boost' },
      { id: 'commPage', label: 'Communication', hint: 'Friends chat & Video + Code calls', kw: 'chat messages call video' },
      { id: 'socialPage', label: 'Social & Nearby', hint: 'Friends, requests & GPS radar', kw: 'friends radar social id' },
      { id: 'notesPage', label: 'Notes & Mind Maps', hint: 'Code notes, mind maps & analytics', kw: 'notes mindmap learning' },
      { id: 'linkDeployerPage', label: 'Link Deployer', hint: 'Generate hosted project links', kw: 'deploy publish host url' },
      { id: 'settingsPage', label: 'Settings & Guides', hint: 'API keys, PIN, passkeys, storage', kw: 'settings preferences storage shortcuts' },
    ];

    const list: CommandItem[] = pages.map((p) => ({
      id: 'nav_' + p.id,
      label: p.label,
      hint: p.hint,
      keywords: `${p.label} ${p.hint} ${p.kw}`.toLowerCase(),
      icon: p.id === 'terminalPage' ? <Terminal size={16} /> : <Command size={16} />,
      run: () => {
        closeModal();
        navigate(p.id);
      },
    }));

    list.push(
      {
        id: 'act_new_prj',
        label: 'New Project',
        hint: 'Create or drop files into a repository',
        keywords: 'create project upload new repo',
        icon: <Plus size={16} />,
        run: () => openModal('newProject'),
      },
      {
        id: 'act_profile',
        label: 'My Profile & Identity',
        hint: 'View stats, Social ID & avatar',
        keywords: 'profile avatar stats social id',
        icon: <User size={16} />,
        run: () => openModal('profile'),
      },
      {
        id: 'act_device',
        label: 'Optimize for Device',
        hint: 'Laptop, Smartphone, Tablet, Console, Handheld',
        keywords: 'device mode layout optimize',
        icon: <Wrench size={16} />,
        run: () => openModal('device'),
      }
    );

    Object.values(data.projects)
      .filter((p) => canViewProject(p))
      .slice(0, 12)
      .forEach((p) => {
        list.push({
          id: 'prj_' + p.id,
          label: `Open Project: ${p.name}`,
          hint: `${p.category} · ${Object.keys(p.files).length} files`,
          keywords: `project ${p.name} ${p.category} ${p.description}`.toLowerCase(),
          icon: <FolderGit2 size={16} />,
          run: () => {
            closeModal();
            navigate('projectDetailPage', { projectId: p.id });
          },
        });
      });

    return list;
  }, [canViewProject, closeModal, data.projects, navigate, openModal]);

  if (activeModal !== 'commandPalette') return null;

  const q = query.trim().toLowerCase();
  const filtered = q ? items.filter((it) => it.keywords.includes(q)) : items;

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" style={{ maxWidth: 560, padding: 20 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--panel-border)', paddingBottom: 12, marginBottom: 12 }}>
          <Search size={18} style={{ color: 'var(--accent-gold)' }} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, project, or action..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '.95rem',
            }}
          />
          <button type="button" className="close-modal" style={{ position: 'static' }} onClick={closeModal}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: '55vh', overflowY: 'auto' }}>
          {filtered.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', textAlign: 'center', padding: 24, fontSize: '.86rem' }}>
              No matching commands for &quot;{query}&quot;
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.025)',
                  border: '1px solid var(--panel-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <span style={{ color: 'var(--accent-gold)', display: 'flex' }}>{item.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '.88rem', fontWeight: 600 }}>{item.label}</div>
                  <div style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>{item.hint}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
