import React, { useState } from 'react';
import { MapPin, Sparkles, Upload, X } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import type { ProjectVisibility } from '../types/knight';

const TEMPLATE_FILES: Record<string, Record<string, string>> = {
  Web: {
    'index.html': `<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="UTF-8" />\n  <title>Knight Web App</title>\n  <link rel="stylesheet" href="style.css" />\n</head>\n<body>\n  <div class="box">\n    <h1>Knight Web Project</h1>\n    <p id="status">Ready to build.</p>\n    <button onclick="runDemo()">Trigger Action</button>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
    'style.css': `body { font-family: system-ui, sans-serif; background: #100f11; color: #f0f0f0; display: grid; place-items: center; min-height: 100vh; margin: 0; }\n.box { border: 1px solid rgba(255,255,255,0.12); padding: 28px; border-radius: 16px; background: rgba(255,255,255,0.04); text-align: center; }\nbutton { background: #F3C623; color: #100f11; border: 0; border-radius: 10px; padding: 10px 18px; font-weight: 600; cursor: pointer; }`,
    'app.js': `function runDemo() {\n  document.getElementById('status').textContent = 'Running at ' + new Date().toLocaleTimeString();\n  console.log('Knight Web App triggered');\n}`,
  },
  Game: {
    'index.html': `<!DOCTYPE html>\n<html>\n<head><meta charset="UTF-8" /><title>Knight Canvas Game</title></head>\n<body style="margin:0;background:#100f11;display:grid;place-items:center;min-height:100vh;color:#fff;font-family:sans-serif">\n  <div>\n    <canvas id="c" width="480" height="300" style="border:1px solid #333;border-radius:12px;background:#08080a"></canvas>\n    <p style="text-align:center;color:#9ba1a6">Move mouse over canvas</p>\n  </div>\n  <script src="game.js"></script>\n</body>\n</html>`,
    'game.js': `const c = document.getElementById('c');\nconst ctx = c.getContext('2d');\nlet mx = 240, my = 150;\nc.addEventListener('mousemove', (e) => { const r = c.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });\nfunction loop() {\n  ctx.fillStyle = 'rgba(8,8,10,0.22)';\n  ctx.fillRect(0,0,c.width,c.height);\n  ctx.fillStyle = '#F3C623';\n  ctx.beginPath();\n  ctx.arc(mx, my, 12, 0, Math.PI*2);\n  ctx.fill();\n  requestAnimationFrame(loop);\n}\nloop();`,
  },
  Backend: {
    'main.py': `def greet(name: str) -> str:\n    return f"Hello from Knight Python module, {name}!"\n\nif __name__ == "__main__":\n    print(greet("Engineer"))\n`,
    'README.md': '# Backend Service\n\nStarter Python service generated in Knight.',
  },
  Hardware: {
    'firmware.cpp': `// Knight ESP32 / Arduino Sketch\nconst int LED_PIN = 2;\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(LED_PIN, OUTPUT);\n  Serial.println("Knight Node Online");\n}\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  delay(500);\n  digitalWrite(LED_PIN, LOW);\n  delay(500);\n}\n`,
    'README.md': '# Hardware Firmware\n\nWire this sketch to the Hardware Workbench serial plotter.',
  },
};

export const NewProjectModal: React.FC = () => {
  const { activeModal, closeModal, createProject, navigate, showToast, askKnightAi } = useKnight();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web');
  const [visibility, setVisibility] = useState<ProjectVisibility>('public');
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, string>>({});
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [locLabel, setLocLabel] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  if (activeModal !== 'newProject') return null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList) return;
    const next: Record<string, string> = { ...uploadedFiles };
    for (const file of Array.from(fileList)) {
      const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((res) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result || ''));
          r.readAsDataURL(file);
        });
        next[path] = dataUrl;
      } else {
        next[path] = await file.text();
      }
    }
    setUploadedFiles(next);
    showToast(`Added ${fileList.length} file(s)`);
  };

  const attachLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation unsupported in this browser', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLoc(coords);
        setLocLabel(`${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`);
        showToast('Project location attached');
      },
      () => showToast('Location permission denied', true)
    );
  };

  const scaffoldWithAi = async () => {
    setAiLoading(true);
    const reply = await askKnightAi(
      `Generate a concise index.html file for a project named "${name || 'Knight App'}" (${category}): ${description || 'interactive web app'}. Return HTML only.`
    );
    setAiLoading(false);
    const codeMatch = /```(?:html)?\n([\s\S]*?)```/i.exec(reply);
    const html = codeMatch ? codeMatch[1] : (reply.includes('<html') ? reply : TEMPLATE_FILES.Web['index.html']);
    setUploadedFiles((prev) => ({ ...prev, 'index.html': html }));
    showToast('AI scaffolded index.html');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const files =
      Object.keys(uploadedFiles).length > 0
        ? uploadedFiles
        : TEMPLATE_FILES[category] || TEMPLATE_FILES.Web;
    const prj = createProject({
      name: name || 'knight-project',
      description,
      category,
      visibility,
      files,
      location: loc,
      locationLabel: locLabel,
    });
    setName('');
    setDescription('');
    setUploadedFiles({});
    setLoc(null);
    setLocLabel('');
    closeModal();
    navigate('projectDetailPage', { projectId: prj.id });
  };

  return (
    <div className="modal-overlay" onClick={closeModal}>
      <div className="modal-content" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-modal" onClick={closeModal}>
          <X size={20} />
        </button>
        <h2 style={{ marginBottom: 14 }}>Create New Project</h2>
        <form onSubmit={handleCreate}>
          <div className="field">
            <label>Project Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-awesome-build" required />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this project build or test?"
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="Web">Web</option>
                <option value="Game">Game</option>
                <option value="Backend">Backend</option>
                <option value="Hardware">Hardware</option>
                <option value="AI">AI</option>
              </select>
            </div>
            <div className="field">
              <label>Visibility</label>
              <select value={visibility} onChange={(e) => setVisibility(e.target.value as ProjectVisibility)}>
                <option value="public">Public (Studio)</option>
                <option value="friends">Friends Only</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFilesSelected(e.dataTransfer.files);
            }}
            style={{
              border: '1px dashed var(--panel-border-hover)',
              borderRadius: 14,
              padding: 16,
              textAlign: 'center',
              marginBottom: 14,
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            <Upload size={20} style={{ color: 'var(--accent-gold)', margin: '0 auto 6px' }} />
            <div style={{ fontSize: '.84rem', color: 'var(--text-secondary)' }}>
              Drop files here or{' '}
              <label style={{ color: 'var(--accent-gold)', cursor: 'pointer', textDecoration: 'underline' }}>
                browse files
                <input
                  type="file"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
              </label>
            </div>
            {Object.keys(uploadedFiles).length > 0 && (
              <div style={{ marginTop: 8, fontSize: '.76rem', color: 'var(--accent-green)' }}>
                {Object.keys(uploadedFiles).length} file(s) staged: {Object.keys(uploadedFiles).slice(0, 4).join(', ')}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            <button type="button" className="repo-btn" onClick={attachLocation}>
              <MapPin size={14} /> {locLabel ? `Located: ${locLabel}` : 'Attach Location'}
            </button>
            <button type="button" className="repo-btn" onClick={scaffoldWithAi} disabled={aiLoading}>
              <Sparkles size={14} /> {aiLoading ? 'Scaffolding...' : 'AI Scaffold'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="submit-btn">Create Project</button>
            <button type="button" className="nav-cta" onClick={closeModal}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};
