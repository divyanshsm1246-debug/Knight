import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, Grid3x3, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { PageTopbar } from '../components/PageTopbar';

type ArcadeTab = 'dragon' | 'memory' | 'gamepad';

const MEMORY_SYMBOLS = ['⚡', '🔥', '🛡️', '⚔️', '💎', '🐉', '🌙', '⭐'];

interface MemoryCard {
  id: number;
  sym: string;
  flipped: boolean;
  matched: boolean;
}

function createDeck(): MemoryCard[] {
  const arr = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]
    .sort(() => Math.random() - 0.5)
    .map((sym, id) => ({ id, sym, flipped: false, matched: false }));
  return arr;
}

export const ArcadePage: React.FC = () => {
  const [tab, setTab] = useState<ArcadeTab>('dragon');

  // Memory Match State
  const [deck, setDeck] = useState<MemoryCard[]>(() => createDeck());
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [lockBoard, setLockBoard] = useState(false);

  // Gamepad State
  const [padInfo, setPadInfo] = useState<{
    name: string;
    buttons: boolean[];
    axes: number[];
  } | null>(null);

  // Dragon Breath Canvas State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragonRunning, setDragonRunning] = useState(false);
  const [dragonGameOver, setDragonGameOver] = useState(false);
  const [dragonScore, setDragonScore] = useState(0);
  const [dragonBest, setDragonBest] = useState(() => Number(localStorage.getItem('knight.dragon.best') || '0'));
  const [dragonMuted, setDragonMuted] = useState(false);
  const dragonMutedRef = useRef(dragonMuted);
  dragonMutedRef.current = dragonMuted;

  const flipCard = (idx: number) => {
    if (lockBoard || deck[idx].flipped || deck[idx].matched) return;
    const next = deck.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    setDeck(next);
    const nextSel = [...selected, idx];
    setSelected(nextSel);

    if (nextSel.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextSel;
      if (next[a].sym === next[b].sym) {
        setDeck((cur) => cur.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c)));
        setSelected([]);
      } else {
        setLockBoard(true);
        window.setTimeout(() => {
          setDeck((cur) => cur.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)));
          setSelected([]);
          setLockBoard(false);
        }, 650);
      }
    }
  };

  // Gamepad Poll
  useEffect(() => {
    if (tab !== 'gamepad') return;
    let raf = 0;
    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const active = Array.from(pads).find((p) => p && p.connected);
      if (active) {
        setPadInfo({
          name: active.id,
          buttons: active.buttons.map((b) => b.pressed),
          axes: active.axes.map((a) => Math.round(a * 100) / 100),
        });
      } else {
        setPadInfo(null);
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [tab]);

  // Dragon Breath Canvas Game Loop
  useEffect(() => {
    if (tab !== 'dragon') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let keys: Record<string, boolean> = {};
    let audioCtx: AudioContext | null = null;
    const sfx = (freq: number, dur = 0.08, type: OscillatorType = 'sawtooth') => {
      if (dragonMutedRef.current) return;
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type;
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.05, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start();
        o.stop(audioCtx.currentTime + dur + 0.01);
      } catch {
        // ignore
      }
    };

    const state = {
      x: 110,
      y: 220,
      hp: 100,
      energy: 100,
      score: 0,
      combo: 1,
      fireCooldown: 0,
      spawnTimer: 0,
      bullets: [] as { x: number; y: number; vx: number; vy: number; r: number }[],
      enemies: [] as { x: number; y: number; vx: number; hp: number; maxHp: number; kind: 'scout' | 'tank' }[],
      particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
      stars: Array.from({ length: 48 }, () => ({ x: Math.random() * 760, y: Math.random() * 440, s: 1 + Math.random() * 2 })),
      dead: false,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) && dragonRunning) {
        e.preventDefault();
      }
      keys[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const spawnBurst = (x: number, y: number, color: string, n = 10) => {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 3.5;
        state.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 24, color });
      }
    };

    const draw = () => {
      ctx.fillStyle = '#09090d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      state.stars.forEach((st) => {
        if (dragonRunning && !state.dead) {
          st.x -= st.s * 0.8;
          if (st.x < 0) st.x = canvas.width;
        }
        ctx.fillRect(st.x, st.y, st.s, st.s);
      });

      if (!dragonRunning) {
        ctx.fillStyle = '#F3C623';
        ctx.font = 'bold 26px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DRAGON BREATH', canvas.width / 2, 185);
        ctx.fillStyle = '#9BA1A6';
        ctx.font = '14px Inter, sans-serif';
        ctx.fillText('WASD / Arrows to fly · Space to fire plasma breath', canvas.width / 2, 220);
        return;
      }

      if (!state.dead) {
        // Movement
        const spd = 4.6;
        if (keys['w'] || keys['arrowup']) state.y -= spd;
        if (keys['s'] || keys['arrowdown']) state.y += spd;
        if (keys['a'] || keys['arrowleft']) state.x -= spd;
        if (keys['d'] || keys['arrowright']) state.x += spd;
        state.x = Math.max(30, Math.min(canvas.width - 60, state.x));
        state.y = Math.max(30, Math.min(canvas.height - 30, state.y));

        state.energy = Math.min(100, state.energy + 0.35);
        if (state.fireCooldown > 0) state.fireCooldown--;
        if ((keys[' '] || keys['j']) && state.fireCooldown <= 0 && state.energy >= 6) {
          state.bullets.push({ x: state.x + 28, y: state.y, vx: 9.5, vy: (Math.random() - 0.5) * 0.7, r: 7 });
          state.energy -= 6;
          state.fireCooldown = 7;
          sfx(420, 0.06, 'triangle');
        }

        // Spawn enemies
        state.spawnTimer++;
        if (state.spawnTimer > 42) {
          state.spawnTimer = 0;
          const isTank = Math.random() < 0.25;
          state.enemies.push({
            x: canvas.width + 24,
            y: 36 + Math.random() * (canvas.height - 72),
            vx: isTank ? -2.0 : -(3.0 + Math.random() * 2.0),
            hp: isTank ? 3 : 1,
            maxHp: isTank ? 3 : 1,
            kind: isTank ? 'tank' : 'scout',
          });
        }

        // Bullets
        for (let i = state.bullets.length - 1; i >= 0; i--) {
          const b = state.bullets[i];
          b.x += b.vx;
          b.y += b.vy;
          if (b.x > canvas.width + 20) state.bullets.splice(i, 1);
        }

        // Enemies & collisions
        for (let i = state.enemies.length - 1; i >= 0; i--) {
          const en = state.enemies[i];
          en.x += en.vx;
          if (en.x < -30) {
            state.enemies.splice(i, 1);
            state.combo = 1;
            continue;
          }
          // Hit player
          if (Math.hypot(en.x - state.x, en.y - state.y) < 28) {
            state.hp -= en.kind === 'tank' ? 30 : 18;
            spawnBurst(en.x, en.y, '#D96C5B', 14);
            sfx(120, 0.14, 'sawtooth');
            state.enemies.splice(i, 1);
            state.combo = 1;
            if (state.hp <= 0) {
              state.hp = 0;
              state.dead = true;
              setDragonGameOver(true);
              setDragonBest((prev) => {
                const next = Math.max(prev, state.score);
                localStorage.setItem('knight.dragon.best', String(next));
                return next;
              });
            }
            continue;
          }

          // Hit by bullet
          for (let bi = state.bullets.length - 1; bi >= 0; bi--) {
            const b = state.bullets[bi];
            if (Math.hypot(en.x - b.x, en.y - b.y) < 22) {
              state.bullets.splice(bi, 1);
              en.hp--;
              spawnBurst(b.x, b.y, '#F3C623', 6);
              if (en.hp <= 0) {
                state.score += (en.kind === 'tank' ? 30 : 10) * state.combo;
                state.combo = Math.min(8, state.combo + 1);
                setDragonScore(state.score);
                spawnBurst(en.x, en.y, '#ff7a1a', 14);
                sfx(680, 0.08, 'square');
                state.enemies.splice(i, 1);
              }
              break;
            }
          }
        }
      }

      // Draw Dragon
      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.fillStyle = '#F3C623';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(-16, -15);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-16, 15);
      ctx.closePath();
      ctx.fill();
      // Wing flare
      ctx.strokeStyle = '#ff7a1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-22, -22 + Math.sin(Date.now() * 0.015) * 6);
      ctx.moveTo(-4, 8);
      ctx.lineTo(-22, 22 - Math.sin(Date.now() * 0.015) * 6);
      ctx.stroke();
      ctx.restore();

      // Draw Bullets
      state.bullets.forEach((b) => {
        ctx.fillStyle = '#ff8a2a';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw Enemies
      state.enemies.forEach((en) => {
        ctx.fillStyle = en.kind === 'tank' ? '#D96C5B' : '#5B8FB9';
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.kind === 'tank' ? 18 : 13, 0, Math.PI * 2);
        ctx.fill();
      });

      // Particles
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life / 24);
        ctx.fillRect(pt.x, pt.y, 4, 4);
        ctx.globalAlpha = 1;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }

      // HUD bars
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(14, 14, 150, 10);
      ctx.fillStyle = '#6C9A8B';
      ctx.fillRect(14, 14, (state.hp / 100) * 150, 10);

      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(14, 30, 150, 8);
      ctx.fillStyle = '#F3C623';
      ctx.fillRect(14, 30, (state.energy / 100) * 150, 8);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px JetBrains Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`SCORE ${state.score}  x${state.combo}`, canvas.width - 16, 26);

      if (!state.dead) {
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dragonRunning, tab]);

  const matchedCount = deck.filter((c) => c.matched).length / 2;

  return (
    <div className="knight-page">
      <PageTopbar title="Knight Arcade" />

      <div className="proj-tabs" style={{ marginBottom: 20 }}>
        <button type="button" className={`proj-tab ${tab === 'dragon' ? 'active' : ''}`} onClick={() => setTab('dragon')}>
          <Sparkles size={15} style={{ marginRight: 6 }} /> Dragon Breath
        </button>
        <button type="button" className={`proj-tab ${tab === 'memory' ? 'active' : ''}`} onClick={() => setTab('memory')}>
          <Grid3x3 size={15} style={{ marginRight: 6 }} /> Memory Match
        </button>
        <button type="button" className={`proj-tab ${tab === 'gamepad' ? 'active' : ''}`} onClick={() => setTab('gamepad')}>
          <Gamepad2 size={15} style={{ marginRight: 6 }} /> Gamepad Tester
        </button>
      </div>

      {tab === 'dragon' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '10px 20px' }}
              onClick={() => {
                setDragonScore(0);
                setDragonGameOver(false);
                setDragonRunning(false);
                window.setTimeout(() => setDragonRunning(true), 20);
              }}
            >
              {dragonRunning ? 'Restart Mission' : 'Launch Dragon Breath'}
            </button>
            <button type="button" className="repo-btn" onClick={() => setDragonMuted((m) => !m)}>
              {dragonMuted ? <VolumeX size={15} /> : <Volume2 size={15} />} {dragonMuted ? 'Muted' : 'SFX On'}
            </button>
            <span className="social-id-chip">Score: {dragonScore}</span>
            <span className="social-id-chip">Best: {dragonBest}</span>
          </div>

          <canvas
            ref={canvasRef}
            width={760}
            height={440}
            style={{
              maxWidth: '100%',
              borderRadius: 18,
              border: '1px solid var(--panel-border)',
              background: '#09090d',
            }}
          />

          {dragonGameOver && (
            <div style={{ color: 'var(--accent-coral)', fontWeight: 600 }}>
              Game Over! Final Score: {dragonScore}. Click Restart Mission to fly again.
            </div>
          )}
        </div>
      )}

      {tab === 'memory' && (
        <div style={{ maxWidth: 460, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="font-mono">
              Moves: {moves} · Pairs: {matchedCount}/{MEMORY_SYMBOLS.length}
            </span>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                setDeck(createDeck());
                setSelected([]);
                setMoves(0);
                setLockBoard(false);
              }}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            {deck.map((card, idx) => (
              <button
                key={card.id}
                type="button"
                onClick={() => flipCard(idx)}
                style={{
                  aspectRatio: '1/1',
                  borderRadius: 16,
                  fontSize: '1.8rem',
                  cursor: 'pointer',
                  border: `1px solid ${card.matched ? 'var(--accent-green)' : card.flipped ? 'var(--accent-gold)' : 'var(--panel-border)'}`,
                  background: card.flipped || card.matched ? 'rgba(243,198,35,0.12)' : 'var(--panel-bg)',
                  color: 'var(--text-primary)',
                  transition: 'all .2s',
                }}
              >
                {card.flipped || card.matched ? card.sym : '?'}
              </button>
            ))}
          </div>
          {matchedCount === MEMORY_SYMBOLS.length && (
            <p style={{ textAlign: 'center', color: '#7be0b1', marginTop: 16, fontWeight: 600 }}>
              All pairs matched in {moves} moves!
            </p>
          )}
        </div>
      )}

      {tab === 'gamepad' && (
        <div style={{ maxWidth: 680, margin: '0 auto', background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 18, padding: 24 }}>
          {!padInfo ? (
            <div style={{ textAlign: 'center', padding: 30 }}>
              <Gamepad2 size={42} style={{ color: 'var(--accent-gold)', margin: '0 auto 12px' }} />
              <h3>Connect a Controller</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '.86rem' }}>
                Plug in or pair a USB/Bluetooth gamepad and press any button to wake it up.
              </p>
            </div>
          ) : (
            <div>
              <h3 style={{ margin: '0 0 6px', color: '#7be0b1' }}>{padInfo.name}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 16 }}>
                {padInfo.buttons.map((pressed, i) => (
                  <div
                    key={i}
                    className="font-mono"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      textAlign: 'center',
                      fontSize: '.78rem',
                      background: pressed ? 'var(--accent-gold)' : 'rgba(255,255,255,0.04)',
                      color: pressed ? '#100f11' : 'var(--text-secondary)',
                      border: '1px solid var(--panel-border)',
                    }}
                  >
                    BTN {i}
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 16 }}>
                {padInfo.axes.map((ax, i) => (
                  <span key={i} className="social-id-chip">
                    Axis {i}: {ax}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
