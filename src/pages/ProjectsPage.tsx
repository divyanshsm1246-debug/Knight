import React, { useMemo, useState } from 'react';
import { FolderGit2, Key, Pin, Plus, Star } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { timeAgo } from '../utils/crypto';

export const ProjectsPage: React.FC = () => {
  const {
    data,
    prefs,
    currentUser,
    openModal,
    navigate,
    joinProjectByCode,
    togglePin,
    showToast,
  } = useKnight();

  const [joinCode, setJoinCode] = useState('');
  const [filter, setFilter] = useState<'all' | 'pinned' | 'mine'>('all');

  const projects = useMemo(() => {
    const pinned = prefs.pinnedProjects || [];
    const list = Object.values(data.projects).filter((p) => {
      const isMember = p.ownerId === currentUser?.id || p.members.some((m) => m.userId === currentUser?.id);
      if (filter === 'mine') return p.ownerId === currentUser?.id;
      if (filter === 'pinned') return pinned.includes(p.id);
      return isMember || p.visibility === 'public';
    });
    return list.sort((a, b) => {
      const ap = pinned.includes(a.id) ? 1 : 0;
      const bp = pinned.includes(b.id) ? 1 : 0;
      if (ap !== bp) return bp - ap;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }, [currentUser?.id, data.projects, filter, prefs.pinnedProjects]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = joinProjectByCode(joinCode);
    if (!res.ok) {
      showToast(res.msg, true);
    } else {
      setJoinCode('');
      if (res.projectId) navigate('projectDetailPage', { projectId: res.projectId });
    }
  };

  return (
    <div className="knight-page">
      <PageTopbar
        title="Projects Manager"
        right={
          <button type="button" className="nav-cta" onClick={() => openModal('newProject')}>
            <Plus size={15} /> New Project
          </button>
        }
      />

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 22, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['all', 'mine', 'pinned'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`studio-category-pill ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'All Accessible' : f === 'mine' ? 'Owned by Me' : 'Pinned'}
            </button>
          ))}
        </div>

        <form onSubmit={handleJoin} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            className="k-input font-mono"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Join via Invite Key (KNT-...)"
            style={{ width: 240, padding: '8px 12px', fontSize: '.82rem' }}
          />
          <button type="submit" className="repo-btn">
            <Key size={14} /> Join
          </button>
        </form>
      </div>

      {projects.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', border: '1px solid var(--panel-border)', borderRadius: 18 }}>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 14 }}>No projects in this filter yet.</p>
          <button type="button" className="nav-cta" onClick={() => openModal('newProject')}>
            <Plus size={15} /> Create First Project
          </button>
        </div>
      ) : (
        <div className="dash-grid">
          {projects.map((p) => {
            const isPinned = (prefs.pinnedProjects || []).includes(p.id);
            return (
              <div
                key={p.id}
                className="dash-card theme-blue"
                onClick={() => navigate('projectDetailPage', { projectId: p.id })}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className={`repo-vis ${p.visibility === 'public' ? 'is-public' : 'is-private'}`}>
                    {p.visibility}
                  </span>
                  <button
                    type="button"
                    className={`repo-btn small ${isPinned ? 'on' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePin(p.id);
                    }}
                    title="Pin Project"
                  >
                    <Pin size={12} />
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <FolderGit2 size={20} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} />
                  <h3 style={{ margin: 0 }}>{p.name}</h3>
                </div>
                <p>{p.description}</p>
                <div style={{ display: 'flex', gap: 12, fontSize: '.75rem', color: 'var(--text-tertiary)', paddingTop: 10, borderTop: '1px solid var(--panel-border)' }}>
                  <span>★ {p.stars || 0}</span>
                  <span>{Object.keys(p.files).length} files</span>
                  <span>{p.branches?.length || 1} branch(es)</span>
                  <span style={{ marginLeft: 'auto' }}>{timeAgo(p.updatedAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
