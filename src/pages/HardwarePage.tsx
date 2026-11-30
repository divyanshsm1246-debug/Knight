import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Cable,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderOpen,
  Layers,
  Plus,
  RefreshCw,
  Rocket,
  RotateCw,
  Route,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { PageTopbar } from '../components/PageTopbar';
import { useKnight } from '../context/KnightContext';
import {
  HW_PARTS,
  HW_PRESETS,
  hwAnalyze,
  hwFmtI,
  hwSimulate,
} from '../utils/circuitSolver';
import {
  PCB_FOOTPRINTS,
  createPcbComponent,
  defaultStarterBoard,
  padWorldXY,
  pcbFromAiPrompt,
  pcbFromCircuit,
  pcbGenerateFiles,
  pcbRunDrc,
} from '../utils/pcbEngine';
import { uid } from '../utils/crypto';
import { LS, readJSON, writeJSON } from '../utils/storage';
import type {
  CircuitPart,
  CircuitPartType,
  CircuitState,
  PcbBoard,
  PcbFootprintType,
  PcbLayer,
} from '../types/knight';

type HwTab = 'pcb' | 'files' | 'circuit' | 'serial' | 'faults';

const LS_PCB_BOARD = 'knight_pcb_board';
const LS_HW_FILES = 'knight_hw_files';
const LS_PCB_PUBLISHED_ID = 'knight_pcb_published_id';

const TYPE_PREFIX: Record<CircuitPartType, string> = {
  battery: 'B',
  resistor: 'R',
  led: 'L',
  diode: 'D',
  switch: 'S',
  bulb: 'H',
  buzzer: 'Z',
};

const LED_HEX: Record<string, string> = {
  red: '#ff4d4d',
  yellow: '#f3c623',
  green: '#4fd18f',
  blue: '#5b8fb9',
  white: '#ffffff',
};

const AI_PCB_PRESETS = [
  {
    label: 'ESP32 WiFi + OLED',
    prompt: 'ESP32-WROOM WiFi sensor board with USB-C power, 3.3V LDO, reset button, status LED and OLED I2C header',
  },
  {
    label: '555 LED Flasher',
    prompt: '555 timer LED flasher PCB with dual resistors, timing capacitor, 330R current limit and mounting holes',
  },
  {
    label: 'USB-C Sensor Node',
    prompt: 'Compact USB-C 3.3V breakout PCB with decoupling capacitors, I2C sensor port header and power LED',
  },
];

