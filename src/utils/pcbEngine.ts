import type {
  CircuitState,
  PcbBoard,
  PcbComponent,
  PcbDrcIssue,
  PcbFootprintType,
  PcbPad,
  PcbTrace,
} from '../types/knight';
import { esc, uid } from './crypto';

export interface FootprintMeta {
  label: string;
  defaultPrefix: string;
  defaultValue: string;
  kicadPkg: string;
  bodyW: number;
  bodyH: number;
  pads: Omit<PcbPad, 'id'>[];
}

export const PCB_FOOTPRINTS: Record<PcbFootprintType, FootprintMeta> = {
  mcu_esp32: {
    label: 'ESP32-WROOM MCU',
    defaultPrefix: 'U',
    defaultValue: 'ESP32-WROOM-32',
    kicadPkg: 'RF_Module:ESP32-WROOM-32',
    bodyW: 18,
    bodyH: 25,
    pads: [
      { num: '1', rx: -8.5, ry: -9, w: 1.6, h: 1.1, net: 'GND', shape: 'rect' },
      { num: '2', rx: -8.5, ry: -6.5, w: 1.6, h: 1.1, net: '3V3', shape: 'rect' },
      { num: '3', rx: -8.5, ry: -4, w: 1.6, h: 1.1, net: 'EN', shape: 'rect' },
      { num: '4', rx: -8.5, ry: -1.5, w: 1.6, h: 1.1, net: 'GPIO4', shape: 'rect' },
      { num: '5', rx: -8.5, ry: 1.5, w: 1.6, h: 1.1, net: 'SDA', shape: 'rect' },
      { num: '6', rx: -8.5, ry: 4, w: 1.6, h: 1.1, net: 'SCL', shape: 'rect' },
      { num: '7', rx: 8.5, ry: -9, w: 1.6, h: 1.1, net: 'GND', shape: 'rect' },
      { num: '8', rx: 8.5, ry: -6.5, w: 1.6, h: 1.1, net: 'TXD', shape: 'rect' },
      { num: '9', rx: 8.5, ry: -4, w: 1.6, h: 1.1, net: 'RXD', shape: 'rect' },
      { num: '10', rx: 8.5, ry: -1.5, w: 1.6, h: 1.1, net: 'LED_SIG', shape: 'rect' },
      { num: '11', rx: 8.5, ry: 1.5, w: 1.6, h: 1.1, net: 'GPIO18', shape: 'rect' },
      { num: '12', rx: 8.5, ry: 4, w: 1.6, h: 1.1, net: 'GPIO19', shape: 'rect' },
    ],
  },
  usb_c: {
    label: 'USB-C Receptacle',
    defaultPrefix: 'J',
    defaultValue: 'USB_C_Receptacle_16P',
    kicadPkg: 'Connector_USB:USB_C_Receptacle_GCT_USB4105',
    bodyW: 9,
    bodyH: 7.5,
    pads: [
      { num: 'GND', rx: -3.2, ry: -2.8, w: 1.2, h: 1.4, drill: 0.6, net: 'GND', shape: 'circle' },
      { num: 'VBUS', rx: -1.2, ry: -2.8, w: 1.0, h: 1.4, net: 'VBUS', shape: 'rect' },
      { num: 'DP', rx: 0, ry: -2.8, w: 0.7, h: 1.4, net: 'USB_DP', shape: 'rect' },
      { num: 'DN', rx: 1.2, ry: -2.8, w: 0.7, h: 1.4, net: 'USB_DN', shape: 'rect' },
      { num: 'GND2', rx: 3.2, ry: -2.8, w: 1.2, h: 1.4, drill: 0.6, net: 'GND', shape: 'circle' },
    ],
  },
  ldo_sot223: {
    label: 'AMS1117 3.3V LDO',
    defaultPrefix: 'U',
    defaultValue: 'AMS1117-3.3',
    kicadPkg: 'Package_TO_SOT_SMD:SOT-223-3_TabPin2',
    bodyW: 6.7,
    bodyH: 5.5,
    pads: [
      { num: '1', rx: -2.3, ry: 2.6, w: 1.2, h: 1.6, net: 'GND', shape: 'rect' },
      { num: '2', rx: 0, ry: -2.6, w: 3.2, h: 1.8, net: '3V3', shape: 'rect' },
      { num: '3', rx: 2.3, ry: 2.6, w: 1.2, h: 1.6, net: 'VBUS', shape: 'rect' },
    ],
  },
  resistor_0805: {
    label: '0805 Resistor',
    defaultPrefix: 'R',
    defaultValue: '330R',
    kicadPkg: 'Resistor_SMD:R_0805_2012Metric',
    bodyW: 3.2,
    bodyH: 1.6,
    pads: [
      { num: '1', rx: -1.1, ry: 0, w: 1.1, h: 1.3, net: 'SIG1', shape: 'rect' },
      { num: '2', rx: 1.1, ry: 0, w: 1.1, h: 1.3, net: 'SIG2', shape: 'rect' },
    ],
  },
  cap_0805: {
    label: '0805 Capacitor',
    defaultPrefix: 'C',
    defaultValue: '10uF',
    kicadPkg: 'Capacitor_SMD:C_0805_2012Metric',
    bodyW: 3.2,
    bodyH: 1.6,
    pads: [
      { num: '1', rx: -1.1, ry: 0, w: 1.1, h: 1.3, net: '3V3', shape: 'rect' },
      { num: '2', rx: 1.1, ry: 0, w: 1.1, h: 1.3, net: 'GND', shape: 'rect' },
    ],
  },
  led_0805: {
    label: '0805 Status LED',
    defaultPrefix: 'D',
    defaultValue: 'LED_Amber',
    kicadPkg: 'LED_SMD:LED_0805_2012Metric',
    bodyW: 3.2,
    bodyH: 1.6,
    pads: [
      { num: 'A', rx: -1.1, ry: 0, w: 1.1, h: 1.3, net: 'LED_A', shape: 'rect' },
      { num: 'K', rx: 1.1, ry: 0, w: 1.1, h: 1.3, net: 'GND', shape: 'rect' },
    ],
  },
  header_4: {
    label: '4-Pin I2C/UART Header',
    defaultPrefix: 'J',
    defaultValue: 'Conn_01x04_2.54mm',
    kicadPkg: 'Connector_PinHeader_2.54mm:PinHeader_1x04_P2.54mm_Vertical',
    bodyW: 11,
    bodyH: 3.0,
    pads: [
      { num: '1', rx: -3.81, ry: 0, w: 1.7, h: 1.7, drill: 1.0, net: '3V3', shape: 'circle' },
      { num: '2', rx: -1.27, ry: 0, w: 1.7, h: 1.7, drill: 1.0, net: 'GND', shape: 'circle' },
      { num: '3', rx: 1.27, ry: 0, w: 1.7, h: 1.7, drill: 1.0, net: 'SCL', shape: 'circle' },
      { num: '4', rx: 3.81, ry: 0, w: 1.7, h: 1.7, drill: 1.0, net: 'SDA', shape: 'circle' },
    ],
  },
  button_tact: {
    label: 'Tactile Reset Switch',
    defaultPrefix: 'SW',
    defaultValue: 'SW_Push_6mm',
    kicadPkg: 'Button_Switch_SMD:SW_SPST_TL3342',
    bodyW: 6.2,
    bodyH: 6.2,
    pads: [
      { num: '1', rx: -3.0, ry: -2.0, w: 1.4, h: 1.2, net: 'EN', shape: 'rect' },
      { num: '2', rx: 3.0, ry: -2.0, w: 1.4, h: 1.2, net: 'GND', shape: 'rect' },
      { num: '3', rx: -3.0, ry: 2.0, w: 1.4, h: 1.2, net: 'EN', shape: 'rect' },
      { num: '4', rx: 3.0, ry: 2.0, w: 1.4, h: 1.2, net: 'GND', shape: 'rect' },
    ],
  },
  ic_555: {
    label: 'NE555 Timer SOIC-8',
    defaultPrefix: 'U',
    defaultValue: 'NE555D',
    kicadPkg: 'Package_SO:SOIC-8_3.9x4.9mm_P1.27mm',
    bodyW: 6.0,
    bodyH: 5.5,
    pads: [
      { num: '1', rx: -2.7, ry: -1.9, w: 1.4, h: 0.7, net: 'GND', shape: 'rect' },
      { num: '2', rx: -2.7, ry: -0.63, w: 1.4, h: 0.7, net: 'TRIG', shape: 'rect' },
      { num: '3', rx: -2.7, ry: 0.63, w: 1.4, h: 0.7, net: 'OUT', shape: 'rect' },
      { num: '4', rx: -2.7, ry: 1.9, w: 1.4, h: 0.7, net: 'VCC', shape: 'rect' },
      { num: '5', rx: 2.7, ry: 1.9, w: 1.4, h: 0.7, net: 'CTRL', shape: 'rect' },
      { num: '6', rx: 2.7, ry: 0.63, w: 1.4, h: 0.7, net: 'TRIG', shape: 'rect' },
      { num: '7', rx: 2.7, ry: -0.63, w: 1.4, h: 0.7, net: 'DISCH', shape: 'rect' },
      { num: '8', rx: 2.7, ry: -1.9, w: 1.4, h: 0.7, net: 'VCC', shape: 'rect' },
    ],
  },
  mount_hole: {
    label: 'M3 Mounting Hole',
    defaultPrefix: 'H',
    defaultValue: 'MountingHole_3.2mm',
    kicadPkg: 'MountingHole:MountingHole_3.2mm_M3',
    bodyW: 5.5,
    bodyH: 5.5,
    pads: [{ num: '1', rx: 0, ry: 0, w: 5.2, h: 5.2, drill: 3.2, net: 'GND', shape: 'circle' }],
  },
};

