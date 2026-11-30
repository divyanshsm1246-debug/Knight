import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Download,
  FileCode2,
  FolderGit2,
  GitBranch,
  Lock,
  Play,
  Save,
  Server,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import {
  COMPILER_LANGS,
  LANG_SAMPLES,
  LINT_BY_TERM_LANG,
  lintKindForFile,
  lintSource,
  runJsLocally,
} from '../utils/linter';
import { inlineProject } from '../utils/previewBundler';
import type { LintIssue } from '../types/knight';

type TermTab = 'run' | 'files' | 'debug' | 'commits' | 'server';

export const TerminalPage: React.FC = () => {
  const {
    data,
    prefs,
    currentUser,
    terminalProjectId,
    setTerminalProjectId,
    updateProject,
    createProject,
    navigate,
    showToast,
  } = useKnight();

  const projects = useMemo(
    () =>
      Object.values(data.projects).filter(
        (p) => p.ownerId === currentUser?.id || p.members.some((m) => m.userId === currentUser?.id)
      ),
    [currentUser?.id, data.projects]
  );

  const activeProject = useMemo(
    () => (terminalProjectId ? data.projects[terminalProjectId] : projects[0]) || null,
    [data.projects, projects, terminalProjectId]
  );

  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [tab, setTab] = useState<TermTab>('run');
  const [lang, setLang] = useState('javascript');
  const [code, setCode] = useState(() => LANG_SAMPLES.javascript);
  const [stdinVal, setStdinVal] = useState('');
  const [consoleOut, setConsoleOut] = useState('Knight Terminal ready. Select a language or project file.');
  const [running, setRunning] = useState(false);
  const [issues, setIssues] = useState<LintIssue[]>([]);
  const [activeFileName, setActiveFileName] = useState<string>('');
  const [fileContent, setFileContent] = useState<string>('');
  const [ghModal, setGhModal] = useState(false);
  const [ghUrl, setGhUrl] = useState('');
  const [ghBusy, setGhBusy] = useState(false);
  const [fps, setFps] = useState(60);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (activeProject) {
      const names = Object.keys(activeProject.files);
      const first = names.includes(activeFileName) ? activeFileName : names[0] || '';
      setActiveFileName(first);
      setFileContent(first ? activeProject.files[first] || '' : '');
    }
  }, [activeProject?.id]);

  useEffect(() => {
    if (tab !== 'server') return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frames++;
      if (now - last >= 1000) {
        setFps(frames);
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tab]);

  const handleSelectFile = (fname: string) => {
    if (!activeProject) return;
    setActiveFileName(fname);
    setFileContent(activeProject.files[fname] || '');
    setTab('files');
  };

  const handleSaveFile = () => {
    if (!activeProject || !activeFileName) return;
    updateProject(activeProject.id, (p) => {
      p.files[activeFileName] = fileContent;
      if (p.branchFiles && p.currentBranch) {
        p.branchFiles[p.currentBranch] = { ...p.files };
      }
      return p;
    });
    showToast(`Saved ${activeFileName}`);
  };

  const handleFindErrors = (srcText: string, fileNameHint?: string) => {
    const kind = (fileNameHint ? lintKindForFile(fileNameHint) : null) || LINT_BY_TERM_LANG[lang] || 'js';
    const isTs = fileNameHint ? /\.tsx?$/i.test(fileNameHint) : lang === 'typescript';
    const res = lintSource(kind, srcText, { ts: isTs });
    setIssues(res);
    if (res.length === 0) {
      showToast('0 syntax errors found');
    } else {
      showToast(`Found ${res.length} issue(s)`, true);
    }
  };

  const jumpToLine = (lineNum: number) => {
    const ta = editorRef.current;
    if (!ta) return;
    const lines = ta.value.split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(lineNum - 1, lines.length); i++) {
      offset += lines[i].length + 1;
    }
    ta.focus();
    ta.setSelectionRange(offset, offset + (lines[lineNum - 1]?.length || 0));
  };

  const handleRun = async () => {
    setRunning(true);
    setConsoleOut(`Running (${lang})...`);
    try {
      if (lang === 'javascript') {
        const res = await runJsLocally(code, stdinVal);
        const lines = [];
        if (res.stdout) lines.push(res.stdout);
        if (res.stderr) lines.push('Error: ' + res.stderr);
        setConsoleOut(lines.join('\n') || '(completed with no stdout)');
      } else if (prefs.apiBase) {
        const res = await fetch(`${prefs.apiBase.replace(/\/$/, '')}/api/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: lang, code, stdin: stdinVal }),
        });
        const j = await res.json();
        setConsoleOut(j.output || j.stderr || JSON.stringify(j, null, 2));
      } else {
        const kind = LINT_BY_TERM_LANG[lang] || 'c';
        const lint = lintSource(kind, code, { ts: lang === 'typescript' });
        setIssues(lint);
        setConsoleOut(
          `[Local Static Check for ${lang}]\n` +
            (lint.length === 0
              ? 'No syntax errors detected.\n\nNote: Live server-side compilation for non-JS languages requires configuring a Knight Backend URL in Settings.'
              : lint.map((i) => `Line ${i.line}:${i.col} [${i.severity}] ${i.message}`).join('\n'))
        );
      }
    } catch (e) {
      setConsoleOut(`Execution failed: ${(e as Error).message}`);
    } finally {
      setRunning(false);
    }
  };

  const handleImportGithub = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = /github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(ghUrl.trim());
    if (!m) {
      showToast('Enter a valid GitHub repo URL (https://github.com/owner/repo)', true);
      return;
    }
    const owner = m[1];
    const repo = m[2].replace(/\.git$/, '');
    setGhBusy(true);
    try {
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents`);
      if (!res.ok) throw new Error('Could not read repository');
      const entries = (await res.json()) as { name: string; type: string; download_url?: string }[];
      const files: Record<string, string> = {};
      for (const entry of entries.filter((x) => x.type === 'file' && x.download_url).slice(0, 12)) {
        try {
          const txt = await (await fetch(entry.download_url!)).text();
          files[entry.name] = txt;
        } catch {
          // skip
        }
      }
      if (Object.keys(files).length === 0) throw new Error('No readable root files found');
      const created = createProject({
        name: repo,
        description: `Imported from github.com/${owner}/${repo}`,
        category: 'Web',
        visibility: 'private',
        files,
      });
      setTerminalProjectId(created.id);
      setGhModal(false);
      setGhUrl('');
      showToast(`Imported ${Object.keys(files).length} files from ${owner}/${repo}`);
    } catch (err) {
      showToast((err as Error).message, true);
    } finally {
      setGhBusy(false);
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = prefs.terminalPin?.trim() || '1234';
    if (pinInput.trim() === expected) {
      setLocked(false);
      setPinInput('');
      showToast('Terminal unlocked');
    } else {
      showToast('Incorrect PIN (default is 1234)', true);
    }
  };

  const serverHtml = useMemo(() => {
    if (!activeProject) return '';
    return inlineProject(activeProject, 'index.html');
  }, [activeProject]);

  return (
    <div className="knight-page">
      <PageTopbar
        title="Knight Terminal IDE"
        right={
          <>
            <button type="button" className="repo-btn" onClick={() => setGhModal(true)}>
              <Download size={14} /> Import GitHub
            </button>
            <button
              type="button"
              className="repo-btn"
              onClick={() => setLocked((v) => !v)}
              title="Toggle Terminal PIN Lock"
            >
              {locked ? <Unlock size={14} /> : <Lock size={14} />} {locked ? 'Unlock' : 'Lock PIN'}
            </button>
          </>
        }
      />

      {locked ? (
        <div
          style={{
            maxWidth: 400,
            margin: '60px auto',
            padding: 32,
            borderRadius: 22,
            background: 'var(--panel-bg)',
            border: '1px solid var(--panel-border)',
            textAlign: 'center',
          }}
        >
          <Lock size={32} style={{ color: 'var(--accent-gold)', margin: '0 auto 12px' }} />
          <h2 style={{ marginBottom: 6 }}>Terminal Locked</h2>
          <p style={{ fontSize: '.84rem', color: 'var(--text-secondary)', marginBottom: 18 }}>
            Enter your Terminal PIN (default <code className="font-mono">1234</code>, editable in Settings).
          </p>
          <form onSubmit={handleUnlock} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="password"
              className="k-input font-mono"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN"
              style={{ textAlign: 'center', letterSpacing: '.3em' }}
            />
            <button type="submit" className="submit-btn">
              Unlock Terminal
            </button>
          </form>
        </div>
      ) : (
        <div className="term-layout">
          <aside className="term-sidebar">
            <div style={{ marginBottom: 14 }}>
              <div className="font-mono" style={{ fontSize: '.68rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
                WORKSPACE PROJECT
              </div>
              <select
                className="k-input"
                value={activeProject?.id || ''}
                onChange={(e) => setTerminalProjectId(e.target.value)}
                style={{ fontSize: '.82rem', padding: '8px 10px' }}
              >
                {projects.length === 0 && <option value="">No projects yet</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {activeProject && (
              <>
                <div className="font-mono" style={{ fontSize: '.68rem', color: 'var(--text-tertiary)', marginBottom: 6 }}>
                  FILES ({Object.keys(activeProject.files).length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {Object.keys(activeProject.files).map((fname) => (
                    <div
                      key={fname}
                      className={`term-file-row ${activeFileName === fname ? 'is-active' : ''}`}
                      onClick={() => handleSelectFile(fname)}
                    >
                      <FileCode2 size={14} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fname}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => navigate('projectDetailPage', { projectId: activeProject.id })}
                  >
                    <FolderGit2 size={13} /> Open Repo Page
                  </button>
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => navigate('previewPage', { projectId: activeProject.id })}
                  >
                    <Play size={13} /> Live Preview
                  </button>
                </div>
              </>
            )}
          </aside>

          <div className="term-main">
            <div className="proj-tabs" style={{ marginBottom: 16 }}>
              {(
                [
                  ['run', 'Run & Compile'],
                  ['files', 'Project Files'],
                  ['debug', 'Debug & Lint'],
                  ['commits', 'Commits'],
                  ['server', 'Mini Server'],
                ] as [TermTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`term-ws-tab ${tab === id ? 'active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'run' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    className="k-input"
                    value={lang}
                    onChange={(e) => {
                      const nextL = e.target.value;
                      setLang(nextL);
                      setCode(LANG_SAMPLES[nextL] || '');
                      setIssues([]);
                    }}
                    style={{ width: 200, padding: '8px 12px', fontSize: '.86rem' }}
                  >
                    {COMPILER_LANGS.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="nav-cta" onClick={handleRun} disabled={running}>
                    <Play size={14} /> {running ? 'Running...' : 'Run Code'}
                  </button>
                  <button type="button" className="repo-btn" onClick={() => handleFindErrors(code)}>
                    <Bug size={14} /> Find Errors
                  </button>
                  <button
                    type="button"
                    className="repo-btn"
                    onClick={() => {
                      setConsoleOut('');
                      setIssues([]);
                    }}
                  >
                    <Trash2 size={14} /> Clear
                  </button>
                </div>

                <textarea
                  ref={editorRef}
                  className="k-input font-mono"
                  rows={14}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  spellCheck={false}
                  style={{ fontSize: '.86rem', lineHeight: 1.55 }}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                  <div>
                    <div className="font-mono" style={{ fontSize: '.7rem', color: 'var(--text-tertiary)', marginBottom: 4 }}>
                      STDIN (OPTIONAL)
                    </div>
                    <textarea
                      className="k-input font-mono"
                      rows={4}
                      value={stdinVal}
                      onChange={(e) => setStdinVal(e.target.value)}
                      placeholder="Program input..."
                      style={{ fontSize: '.8rem' }}
                    />
                  </div>
                  <div>
                    <div className="font-mono" style={{ fontSize: '.7rem', color: 'var(--text-tertiary)', marginBottom: 4 }}>
                      OUTPUT CONSOLE
                    </div>
                    <pre
                      className="font-mono"
                      style={{
                        background: 'rgba(0,0,0,0.45)',
                        border: '1px solid var(--panel-border)',
                        borderRadius: 12,
                        padding: 12,
                        minHeight: 100,
                        fontSize: '.8rem',
                        color: '#7be0b1',
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {consoleOut}
                    </pre>
                  </div>
                </div>

                {issues.length > 0 && (
                  <div style={{ background: 'rgba(217,108,91,0.08)', border: '1px solid rgba(217,108,91,0.35)', borderRadius: 12, padding: 12 }}>
                    <strong style={{ fontSize: '.84rem', color: 'var(--accent-coral)' }}>
                      Linter Issues ({issues.length})
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      {issues.map((iss, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => jumpToLine(iss.line)}
                          style={{
                            textAlign: 'left',
                            background: 'rgba(0,0,0,0.25)',
                            border: '1px solid var(--panel-border)',
                            color: 'var(--text-primary)',
                            padding: '6px 10px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            fontSize: '.78rem',
                          }}
                        >
                          <span className="font-mono" style={{ color: 'var(--accent-gold)', marginRight: 8 }}>
                            Ln {iss.line}:{iss.col}
                          </span>
                          {iss.message}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'files' && (
              <div>
                {!activeProject || !activeFileName ? (
                  <p style={{ color: 'var(--text-tertiary)' }}>Select a project file from the left sidebar.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <strong className="font-mono" style={{ color: 'var(--accent-gold)' }}>
                        {activeFileName}
                      </strong>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="repo-btn"
                          onClick={() => handleFindErrors(fileContent, activeFileName)}
                        >
                          <Bug size={14} /> Lint File
                        </button>
                        <button type="button" className="nav-cta" onClick={handleSaveFile}>
                          <Save size={14} /> Save File
                        </button>
                      </div>
                    </div>
                    <textarea
                      ref={editorRef}
                      className="k-input font-mono"
                      rows={16}
                      value={fileContent}
                      onChange={(e) => setFileContent(e.target.value)}
                      spellCheck={false}
                      style={{ fontSize: '.85rem', lineHeight: 1.55 }}
                    />
                  </div>
                )}
              </div>
            )}

            {tab === 'debug' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Project Diagnostics & Lint Scan</h3>
                    <p style={{ margin: '4px 0 0', fontSize: '.82rem', color: 'var(--text-secondary)' }}>
                      Scans all code files in {activeProject?.name || 'current snippet'} for syntax issues.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="nav-cta"
                    onClick={() => {
                      if (!activeProject) {
                        handleFindErrors(code);
                        return;
                      }
                      const allIssues: (LintIssue & { file: string })[] = [];
                      Object.entries(activeProject.files).forEach(([fname, content]) => {
                        const kind = lintKindForFile(fname);
                        if (!kind) return;
                        lintSource(kind, content, { ts: /\.tsx?$/i.test(fname) }).forEach((iss) =>
                          allIssues.push({ ...iss, file: fname })
                        );
                      });
                      setIssues(allIssues);
                      showToast(allIssues.length ? `Scanned: ${allIssues.length} issue(s)` : 'All project files clean!');
                    }}
                  >
                    <AlertTriangle size={14} /> Scan Project
                  </button>
                </div>

                {issues.length === 0 ? (
                  <div style={{ padding: 24, borderRadius: 14, border: '1px solid var(--panel-border)', color: '#7be0b1' }}>
                    No diagnostics errors currently flagged.
                  </div>
                ) : (
                  issues.map((iss, idx) => (
                    <div key={idx} className="friend-row">
                      <span>
                        <strong className="font-mono" style={{ color: 'var(--accent-gold)', marginRight: 8 }}>
                          {(iss as LintIssue & { file?: string }).file || lang} L{iss.line}:{iss.col}
                        </strong>
                        {iss.message}
                      </span>
                      <span className="repo-vis" style={{ color: 'var(--accent-coral)' }}>
                        {iss.severity}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'commits' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3 style={{ margin: 0 }}>Commit & Snapshot Scanner</h3>
                {!activeProject || activeProject.versions.length === 0 ? (
                  <p style={{ color: 'var(--text-tertiary)' }}>No versions recorded yet.</p>
                ) : (
                  activeProject.versions
                    .slice()
                    .reverse()
                    .map((v) => (
                      <div key={v.id} className="friend-row">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <GitBranch size={14} style={{ color: 'var(--accent-gold)' }} />
                            <strong>{v.label}</strong>
                          </div>
                          <div style={{ fontSize: '.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            {v.note} · {Object.keys(v.snapshot).length} files
                          </div>
                        </div>
                        <span className="font-mono" style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>
                          {new Date(v.at).toLocaleString()}
                        </span>
                      </div>
                    ))
                )}
              </div>
            )}

            {tab === 'server' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Server size={16} style={{ color: 'var(--accent-green)' }} />
                    <span className="live-pill is-on">Local Dev Frame</span>
                    <span className="font-mono" style={{ fontSize: '.78rem', color: 'var(--accent-gold)' }}>
                      {fps} FPS
                    </span>
                  </div>
                  {activeProject && (
                    <button
                      type="button"
                      className="repo-btn"
                      onClick={() => navigate('previewPage', { projectId: activeProject.id })}
                    >
                      Open Full Preview
                    </button>
                  )}
                </div>
                {serverHtml ? (
                  <iframe
                    title="Mini Dev Server"
                    sandbox="allow-scripts allow-forms"
                    srcDoc={serverHtml}
                    style={{
                      width: '100%',
                      height: 380,
                      borderRadius: 14,
                      border: '1px solid var(--panel-border)',
                      background: '#fff',
                    }}
                  />
                ) : (
                  <p style={{ color: 'var(--text-tertiary)' }}>Create or select a web project to preview here.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {ghModal && (
        <div className="modal-overlay" onClick={() => setGhModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 8 }}>Import Public GitHub Repository</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '.84rem', marginBottom: 14 }}>
              Fetches root files from a public GitHub repository directly into a new Knight project.
            </p>
            <form onSubmit={handleImportGithub}>
              <div className="field">
                <label>Repository URL</label>
                <input
                  value={ghUrl}
                  onChange={(e) => setGhUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="submit-btn" disabled={ghBusy}>
                  {ghBusy ? 'Importing...' : 'Import Repository'}
                </button>
                <button type="button" className="nav-cta" onClick={() => setGhModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
