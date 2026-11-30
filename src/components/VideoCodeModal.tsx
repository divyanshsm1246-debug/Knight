import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, MonitorUp, PhoneOff, Play, Save, Video, VideoOff, X } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { runJsLocally } from '../utils/linter';

export const VideoCodeModal: React.FC = () => {
  const {
    activeModal,
    incomingCall,
    acceptIncomingCall,
    declineIncomingCall,
    activeCallPeerId,
    endCall,
    users,
    data,
    currentUser,
    updateProject,
    showToast,
  } = useKnight();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [code, setCode] = useState('// Shared Knight Live Coding Session\nconsole.log("Pair session active!");');
  const [output, setOutput] = useState('');
  const [targetProjId, setTargetProjId] = useState('');

  useEffect(() => {
    if (activeModal !== 'call') {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = s;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = s;
        }
      } catch {
        setCamOn(false);
      }
    })();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [activeModal]);

  if (activeModal === 'callIncoming' && incomingCall) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" style={{ maxWidth: 380, textAlign: 'center' }}>
          <h2 style={{ marginBottom: 6 }}>Incoming Video + Code Call</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
            <strong>{incomingCall.fromName}</strong> wants to pair-code with you.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button type="button" className="btn-primary" style={{ background: 'var(--accent-green)', color: '#0b1d16' }} onClick={acceptIncomingCall}>
              Accept
            </button>
            <button type="button" className="btn-secondary" style={{ color: 'var(--accent-coral)' }} onClick={declineIncomingCall}>
              Decline
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal !== 'call') return null;

  const peer = activeCallPeerId ? users[activeCallPeerId] : null;
  const myProjects = Object.values(data.projects).filter(
    (p) => p.ownerId === currentUser?.id || p.members.some((m) => m.userId === currentUser?.id)
  );

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = next; });
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    streamRef.current?.getVideoTracks().forEach((t) => { t.enabled = next; });
  };

  const toggleShare = async () => {
    if (sharing) {
      setSharing(false);
      return;
    }
    try {
      const ds = await navigator.mediaDevices.getDisplayMedia({ video: true });
      if (localVideoRef.current) localVideoRef.current.srcObject = ds;
      setSharing(true);
    } catch {
      showToast('Screen share cancelled', true);
    }
  };

  const handleRun = async () => {
    setOutput('Running...');
    const res = await runJsLocally(code);
    setOutput(res.stdout || res.stderr || '(no output)');
  };

  const handleSaveToProj = () => {
    const pid = targetProjId || myProjects[0]?.id;
    if (!pid) {
      showToast('Create a project first to save code', true);
      return;
    }
    updateProject(pid, (p) => {
      p.files['pair-session.js'] = code;
      if (p.branchFiles && p.currentBranch) {
        p.branchFiles[p.currentBranch] = { ...p.files };
      }
      return p;
    });
    showToast('Saved pair-session.js to project');
  };

  return (
    <div className="modal-overlay" style={{ padding: 14 }}>
      <div
        className="modal-content"
        style={{ maxWidth: 1080, width: '100%', padding: 20, maxHeight: '92vh' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              Video + Shared Code {peer ? `with ${peer.username}` : 'Session'}
            </h2>
            <span style={{ fontSize: '.76rem', color: 'var(--accent-green)' }}>Live local media & JS sandbox</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="repo-btn" onClick={toggleMic}>
              {micOn ? <Mic size={15} /> : <MicOff size={15} style={{ color: 'var(--accent-coral)' }} />}
            </button>
            <button type="button" className="repo-btn" onClick={toggleCam}>
              {camOn ? <Video size={15} /> : <VideoOff size={15} style={{ color: 'var(--accent-coral)' }} />}
            </button>
            <button type="button" className={`repo-btn ${sharing ? 'on' : ''}`} onClick={toggleShare}>
              <MonitorUp size={15} /> Share
            </button>
            <button
              type="button"
              className="repo-btn danger"
              onClick={endCall}
            >
              <PhoneOff size={15} /> End Call
            </button>
            <button type="button" className="close-modal" style={{ position: 'static' }} onClick={endCall}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: '#070709', borderRadius: 16, border: '1px solid var(--panel-border)', overflow: 'hidden', aspectRatio: '16/9', position: 'relative' }}>
              <video ref={localVideoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <span style={{ position: 'absolute', bottom: 8, left: 10, fontSize: '.72rem', background: 'rgba(0,0,0,.6)', padding: '3px 8px', borderRadius: 8 }}>
                You ({currentUser?.username || 'Knight'})
              </span>
            </div>
            <div style={{ background: '#0b0b0e', borderRadius: 16, border: '1px solid var(--panel-border)', padding: 20, aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 6 }}>
              <strong style={{ color: 'var(--text-secondary)' }}>{peer ? peer.username : 'Peer'}</strong>
              <span style={{ fontSize: '.75rem', color: 'var(--text-tertiary)' }}>
                Peer stream links automatically when peer joins from another Knight tab.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <textarea
              className="k-input font-mono"
              rows={11}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={{ fontSize: '.84rem', lineHeight: 1.5 }}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="nav-cta" onClick={handleRun}>
                <Play size={14} /> Run JS
              </button>
              {myProjects.length > 0 && (
                <>
                  <select
                    className="k-input"
                    value={targetProjId || myProjects[0].id}
                    onChange={(e) => setTargetProjId(e.target.value)}
                    style={{ width: 'auto', padding: '6px 10px', fontSize: '.8rem' }}
                  >
                    {myProjects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <button type="button" className="repo-btn" onClick={handleSaveToProj}>
                    <Save size={14} /> Save to Project
                  </button>
                </>
              )}
            </div>
            <pre
              className="font-mono"
              style={{
                background: 'rgba(0,0,0,0.45)',
                border: '1px solid var(--panel-border)',
                borderRadius: 12,
                padding: 12,
                fontSize: '.78rem',
                minHeight: 72,
                color: '#7be0b1',
                margin: 0,
                whiteSpace: 'pre-wrap',
              }}
            >
              {output || '// Output appears here'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