function buildPresetState(key: string): CircuitState {
  const preset = HW_PRESETS[key] || HW_PRESETS.led;
  const counts: Record<string, number> = {};
  const parts: CircuitPart[] = preset.parts.map(([type, x, y, extra]) => {
    const pfx = TYPE_PREFIX[type];
    counts[pfx] = (counts[pfx] || 0) + 1;
    const id = `${pfx}${counts[pfx]}`;
    return {
      id,
      type,
      x,
      y,
      rot: extra.rot || 0,
      label: id,
      ...HW_PARTS[type].def,
      ...extra,
    };
  });
  return { parts, wires: preset.wires.map(([a, b]) => [a, b]) };
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const HardwarePage: React.FC = () => {
  const {
    showToast,
    askKnightAi,
    createProject,
    updateProject,
    navigate,
    setPreviewProjectId,
    data,
  } = useKnight();

  const [tab, setTab] = useState<HwTab>('pcb');

  // --- PCB Designer State ---
  const [board, setBoard] = useState<PcbBoard>(() => {
    const saved = readJSON<PcbBoard | null>(LS_PCB_BOARD, null);
    return saved && saved.components ? saved : defaultStarterBoard();
  });
  const [hwFiles, setHwFiles] = useState<Record<string, string>>(() => {
    const saved = readJSON<Record<string, string> | null>(LS_HW_FILES, null);
    if (saved && Object.keys(saved).length > 0) return saved;
    const initBoard = readJSON<PcbBoard | null>(LS_PCB_BOARD, null) || defaultStarterBoard();
    return pcbGenerateFiles(initBoard);
  });
  const [filesDirty, setFilesDirty] = useState(false);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<PcbLayer>('F.Cu');
  const [traceWidth, setTraceWidth] = useState<number>(0.4);
  const [routeMode, setRouteMode] = useState(false);
  const [routeStart, setRouteStart] = useState<{
    compId: string;
    padId: string;
    net: string;
    xy: [number, number];
  } | null>(null);
  const [layerVis, setLayerVis] = useState({
    top: true,
    bottom: true,
    silk: true,
    drills: true,
  });
  const [pcbDrag, setPcbDrag] = useState<{ id: string; ox: number; oy: number } | null>(null);

  // --- AI PCB Prompt State ---
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // --- Hardware Files Manager State ---
  const [activeFile, setActiveFile] = useState<string>(() => {
    const saved = readJSON<Record<string, string> | null>(LS_HW_FILES, null);
    const keys = saved ? Object.keys(saved) : [];
    return keys.includes('board.kicad_pcb') ? 'board.kicad_pcb' : keys[0] || 'board.kicad_pcb';
  });
  const [newFileName, setNewFileName] = useState('');
  const [previewHtmlMode, setPreviewHtmlMode] = useState(false);

  // --- Publish State ---
  const [publishedProjectId, setPublishedProjectId] = useState<string | null>(() =>
    readJSON<string | null>(LS_PCB_PUBLISHED_ID, null)
  );

  // --- Circuit Sandbox State ---
  const [circuit, setCircuit] = useState<CircuitState>(() => {
    const saved = readJSON<CircuitState | null>(LS.circuit, null);
    return saved && saved.parts?.length ? saved : buildPresetState('led');
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wireStartPin, setWireStartPin] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ id: string; ox: number; oy: number } | null>(null);

  // --- Serial & Faults State ---
  const [baud, setBaud] = useState(115200);
  const [serialLog, setSerialLog] = useState(
    '10:00:01 Knight Telemetry Ready\n10:00:02 Vbat=4.98V I=18.2mA Temp=31.4C'
  );
  const [serialConnected, setSerialConnected] = useState(false);
  const [faultLogInput, setFaultLogInput] = useState(
    "Brownout detector was triggered\nGuru Meditation Error: Core 1 panic'ed (LoadProhibited)\nI2C NACK on 0x3C"
  );

  const pcbSvgRef = useRef<SVGSVGElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const plotterRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    writeJSON(LS_PCB_BOARD, board);
  }, [board]);

  useEffect(() => {
    writeJSON(LS_HW_FILES, hwFiles);
  }, [hwFiles]);

  useEffect(() => {
    writeJSON(LS_PCB_PUBLISHED_ID, publishedProjectId);
  }, [publishedProjectId]);

  useEffect(() => {
    writeJSON(LS.circuit, circuit);
  }, [circuit]);

  const drcIssues = useMemo(() => pcbRunDrc(board), [board]);
  const sim = useMemo(() => hwSimulate(circuit), [circuit]);
  const faultAnalysis = useMemo(() => hwAnalyze(faultLogInput.split('\n')), [faultLogInput]);

  const selectedComp = useMemo(
    () => board.components.find((c) => c.id === selectedCompId) || null,
    [board.components, selectedCompId]
  );
  const selectedTrace = useMemo(
    () => board.traces.find((t) => t.id === selectedTraceId) || null,
    [board.traces, selectedTraceId]
  );

  const fileNames = useMemo(() => Object.keys(hwFiles), [hwFiles]);
  const currentFileName = hwFiles[activeFile] !== undefined ? activeFile : fileNames[0] || '';
  const publishedProject = publishedProjectId ? data.projects[publishedProjectId] || null : null;

  // --- PCB Actions ---
  const mutateBoard = (updater: (prev: PcbBoard) => PcbBoard) => {
    setBoard((prev) => updater(prev));
    setFilesDirty(true);
  };

  const syncFilesFromBoard = (targetBoard: PcbBoard = board, customFiles = hwFiles) => {
    const generated = pcbGenerateFiles(targetBoard, customFiles['firmware.cpp']);
    const merged: Record<string, string> = { ...customFiles, ...generated };
    setHwFiles(merged);
    setFilesDirty(false);
    if (!merged[activeFile]) setActiveFile('board.kicad_pcb');
    return merged;
  };

  const addPcbFootprint = (fp: PcbFootprintType) => {
    const meta = PCB_FOOTPRINTS[fp];
    let n = 1;
    while (board.components.some((c) => c.ref === `${meta.defaultPrefix}${n}`)) n++;
    const ref = `${meta.defaultPrefix}${n}`;
    const cx = Math.min(board.widthMm - 8, 12 + (board.components.length % 5) * 14);
    const cy = Math.min(board.heightMm - 8, 12 + Math.floor(board.components.length / 5) * 12);
    const comp = createPcbComponent(fp, ref, cx, cy);
    comp.layer = activeLayer;
    mutateBoard((prev) => ({ ...prev, components: [...prev.components, comp] }));
    setSelectedCompId(comp.id);
    setSelectedTraceId(null);
  };

  const handlePadClick = (
    compId: string,
    padId: string,
    net: string,
    xy: [number, number],
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (!routeMode) {
      setSelectedCompId(compId);
      setSelectedTraceId(null);
      return;
    }
    if (!routeStart) {
      setRouteStart({ compId, padId, net, xy });
      return;
    }
    if (routeStart.padId === padId) {
      setRouteStart(null);
      return;
    }
    const chosenNet =
      routeStart.net && routeStart.net !== 'SIG1' && routeStart.net !== 'SIG2'
        ? routeStart.net
        : net || `NET_${board.traces.length + 1}`;
    const [x1, y1] = routeStart.xy;
    const [x2, y2] = xy;
    const points: [number, number][] =
      Math.abs(x1 - x2) < 0.05 || Math.abs(y1 - y2) < 0.05
        ? [
            [x1, y1],
            [x2, y2],
          ]
        : [
            [x1, y1],
            [x2, y1],
            [x2, y2],
          ];
    const newTraceId = uid('tr');
    mutateBoard((prev) => ({
      ...prev,
      components: prev.components.map((c) => ({
        ...c,
        pads: c.pads.map((p) =>
          p.id === padId && (!p.net || p.net === 'SIG1' || p.net === 'SIG2')
            ? { ...p, net: chosenNet }
            : p
        ),
      })),
      traces: [
        ...prev.traces,
        {
          id: newTraceId,
          net: chosenNet,
          layer: activeLayer,
          width: traceWidth,
          points,
        },
      ],
    }));
    setRouteStart(null);
    setSelectedTraceId(newTraceId);
    showToast(`Routed ${chosenNet} on ${activeLayer}`);
  };

  const handleGenerateAiPcb = async (promptOverride?: string) => {
    const promptText = (promptOverride ?? aiPrompt).trim();
    if (!promptText) {
      showToast('Describe the PCB you want Knight AI to generate.', true);
      return;
    }
    setAiBusy(true);
    try {
      const result = await pcbFromAiPrompt(promptText, askKnightAi);
      setBoard(result.board);
      setHwFiles(result.files);
      setFilesDirty(false);
      setSelectedCompId(result.board.components[0]?.id || null);
      setSelectedTraceId(null);
      setRouteStart(null);
      setActiveFile('board.kicad_pcb');
      showToast(result.summary);
    } catch {
      showToast('Failed to generate PCB files.', true);
    } finally {
      setAiBusy(false);
    }
  };

  const handleConvertCircuitToPcb = () => {
    const newBoard = pcbFromCircuit(circuit);
    const files = pcbGenerateFiles(newBoard);
    setBoard(newBoard);
    setHwFiles(files);
    setFilesDirty(false);
    setSelectedCompId(newBoard.components[0]?.id || null);
    setSelectedTraceId(null);
    setTab('pcb');
    showToast(`Converted ${circuit.parts.length} circuit parts into a ${newBoard.widthMm}×${newBoard.heightMm}mm PCB with ${Object.keys(files).length} manufacturing files.`);
  };

  const handlePublishPcb = () => {
    const finalFiles = filesDirty ? syncFilesFromBoard(board, hwFiles) : { ...hwFiles };
    const slug =
      board.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'knight-pcb';
    const deployedUrl = `https://knight.app/pcb/${slug}`;

    if (publishedProjectId && data.projects[publishedProjectId]) {
      updateProject(publishedProjectId, (p) => ({
        ...p,
        name: slug,
        description: board.description || p.description,
        category: 'Hardware',
        visibility: 'public',
        tags: ['pcb', 'hardware', 'kicad', 'gerber'],
        files: { ...finalFiles },
        deployedUrl,
        versions: [
          ...p.versions,
          {
            id: uid('ver'),
            label: `v0.${p.versions.length + 1}.0`,
            note: `Published PCB update (${board.components.length} parts, ${board.traces.length} traces)`,
            at: Date.now(),
            snapshot: { ...finalFiles },
          },
        ],
        branchFiles: { ...(p.branchFiles || {}), main: { ...finalFiles } },
        updatedAt: Date.now(),
      }));
      showToast(`Updated published PCB "${slug}" with ${Object.keys(finalFiles).length} files.`);
      return;
    }

    const prj = createProject({
      name: slug,
      description:
        board.description ||
        `${board.widthMm}×${board.heightMm}mm 2-layer PCB with KiCad, Gerbers, Drill, BOM & Firmware.`,
      category: 'Hardware',
      visibility: 'public',
      files: finalFiles,
    });
    updateProject(prj.id, (p) => ({
      ...p,
      tags: ['pcb', 'hardware', 'kicad', 'gerber'],
      deployedUrl,
    }));
    setPublishedProjectId(prj.id);
    showToast(`Published "${slug}" (${Object.keys(finalFiles).length} PCB files) publicly!`);
  };

  // --- Hardware File Upload & Management ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    const added: Record<string, string> = {};
    let firstAdded = '';
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const text = await f.text();
      added[f.name] = text;
      if (!firstAdded) firstAdded = f.name;
    }
    setHwFiles((prev) => {
      const next = { ...prev, ...added };
      // If user uploaded a Knight PCB JSON file, offer instant load into board
      if (added['board.knight_pcb.json']) {
        try {
          const parsed = JSON.parse(added['board.knight_pcb.json']) as PcbBoard;
          if (parsed && Array.isArray(parsed.components)) {
            setBoard(parsed);
            setFilesDirty(false);
          }
        } catch {
          // keep file text cleanly
        }
      }
      return next;
    });
    if (firstAdded) setActiveFile(firstAdded);
    showToast(`Uploaded ${list.length} hardware file${list.length > 1 ? 's' : ''}`);
    e.target.value = '';
  };

  const handleCreateNewFile = () => {
    const clean = newFileName.trim();
    if (!clean) {
      showToast('Enter a file name first (e.g. schematic.txt or config.h).', true);
      return;
    }
    setHwFiles((prev) => ({
      ...prev,
      [clean]: prev[clean] ?? `// ${clean} — Knight Hardware File\n`,
    }));
    setActiveFile(clean);
    setNewFileName('');
    showToast(`Created ${clean}`);
  };

  const handleDeleteFile = (name: string) => {
    if (Object.keys(hwFiles).length <= 1) {
      showToast('Keep at least one hardware file in the workspace.', true);
      return;
    }
    setHwFiles((prev) => {
      const next = { ...prev };
      delete next[name];
      const remaining = Object.keys(next);
      if (activeFile === name && remaining[0]) setActiveFile(remaining[0]);
      return next;
    });
    showToast(`Deleted ${name}`);
  };

  // --- Circuit Sandbox Helpers ---
  const pinCoords = (p: CircuitPart, side: 'a' | 'b') => {
    const rad = ((p.rot || 0) * Math.PI) / 180;
    const dx = side === 'a' ? -36 : 36;
    return {
      x: p.x + Math.round(Math.cos(rad) * dx),
      y: p.y + Math.round(Math.sin(rad) * dx),
    };
  };

  const getPinXY = (pinId: string) => {
    const [pid, sideStr] = pinId.split(':');
    const p = circuit.parts.find((x) => x.id === pid);
    if (!p) return { x: 0, y: 0 };
    return pinCoords(p, sideStr === 'b' ? 'b' : 'a');
  };

  const addPart = (type: CircuitPartType) => {
    const spec = HW_PARTS[type];
    const pfx = TYPE_PREFIX[type];
    let n = 1;
    while (circuit.parts.some((p) => p.id === `${pfx}${n}`)) n++;
    const id = `${pfx}${n}`;
    const part: CircuitPart = {
      id,
      type,
      x: 162 + (circuit.parts.length % 5) * 90,
      y: 126 + Math.floor(circuit.parts.length / 5) * 90,
      rot: 0,
      label: id,
      ...spec.def,
    };
    setCircuit((prev) => ({ ...prev, parts: [...prev.parts, part] }));
    setSelectedId(id);
  };

  const handlePinClick = (pinId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!wireStartPin) {
      setWireStartPin(pinId);
      return;
    }
    if (wireStartPin !== pinId) {
      const exists = circuit.wires.some(
        ([a, b]) => (a === wireStartPin && b === pinId) || (a === pinId && b === wireStartPin)
      );
      if (!exists) {
        setCircuit((prev) => ({ ...prev, wires: [...prev.wires, [wireStartPin, pinId]] }));
      }
    }
    setWireStartPin(null);
  };

  const connectSerial = async () => {
    const nav = navigator as Navigator & {
      serial?: {
        requestPort: () => Promise<{
          open: (o: { baudRate: number }) => Promise<void>;
          readable?: ReadableStream<Uint8Array>;
        }>;
      };
    };
    if (!nav.serial) {
      showToast('Web Serial API requires Chrome/Edge over HTTPS — using simulated stream instead.', true);
      return;
    }
    try {
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: baud });
      setSerialConnected(true);
      showToast(`Serial connected at ${baud} baud`);
      if (port.readable) {
        const reader = port.readable.getReader();
        const dec = new TextDecoder();
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            setSerialLog((prev) => (prev + dec.decode(value)).slice(-8000));
          }
        }
      }
    } catch {
      showToast('Serial port selection cancelled', true);
    }
  };

  useEffect(() => {
    if (tab !== 'serial') return;
    const c = plotterRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, c.width, c.height);
    const nums = serialLog
      .split('\n')
      .slice(-40)
      .map((line) => {
        const m = /-?\d+(?:\.\d+)?/g.exec(line);
        return m ? Number(m[0]) : null;
      })
      .filter((x): x is number => x !== null && Number.isFinite(x));
    if (nums.length < 2) return;
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const span = max - min || 1;
    ctx.strokeStyle = '#6C9A8B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    nums.forEach((v, idx) => {
      const x = (idx / (nums.length - 1)) * (c.width - 20) + 10;
      const y = c.height - 14 - ((v - min) / span) * (c.height - 28);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [serialLog, tab]);

  const selectedPart = circuit.parts.find((p) => p.id === selectedId) || null;
  const vbPad = 5;
  const vbW = board.widthMm + vbPad * 2;
  const vbH = board.heightMm + vbPad * 2;

  return (
    <div className="knight-page">
      <PageTopbar title="Hardware Workbench & PCB Studio" />

      <div className="proj-tabs" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`proj-tab ${tab === 'pcb' ? 'active' : ''}`}
          onClick={() => setTab('pcb')}
        >
          <Layers size={15} style={{ marginRight: 6 }} /> PCB Designer
          <span className="proj-tab-count">{board.components.length}</span>
        </button>
        <button
          type="button"
          className={`proj-tab ${tab === 'files' ? 'active' : ''}`}
          onClick={() => setTab('files')}
        >
          <FolderOpen size={15} style={{ marginRight: 6 }} /> Hardware Files
          <span className="proj-tab-count">{fileNames.length}</span>
        </button>
        <button
          type="button"
          className={`proj-tab ${tab === 'circuit' ? 'active' : ''}`}
          onClick={() => setTab('circuit')}
        >
          <Zap size={15} style={{ marginRight: 6 }} /> Circuit Sandbox
        </button>
        <button
          type="button"
          className={`proj-tab ${tab === 'serial' ? 'active' : ''}`}
          onClick={() => setTab('serial')}
        >
          <Cable size={15} style={{ marginRight: 6 }} /> Connect Device & Plotter
        </button>
        <button
          type="button"
          className={`proj-tab ${tab === 'faults' ? 'active' : ''}`}
          onClick={() => setTab('faults')}
        >
          <ShieldAlert size={15} style={{ marginRight: 6 }} /> Fault Finder
        </button>
      </div>

      {/* Published PCB Banner */}
      {publishedProject && (tab === 'pcb' || tab === 'files') && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: 'rgba(108,154,139,0.12)',
            border: '1px solid rgba(108,154,139,0.4)',
            borderRadius: 14,
            padding: '10px 14px',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '.82rem' }}>
            <CheckCircle2 size={16} color="#7be0b1" />
            <span>
              Published as <strong>{publishedProject.name}</strong> ({Object.keys(publishedProject.files).length} files)
              {publishedProject.deployedUrl && (
                <span className="font-mono" style={{ marginLeft: 8, color: 'var(--text-tertiary)', fontSize: '.74rem' }}>
                  {publishedProject.deployedUrl}
                </span>
              )}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="repo-btn small"
              onClick={() => navigate('projectDetailPage', { projectId: publishedProject.id })}
            >
              <ExternalLink size={13} /> Open Repo
            </button>
            <button
              type="button"
              className="repo-btn small on"
              onClick={() => {
                setPreviewProjectId(publishedProject.id);
                navigate('previewPage');
              }}
            >
              <Eye size={13} /> Live Preview
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: PCB DESIGNER */}
      {tab === 'pcb' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Knight AI PCB Prompt Generator */}
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(243,198,35,0.08), rgba(91,143,185,0.06))',
              border: '1px solid rgba(243,198,35,0.28)',
              borderRadius: 16,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.86rem', fontWeight: 600 }}>
                <Sparkles size={16} color="#F3C623" />
                <span>Knight AI PCB Architect — describe any board to generate layout + full KiCad, Gerber, Drill, BOM & Firmware files</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {AI_PCB_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="repo-btn small"
                    disabled={aiBusy}
                    onClick={() => {
                      setAiPrompt(preset.prompt);
                      void handleGenerateAiPcb(preset.prompt);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="k-input"
                placeholder="e.g. Design a 2-layer ESP32 robot controller PCB with USB-C, 3.3V LDO, status LEDs, and I2C header..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !aiBusy) void handleGenerateAiPcb();
                }}
                style={{ flex: 1, minWidth: 240 }}
              />
              <button
                type="button"
                className="nav-cta"
                disabled={aiBusy}
                onClick={() => void handleGenerateAiPcb()}
              >
                <Sparkles size={14} /> {aiBusy ? 'Synthesizing PCB...' : 'AI Create PCB Files'}
              </button>
              <button type="button" className="repo-btn on" onClick={handlePublishPcb}>
                <Rocket size={14} /> {publishedProject ? 'Republish PCB' : 'Publish PCB'}
              </button>
            </div>
          </div>

          {/* Footprint Palette & Routing Controls */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {(Object.keys(PCB_FOOTPRINTS) as PcbFootprintType[]).map((fp) => (
              <button
                key={fp}
                type="button"
                className="repo-btn small"
                onClick={() => addPcbFootprint(fp)}
              >
                + {PCB_FOOTPRINTS[fp].label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              alignItems: 'center',
              background: 'var(--panel-bg)',
              border: '1px solid var(--panel-border)',
              borderRadius: 12,
              padding: '8px 12px',
            }}
          >
            <button
              type="button"
              className={`repo-btn small ${routeMode ? 'on' : ''}`}
              onClick={() => {
                setRouteMode((v) => !v);
                setRouteStart(null);
              }}
            >
              <Route size={13} /> {routeMode ? (routeStart ? 'Click 2nd Pad...' : 'Route Trace: ON') : 'Route Trace'}
            </button>

            <div style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.76rem' }}>
              <span style={{ color: 'var(--text-tertiary)' }}>Layer:</span>
              <button
                type="button"
                className={`repo-btn small ${activeLayer === 'F.Cu' ? 'on' : ''}`}
                onClick={() => setActiveLayer('F.Cu')}
              >
                F.Cu (Top)
              </button>
              <button
                type="button"
                className={`repo-btn small ${activeLayer === 'B.Cu' ? 'on' : ''}`}
                onClick={() => setActiveLayer('B.Cu')}
              >
                B.Cu (Bottom)
              </button>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '.76rem', color: 'var(--text-secondary)' }}>
              Trace:
              <select
                className="k-input"
                value={traceWidth}
                onChange={(e) => setTraceWidth(Number(e.target.value))}
                style={{ width: 88, padding: '3px 6px', fontSize: '.74rem' }}
              >
                <option value={0.25}>0.25mm</option>
                <option value={0.4}>0.40mm</option>
                <option value={0.6}>0.60mm</option>
                <option value={0.8}>0.80mm</option>
              </select>
            </label>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '.74rem', marginLeft: 4 }}>
              {(['top', 'bottom', 'silk', 'drills'] as const).map((k) => (
                <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={layerVis[k]}
                    onChange={(e) => setLayerVis((v) => ({ ...v, [k]: e.target.checked }))}
                  />
                  {k === 'top' ? 'F.Cu' : k === 'bottom' ? 'B.Cu' : k === 'silk' ? 'Silk' : 'Drills'}
                </label>
              ))}
            </div>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`repo-btn small ${filesDirty ? 'on' : ''}`}
                onClick={() => {
                  syncFilesFromBoard(board, hwFiles);
                  showToast('Synced KiCad, Gerbers, Drill, BOM & CPL files from board.');
                }}
              >
                <RefreshCw size={12} /> {filesDirty ? 'Sync PCB → Files *' : 'Files Synced'}
              </button>
              <button
                type="button"
                className="repo-btn small"
                onClick={() => {
                  syncFilesFromBoard(board, hwFiles);
                  setTab('files');
                }}
              >
                <FolderOpen size={12} /> Open Files ({fileNames.length})
              </button>
            </div>
          </div>

          <div className="hw-grid">
            {/* Interactive PCB Canvas */}
            <div style={{ background: '#0c0c10', border: '1px solid var(--panel-border)', borderRadius: 16, overflow: 'hidden', position: 'relative' }}>
              <svg
                ref={pcbSvgRef}
                viewBox={`${-vbPad} ${-vbPad} ${vbW} ${vbH}`}
                style={{ width: '100%', height: 440, display: 'block', userSelect: 'none' }}
                onClick={() => {
                  setSelectedCompId(null);
                  setSelectedTraceId(null);
                  setRouteStart(null);
                }}
                onMouseMove={(e) => {
                  if (!pcbDrag || !pcbSvgRef.current) return;
                  const r = pcbSvgRef.current.getBoundingClientRect();
                  const sx = ((e.clientX - r.left) / r.width) * vbW - vbPad;
                  const sy = ((e.clientY - r.top) / r.height) * vbH - vbPad;
                  const nx = Math.max(1, Math.min(board.widthMm - 1, Math.round((sx - pcbDrag.ox) * 2) / 2));
                  const ny = Math.max(1, Math.min(board.heightMm - 1, Math.round((sy - pcbDrag.oy) * 2) / 2));
                  mutateBoard((prev) => ({
                    ...prev,
                    components: prev.components.map((c) =>
                      c.id === pcbDrag.id ? { ...c, x: nx, y: ny } : c
                    ),
                  }));
                }}
                onMouseUp={() => setPcbDrag(null)}
              >
                <defs>
                  <pattern id="pcbGridMm" width="5" height="5" patternUnits="userSpaceOnUse">
                    <path d="M 5 0 L 0 0 0 5" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.12" />
                  </pattern>
                </defs>

                {/* FR4 Substrate & Edge.Cuts */}
                <rect
                  x={0}
                  y={0}
                  width={board.widthMm}
                  height={board.heightMm}
                  rx={1.5}
                  fill="#0d2b1d"
                  stroke="#F3C623"
                  strokeWidth={0.4}
                />
                <rect x={0} y={0} width={board.widthMm} height={board.heightMm} fill="url(#pcbGridMm)" />

                {/* Bottom Copper Traces */}
                {layerVis.bottom &&
                  board.traces
                    .filter((t) => t.layer === 'B.Cu')
                    .map((t) => (
                      <polyline
                        key={t.id}
                        fill="none"
                        stroke={selectedTraceId === t.id ? '#F3C623' : '#5B8FB9'}
                        strokeWidth={selectedTraceId === t.id ? t.width + 0.35 : t.width}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity={0.88}
                        points={t.points.map((pt) => pt.join(',')).join(' ')}
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTraceId(t.id);
                          setSelectedCompId(null);
                        }}
                      />
                    ))}

                {/* Top Copper Traces */}
                {layerVis.top &&
                  board.traces
                    .filter((t) => t.layer === 'F.Cu')
                    .map((t) => (
                      <polyline
                        key={t.id}
                        fill="none"
                        stroke={selectedTraceId === t.id ? '#F3C623' : '#D96C5B'}
                        strokeWidth={selectedTraceId === t.id ? t.width + 0.35 : t.width}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={t.points.map((pt) => pt.join(',')).join(' ')}
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTraceId(t.id);
                          setSelectedCompId(null);
                        }}
                      />
                    ))}

                {/* Components & Pads */}
                {board.components.map((c) => {
                  const meta = PCB_FOOTPRINTS[c.footprint] || PCB_FOOTPRINTS.resistor_0805;
                  const isSel = selectedCompId === c.id;
                  return (
                    <g key={c.id} transform={`translate(${c.x}, ${c.y}) rotate(${c.rot || 0})`}>
                      {layerVis.silk && (
                        <>
                          <rect
                            x={-meta.bodyW / 2}
                            y={-meta.bodyH / 2}
                            width={meta.bodyW}
                            height={meta.bodyH}
                            rx={0.5}
                            fill="rgba(255,255,255,0.06)"
                            stroke={isSel ? '#F3C623' : c.layer === 'B.Cu' ? '#5B8FB9' : '#e8e6e3'}
                            strokeWidth={isSel ? 0.45 : 0.22}
                            style={{ cursor: routeMode ? 'pointer' : 'grab' }}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedCompId(c.id);
                              setSelectedTraceId(null);
                              if (routeMode || !pcbSvgRef.current) return;
                              const r = pcbSvgRef.current.getBoundingClientRect();
                              const sx = ((e.clientX - r.left) / r.width) * vbW - vbPad;
                              const sy = ((e.clientY - r.top) / r.height) * vbH - vbPad;
                              setPcbDrag({ id: c.id, ox: sx - c.x, oy: sy - c.y });
                            }}
                          />
                          <text
                            x={0}
                            y={-meta.bodyH / 2 - 0.8}
                            textAnchor="middle"
                            fill={isSel ? '#F3C623' : '#f0f0f0'}
                            fontSize={2.1}
                            fontFamily="JetBrains Mono, monospace"
                            style={{ pointerEvents: 'none' }}
                          >
                            {c.ref}
                          </text>
                        </>
                      )}

                      {c.pads.map((p) => {
                        const pw = p.w || 1.2;
                        const ph = p.h || 1.2;
                        const isStart = routeStart?.padId === p.id;
                        const padFill = isStart ? '#7be0b1' : '#F3C623';
                        const worldXY = padWorldXY(c, p);
                        return (
                          <g
                            key={p.id}
                            style={{ cursor: routeMode ? 'crosshair' : 'pointer' }}
                            onClick={(e) => handlePadClick(c.id, p.id, p.net, worldXY, e)}
                          >
                            {p.shape === 'circle' ? (
                              <circle cx={p.rx} cy={p.ry} r={pw / 2} fill={padFill} />
                            ) : (
                              <rect
                                x={p.rx - pw / 2}
                                y={p.ry - ph / 2}
                                width={pw}
                                height={ph}
                                rx={0.18}
                                fill={padFill}
                              />
                            )}
                            {layerVis.drills && p.drill && (
                              <circle cx={p.rx} cy={p.ry} r={p.drill / 2} fill="#0c0c10" />
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  fontSize: '.74rem',
                  color: 'var(--text-tertiary)',
                  borderTop: '1px solid var(--panel-border)',
                  background: 'rgba(0,0,0,0.35)',
                }}
              >
                <span>
                  Board: <strong style={{ color: 'var(--text-primary)' }}>{board.name}</strong> ({board.widthMm}×{board.heightMm}mm)
                </span>
                <span>
                  <span style={{ color: '#D96C5B' }}>● F.Cu</span> ·{' '}
                  <span style={{ color: '#5B8FB9' }}>● B.Cu</span> ·{' '}
                  <span style={{ color: '#F3C623' }}>● ENIG Pads</span>
                </span>
              </div>
            </div>

            {/* Right PCB Inspector & DRC */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Board Metadata */}
              <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 14 }}>
                <strong style={{ display: 'block', marginBottom: 8, fontSize: '.86rem' }}>Board Properties</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '.8rem' }}>
                  <label>
                    Board Name
                    <input
                      type="text"
                      className="k-input"
                      value={board.name}
                      onChange={(e) => mutateBoard((b) => ({ ...b, name: e.target.value }))}
                    />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label>
                      Width (mm)
                      <input
                        type="number"
                        className="k-input"
                        min={20}
                        max={250}
                        value={board.widthMm}
                        onChange={(e) =>
                          mutateBoard((b) => ({
                            ...b,
                            widthMm: Math.max(20, Math.min(250, Number(e.target.value) || 80)),
                          }))
                        }
                      />
                    </label>
                    <label>
                      Height (mm)
                      <input
                        type="number"
                        className="k-input"
                        min={20}
                        max={250}
                        value={board.heightMm}
                        onChange={(e) =>
                          mutateBoard((b) => ({
                            ...b,
                            heightMm: Math.max(20, Math.min(250, Number(e.target.value) || 50)),
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Selected Component or Trace Inspector */}
              <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: '.86rem' }}>
                    {selectedComp
                      ? `${selectedComp.ref} (${PCB_FOOTPRINTS[selectedComp.footprint]?.label || selectedComp.footprint})`
                      : selectedTrace
                        ? `Trace: ${selectedTrace.net}`
                        : 'Selection Inspector'}
                  </strong>
                  {selectedComp && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="repo-btn small"
                        onClick={() =>
                          mutateBoard((prev) => ({
                            ...prev,
                            components: prev.components.map((c) =>
                              c.id === selectedComp.id ? { ...c, rot: ((c.rot || 0) + 90) % 360 } : c
                            ),
                          }))
                        }
                      >
                        <RotateCw size={12} />
                      </button>
                      <button
                        type="button"
                        className="repo-btn small danger"
                        onClick={() => {
                          mutateBoard((prev) => ({
                            ...prev,
                            components: prev.components.filter((c) => c.id !== selectedComp.id),
                          }));
                          setSelectedCompId(null);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                  {selectedTrace && (
                    <button
                      type="button"
                      className="repo-btn small danger"
                      onClick={() => {
                        mutateBoard((prev) => ({
                          ...prev,
                          traces: prev.traces.filter((t) => t.id !== selectedTrace.id),
                        }));
                        setSelectedTraceId(null);
                      }}
                    >
                      <Trash2 size={12} /> Delete Trace
                    </button>
                  )}
                </div>

                {selectedComp ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '.8rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <label>
                        Designator
                        <input
                          type="text"
                          className="k-input"
                          value={selectedComp.ref}
                          onChange={(e) =>
                            mutateBoard((prev) => ({
                              ...prev,
                              components: prev.components.map((c) =>
                                c.id === selectedComp.id ? { ...c, ref: e.target.value } : c
                              ),
                            }))
                          }
                        />
                      </label>
                      <label>
                        Value
                        <input
                          type="text"
                          className="k-input"
                          value={selectedComp.value}
                          onChange={(e) =>
                            mutateBoard((prev) => ({
                              ...prev,
                              components: prev.components.map((c) =>
                                c.id === selectedComp.id ? { ...c, value: e.target.value } : c
                              ),
                            }))
                          }
                        />
                      </label>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '.76rem', color: 'var(--text-secondary)' }}>
                      <span>Pos: ({selectedComp.x}mm, {selectedComp.y}mm) · {selectedComp.rot}°</span>
                      <button
                        type="button"
                        className="repo-btn small"
                        onClick={() =>
                          mutateBoard((prev) => ({
                            ...prev,
                            components: prev.components.map((c) =>
                              c.id === selectedComp.id
                                ? { ...c, layer: c.layer === 'F.Cu' ? 'B.Cu' : 'F.Cu' }
                                : c
                            ),
                          }))
                        }
                      >
                        Side: {selectedComp.layer}
                      </button>
                    </div>
                  </div>
                ) : selectedTrace ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '.8rem' }}>
                    <label>
                      Net Name
                      <input
                        type="text"
                        className="k-input"
                        value={selectedTrace.net}
                        onChange={(e) =>
                          mutateBoard((prev) => ({
                            ...prev,
                            traces: prev.traces.map((t) =>
                              t.id === selectedTrace.id ? { ...t, net: e.target.value } : t
                            ),
                          }))
                        }
                      />
                    </label>
                    <div style={{ fontSize: '.76rem', color: 'var(--text-secondary)' }}>
                      Layer: {selectedTrace.layer} · Width: {selectedTrace.width}mm · {selectedTrace.points.length} vertices
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: '.78rem', color: 'var(--text-tertiary)', margin: 0 }}>
                    Drag footprints to place them, click any pad in Route Trace mode to wire copper tracks, or click a copper trace to edit/remove.
                  </p>
                )}
              </div>

              {/* DRC & BOM Summary */}
              <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: '.86rem' }}>Design Rule Check (DRC)</strong>
                  <span className="font-mono" style={{ fontSize: '.72rem', color: 'var(--text-tertiary)' }}>
                    {board.components.length} BOM · {board.traces.length} Traces
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
                  {drcIssues.map((d, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: '.76rem',
                        padding: 8,
                        borderRadius: 10,
                        background:
                          d.sev === 'error'
                            ? 'rgba(217,108,91,0.14)'
                            : d.sev === 'warn'
                              ? 'rgba(243,198,35,0.12)'
                              : 'rgba(108,154,139,0.14)',
                        color:
                          d.sev === 'error'
                            ? 'var(--accent-coral)'
                            : d.sev === 'warn'
                              ? 'var(--accent-gold)'
                              : '#7be0b1',
                      }}
                    >
                      <strong>{d.title}</strong>
                      <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{d.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HARDWARE FILES MANAGEMENT */}
      {tab === 'files' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              alignItems: 'center',
              background: 'var(--panel-bg)',
              border: '1px solid var(--panel-border)',
              borderRadius: 14,
              padding: '10px 14px',
            }}
          >
            <input
              ref={uploadInputRef}
              type="file"
              multiple
              accept=".kicad_pcb,.gbr,.gtl,.gbl,.drl,.csv,.json,.cpp,.ino,.h,.html,.md,.txt"
              style={{ display: 'none' }}
              onChange={(e) => void handleFileUpload(e)}
            />
            <button
              type="button"
              className="repo-btn"
              onClick={() => uploadInputRef.current?.click()}
            >
              <Upload size={14} /> Upload Hardware Files
            </button>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                syncFilesFromBoard(board, hwFiles);
                showToast('Regenerated KiCad, Gerber, Drill, BOM, CPL & HTML preview files.');
              }}
            >
              <RefreshCw size={14} /> Sync from PCB Board
            </button>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                if (!currentFileName) return;
                downloadTextFile(currentFileName, hwFiles[currentFileName] || '');
                showToast(`Downloaded ${currentFileName}`);
              }}
            >
              <Download size={14} /> Download File
            </button>
            <button
              type="button"
              className="repo-btn"
              onClick={() => {
                const slug = board.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'knight-pcb';
                downloadTextFile(`${slug}-fabrication-bundle.json`, JSON.stringify(hwFiles, null, 2));
                showToast('Exported complete fabrication bundle (.json)');
              }}
            >
              <FileCode2 size={14} /> Export Bundle
            </button>
            <button
              type="button"
              className="nav-cta"
              style={{ marginLeft: 'auto' }}
              onClick={handlePublishPcb}
            >
              <Rocket size={14} /> {publishedProject ? 'Republish PCB Files' : 'Publish All to Studio'}
            </button>
          </div>

          <div className="term-layout">
            {/* File Tree Sidebar */}
            <div className="term-sidebar">
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                <input
                  type="text"
                  className="k-input"
                  placeholder="new_file.cpp"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateNewFile();
                  }}
                  style={{ fontSize: '.76rem', padding: '5px 8px' }}
                />
                <button type="button" className="repo-btn small on" onClick={handleCreateNewFile} title="Create file">
                  <Plus size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {fileNames.map((fname) => (
                  <div
                    key={fname}
                    className={`term-file-row ${currentFileName === fname ? 'is-active' : ''}`}
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      setActiveFile(fname);
                      if (fname !== 'index.html') setPreviewHtmlMode(false);
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {fname}
                    </span>
                    <span className="font-mono" style={{ fontSize: '.66rem', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                      {((hwFiles[fname] || '').length / 1024).toFixed(1)}k
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* File Content Editor / HTML Preview */}
            <div className="term-main" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong className="font-mono" style={{ fontSize: '.9rem', color: 'var(--accent-gold)' }}>
                    {currentFileName}
                  </strong>
                  <span style={{ fontSize: '.74rem', color: 'var(--text-tertiary)' }}>
                    {(hwFiles[currentFileName] || '').split('\n').length} lines
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {currentFileName === 'index.html' && (
                    <button
                      type="button"
                      className={`repo-btn small ${previewHtmlMode ? 'on' : ''}`}
                      onClick={() => setPreviewHtmlMode((v) => !v)}
                    >
                      <Eye size={13} /> {previewHtmlMode ? 'Edit HTML' : 'Render PCB Preview'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="repo-btn small danger"
                    onClick={() => handleDeleteFile(currentFileName)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>

              {previewHtmlMode && currentFileName === 'index.html' ? (
                <iframe
                  title="PCB Fabrication Viewer"
                  sandbox="allow-scripts"
                  srcDoc={hwFiles['index.html'] || ''}
                  style={{
                    width: '100%',
                    height: 460,
                    border: '1px solid var(--panel-border)',
                    borderRadius: 14,
                    background: '#100f11',
                  }}
                />
              ) : (
                <textarea
                  className="k-input font-mono"
                  rows={18}
                  value={hwFiles[currentFileName] || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHwFiles((prev) => ({ ...prev, [currentFileName]: val }));
                  }}
                  style={{ fontSize: '.78rem', lineHeight: 1.55 }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CIRCUIT SANDBOX */}
      {tab === 'circuit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {(Object.keys(HW_PARTS) as CircuitPartType[]).map((t) => (
              <button key={t} type="button" className="repo-btn small" onClick={() => addPart(t)}>
                + {HW_PARTS[t].name}
              </button>
            ))}
            <button
              type="button"
              className="repo-btn small on"
              onClick={handleConvertCircuitToPcb}
              style={{ marginLeft: 'auto' }}
            >
              <Layers size={13} /> Convert to PCB
            </button>
            <select
              className="k-input"
              value=""
              onChange={(e) => {
                if (!e.target.value) return;
                setCircuit(buildPresetState(e.target.value));
                setSelectedId(null);
                setWireStartPin(null);
              }}
              style={{ width: 200, padding: '5px 10px', fontSize: '.78rem' }}
            >
              <option value="">Load Preset Circuit...</option>
              {Object.entries(HW_PRESETS).map(([k, pr]) => (
                <option key={k} value={k}>
                  {pr.name}
                </option>
              ))}
            </select>
          </div>

          <div className="hw-grid">
            <div style={{ background: '#0c0c10', border: '1px solid var(--panel-border)', borderRadius: 16, overflow: 'hidden', position: 'relative' }}>
              <svg
                ref={svgRef}
                viewBox="0 0 680 420"
                style={{ width: '100%', height: 420, display: 'block', userSelect: 'none' }}
                onClick={() => {
                  setSelectedId(null);
                  setWireStartPin(null);
                }}
                onMouseMove={(e) => {
                  if (!dragging || !svgRef.current) return;
                  const r = svgRef.current.getBoundingClientRect();
                  const sx = ((e.clientX - r.left) / r.width) * 680;
                  const sy = ((e.clientY - r.top) / r.height) * 420;
                  const nx = Math.round((sx - dragging.ox) / 18) * 18;
                  const ny = Math.round((sy - dragging.oy) / 18) * 18;
                  setCircuit((prev) => ({
                    ...prev,
                    parts: prev.parts.map((p) => (p.id === dragging.id ? { ...p, x: nx, y: ny } : p)),
                  }));
                }}
                onMouseUp={() => setDragging(null)}
              >
                <defs>
                  <pattern id="hwGrid" width="18" height="18" patternUnits="userSpaceOnUse">
                    <path d="M 18 0 L 0 0 0 18" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="680" height="420" fill="url(#hwGrid)" />

                {circuit.wires.map(([a, b], idx) => {
                  const pa = getPinXY(a);
                  const pb = getPinXY(b);
                  return (
                    <line
                      key={idx}
                      x1={pa.x}
                      y1={pa.y}
                      x2={pb.x}
                      y2={pb.y}
                      stroke="#F3C623"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setCircuit((prev) => ({ ...prev, wires: prev.wires.filter((_, wi) => wi !== idx) }));
                      }}
                    />
                  );
                })}

                {circuit.parts.map((p) => {
                  const ps = sim.parts[p.id];
                  const ledHex = p.type === 'led' ? LED_HEX[p.color || 'red'] || '#ff4d4d' : '#F3C623';
                  const glowing =
                    ps &&
                    ((p.type === 'led' && ps.i > 0.0005 && ps.i <= 0.03) ||
                      (p.type === 'bulb' && Math.abs(ps.i) > 0.01));
                  const blown = ps && p.type === 'led' && ps.i > 0.03;
                  const pa = pinCoords(p, 'a');
                  const pb = pinCoords(p, 'b');

                  return (
                    <g key={p.id}>
                      <g
                        transform={`translate(${p.x}, ${p.y}) rotate(${p.rot || 0})`}
                        style={{ cursor: 'grab' }}
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          if (!svgRef.current) return;
                          const r = svgRef.current.getBoundingClientRect();
                          const sx = ((e.clientX - r.left) / r.width) * 680;
                          const sy = ((e.clientY - r.top) / r.height) * 420;
                          setSelectedId(p.id);
                          setDragging({ id: p.id, ox: sx - p.x, oy: sy - p.y });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (p.type === 'switch') {
                            setCircuit((prev) => ({
                              ...prev,
                              parts: prev.parts.map((x) => (x.id === p.id ? { ...x, closed: !x.closed } : x)),
                            }));
                          }
                        }}
                      >
                        <rect
                          x="-28"
                          y="-16"
                          width="56"
                          height="32"
                          rx="8"
                          fill={glowing ? ledHex : '#18181f'}
                          fillOpacity={glowing ? 0.35 : 1}
                          stroke={selectedId === p.id ? '#F3C623' : blown ? '#D96C5B' : '#5B8FB9'}
                          strokeWidth="2"
                        />
                        <text x="0" y="4" textAnchor="middle" fill="#F0F0F0" fontSize="10" fontFamily="JetBrains Mono, monospace">
                          {p.type === 'switch' ? (p.closed ? 'SW:ON' : 'SW:OFF') : p.label.slice(0, 8)}
                        </text>
                        {blown && (
                          <text x="0" y="-20" textAnchor="middle" fill="#D96C5B" fontSize="11" fontWeight="bold">
                            BURNOUT
                          </text>
                        )}
                      </g>

                      <circle
                        cx={pa.x}
                        cy={pa.y}
                        r={5}
                        fill={wireStartPin === `${p.id}:a` ? '#F3C623' : '#6C9A8B'}
                        style={{ cursor: 'crosshair' }}
                        onClick={(e) => handlePinClick(`${p.id}:a`, e)}
                      />
                      <circle
                        cx={pb.x}
                        cy={pb.y}
                        r={5}
                        fill={wireStartPin === `${p.id}:b` ? '#F3C623' : '#D96C5B'}
                        style={{ cursor: 'crosshair' }}
                        onClick={(e) => handlePinClick(`${p.id}:b`, e)}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong>{selectedPart ? `${HW_PARTS[selectedPart.type].name} (${selectedPart.label})` : 'Inspector'}</strong>
                  {selectedPart && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="repo-btn small"
                        onClick={() =>
                          setCircuit((prev) => ({
                            ...prev,
                            parts: prev.parts.map((x) =>
                              x.id === selectedPart.id ? { ...x, rot: ((x.rot || 0) + 90) % 360 } : x
                            ),
                          }))
                        }
                      >
                        <RotateCw size={12} />
                      </button>
                      <button
                        type="button"
                        className="repo-btn small danger"
                        onClick={() => {
                          setCircuit((prev) => ({
                            parts: prev.parts.filter((x) => x.id !== selectedPart.id),
                            wires: prev.wires.filter(([a, b]) => !a.startsWith(selectedPart.id + ':') && !b.startsWith(selectedPart.id + ':')),
                          }));
                          setSelectedId(null);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>

                {selectedPart ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '.82rem' }}>
                    {selectedPart.type === 'battery' && (
                      <label>
                        Voltage (V)
                        <input
                          type="number"
                          className="k-input"
                          value={selectedPart.V ?? 9}
                          onChange={(e) =>
                            setCircuit((prev) => ({
                              ...prev,
                              parts: prev.parts.map((x) =>
                                x.id === selectedPart.id ? { ...x, V: Number(e.target.value) } : x
                              ),
                            }))
                          }
                        />
                      </label>
                    )}
                    {selectedPart.type === 'resistor' && (
                      <label>
                        Resistance (Ω)
                        <input
                          type="number"
                          className="k-input"
                          value={selectedPart.R ?? 330}
                          onChange={(e) =>
                            setCircuit((prev) => ({
                              ...prev,
                              parts: prev.parts.map((x) =>
                                x.id === selectedPart.id ? { ...x, R: Math.max(1, Number(e.target.value)) } : x
                              ),
                            }))
                          }
                        />
                      </label>
                    )}
                    {selectedPart.type === 'switch' && (
                      <button
                        type="button"
                        className="nav-cta"
                        onClick={() =>
                          setCircuit((prev) => ({
                            ...prev,
                            parts: prev.parts.map((x) =>
                              x.id === selectedPart.id ? { ...x, closed: !x.closed } : x
                            ),
                          }))
                        }
                      >
                        Toggle Switch ({selectedPart.closed ? 'Closed' : 'Open'})
                      </button>
                    )}
                  </div>
                ) : (
                  <p style={{ fontSize: '.78rem', color: 'var(--text-tertiary)', margin: 0 }}>
                    Click two pins to connect a wire. Click a wire to delete it. Double-click a switch to toggle.
                  </p>
                )}
              </div>

              <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 14 }}>
                <strong style={{ display: 'block', marginBottom: 8, fontSize: '.86rem' }}>MNA DC Simulation</strong>
                {circuit.parts.map((p) => {
                  const ps = sim.parts[p.id];
                  return (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.76rem', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <span>{p.label} ({HW_PARTS[p.type].name})</span>
                      <span className="font-mono" style={{ color: 'var(--accent-gold)' }}>
                        {ps ? `${(ps.va - ps.vb).toFixed(2)}V · ${hwFmtI(ps.i)}` : '0V'}
                      </span>
                    </div>
                  );
                })}
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {sim.faults.map((f, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: '.76rem',
                        padding: 8,
                        borderRadius: 10,
                        background: f.sev === 'fault' ? 'rgba(217,108,91,0.14)' : f.sev === 'warn' ? 'rgba(243,198,35,0.12)' : 'rgba(108,154,139,0.12)',
                        color: f.sev === 'fault' ? 'var(--accent-coral)' : f.sev === 'warn' ? 'var(--accent-gold)' : '#7be0b1',
                      }}
                    >
                      <strong>{f.title}</strong>
                      {f.fix && <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{f.fix}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SERIAL PLOTTER */}
      {tab === 'serial' && (
        <div className="hw-cols">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select className="k-input" value={baud} onChange={(e) => setBaud(Number(e.target.value))} style={{ width: 130 }}>
                {[9600, 38400, 57600, 115200].map((b) => (
                  <option key={b} value={b}>{b} baud</option>
                ))}
              </select>
              <button type="button" className="nav-cta" onClick={connectSerial}>
                <Cpu size={14} /> {serialConnected ? 'Connected' : 'Connect USB / Serial'}
              </button>
              <button
                type="button"
                className="repo-btn"
                onClick={() =>
                  setSerialLog((prev) => `${prev}\n${new Date().toLocaleTimeString()} val=${(20 + Math.random() * 15).toFixed(2)}`)
                }
              >
                <Activity size={14} /> Inject Sample Packet
              </button>
            </div>
            <textarea
              className="k-input font-mono"
              rows={11}
              value={serialLog}
              onChange={(e) => setSerialLog(e.target.value)}
              style={{ fontSize: '.78rem' }}
            />
          </div>

          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 16, padding: 16 }}>
            <h3 style={{ margin: '0 0 10px' }}>Live Numeric Channel Plotter</h3>
            <canvas ref={plotterRef} width={420} height={240} style={{ width: '100%', borderRadius: 12, border: '1px solid var(--panel-border)' }} />
          </div>
        </div>
      )}

      {/* TAB 5: FAULT FINDER */}
      {tab === 'faults' && (
        <div className="hw-cols">
          <div>
            <h3 style={{ margin: '0 0 8px' }}>Paste Device / Serial Crash Log</h3>
            <textarea
              className="k-input font-mono"
              rows={12}
              value={faultLogInput}
              onChange={(e) => setFaultLogInput(e.target.value)}
              style={{ fontSize: '.8rem' }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: '0 0 4px' }}>Detected Hardware Faults ({faultAnalysis.length})</h3>
            {faultAnalysis.map((f, idx) => (
              <div
                key={idx}
                style={{
                  background: 'var(--panel-bg)',
                  border: `1px solid ${f.sev === 'fault' ? 'var(--accent-coral)' : f.sev === 'warn' ? 'var(--accent-gold)' : 'var(--accent-green)'}`,
                  borderRadius: 14,
                  padding: 14,
                }}
              >
                <strong style={{ color: f.sev === 'fault' ? 'var(--accent-coral)' : f.sev === 'warn' ? 'var(--accent-gold)' : '#7be0b1' }}>
                  {f.title}
                </strong>
                {f.ev && (
                  <div className="font-mono" style={{ fontSize: '.74rem', color: 'var(--text-tertiary)', marginTop: 4 }}>
                    {f.ev}
                  </div>
                )}
                {f.fix && <div style={{ fontSize: '.82rem', color: 'var(--text-secondary)', marginTop: 6 }}>{f.fix}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
