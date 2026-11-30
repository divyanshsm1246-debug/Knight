import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Code2,
  Copy,
  FileText,
  Network,
  Pin,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { runJsLocally } from '../utils/linter';
import { timeAgo, uid } from '../utils/crypto';
import type { MindMapData, NoteItem } from '../types/knight';

const DEFAULT_MINDMAP: MindMapData = {
  nodes: [
    { id: 'n1', x: 240, y: 120, text: 'Core Idea' },
    { id: 'n2', x: 100, y: 220, text: 'Architecture' },
    { id: 'n3', x: 380, y: 220, text: 'Next Steps' },
  ],
  edges: [
    ['n1', 'n2'],
    ['n1', 'n3'],
  ],
};

export const NotesPage: React.FC = () => {
  const { currentUser, data, saveUserNotes, showToast } = useKnight();
  const userKey = currentUser?.id || 'guest';
  const notes = data.notes[userKey] || [];

  const [view, setView] = useState<'notes' | 'analytics'>('notes');
  const [filterType, setFilterType] = useState<'all' | NoteItem['type']>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id || null);

  // Code Runner state
  const [codeOut, setCodeOut] = useState('');
  // MindMap node input
  const [newNodeText, setNewNodeText] = useState('');
  const [linkFromNode, setLinkFromNode] = useState<string | null>(null);

  const selected = useMemo(
    () => notes.find((n) => n.id === selectedId) || notes[0] || null,
    [notes, selectedId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => (filterType === 'all' ? true : n.type === filterType))
      .filter((n) =>
        q ? `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase().includes(q) : true
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
  }, [filterType, notes, search]);

  const addNote = (type: NoteItem['type']) => {
    const item: NoteItem = {
      id: uid('note'),
      title: `Untitled ${type}`,
      body:
        type === 'code'
          ? 'console.log("Hello from Knight Notes!");'
          : type === 'learning'
            ? 'Key takeaway:\n- '
            : '',
      type,
      language: type === 'code' ? 'javascript' : null,
      source: type === 'learning' ? 'Docs / Book' : undefined,
      mindmap: type === 'mindmap' ? JSON.parse(JSON.stringify(DEFAULT_MINDMAP)) : undefined,
      tags: [type],
      pinned: false,
      completed: false,
      at: Date.now(),
    };
    saveUserNotes([item, ...notes]);
    setSelectedId(item.id);
    setView('notes');
  };

  const patchSelected = (patch: Partial<NoteItem>) => {
    if (!selected) return;
    saveUserNotes(notes.map((n) => (n.id === selected.id ? { ...n, ...patch, at: Date.now() } : n)));
  };

  const runNoteCode = async () => {
    if (!selected) return;
    const res = await runJsLocally(selected.body);
    setCodeOut(res.stdout || res.stderr || '(no output)');
  };

  const addMindMapNode = () => {
    if (!selected || !selected.mindmap || !newNodeText.trim()) return;
    const id = 'n_' + Math.random().toString(36).slice(2, 6);
    const prev = selected.mindmap;
    const nextMap: MindMapData = {
      nodes: [
        ...prev.nodes,
        { id, x: 120 + (prev.nodes.length * 45) % 320, y: 80 + (prev.nodes.length * 35) % 200, text: newNodeText.trim() },
      ],
      edges: prev.nodes[0] ? [...prev.edges, [prev.nodes[0].id, id]] : prev.edges,
    };
    patchSelected({ mindmap: nextMap });
    setNewNodeText('');
  };

  const typeCounts = useMemo(() => {
    const m = { note: 0, code: 0, mindmap: 0, learning: 0 };
    notes.forEach((n) => {
      m[n.type] = (m[n.type] || 0) + 1;
    });
    return m;
  }, [notes]);

  return (
    <div className="knight-page">
      <PageTopbar
        title="Notes, Code & Mind Maps"
        right={
          <>
            <button type="button" className={`repo-btn ${view === 'notes' ? 'on' : ''}`} onClick={() => setView('notes')}>
              Workspace
            </button>
            <button type="button" className={`repo-btn ${view === 'analytics' ? 'on' : ''}`} onClick={() => setView('analytics')}>
              <BarChart3 size={14} /> Analytics
            </button>
          </>
        }
      />

      {view === 'analytics' ? (
        <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="proj-stats-row">
            <div className="proj-stat"><div className="proj-stat-val">{notes.length}</div><div className="proj-stat-label">Total</div></div>
            <div className="proj-stat"><div className="proj-stat-val">{notes.filter((n) => n.completed).length}</div><div className="proj-stat-label">Done</div></div>
            <div className="proj-stat"><div className="proj-stat-val">{notes.filter((n) => n.pinned).length}</div><div className="proj-stat-label">Pinned</div></div>
            <div className="proj-stat"><div className="proj-stat-val">{typeCounts.mindmap}</div><div className="proj-stat-label">Mind Maps</div></div>
          </div>

          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 22 }}>
            <h3 style={{ margin: '0 0 14px' }}>Breakdown by Note Type</h3>
            {(['note', 'code', 'mindmap', 'learning'] as const).map((t) => {
              const count = typeCounts[t];
              const pct = notes.length ? Math.round((count / notes.length) * 100) : 0;
              return (
                <div key={t} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.82rem', marginBottom: 4 }}>
                    <span style={{ textTransform: 'capitalize' }}>{t}</span>
                    <span className="font-mono">{count} ({pct}%)</span>
                  </div>
                  <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent-gold)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="term-layout">
          <aside className="term-sidebar" style={{ width: 250 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
              <button type="button" className="repo-btn small" onClick={() => addNote('note')}><FileText size={12} /> + Note</button>
              <button type="button" className="repo-btn small" onClick={() => addNote('code')}><Code2 size={12} /> + Code</button>
              <button type="button" className="repo-btn small" onClick={() => addNote('mindmap')}><Network size={12} /> + Map</button>
              <button type="button" className="repo-btn small" onClick={() => addNote('learning')}><BookOpen size={12} /> + Learn</button>
            </div>

            <input
              className="k-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              style={{ marginBottom: 10, padding: '7px 10px', fontSize: '.8rem' }}
            />

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
              {(['all', 'note', 'code', 'mindmap', 'learning'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`repo-btn small ${filterType === f ? 'on' : ''}`}
                  onClick={() => setFilterType(f)}
                >
                  {f}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {filtered.map((n) => (
                <div
                  key={n.id}
                  className={`term-file-row ${selected?.id === n.id ? 'is-active' : ''}`}
                  onClick={() => setSelectedId(n.id)}
                >
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {n.pinned ? '📌 ' : ''}{n.completed ? '✓ ' : ''}{n.title}
                  </span>
                </div>
              ))}
            </div>
          </aside>

          <div className="term-main">
            {!selected ? (
              <div style={{ padding: 48, textAlign: 'center', border: '1px solid var(--panel-border)', borderRadius: 18, color: 'var(--text-tertiary)' }}>
                <Plus size={28} style={{ margin: '0 auto 8px' }} />
                Create a Note, Code Snippet, Mind Map, or Learning log on the left.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    className="k-input"
                    value={selected.title}
                    onChange={(e) => patchSelected({ title: e.target.value })}
                    style={{ flex: 1, fontWeight: 600, fontSize: '1.05rem' }}
                  />
                  <button
                    type="button"
                    className={`repo-btn small ${selected.pinned ? 'on' : ''}`}
                    onClick={() => patchSelected({ pinned: !selected.pinned })}
                  >
                    <Pin size={13} /> Pin
                  </button>
                  <button
                    type="button"
                    className={`repo-btn small ${selected.completed ? 'on' : ''}`}
                    onClick={() => patchSelected({ completed: !selected.completed })}
                  >
                    <CheckCircle2 size={13} /> Done
                  </button>
                  <button
                    type="button"
                    className="repo-btn small"
                    onClick={() => {
                      const copy: NoteItem = { ...selected, id: uid('note'), title: `${selected.title} (copy)`, at: Date.now() };
                      saveUserNotes([copy, ...notes]);
                      setSelectedId(copy.id);
                      showToast('Duplicated');
                    }}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="repo-btn small danger"
                    onClick={() => {
                      const rest = notes.filter((n) => n.id !== selected.id);
                      saveUserNotes(rest);
                      setSelectedId(rest[0]?.id || null);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {selected.type === 'learning' && (
                  <input
                    className="k-input"
                    value={selected.source || ''}
                    onChange={(e) => patchSelected({ source: e.target.value })}
                    placeholder="Source URL, course, or book..."
                    style={{ fontSize: '.82rem' }}
                  />
                )}

                {selected.type === 'mindmap' && selected.mindmap ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="k-input"
                        value={newNodeText}
                        onChange={(e) => setNewNodeText(e.target.value)}
                        placeholder="New node label..."
                      />
                      <button type="button" className="nav-cta" onClick={addMindMapNode}>
                        Add Node
                      </button>
                    </div>
                    <svg viewBox="0 0 540 320" style={{ width: '100%', height: 320, background: '#0c0c10', borderRadius: 16, border: '1px solid var(--panel-border)' }}>
                      {selected.mindmap.edges.map(([a, b], i) => {
                        const na = selected.mindmap!.nodes.find((n) => n.id === a);
                        const nb = selected.mindmap!.nodes.find((n) => n.id === b);
                        if (!na || !nb) return null;
                        return <line key={i} x1={na.x} y1={na.y} x2={nb.x} y2={nb.y} stroke="#5B8FB9" strokeWidth="2" />;
                      })}
                      {selected.mindmap.nodes.map((node) => (
                        <g
                          key={node.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            if (!linkFromNode) setLinkFromNode(node.id);
                            else {
                              if (linkFromNode !== node.id) {
                                patchSelected({
                                  mindmap: {
                                    ...selected.mindmap!,
                                    edges: [...selected.mindmap!.edges, [linkFromNode, node.id]],
                                  },
                                });
                              }
                              setLinkFromNode(null);
                            }
                          }}
                        >
                          <rect
                            x={node.x - 56}
                            y={node.y - 18}
                            width={112}
                            height={36}
                            rx={12}
                            fill="#18181f"
                            stroke={linkFromNode === node.id ? '#F3C623' : '#6C9A8B'}
                            strokeWidth="2"
                          />
                          <text x={node.x} y={node.y + 4} textAnchor="middle" fill="#F0F0F0" fontSize="11">
                            {node.text.slice(0, 14)}
                          </text>
                        </g>
                      ))}
                    </svg>
                    <p style={{ fontSize: '.74rem', color: 'var(--text-tertiary)', margin: 0 }}>
                      Tip: Click any two nodes in sequence to draw an edge between them.
                    </p>
                  </div>
                ) : (
                  <>
                    <textarea
                      className={`k-input ${selected.type === 'code' ? 'font-mono' : ''}`}
                      rows={12}
                      value={selected.body}
                      onChange={(e) => patchSelected({ body: e.target.value })}
                      placeholder="Write your thoughts or code..."
                      style={{ fontSize: selected.type === 'code' ? '.84rem' : '.92rem', lineHeight: 1.6 }}
                    />
                    {selected.type === 'code' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <button type="button" className="nav-cta" style={{ width: 'fit-content' }} onClick={runNoteCode}>
                          <Play size={14} /> Execute JS Snippet
                        </button>
                        {codeOut && (
                          <pre className="font-mono" style={{ background: 'rgba(0,0,0,0.45)', padding: 12, borderRadius: 12, color: '#7be0b1', fontSize: '.8rem', margin: 0 }}>
                            {codeOut}
                          </pre>
                        )}
                      </div>
                    )}
                  </>
                )}

                <div style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>
                  Last updated {timeAgo(selected.at)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
