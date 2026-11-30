import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useKnight } from '../context/KnightContext';

export const KnightVoiceHud: React.FC = () => {
  const {
    knightHudOpen,
    setKnightHudOpen,
    knightStatus,
    knightMuted,
    toggleKnightMute,
    knightLog,
    runVoiceCommand,
  } = useKnight();
  const [input, setInput] = useState('');
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [knightLog, knightHudOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput('');
    await runVoiceCommand(text, { fromHud: true });
  };

  return (
    <>
      <div id="knightWash" aria-hidden="true" />
      <div id="knightHud" role="region" aria-label="Knight Voice Assistant">
        <div className="kh-head">
          <span className="kh-dot" />
          <strong>Knight</strong>
          <span className="kh-state">{knightStatus}</span>
          <button
            type="button"
            className="kh-icon-btn"
            aria-label={knightMuted ? 'Unmute Knight' : 'Mute Knight'}
            title={knightMuted ? 'Voice muted — click to unmute' : 'Mute Knight voice'}
            onClick={toggleKnightMute}
          >
            {knightMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button type="button" className="kh-exit" onClick={() => setKnightHudOpen(false)}>
            Exit
          </button>
        </div>

        <div className="kh-log" ref={logRef}>
          {knightLog.length === 0 ? (
            <div className="kh-ai">
              Knight ready. Try &quot;open terminal&quot;, &quot;turn on flashlight&quot;, &quot;set a timer for 30 seconds&quot;, or ask a coding question.
            </div>
          ) : (
            knightLog.map((entry) => (
              <div
                key={entry.id}
                className={entry.kind === 'you' ? 'kh-you' : entry.kind === 'err' ? 'kh-err' : 'kh-ai'}
              >
                {entry.text}
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="k-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Follow up or say "bye"…'
            autoComplete="off"
            style={{ flex: 1, padding: '8px 14px', borderRadius: 20, fontSize: '.86rem' }}
          />
          <button type="submit" className="kh-send">
            Send
          </button>
        </form>
      </div>
    </>
  );
};
