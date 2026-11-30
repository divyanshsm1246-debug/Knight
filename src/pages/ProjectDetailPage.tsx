import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FilePlus,
  GitBranch,
  GitFork,
  GitMerge,
  GitPullRequest,
  Pin,
  Rocket,
  Save,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Trash2,
  Watch,
  X,
} from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { esc, extOf, timeAgo, uid } from '../utils/crypto';
import { miniMarkdown } from '../utils/markdown';
import { renderFileDiffHtml } from '../utils/diff';
import { inlineProject } from '../utils/previewBundler';
import type { MemberRole, ProjectVisibility } from '../types/knight';

function formatFileDiff(filename: string, before?: string, after?: string): string {
  const a = before ?? '';
  const b = after ?? '';
  if (a === b) return '';
  const d = renderFileDiffHtml(a, b);
  return `<details class="df-file" open><summary><span class="font-mono">${esc(filename)}</span><span style="margin-left:auto;color:#3dd68c">+${d.add}</span><span style="color:#ff6b6b">-${d.del}</span></summary>${d.html}</details>`;
}

type RepoTab =
  | 'overview'
  | 'files'
  | 'ai'
  | 'issues'
  | 'pulls'
  | 'versions'
  | 'contributors'
  | 'changes'
  | 'insights'
  | 'deploy';

