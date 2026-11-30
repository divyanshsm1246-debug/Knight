import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Monitor, RefreshCw, Smartphone, Tablet, Trash2 } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { inlineProject } from '../utils/previewBundler';

export const LivePreviewPage: React.FC = () => {
  const {
    data,
    prefs,
    previewProjectId,
    setPreviewProjectId,
    currentProjectId,
    recordRecentBuild,
    canViewProject,
  } = useKnight();

  const projects = useMemo(
    () => Object.values(data.projects).filter((p) => canViewProject(p)),
    [canViewProject, data.projects]
  );

  const selectedId = previewProjectId || currentProjectId || projects[0]?.id || '';
  const project = selectedId ? data.projects[selectedId] : null;

  const htmlEntries = useMemo(() => {
    if (!project) return [];
    const list = Object.keys(project.files).filter((f) => f.toLowerCase().endsWith('.html') || f.toLowerCase().endsWith('.htm'));
    return list.length > 0 ? list : Object.keys(project.files);
  }, [project]);

  const [entryFile, setEntryFile] = useState('index.html');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'phone'>('desktop');
  const [reloadKey, setReloadKey] = useState(0);
  const [logs, setLogs] = useState<{ level: string; msg: string }[]>([]);

  useEffect(() => {
    if (project) {
      recordRecentBuild(project.id);
      if (!project.files[entryFile] && htmlEntries[0]) {
        setEntryFile(htmlEntries[0]);
      }
    }
  }, [project?.id]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === 'knight-preview-log') {
        setLogs((prev) => [...prev.slice(-80), { level: e.data.level || 'log', msg: String(e.data.text || '') }]);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const bundledHtml = useMemo(() => {
    if (!project) return null;
    return inlineProject(project, entryFile);
  }, [project, entryFile, reloadKey]);

  const vpWidth = viewport === 'phone' ? 375 : viewport === 'tablet' ? 768 : '100%';

  const openInTab = () => {
    if (!bundledHtml) return;
    const blob = new Blob([bundledHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
  };

  return (
    <div className="knight-page">
      <PageTopbar
        title="Live Preview Sandbox"
        right={
          <>
            <button type="button" className={`repo-btn ${viewport === 'desktop' ? 'on' : ''}`} onClick={() => setViewport('desktop')}>
              <Monitor size={14} /> Desktop
            </button>
            <button type="button" className={`repo-btn ${viewport === 'tablet' ? 'on' : ''}`} onClick={() => setViewport('tablet')}>
              <Tablet size={14} /> Tablet
            </button>
            <button type="button" className={`repo-btn ${viewport === 'phone' ? 'on' : ''}`} onClick={() => setViewport('phone')}>
              <Smartphone size={14} /> Phone
            </button>
            <button type="button" className="repo-btn" onClick={() => { setLogs([]); setReloadKey((k) => k + 1); }}>
              <RefreshCw size={14} /> Rebuild
            </button>
            <button type="button" className="nav-cta" onClick={openInTab} disabled={!bundledHtml}>
              <ExternalLink size={14} /> New Tab
            </button>
          </>
        }
      />

      <div className="term-layout">
        <aside className="term-sidebar">
          <div className="font-mono" style={{ fontSize: '.68rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
            PROJECT
          </div>
          <select
            className="k-input"
            value={selectedId}
            onChange={(e) => {
              setLogs([]);
              setPreviewProjectId(e.target.value);
            }}
            style={{ marginBottom: 14, fontSize: '.82rem', padding: '8px 10px' }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <div className="font-mono" style={{ fontSize: '.68rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
            ENTRY FILE
          </div>
          <select
            className="k-input"
            value={entryFile}
            onChange={(e) => setEntryFile(e.target.value)}
            style={{ marginBottom: 16, fontSize: '.82rem', padding: '8px 10px' }}
          >
            {htmlEntries.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>

          <div className="font-mono" style={{ fontSize: '.68rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
            RECENT BUILDS
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {(prefs.recentBuilds || []).map((b) => (
              <div
                key={b.projectId}
                className={`term-file-row ${selectedId === b.projectId ? 'is-active' : ''}`}
                onClick={() => setPreviewProjectId(b.projectId)}
              >
                {b.name}
              </div>
            ))}
          </div>
        </aside>

        <div className="term-main" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'center', background: 'rgba(0,0,0,0.3)', padding: 14, borderRadius: 16, border: '1px solid var(--panel-border)' }}>
            {bundledHtml ? (
              <iframe
                key={reloadKey}
                title="Live Project Preview"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={bundledHtml}
                style={{
                  width: vpWidth,
                  maxWidth: '100%',
                  height: 460,
                  borderRadius: 12,
                  border: '1px solid var(--panel-border)',
                  background: '#fff',
                  transition: 'width .2s ease',
                }}
              />
            ) : (
              <p style={{ color: 'var(--text-tertiary)', padding: 40 }}>No project available to preview.</p>
            )}
          </div>

          <div style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid var(--panel-border)', borderRadius: 14, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span className="font-mono" style={{ fontSize: '.74rem', color: 'var(--accent-gold)' }}>
                BUILD & RUNTIME CONSOLE ({logs.length})
              </span>
              <button type="button" className="repo-btn small" onClick={() => setLogs([])}>
                <Trash2 size={12} /> Clear
              </button>
            </div>
            <div className="font-mono" style={{ maxHeight: 150, overflowY: 'auto', fontSize: '.78rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {logs.length === 0 ? (
                <div style={{ color: 'var(--text-tertiary)' }}>No runtime console output yet.</div>
              ) : (
                logs.map((l, i) => (
                  <div
                    key={i}
                    style={{
                      color: l.level === 'error' ? 'var(--accent-coral)' : l.level === 'warn' ? 'var(--accent-gold)' : '#7be0b1',
                    }}
                  >
                    [{l.level}] {l.msg}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