export function createPcbComponent(
  footprint: PcbFootprintType,
  ref: string,
  x: number,
  y: number,
  opts?: { value?: string; rot?: number; netOverrides?: Record<string, string> }
): PcbComponent {
  const meta = PCB_FOOTPRINTS[footprint];
  return {
    id: uid('cmp'),
    ref,
    value: opts?.value || meta.defaultValue,
    footprint,
    x,
    y,
    rot: opts?.rot || 0,
    layer: 'F.Cu',
    pads: meta.pads.map((p) => ({
      ...p,
      id: `${ref}_${p.num}`,
      net: opts?.netOverrides?.[p.num] || p.net,
    })),
  };
}

export function padWorldXY(comp: PcbComponent, pad: PcbPad): [number, number] {
  const rad = ((comp.rot || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    Math.round((comp.x + pad.rx * cos - pad.ry * sin) * 100) / 100,
    Math.round((comp.y + pad.rx * sin + pad.ry * cos) * 100) / 100,
  ];
}

export function defaultStarterBoard(): PcbBoard {
  const j1 = createPcbComponent('usb_c', 'J1', 10, 25, { rot: 90 });
  const u2 = createPcbComponent('ldo_sot223', 'U2', 24, 15);
  const c1 = createPcbComponent('cap_0805', 'C1', 24, 27, { value: '10uF' });
  const u1 = createPcbComponent('mcu_esp32', 'U1', 50, 25);
  const r1 = createPcbComponent('resistor_0805', 'R1', 67, 17, {
    value: '330R',
    netOverrides: { '1': 'LED_SIG', '2': 'LED_A' },
  });
  const d1 = createPcbComponent('led_0805', 'D1', 74, 17, { value: 'LED_Gold' });
  const j2 = createPcbComponent('header_4', 'J2', 50, 44, { value: 'I2C_OLED' });
  const sw1 = createPcbComponent('button_tact', 'SW1', 35, 39, { value: 'RESET' });
  const h1 = createPcbComponent('mount_hole', 'H1', 5, 5);
  const h2 = createPcbComponent('mount_hole', 'H2', 75, 5);
  const h3 = createPcbComponent('mount_hole', 'H3', 5, 45);
  const h4 = createPcbComponent('mount_hole', 'H4', 75, 45);

  const components = [j1, u2, c1, u1, r1, d1, j2, sw1, h1, h2, h3, h4];
  const traces: PcbTrace[] = [
    { id: uid('tr'), net: 'VBUS', layer: 'F.Cu', width: 0.5, points: [padWorldXY(j1, j1.pads[1]), [18, 23.8], [26.3, 17.6]] },
    { id: uid('tr'), net: '3V3', layer: 'F.Cu', width: 0.4, points: [padWorldXY(u2, u2.pads[1]), [24, 27], [38, 27], [41.5, 18.5]] },
    { id: uid('tr'), net: 'LED_SIG', layer: 'F.Cu', width: 0.25, points: [padWorldXY(u1, u1.pads[9]), [63, 23.5], padWorldXY(r1, r1.pads[0])] },
    { id: uid('tr'), net: 'LED_A', layer: 'F.Cu', width: 0.25, points: [padWorldXY(r1, r1.pads[1]), padWorldXY(d1, d1.pads[0])] },
    { id: uid('tr'), net: 'SDA', layer: 'B.Cu', width: 0.25, points: [padWorldXY(u1, u1.pads[4]), [41.5, 36], [53.81, 44]] },
    { id: uid('tr'), net: 'SCL', layer: 'B.Cu', width: 0.25, points: [padWorldXY(u1, u1.pads[5]), [43, 38], [51.27, 44]] },
    { id: uid('tr'), net: 'GND', layer: 'B.Cu', width: 0.5, points: [padWorldXY(j1, j1.pads[0]), [24, 27], padWorldXY(c1, c1.pads[1]), [41.5, 16]] },
  ];

  return {
    name: 'Knight-ESP32-Core',
    description: '2-layer ESP32-WROOM carrier PCB with USB-C power, AMS1117 3.3V LDO, reset button, I2C header & status LED.',
    widthMm: 80,
    heightMm: 50,
    components,
    traces,
  };
}

export function pcbFromCircuit(circuit: CircuitState): PcbBoard {
  const components: PcbComponent[] = [];
  const traces: PcbTrace[] = [];
  const map: Record<string, PcbComponent> = {};

  circuit.parts.forEach((p, idx) => {
    const fp: PcbFootprintType =
      p.type === 'battery'
        ? 'header_4'
        : p.type === 'led'
          ? 'led_0805'
          : p.type === 'switch'
            ? 'button_tact'
            : 'resistor_0805';
    const x = 14 + (idx % 4) * 18;
    const y = 16 + Math.floor(idx / 4) * 18;
    const c = createPcbComponent(fp, p.label || `P${idx + 1}`, x, y, {
      value: p.V ? `${p.V}V` : p.R ? `${p.R}R` : p.color || p.type,
      rot: p.rot || 0,
    });
    components.push(c);
    map[p.id] = c;
  });

  circuit.wires.forEach(([pinA, pinB], idx) => {
    const [idA, sA] = pinA.split(':');
    const [idB, sB] = pinB.split(':');
    const cA = map[idA];
    const cB = map[idB];
    if (!cA || !cB) return;
    const pA = cA.pads[sA === 'b' ? Math.min(1, cA.pads.length - 1) : 0];
    const pB = cB.pads[sB === 'b' ? Math.min(1, cB.pads.length - 1) : 0];
    const net = `NET_${idx + 1}`;
    pA.net = net;
    pB.net = net;
    traces.push({
      id: uid('tr'),
      net,
      layer: idx % 2 === 0 ? 'F.Cu' : 'B.Cu',
      width: 0.4,
      points: [padWorldXY(cA, pA), padWorldXY(cB, pB)],
    });
  });

  return {
    name: 'Circuit-to-PCB-Rev1',
    description: 'Auto-converted 2-layer PCB layout generated directly from the Circuit Sandbox netlist.',
    widthMm: 80,
    heightMm: 50,
    components,
    traces,
  };
}

export function pcbRunDrc(board: PcbBoard): PcbDrcIssue[] {
  const issues: PcbDrcIssue[] = [];
  if (board.components.length === 0) {
    issues.push({ sev: 'warn', title: 'Empty Board', detail: 'Add components or ask Knight AI to generate a PCB.' });
    return issues;
  }

  board.components.forEach((c) => {
    if (c.x < 2 || c.y < 2 || c.x > board.widthMm - 2 || c.y > board.heightMm - 2) {
      issues.push({
        sev: 'error',
        title: `${c.ref} outside Edge.Cuts`,
        detail: `${c.ref} at (${c.x}mm, ${c.y}mm) exceeds board outline ${board.widthMm}x${board.heightMm}mm.`,
      });
    }
  });

  board.traces.forEach((t) => {
    if (t.width < 0.15) {
      issues.push({
        sev: 'error',
        title: `Trace ${t.net} below 0.15mm min`,
        detail: `Trace width ${t.width}mm violates standard 6mil (0.15mm) fab minimum.`,
      });
    }
  });

  // Check overlapping components
  for (let i = 0; i < board.components.length; i++) {
    for (let j = i + 1; j < board.components.length; j++) {
      const a = board.components[i];
      const b = board.components[j];
      if (a.layer === b.layer && Math.hypot(a.x - b.x, a.y - b.y) < 3.5) {
        issues.push({
          sev: 'warn',
          title: `Tight clearance: ${a.ref} / ${b.ref}`,
          detail: `Centers are ${Math.hypot(a.x - b.x, a.y - b.y).toFixed(1)}mm apart on ${a.layer}.`,
        });
      }
    }
  }

  // Check power + ground nets
  const nets = new Set<string>();
  board.components.forEach((c) => c.pads.forEach((p) => { if (p.net) nets.add(p.net); }));
  if (!nets.has('GND')) {
    issues.push({ sev: 'warn', title: 'No GND reference net', detail: 'Assign at least one pad to GND for return current.' });
  }

  // Unrouted net count check
  const netPadCount: Record<string, number> = {};
  board.components.forEach((c) =>
    c.pads.forEach((p) => {
      if (p.net) netPadCount[p.net] = (netPadCount[p.net] || 0) + 1;
    })
  );
  const routedNets = new Set(board.traces.map((t) => t.net));
  Object.entries(netPadCount).forEach(([net, count]) => {
    if (count > 1 && !routedNets.has(net)) {
      issues.push({
        sev: 'warn',
        title: `Unrouted net: ${net}`,
        detail: `${count} pads share net ${net} with no copper trace yet.`,
      });
    }
  });

  if (issues.length === 0) {
    issues.push({
      sev: 'ok',
      title: 'DRC Passed (0 errors)',
      detail: `${board.components.length} footprints, ${board.traces.length} traces within ${board.widthMm}x${board.heightMm}mm fab rules.`,
    });
  }
  return issues;
}

export function pcbRenderSvg(board: PcbBoard): string {
  const w = board.widthMm;
  const h = board.heightMm;
  const topTraces = board.traces
    .filter((t) => t.layer === 'F.Cu')
    .map(
      (t) =>
        `<polyline fill="none" stroke="#D96C5B" stroke-width="${t.width}" stroke-linecap="round" stroke-linejoin="round" points="${t.points.map((p) => p.join(',')).join(' ')}" />`
    )
    .join('');
  const botTraces = board.traces
    .filter((t) => t.layer === 'B.Cu')
    .map(
      (t) =>
        `<polyline fill="none" stroke="#5B8FB9" stroke-width="${t.width}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.85" points="${t.points.map((p) => p.join(',')).join(' ')}" />`
    )
    .join('');

  const partsSvg = board.components
    .map((c) => {
      const meta = PCB_FOOTPRINTS[c.footprint] || PCB_FOOTPRINTS.resistor_0805;
      const pads = c.pads
        .map((p) => {
          const pw = p.w || 1.2;
          const ph = p.h || 1.2;
          const padEl =
            p.shape === 'circle'
              ? `<circle cx="${p.rx}" cy="${p.ry}" r="${pw / 2}" fill="#F3C623" />`
              : `<rect x="${p.rx - pw / 2}" y="${p.ry - ph / 2}" width="${pw}" height="${ph}" rx="0.2" fill="#F3C623" />`;
          const drillEl = p.drill
            ? `<circle cx="${p.rx}" cy="${p.ry}" r="${p.drill / 2}" fill="#0c0c10" />`
            : '';
          return padEl + drillEl;
        })
        .join('');
      return `<g transform="translate(${c.x},${c.y}) rotate(${c.rot || 0})">
        <rect x="${-meta.bodyW / 2}" y="${-meta.bodyH / 2}" width="${meta.bodyW}" height="${meta.bodyH}" rx="0.6" fill="rgba(255,255,255,0.06)" stroke="#e8e6e3" stroke-width="0.25" />
        ${pads}
        <text x="0" y="${-meta.bodyH / 2 - 0.8}" text-anchor="middle" fill="#f0f0f0" font-size="2.2" font-family="monospace">${esc(c.ref)}</text>
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${w + 8} ${h + 8}" style="background:#100f11;width:100%;max-height:420px;border-radius:14px;border:1px solid rgba(255,255,255,0.12)">
    <rect x="0" y="0" width="${w}" height="${h}" rx="2" fill="#0d2b1d" stroke="#F3C623" stroke-width="0.45" />
    ${botTraces}
    ${topTraces}
    ${partsSvg}
  </svg>`;
}

export function pcbGenerateFiles(board: PcbBoard, firmwareOverride?: string): Record<string, string> {
  const netsMap = new Map<string, number>([['', 0]]);
  board.components.forEach((c) =>
    c.pads.forEach((p) => {
      if (p.net && !netsMap.has(p.net)) netsMap.set(p.net, netsMap.size);
    })
  );
  board.traces.forEach((t) => {
    if (t.net && !netsMap.has(t.net)) netsMap.set(t.net, netsMap.size);
  });

  const kicadNets = Array.from(netsMap.entries())
    .map(([name, id]) => `  (net ${id} "${name}")`)
    .join('\n');

  const kicadFootprints = board.components
    .map((c) => {
      const meta = PCB_FOOTPRINTS[c.footprint] || PCB_FOOTPRINTS.resistor_0805;
      const pads = c.pads
        .map((p) => {
          const netId = netsMap.get(p.net) || 0;
          const type = p.drill ? 'thru_hole' : 'smd';
          const shape = p.shape === 'circle' ? 'circle' : 'roundrect';
          const drillLine = p.drill ? ` (drill ${p.drill})` : '';
          return `    (pad "${p.num}" ${type} ${shape} (at ${p.rx} ${p.ry}) (size ${p.w || 1.2} ${p.h || 1.2})${drillLine} (layers "${c.layer}" "F.Mask") (net ${netId} "${p.net}"))`;
        })
        .join('\n');
      return `  (footprint "${meta.kicadPkg}" (layer "${c.layer}")
    (at ${c.x} ${c.y} ${c.rot || 0})
    (property "Reference" "${c.ref}" (at 0 -2 0) (layer "F.SilkS"))
    (property "Value" "${c.value}" (at 0 2 0) (layer "F.Fab"))
${pads}
  )`;
    })
    .join('\n');

  const kicadSegments = board.traces
    .flatMap((t) => {
      const netId = netsMap.get(t.net) || 0;
      const segs: string[] = [];
      for (let i = 0; i < t.points.length - 1; i++) {
        const [x1, y1] = t.points[i];
        const [x2, y2] = t.points[i + 1];
        segs.push(`  (segment (start ${x1} ${y1}) (end ${x2} ${y2}) (width ${t.width}) (layer "${t.layer}") (net ${netId}))`);
      }
      return segs;
    })
    .join('\n');

  const kicadPcb = `(kicad_pcb (version 20231120) (generator "knight_pcb_studio")
  (general (thickness 1.6))
  (layers
    (0 "F.Cu" signal)
    (31 "B.Cu" signal)
    (37 "F.SilkS" user)
    (44 "Edge.Cuts" user)
  )
${kicadNets}
  (gr_rect (start 0 0) (end ${board.widthMm} ${board.heightMm}) (stroke (width 0.15)) (layer "Edge.Cuts"))
${kicadFootprints}
${kicadSegments}
)`;

  const gerberForLayer = (layer: 'F.Cu' | 'B.Cu') => {
    const lines = [
      `G04 Knight Gerber ${layer} (${board.name})*`,
      '%FSLAX46Y46*%',
      '%MOMM*%',
      '%ADD10C,1.200000*%',
      '%ADD11C,0.400000*%',
      'G01*',
      'D10*',
    ];
    const fmt = (n: number) => Math.round(n * 1000000);
    board.components
      .filter((c) => c.layer === layer || c.pads.some((p) => !!p.drill))
      .forEach((c) => {
        c.pads.forEach((p) => {
          const [wx, wy] = padWorldXY(c, p);
          lines.push(`X${fmt(wx)}Y${fmt(wy)}D03*`);
        });
      });
    lines.push('D11*');
    board.traces
      .filter((t) => t.layer === layer)
      .forEach((t) => {
        t.points.forEach(([x, y], idx) => {
          lines.push(`X${fmt(x)}Y${fmt(y)}${idx === 0 ? 'D02' : 'D01'}*`);
        });
      });
    lines.push('M02*');
    return lines.join('\n');
  };

  const drillLines = ['M48', '; Knight Excellon Drill File', 'METRIC,TZ', 'T1C0.800', 'T2C3.200', '%'];
  board.components.forEach((c) => {
    c.pads.forEach((p) => {
      if (!p.drill) return;
      const [wx, wy] = padWorldXY(c, p);
      drillLines.push(p.drill >= 2.5 ? 'T2' : 'T1');
      drillLines.push(`X${wx.toFixed(3)}Y${wy.toFixed(3)}`);
    });
  });
  drillLines.push('M30');

  const bomRows = ['Reference,Value,Footprint,Layer,Qty'];
  board.components.forEach((c) => {
    const meta = PCB_FOOTPRINTS[c.footprint] || PCB_FOOTPRINTS.resistor_0805;
    bomRows.push(`"${c.ref}","${c.value}","${meta.kicadPkg}","${c.layer}",1`);
  });

  const cplRows = ['Designator,Val,Package,Mid X,Mid Y,Rotation,Layer'];
  board.components.forEach((c) => {
    cplRows.push(`"${c.ref}","${c.value}","${c.footprint}",${c.x.toFixed(2)}mm,${c.y.toFixed(2)}mm,${c.rot || 0},"${c.layer === 'F.Cu' ? 'Top' : 'Bottom'}"`);
  });

  const hasEsp = board.components.some((c) => c.footprint === 'mcu_esp32');
  const firmware =
    firmwareOverride ||
    (hasEsp
      ? `// ${board.name} — Firmware generated by Knight PCB Studio\n#include <Arduino.h>\n\nconst int PIN_LED = 2;\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(PIN_LED, OUTPUT);\n  Serial.println("${board.name} booted");\n}\n\nvoid loop() {\n  digitalWrite(PIN_LED, !digitalRead(PIN_LED));\n  delay(500);\n}\n`
      : `// ${board.name} — Hardware Interface Notes\n// Board Size: ${board.widthMm}mm x ${board.heightMm}mm\n// Components: ${board.components.map((c) => c.ref).join(', ')}\n`);

  const drc = pcbRunDrc(board);
  const svg = pcbRenderSvg(board);
  const previewHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(board.name)} — PCB Fabrication Preview</title>
  <style>
    body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #100f11; color: #f0f0f0; padding: 28px; }
    .wrap { max-width: 900px; margin: 0 auto; }
    h1 { color: #F3C623; margin: 0 0 6px; }
    .meta { color: #9ba1a6; font-size: .9rem; margin-bottom: 18px; }
    .legend { display: flex; gap: 16px; margin: 14px 0; font-size: .82rem; color: #9ba1a6; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: .84rem; }
    th, td { border-bottom: 1px solid rgba(255,255,255,0.08); padding: 8px 10px; text-align: left; }
    th { color: #F3C623; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>${esc(board.name)}</h1>
    <div class="meta">${esc(board.description)} · ${board.widthMm} × ${board.heightMm} mm · 2-Layer FR4</div>
    ${svg}
    <div class="legend">
      <span>● Gold: ENIG Pads</span>
      <span style="color:#D96C5B">━ Top Copper (F.Cu)</span>
      <span style="color:#5B8FB9">━ Bottom Copper (B.Cu)</span>
      <span>DRC: ${esc(drc[0]?.title || 'Checked')}</span>
    </div>
    <table>
      <thead><tr><th>Ref</th><th>Value</th><th>Footprint</th><th>Position (mm)</th></tr></thead>
      <tbody>
        ${board.components
          .map(
            (c) =>
              `<tr><td>${esc(c.ref)}</td><td>${esc(c.value)}</td><td>${esc(c.footprint)}</td><td>(${c.x}, ${c.y})</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>
</body>
</html>`;

  const readme = `# ${board.name}

${board.description}

## Board Specifications
- **Dimensions**: ${board.widthMm} mm × ${board.heightMm} mm
- **Layers**: 2-Layer FR4 (\`F.Cu\`, \`B.Cu\`, \`F.SilkS\`, \`Edge.Cuts\`)
- **Footprints**: ${board.components.length}
- **Routed Traces**: ${board.traces.length}
- **DRC Status**: ${drc.map((d) => d.title).join('; ')}

## Included Manufacturing Files
- \`board.kicad_pcb\` — KiCad PCB layout source
- \`top_copper.gtl\` / \`bottom_copper.gbl\` — RS-274X Gerber copper layers
- \`drill.drl\` — Excellon through-hole & mounting drill coordinates
- \`bom.csv\` / \`cpl.csv\` — Bill of Materials & Pick-and-Place centroid table
- \`firmware.cpp\` — Embedded starter sketch
- \`index.html\` — Interactive browser PCB fabrication viewer
`;

  return {
    'board.knight_pcb.json': JSON.stringify(board, null, 2),
    'board.kicad_pcb': kicadPcb,
    'top_copper.gtl': gerberForLayer('F.Cu'),
    'bottom_copper.gbl': gerberForLayer('B.Cu'),
    'drill.drl': drillLines.join('\n'),
    'bom.csv': bomRows.join('\n'),
    'cpl.csv': cplRows.join('\n'),
    'firmware.cpp': firmware,
    'index.html': previewHtml,
    'README.md': readme,
  };
}

export async function pcbFromAiPrompt(
  prompt: string,
  askKnightAi: (p: string, opts?: { systemHint?: string }) => Promise<string>
): Promise<{ board: PcbBoard; files: Record<string, string>; summary: string }> {
  const sys =
    'You are Knight PCB Architect. When given a hardware/PCB prompt, reply ONLY with a JSON object matching { "name": string, "description": string, "widthMm": number, "heightMm": number, "components": [{ "ref": string, "value": string, "footprint": "mcu_esp32"|"usb_c"|"resistor_0805"|"cap_0805"|"led_0805"|"ldo_sot223"|"header_4"|"button_tact"|"mount_hole"|"ic_555", "x": number, "y": number, "rot": number }], "traces": [{ "net": string, "layer": "F.Cu"|"B.Cu", "width": number, "points": [[number,number],[number,number]] }], "firmware": string }. No markdown fence unless JSON inside.';

  let parsedBoard: PcbBoard | null = null;
  let customFw: string | undefined;

  try {
    const raw = await askKnightAi(prompt, { systemHint: sys });
    const jsonMatch = /\{[\s\S]*\}/.exec(raw);
    if (jsonMatch) {
      const obj = JSON.parse(jsonMatch[0]) as {
        name?: string;
        description?: string;
        widthMm?: number;
        heightMm?: number;
        components?: { ref?: string; value?: string; footprint?: string; x?: number; y?: number; rot?: number }[];
        traces?: { net?: string; layer?: string; width?: number; points?: [number, number][] }[];
        firmware?: string;
      };
      if (Array.isArray(obj.components) && obj.components.length > 0) {
        const comps = obj.components.map((c, i) => {
          const fp = (c.footprint && c.footprint in PCB_FOOTPRINTS ? c.footprint : 'resistor_0805') as PcbFootprintType;
          return createPcbComponent(fp, c.ref || `U${i + 1}`, Number(c.x) || 20 + i * 10, Number(c.y) || 25, {
            value: c.value,
            rot: Number(c.rot) || 0,
          });
        });
        const trs: PcbTrace[] = (obj.traces || []).map((t) => ({
          id: uid('tr'),
          net: t.net || 'SIG',
          layer: t.layer === 'B.Cu' ? 'B.Cu' : 'F.Cu',
          width: Number(t.width) || 0.3,
          points: Array.isArray(t.points) && t.points.length >= 2 ? t.points : [[10, 10], [20, 10]],
        }));
        parsedBoard = {
          name: obj.name || 'Knight-AI-PCB',
          description: obj.description || prompt,
          widthMm: Number(obj.widthMm) || 80,
          heightMm: Number(obj.heightMm) || 50,
          components: comps,
          traces: trs,
        };
        customFw = obj.firmware;
      }
    }
  } catch {
    // Fall back to deterministic rule-based PCB synthesis below
  }

  if (!parsedBoard) {
    const low = prompt.toLowerCase();
    const cleanTitle =
      prompt
        .trim()
        .replace(/[^a-zA-Z0-9 ]/g, ' ')
        .trim()
        .split(/\s+/)
        .slice(0, 4)
        .join('-') || 'Knight-Custom-PCB';

    if (low.includes('555') || low.includes('timer') || low.includes('flasher') || low.includes('blink')) {
      const ic = createPcbComponent('ic_555', 'U1', 35, 22, { value: 'NE555D' });
      const j1 = createPcbComponent('header_4', 'J1', 12, 22, { value: 'PWR_5V_9V', netOverrides: { '1': 'VCC', '2': 'GND', '3': 'OUT', '4': 'GND' } });
      const r1 = createPcbComponent('resistor_0805', 'R1', 24, 13, { value: '10k', netOverrides: { '1': 'VCC', '2': 'DISCH' } });
      const r2 = createPcbComponent('resistor_0805', 'R2', 46, 13, { value: '10k', netOverrides: { '1': 'DISCH', '2': 'TRIG' } });
      const c1 = createPcbComponent('cap_0805', 'C1', 46, 30, { value: '10uF', netOverrides: { '1': 'TRIG', '2': 'GND' } });
      const r3 = createPcbComponent('resistor_0805', 'R3', 55, 22, { value: '330R', netOverrides: { '1': 'OUT', '2': 'LED_A' } });
      const d1 = createPcbComponent('led_0805', 'D1', 64, 22, { value: 'LED_Red' });
      const h1 = createPcbComponent('mount_hole', 'H1', 5, 5);
      const h2 = createPcbComponent('mount_hole', 'H2', 70, 35);
      parsedBoard = {
        name: cleanTitle,
        description: `AI-synthesized PCB from prompt: "${prompt}"`,
        widthMm: 75,
        heightMm: 40,
        components: [ic, j1, r1, r2, c1, r3, d1, h1, h2],
        traces: [
          { id: uid('tr'), net: 'VCC', layer: 'F.Cu', width: 0.5, points: [padWorldXY(j1, j1.pads[0]), [20, 13], padWorldXY(r1, r1.pads[0]), padWorldXY(ic, ic.pads[7])] },
          { id: uid('tr'), net: 'OUT', layer: 'F.Cu', width: 0.35, points: [padWorldXY(ic, ic.pads[2]), padWorldXY(r3, r3.pads[0])] },
          { id: uid('tr'), net: 'LED_A', layer: 'F.Cu', width: 0.35, points: [padWorldXY(r3, r3.pads[1]), padWorldXY(d1, d1.pads[0])] },
          { id: uid('tr'), net: 'TRIG', layer: 'B.Cu', width: 0.25, points: [padWorldXY(ic, ic.pads[1]), padWorldXY(r2, r2.pads[1]), padWorldXY(c1, c1.pads[0])] },
          { id: uid('tr'), net: 'GND', layer: 'B.Cu', width: 0.5, points: [padWorldXY(j1, j1.pads[1]), padWorldXY(ic, ic.pads[0]), padWorldXY(c1, c1.pads[1]), padWorldXY(d1, d1.pads[1])] },
        ],
      };
    } else {
      // Full ESP32 + USB-C + LDO + Sensors/LEDs board tailored to prompt
      const base = defaultStarterBoard();
      const extraSensor = createPcbComponent('header_4', 'J3', 66, 36, {
        value: low.includes('oled') ? 'OLED_Display' : low.includes('motor') ? 'PWM_Driver' : 'Sensor_Port',
      });
      const decCap = createPcbComponent('cap_0805', 'C2', 36, 15, { value: '100nF' });
      parsedBoard = {
        ...base,
        name: cleanTitle,
        description: `AI-synthesized 2-layer PCB for: "${prompt}"`,
        components: [...base.components, extraSensor, decCap],
        traces: [
          ...base.traces,
          { id: uid('tr'), net: '3V3', layer: 'F.Cu', width: 0.4, points: [padWorldXY(decCap, decCap.pads[0]), padWorldXY(extraSensor, extraSensor.pads[0])] },
          { id: uid('tr'), net: 'GND', layer: 'B.Cu', width: 0.4, points: [padWorldXY(decCap, decCap.pads[1]), padWorldXY(extraSensor, extraSensor.pads[1])] },
        ],
      };
    }
  }

  const files = pcbGenerateFiles(parsedBoard, customFw);
  return {
    board: parsedBoard,
    files,
    summary: `Generated ${Object.keys(files).length} full PCB files (${parsedBoard.components.length} footprints, ${parsedBoard.traces.length} traces, KiCad, Gerbers, Drill, BOM, CPL & Firmware).`,
  };
}
