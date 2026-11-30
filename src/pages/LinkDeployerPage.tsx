import React, { useMemo, useState } from 'react';
import { Copy, Download, Eye, Globe, Rocket } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { inlineProject } from '../utils/previewBundler';

export const LinkDeployerPage: React.FC = () => {
  const { data, currentUser, updateProject, navigate, showToast } = useKnight();
  const [slug, setSlug] = useState('');

  const myProjects = useMemo(
    () =>
      Object.values(data.projects).filter(
        (p) => p.ownerId === currentUser?.id || p.members.some((m) => m.userId === currentUser?.id)
      ),
    [currentUser?.id, data.projects]
  );

  const [selectedId, setSelectedId] = useState(myProjects[0]?.id || '');
  const project = myProjects.find((p) => p.id === selectedId) || myProjects[0] || null;

  const handleDeploy = () => {
    if (!project) return;
    const cleanSlug = (slug.trim() || project.name).toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const url = `https://knight.app/live/${cleanSlug}-${project.id.slice(-4)}`;
    updateProject(project.id, (p) => {
      p.deployedUrl = url;
      p.buildNumber = (p.buildNumber || 1) + 1;
      return p;
    });
    showToast(`Deployed ${project.name}`);
  };

  const handleDownloadBundle = () => {
    if (!project) return;
    const html = inlineProject(project, 'index.html');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = `${project.name}-dist.html`;
    a.click();
    showToast('Downloaded single-file HTML bundle');
  };

  return (
    <div className="knight-page">
      <PageTopbar title="Link Deployer" />

      {!project ? (
        <div style={{ padding: 48, textAlign: 'center', border: '1px solid var(--panel-border)', borderRadius: 18 }}>
          <p style={{ color: 'var(--text-secondary)' }}>Create a project first to bundle & deploy it.</p>
        </div>
      ) : (
        <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 24 }}>
            <div className="field">
              <label>Select Project</label>
              <select
                value={project.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {myProjects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Custom Route Slug (Optional)</label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={project.name.toLowerCase().replace(/[^a-z0-9-]/g, '-')}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn-primary" style={{ padding: '11px 20px' }} onClick={handleDeploy}>
                <Rocket size={15} /> Deploy Build #{project.buildNumber || 1}
              </button>
              <button type="button" className="repo-btn" onClick={handleDownloadBundle}>
                <Download size={15} /> Export HTML Bundle
              </button>
              <button type="button" className="repo-btn" onClick={() => navigate('previewPage', { projectId: project.id })}>
                <Eye size={15} /> Live Preview
              </button>
            </div>

            {project.deployedUrl && (
              <div style={{ marginTop: 18, padding: 14, borderRadius: 12, background: 'rgba(108,154,139,0.12)', border: '1px solid rgba(108,154,139,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.84rem', color: '#7be0b1' }}>
                  <Globe size={16} />
                  <span className="font-mono">{project.deployedUrl}</span>
                </div>
                <button
                  type="button"
                  className="repo-btn small"
                  onClick={() => {
                    navigator.clipboard?.writeText(project.deployedUrl);
                    showToast('URL copied');
                  }}
                >
                  <Copy size={12} /> Copy
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