export const ProjectDetailPage: React.FC = () => {
  const {
    data,
    users,
    prefs,
    currentUser,
    currentProjectId,
    myRoleInProject,
    canEditProject,
    updateProject,
    deleteProject,
    forkProject,
    toggleStar,
    toggleWatch,
    togglePin,
    navigate,
    setTerminalProjectId,
    setPreviewProjectId,
    showToast,
    askKnightAi,
  } = useKnight();

  const project = currentProjectId ? data.projects[currentProjectId] : null;
  const [tab, setTab] = useState<RepoTab>('overview');
  const [editingFile, setEditingFile] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newBranchName, setNewBranchName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [newTagNote, setNewTagNote] = useState('');
  const [verLabel, setVerLabel] = useState('');
  const [verNote, setVerNote] = useState('');
  const [cmpA, setCmpA] = useState(0);
  const [cmpB, setCmpB] = useState(1);

  // Issues & PRs state
  const [issueTitle, setIssueTitle] = useState('');
  const [issueBody, setIssueBody] = useState('');
  const [issueFilter, setIssueFilter] = useState<'open' | 'closed'>('open');
  const [issueComment, setIssueComment] = useState<Record<number, string>>({});
  const [prTitle, setPrTitle] = useState('');
  const [prFrom, setPrFrom] = useState('');
  const [prTo, setPrTo] = useState('main');
  const [prComment, setPrComment] = useState<Record<number, string>>({});

  // AI tab
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraftFile, setAiDraftFile] = useState('index.html');
  const [aiDraftCode, setAiDraftCode] = useState('');
  const [aiChecked, setAiChecked] = useState(true);

  // Secrets & Members
  const [secKey, setSecKey] = useState('');
  const [secVal, setSecVal] = useState('');
  const [addMemberId, setAddMemberId] = useState('');

  if (!project) {
    return (
      <div className="knight-page">
        <PageTopbar title="Project Not Found" backTo="projectsPage" />
        <p style={{ color: 'var(--text-secondary)' }}>Select a project from Projects Manager.</p>
      </div>
    );
  }

  const role = myRoleInProject(project);
  const editable = canEditProject(project);
  const isOwner = role === 'owner';
  const isStarred = !!currentUser && (project.starredBy || []).includes(currentUser.id);
  const isWatched = !!currentUser && (project.watchedBy || []).includes(currentUser.id);
  const isPinned = (prefs.pinnedProjects || []).includes(project.id);
  const branches = project.branches || ['main'];
  const currentBranch = project.currentBranch || 'main';
  const fileEntries = Object.entries(project.files || {});

  const langBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    fileEntries.forEach(([name, content]) => {
      const ext = (extOf(name) || 'txt').toUpperCase();
      const len = Math.max(1, content.length);
      counts[ext] = (counts[ext] || 0) + len;
      total += len;
    });
    const palette = ['#F3C623', '#5B8FB9', '#6C9A8B', '#D96C5B', '#a78bfa'];
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([ext, bytes], i) => ({
        ext,
        pct: total ? Math.round((bytes / total) * 100) : 0,
        color: palette[i % palette.length],
      }));
  }, [fileEntries]);

  const handleSaveEditedFile = () => {
    if (!editingFile) return;
    if (editable) {
      updateProject(project.id, (p) => {
        p.files[editingFile] = editingContent;
        if (!p.branchFiles) p.branchFiles = { [currentBranch]: {} };
        p.branchFiles[currentBranch] = { ...p.files };
        return p;
      });
      showToast(`Saved ${editingFile}`);
    } else if (currentUser) {
      updateProject(project.id, (p) => {
        p.changeRequests.unshift({
          id: uid('cr'),
          by: currentUser.id,
          file: editingFile,
          before: p.files[editingFile] || '',
          after: editingContent,
          status: 'pending',
          at: Date.now(),
        });
        return p;
      });
      showToast('Submitted Change Request for owner review');
    }
    setEditingFile(null);
  };

  const handleCreateBranch = () => {
    const b = newBranchName.trim().replace(/\s+/g, '-');
    if (!b || branches.includes(b)) return;
    updateProject(project.id, (p) => {
      const bf = { ...(p.branchFiles || { main: { ...p.files } }) };
      bf[currentBranch] = { ...p.files };
      bf[b] = { ...p.files };
      p.branches = [...(p.branches || ['main']), b];
      p.branchFiles = bf;
      p.currentBranch = b;
      return p;
    });
    setNewBranchName('');
    showToast(`Switched to new branch ${b}`);
  };

  const handleSwitchBranch = (b: string) => {
    updateProject(project.id, (p) => {
      const bf = { ...(p.branchFiles || { main: { ...p.files } }) };
      bf[currentBranch] = { ...p.files };
      p.branchFiles = bf;
      p.currentBranch = b;
      p.files = { ...(bf[b] || p.files) };
      return p;
    });
    showToast(`Branch: ${b}`);
  };

  const handleCreateTag = () => {
    if (!newTagName.trim()) return;
    updateProject(project.id, (p) => {
      p.releaseTags = [
        ...(p.releaseTags || []),
        {
          name: newTagName.trim(),
          note: newTagNote.trim() || 'Release',
          at: Date.now(),
          by: currentUser?.id || 'guest',
          branch: currentBranch,
          snapshot: { ...p.files },
        },
      ];
      return p;
    });
    setNewTagName('');
    setNewTagNote('');
    showToast('Release tag created');
  };

  const handleExportHtml = () => {
    const html = inlineProject(project, 'index.html');
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.name}.html`;
    a.click();
    showToast('Exported standalone HTML bundle');
  };

  const handleAskProjectAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiBusy(true);
    const reply = await askKnightAi(
      `Project "${project.name}" (${project.category}). Target file: ${aiDraftFile}. Request: ${aiPrompt}\nCurrent content:\n${(project.files[aiDraftFile] || '').slice(0, 1800)}`
    );
    setAiBusy(false);
    const m = /```[a-z]*\n([\s\S]*?)```/i.exec(reply);
    setAiDraftCode(m ? m[1] : reply);
    setAiChecked(true);
  };

  const compareVersionsDiff = useMemo(() => {
    const vers = project.versions || [];
    if (vers.length < 2) return '';
    const a = vers[Math.min(cmpA, vers.length - 1)];
    const b = vers[Math.min(cmpB, vers.length - 1)];
    if (!a || !b) return '';
    const keys = Array.from(new Set([...Object.keys(a.snapshot), ...Object.keys(b.snapshot)]));
    return keys
      .map((k) => formatFileDiff(k, a.snapshot[k], b.snapshot[k]))
      .filter(Boolean)
      .join('');
  }, [cmpA, cmpB, project.versions]);

  return (
    <div className="knight-page">
      <PageTopbar
        title={project.name}
        backTo="projectsPage"
        right={
          <>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                setPreviewProjectId(project.id);
                navigate('previewPage', { projectId: project.id });
              }}
            >
              <Eye size={14} /> Preview
            </button>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                setTerminalProjectId(project.id);
                navigate('terminalPage');
              }}
            >
              <Terminal size={14} /> Terminal
            </button>
          </>
        }
      />

      {/* REPO BAR */}
      <div className="repo-bar">
        <div className="repo-row">
          <div className="repo-left">
            <span className={`repo-vis ${project.visibility === 'public' ? 'is-public' : 'is-private'}`}>
              {project.visibility}
            </span>
            {isOwner && (
              <select
                className="k-input"
                value={project.visibility}
                onChange={(e) =>
                  updateProject(project.id, (p) => {
                    p.visibility = e.target.value as ProjectVisibility;
                    return p;
                  })
                }
                style={{ width: 'auto', padding: '4px 10px', fontSize: '.76rem' }}
              >
                <option value="public">Public</option>
                <option value="friends">Friends</option>
                <option value="private">Private</option>
              </select>
            )}
            <span style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>
              Owner: {users[project.ownerId]?.username || 'Knight'}
            </span>
            {project.forkedFrom && (
              <span style={{ fontSize: '.75rem', color: 'var(--text-tertiary)' }}>
                forked from {project.forkedFrom.name}
              </span>
            )}
          </div>

          <div className="repo-actions">
            <button type="button" className={`repo-btn ${isPinned ? 'on' : ''}`} onClick={() => togglePin(project.id)}>
              <Pin size={13} /> {isPinned ? 'Pinned' : 'Pin'}
            </button>
            <button type="button" className={`repo-btn ${isWatched ? 'on' : ''}`} onClick={() => toggleWatch(project.id)}>
              <Watch size={13} /> Watch <span className="repo-count">{project.watchedBy?.length || 0}</span>
            </button>
            <button type="button" className={`repo-btn ${isStarred ? 'on' : ''}`} onClick={() => toggleStar(project.id)}>
              <Star size={13} /> Star <span className="repo-count">{project.stars || 0}</span>
            </button>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                const forked = forkProject(project.id);
                if (forked) navigate('projectDetailPage', { projectId: forked.id });
              }}
            >
              <GitFork size={13} /> Fork
            </button>
          </div>
        </div>

        <div className="repo-row repo-row-2">
          <div className="repo-branchbox">
            <GitBranch size={15} style={{ color: 'var(--accent-gold)' }} />
            <select
              className="k-input"
              value={currentBranch}
              onChange={(e) => handleSwitchBranch(e.target.value)}
              style={{ width: 'auto', padding: '4px 10px', fontSize: '.78rem' }}
            >
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            {editable && (
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="k-input"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder="new-branch"
                  style={{ width: 130, padding: '4px 10px', fontSize: '.76rem' }}
                />
                <button type="button" className="repo-btn small" onClick={handleCreateBranch}>
                  Create Branch
                </button>
              </div>
            )}
          </div>

          <div className="repo-newbox">
            <Tag size={14} style={{ color: 'var(--accent-blue)' }} />
            <span style={{ fontSize: '.76rem', color: 'var(--text-secondary)' }}>
              {project.releaseTags?.length || 0} tag(s)
            </span>
            {editable && (
              <>
                <input
                  className="k-input"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="v1.0.1"
                  style={{ width: 90, padding: '4px 8px', fontSize: '.76rem' }}
                />
                <button type="button" className="repo-btn small" onClick={handleCreateTag}>
                  Tag Release
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 10 PROJECT TABS */}
      <div className="proj-tabs">
        {(
          [
            ['overview', 'Overview'],
            ['files', `Files (${fileEntries.length})`],
            ['ai', 'AI'],
            ['issues', `Issues (${project.issues?.length || 0})`],
            ['pulls', `Pulls (${project.pulls?.length || 0})`],
            ['versions', `Versions (${project.versions?.length || 0})`],
            ['contributors', `Contributors (${(project.members?.length || 0) + 1})`],
            ['changes', `Changes (${project.changeRequests?.filter((c) => c.status === 'pending').length || 0})`],
            ['insights', 'Insights'],
            ['deploy', 'Deploy'],
          ] as [RepoTab, string][]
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

      {/* TAB CONTENT */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="proj-stats-row">
            <div className="proj-stat">
              <div className="proj-stat-val">{fileEntries.length}</div>
              <div className="proj-stat-label">Files</div>
            </div>
            <div className="proj-stat">
              <div className="proj-stat-val">{project.stars || 0}</div>
              <div className="proj-stat-label">Stars</div>
            </div>
            <div className="proj-stat">
              <div className="proj-stat-val">{project.versions.length}</div>
              <div className="proj-stat-label">Versions</div>
            </div>
            <div className="proj-stat">
              <div className="proj-stat-val">{branches.length}</div>
              <div className="proj-stat-label">Branches</div>
            </div>
            <div className="proj-stat">
              <div className="proj-stat-val">{project.buildNumber || 1}</div>
              <div className="proj-stat-label">Builds</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '10px 18px', fontSize: '.86rem' }}
              onClick={() => navigate('previewPage', { projectId: project.id })}
            >
              <Eye size={15} /> Run Website
            </button>
            <button type="button" className="repo-btn" onClick={handleExportHtml}>
              <Download size={14} /> Export Standalone .html
            </button>
            <button type="button" className="repo-btn" onClick={() => setTab('deploy')}>
              <Rocket size={14} /> Deploy Link
            </button>
          </div>

          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong className="font-mono" style={{ fontSize: '.82rem', color: 'var(--accent-gold)' }}>
                README.md
              </strong>
              {editable && (
                <button
                  type="button"
                  className="repo-btn small"
                  onClick={() => {
                    setEditingFile('README.md');
                    setEditingContent(project.files['README.md'] || `# ${project.name}\n\n${project.description}`);
                  }}
                >
                  Edit README
                </button>
              )}
            </div>
            {project.files['README.md'] ? (
              <div
                style={{ fontSize: '.9rem', lineHeight: 1.65, color: 'var(--text-secondary)' }}
                dangerouslySetInnerHTML={{ __html: miniMarkdown(project.files['README.md']) }}
              />
            ) : (
              <p style={{ color: 'var(--text-tertiary)', fontSize: '.85rem' }}>
                No README.md yet. {editable ? 'Click Edit README to add project docs.' : ''}
              </p>
            )}
          </div>

          {isOwner && (
            <div style={{ border: '1px solid rgba(217,108,91,0.35)', borderRadius: 16, padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <strong style={{ color: 'var(--accent-coral)' }}>Danger Zone</strong>
                <div style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                  Permanently delete this repository and all snapshots.
                </div>
              </div>
              <button
                type="button"
                className="repo-btn danger"
                onClick={() => {
                  deleteProject(project.id);
                  navigate('projectsPage');
                }}
              >
                <Trash2 size={14} /> Delete Project
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'files' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="k-input font-mono"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="new-file.js or styles.css"
              style={{ width: 240, padding: '8px 12px', fontSize: '.82rem' }}
            />
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                const name = newFileName.trim();
                if (!name) return;
                updateProject(project.id, (p) => {
                  if (!p.files[name]) p.files[name] = '';
                  return p;
                });
                setEditingFile(name);
                setEditingContent(project.files[name] || '');
                setNewFileName('');
              }}
            >
              <FilePlus size={14} /> Add File
            </button>
          </div>

          {fileEntries.map(([fname, content]) => (
            <div key={fname} className="friend-row">
              <div>
                <strong className="font-mono" style={{ color: 'var(--accent-gold)', fontSize: '.86rem' }}>
                  {fname}
                </strong>
                <div style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>
                  {content.length} chars · {content.split('\n').length} lines
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="repo-btn small"
                  onClick={() => {
                    setEditingFile(fname);
                    setEditingContent(content);
                  }}
                >
                  {editable ? 'Edit' : 'Suggest Edit'}
                </button>
                {editable && (
                  <button
                    type="button"
                    className="repo-btn small danger"
                    onClick={() =>
                      updateProject(project.id, (p) => {
                        delete p.files[fname];
                        return p;
                      })
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'ai' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 760 }}>
          <form onSubmit={handleAskProjectAi} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                className="k-input"
                value={aiDraftFile}
                onChange={(e) => setAiDraftFile(e.target.value)}
                style={{ width: 220, padding: '8px 12px', fontSize: '.84rem' }}
              >
                {Object.keys(project.files).map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              <span style={{ fontSize: '.8rem', color: 'var(--text-tertiary)' }}>Target file for AI edit</span>
            </div>
            <textarea
              className="k-input"
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Describe the feature or refactor you want Knight AI to draft..."
              required
            />
            <button type="submit" className="nav-cta" disabled={aiBusy} style={{ width: 'fit-content' }}>
              <Sparkles size={14} /> {aiBusy ? 'Generating...' : 'Generate Draft'}
            </button>
          </form>

          {aiDraftCode && (
            <div style={{ border: '1px solid var(--panel-border)', borderRadius: 14, padding: 16, background: 'rgba(0,0,0,0.3)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: '.86rem' }}>
                <input type="checkbox" checked={aiChecked} onChange={(e) => setAiChecked(e.target.checked)} />
                Apply generated changes to <strong className="font-mono">{aiDraftFile}</strong>
              </label>
              <textarea
                className="k-input font-mono"
                rows={10}
                value={aiDraftCode}
                onChange={(e) => setAiDraftCode(e.target.value)}
                style={{ fontSize: '.8rem', marginBottom: 10 }}
              />
              <button
                type="button"
                className="submit-btn"
                disabled={!aiChecked}
                onClick={() => {
                  updateProject(project.id, (p) => {
                    p.files[aiDraftFile] = aiDraftCode;
                    return p;
                  });
                  setAiDraftCode('');
                  showToast(`Applied AI changes to ${aiDraftFile}`);
                }}
              >
                Allow & Apply to Repo
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'issues' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className={`studio-category-pill ${issueFilter === 'open' ? 'active' : ''}`} onClick={() => setIssueFilter('open')}>
              Open
            </button>
            <button type="button" className={`studio-category-pill ${issueFilter === 'closed' ? 'active' : ''}`} onClick={() => setIssueFilter('closed')}>
              Closed
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="k-input"
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="New issue title..."
              style={{ flex: '1 1 220px' }}
            />
            <input
              className="k-input"
              value={issueBody}
              onChange={(e) => setIssueBody(e.target.value)}
              placeholder="Details (markdown supported)"
              style={{ flex: '2 1 260px' }}
            />
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                if (!issueTitle.trim()) return;
                updateProject(project.id, (p) => {
                  const num = (p.issueSeq || 0) + 1;
                  p.issueSeq = num;
                  p.issues = [
                    {
                      number: num,
                      title: issueTitle.trim(),
                      body: issueBody.trim(),
                      by: currentUser?.id || 'guest',
                      at: Date.now(),
                      state: 'open',
                      labels: ['bug'],
                      comments: [],
                    },
                    ...(p.issues || []),
                  ];
                  return p;
                });
                setIssueTitle('');
                setIssueBody('');
                showToast('Issue opened');
              }}
            >
              Open Issue
            </button>
          </div>

          {(project.issues || [])
            .filter((i) => i.state === issueFilter)
            .map((iss) => (
              <div key={iss.number} style={{ border: '1px solid var(--panel-border)', borderRadius: 14, padding: 16, background: 'var(--panel-bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <strong>
                    #{iss.number} {iss.title}
                  </strong>
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() =>
                      updateProject(project.id, (p) => {
                        const target = p.issues?.find((x) => x.number === iss.number);
                        if (target) target.state = target.state === 'open' ? 'closed' : 'open';
                        return p;
                      })
                    }
                  >
                    {iss.state === 'open' ? 'Close Issue' : 'Reopen'}
                  </button>
                </div>
                {iss.body && (
                  <div
                    style={{ fontSize: '.84rem', color: 'var(--text-secondary)', marginTop: 6 }}
                    dangerouslySetInnerHTML={{ __html: miniMarkdown(iss.body) }}
                  />
                )}
                {iss.comments.length > 0 && (
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--panel-border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {iss.comments.map((c, ci) => (
                      <div key={ci} style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>
                        <strong>{users[c.by]?.username || 'Knight'}:</strong> {c.text}
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <input
                    className="k-input"
                    value={issueComment[iss.number] || ''}
                    onChange={(e) => setIssueComment((prev) => ({ ...prev, [iss.number]: e.target.value }))}
                    placeholder="Comment..."
                    style={{ padding: '6px 10px', fontSize: '.8rem' }}
                  />
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => {
                      const txt = (issueComment[iss.number] || '').trim();
                      if (!txt) return;
                      updateProject(project.id, (p) => {
                        const target = p.issues?.find((x) => x.number === iss.number);
                        if (target) target.comments.push({ by: currentUser?.id || 'guest', text: txt, at: Date.now() });
                        return p;
                      });
                      setIssueComment((prev) => ({ ...prev, [iss.number]: '' }));
                    }}
                  >
                    Reply
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {tab === 'pulls' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="k-input"
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              placeholder="Pull request title..."
              style={{ flex: '1 1 200px' }}
            />
            <select
              className="k-input"
              value={prFrom || currentBranch}
              onChange={(e) => setPrFrom(e.target.value)}
              style={{ width: 130 }}
            >
              {branches.map((b) => (
                <option key={b} value={b}>from: {b}</option>
              ))}
            </select>
            <select
              className="k-input"
              value={prTo}
              onChange={(e) => setPrTo(e.target.value)}
              style={{ width: 130 }}
            >
              {branches.map((b) => (
                <option key={b} value={b}>to: {b}</option>
              ))}
            </select>
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                const fromB = prFrom || currentBranch;
                if (!prTitle.trim()) return;
                updateProject(project.id, (p) => {
                  const num = (p.pullSeq || 0) + 1;
                  p.pullSeq = num;
                  const bf = p.branchFiles || { main: p.files };
                  p.pulls = [
                    {
                      number: num,
                      title: prTitle.trim(),
                      body: `Merge ${fromB} into ${prTo}`,
                      from: fromB,
                      to: prTo,
                      by: currentUser?.id || 'guest',
                      at: Date.now(),
                      state: 'open',
                      comments: [],
                      baseSnap: { ...(bf[prTo] || p.files) },
                      headSnap: { ...(bf[fromB] || p.files) },
                    },
                    ...(p.pulls || []),
                  ];
                  return p;
                });
                setPrTitle('');
                showToast('Pull request created');
              }}
            >
              <GitPullRequest size={14} /> Open PR
            </button>
          </div>

          {(project.pulls || []).map((pr) => {
            const diffHtml =
              pr.baseSnap && pr.headSnap
                ? Array.from(new Set([...Object.keys(pr.baseSnap), ...Object.keys(pr.headSnap)]))
                    .map((k) => formatFileDiff(k, pr.baseSnap![k], pr.headSnap![k]))
                    .filter(Boolean)
                    .join('')
                : '';

            return (
              <div key={pr.number} style={{ border: '1px solid var(--panel-border)', borderRadius: 14, padding: 16, background: 'var(--panel-bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>
                      #{pr.number} {pr.title}
                    </strong>
                    <div style={{ fontSize: '.76rem', color: 'var(--text-tertiary)' }}>
                      {pr.from} → {pr.to} · <span style={{ color: pr.state === 'merged' ? '#7be0b1' : 'var(--accent-gold)' }}>{pr.state}</span>
                    </div>
                  </div>
                  {pr.state === 'open' && editable && (
                    <button
                      type="button"
                      className="repo-btn on"
                      onClick={() => {
                        updateProject(project.id, (p) => {
                          const target = p.pulls?.find((x) => x.number === pr.number);
                          if (target) {
                            target.state = 'merged';
                            target.mergedAt = Date.now();
                            target.mergedBy = currentUser?.id;
                            const bf = p.branchFiles || { main: p.files };
                            const merged = { ...(bf[pr.to] || p.files), ...(bf[pr.from] || {}) };
                            bf[pr.to] = merged;
                            p.branchFiles = bf;
                            if (p.currentBranch === pr.to) p.files = merged;
                          }
                          return p;
                        });
                        showToast(`Merged #${pr.number}`);
                      }}
                    >
                      <GitMerge size={14} /> Merge PR
                    </button>
                  )}
                </div>

                {diffHtml && <div style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: diffHtml }} />}

                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <input
                    className="k-input"
                    value={prComment[pr.number] || ''}
                    onChange={(e) => setPrComment((prev) => ({ ...prev, [pr.number]: e.target.value }))}
                    placeholder="Review comment..."
                    style={{ padding: '6px 10px', fontSize: '.8rem' }}
                  />
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => {
                      const txt = (prComment[pr.number] || '').trim();
                      if (!txt) return;
                      updateProject(project.id, (p) => {
                        const target = p.pulls?.find((x) => x.number === pr.number);
                        if (target) target.comments.push({ by: currentUser?.id || 'guest', text: txt, at: Date.now(), review: 'approved' });
                        return p;
                      });
                      setPrComment((prev) => ({ ...prev, [pr.number]: '' }));
                    }}
                  >
                    Approve & Comment
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'versions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {editable && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="k-input"
                value={verLabel}
                onChange={(e) => setVerLabel(e.target.value)}
                placeholder={`v0.${project.versions.length + 1}.0`}
                style={{ width: 140 }}
              />
              <input
                className="k-input"
                value={verNote}
                onChange={(e) => setVerNote(e.target.value)}
                placeholder="Commit / snapshot message..."
                style={{ flex: 1, minWidth: 200 }}
              />
              <button
                type="button"
                className="nav-cta"
                onClick={() => {
                  updateProject(project.id, (p) => {
                    p.versions.push({
                      id: uid('ver'),
                      label: verLabel.trim() || `v0.${p.versions.length + 1}.0`,
                      note: verNote.trim() || 'Manual snapshot',
                      at: Date.now(),
                      snapshot: { ...p.files },
                    });
                    return p;
                  });
                  setVerLabel('');
                  setVerNote('');
                  showToast('Snapshot saved');
                }}
              >
                <Save size={14} /> Cut Snapshot
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {project.versions
              .slice()
              .reverse()
              .map((v) => (
                <div key={v.id} className="friend-row">
                  <div>
                    <strong>{v.label}</strong>
                    <div style={{ fontSize: '.78rem', color: 'var(--text-secondary)' }}>
                      {v.note} · {timeAgo(v.at)}
                    </div>
                  </div>
                  {editable && (
                    <button
                      type="button"
                      className="repo-btn small"
                      onClick={() => {
                        updateProject(project.id, (p) => {
                          p.files = { ...v.snapshot };
                          return p;
                        });
                        showToast(`Restored ${v.label}`);
                      }}
                    >
                      Restore
                    </button>
                  )}
                </div>
              ))}
          </div>

          {project.versions.length >= 2 && (
            <div style={{ borderTop: '1px solid var(--panel-border)', paddingTop: 16 }}>
              <h3 style={{ marginBottom: 10 }}>Compare Versions</h3>
              <div style={{ display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                <select className="k-input" value={cmpA} onChange={(e) => setCmpA(Number(e.target.value))} style={{ width: 'auto' }}>
                  {project.versions.map((v, i) => (
                    <option key={v.id} value={i}>{v.label} — {v.note}</option>
                  ))}
                </select>
                <span style={{ alignSelf: 'center', color: 'var(--text-tertiary)' }}>→</span>
                <select className="k-input" value={cmpB} onChange={(e) => setCmpB(Number(e.target.value))} style={{ width: 'auto' }}>
                  {project.versions.map((v, i) => (
                    <option key={v.id} value={i}>{v.label} — {v.note}</option>
                  ))}
                </select>
              </div>
              {compareVersionsDiff ? (
                <div dangerouslySetInnerHTML={{ __html: compareVersionsDiff }} />
              ) : (
                <p style={{ color: 'var(--text-tertiary)', fontSize: '.84rem' }}>No file differences between selected snapshots.</p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'contributors' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
          <div className="friend-row">
            <div>
              <strong>{users[project.ownerId]?.username || 'Owner'}</strong>
              <div style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>Repository Owner</div>
            </div>
            <span className="repo-vis is-public">Owner</span>
          </div>

          {project.members.map((m) => (
            <div key={m.userId} className="friend-row">
              <div>
                <strong>{users[m.userId]?.username || m.userId}</strong>
                <div style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>Joined {timeAgo(m.at)}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {isOwner ? (
                  <>
                    <select
                      className="k-input"
                      value={m.role}
                      onChange={(e) =>
                        updateProject(project.id, (p) => {
                          const target = p.members.find((x) => x.userId === m.userId);
                          if (target) target.role = e.target.value as MemberRole;
                          return p;
                        })
                      }
                      style={{ width: 'auto', padding: '4px 8px', fontSize: '.78rem' }}
                    >
                      <option value="viewer">Viewer</option>
                      <option value="contributor">Contributor</option>
                      <option value="editor">Editor</option>
                    </select>
                    <button
                      type="button"
                      className="repo-btn small danger"
                      onClick={() =>
                        updateProject(project.id, (p) => {
                          p.members = p.members.filter((x) => x.userId !== m.userId);
                          return p;
                        })
                      }
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <span className="repo-vis">{m.role}</span>
                )}
              </div>
            </div>
          ))}

          {isOwner && (
            <>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="k-input"
                  value={addMemberId}
                  onChange={(e) => setAddMemberId(e.target.value)}
                  placeholder="Add collaborator by Social ID (KNT-XXXXXX)"
                />
                <button
                  type="button"
                  className="nav-cta"
                  onClick={() => {
                    const target = Object.values(users).find((u) => u.socialId.toUpperCase() === addMemberId.trim().toUpperCase());
                    if (!target) {
                      showToast('User not found on this device', true);
                      return;
                    }
                    updateProject(project.id, (p) => {
                      if (!p.members.some((x) => x.userId === target.id)) {
                        p.members.push({ userId: target.id, role: 'contributor', at: Date.now() });
                      }
                      return p;
                    });
                    setAddMemberId('');
                    showToast(`Added ${target.username}`);
                  }}
                >
                  Add
                </button>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.025)', padding: 14, borderRadius: 12, border: '1px solid var(--panel-border)' }}>
                <div className="font-mono" style={{ fontSize: '.72rem', color: 'var(--text-tertiary)' }}>
                  INVITE JOIN KEY
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 6 }}>
                  <code className="social-id-chip">{project.joinCode}</code>
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => {
                      navigator.clipboard?.writeText(project.joinCode);
                      showToast('Invite key copied');
                    }}
                  >
                    Copy Key
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'changes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {project.changeRequests.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)' }}>No pending or historical change requests.</p>
          ) : (
            project.changeRequests.map((cr) => (
              <div key={cr.id} style={{ border: '1px solid var(--panel-border)', borderRadius: 14, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span>
                    <strong className="font-mono">{cr.file}</strong> by {users[cr.by]?.username || cr.by} ({cr.status})
                  </span>
                  {editable && cr.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="repo-btn small on"
                        onClick={() =>
                          updateProject(project.id, (p) => {
                            const target = p.changeRequests.find((x) => x.id === cr.id);
                            if (target) {
                              target.status = 'accepted';
                              p.files[cr.file] = cr.after;
                            }
                            return p;
                          })
                        }
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="repo-btn small danger"
                        onClick={() =>
                          updateProject(project.id, (p) => {
                            const target = p.changeRequests.find((x) => x.id === cr.id);
                            if (target) target.status = 'rejected';
                            return p;
                          })
                        }
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
                <div dangerouslySetInnerHTML={{ __html: formatFileDiff(cr.file, cr.before, cr.after) }} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'insights' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 740 }}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 20 }}>
            <h3 style={{ margin: '0 0 12px' }}>Language Breakdown</h3>
            <div style={{ display: 'flex', height: 12, borderRadius: 99, overflow: 'hidden', marginBottom: 12 }}>
              {langBreakdown.map((l) => (
                <div key={l.ext} style={{ width: `${Math.max(4, l.pct)}%`, background: l.color }} title={`${l.ext} ${l.pct}%`} />
              ))}
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              {langBreakdown.map((l) => (
                <span key={l.ext} style={{ fontSize: '.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: l.color }} />
                  {l.ext} {l.pct}%
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'deploy' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 680 }}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 20 }}>
            <h3 style={{ margin: '0 0 8px' }}>Deploy & Hosting URL</h3>
            <p style={{ fontSize: '.84rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
              Generate a shareable live link or open the Link Deployer console.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '10px 18px', fontSize: '.86rem' }}
                onClick={() => {
                  const url = `https://knight.app/live/${project.name.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
                  updateProject(project.id, (p) => {
                    p.deployedUrl = url;
                    p.buildNumber = (p.buildNumber || 1) + 1;
                    return p;
                  });
                  showToast('Project deployed');
                }}
              >
                <Rocket size={15} /> Publish Build
              </button>
              <button type="button" className="repo-btn" onClick={() => navigate('linkDeployerPage')}>
                Open Link Deployer
              </button>
            </div>
            {project.deployedUrl && (
              <div style={{ marginTop: 12, fontSize: '.84rem', color: '#7be0b1' }}>
                Live URL: <span className="font-mono">{project.deployedUrl}</span>
              </div>
            )}
          </div>

          {editable && (
            <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 20 }}>
              <h3 style={{ margin: '0 0 8px' }}>Environment Secrets (Runtime Injected)</h3>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <input className="k-input font-mono" value={secKey} onChange={(e) => setSecKey(e.target.value)} placeholder="KEY_NAME" style={{ flex: 1 }} />
                <input className="k-input font-mono" value={secVal} onChange={(e) => setSecVal(e.target.value)} placeholder="value" style={{ flex: 1 }} />
                <button
                  type="button"
                  className="nav-cta"
                  onClick={() => {
                    if (!secKey.trim()) return;
                    updateProject(project.id, (p) => {
                      p.secrets = { ...(p.secrets || {}), [secKey.trim()]: secVal };
                      return p;
                    });
                    setSecKey('');
                    setSecVal('');
                    showToast('Secret saved');
                  }}
                >
                  Save Secret
                </button>
              </div>
              {Object.entries(project.secrets || {}).map(([k]) => (
                <div key={k} className="friend-row" style={{ marginBottom: 6 }}>
                  <span className="font-mono">{k} = ••••••••</span>
                  <button
                    type="button"
                    className="repo-btn small danger"
                    onClick={() =>
                      updateProject(project.id, (p) => {
                        const s = { ...(p.secrets || {}) };
                        delete s[k];
                        p.secrets = s;
                        return p;
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* INLINE FILE EDITOR MODAL */}
      {editingFile && (
        <div className="modal-overlay" onClick={() => setEditingFile(null)}>
          <div className="modal-content" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="close-modal" onClick={() => setEditingFile(null)}>
              <X size={20} />
            </button>
            <h2 className="font-mono" style={{ marginBottom: 12, fontSize: '1.05rem', color: 'var(--accent-gold)' }}>
              {editingFile}
            </h2>
            <textarea
              className="k-input font-mono"
              rows={18}
              value={editingContent}
              onChange={(e) => setEditingContent(e.target.value)}
              spellCheck={false}
              style={{ fontSize: '.84rem', lineHeight: 1.55, marginBottom: 14 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="submit-btn" onClick={handleSaveEditedFile}>
                {editable ? 'Save Changes' : 'Submit Change Request'}
              </button>
              <button type="button" className="nav-cta" onClick={() => setEditingFile(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
