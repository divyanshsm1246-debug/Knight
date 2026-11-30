import type { CircuitFault, CircuitPart, CircuitPartType, CircuitSimResult, CircuitState } from '../types/knight';

export const HW_PARTS: Record<CircuitPartType, { name: string; def: Partial<CircuitPart> }> = {
  battery: { name: 'Battery', def: { V: 9 } },
  resistor: { name: 'Resistor', def: { R: 330 } },
  led: { name: 'LED', def: { color: 'red' } },
  diode: { name: 'Diode', def: {} },
  switch: { name: 'Switch', def: { closed: true } },
  bulb: { name: 'Bulb', def: { R: 60, W: 0.6 } },
  buzzer: { name: 'Buzzer', def: { R: 100 } },
};

export const HW_LED: Record<string, number> = {
  red: 1.9,
  yellow: 2.0,
  green: 2.1,
  blue: 3.0,
  white: 3.1,
};

export const HW_PRESETS: Record<
  string,
  { name: string; parts: [CircuitPartType, number, number, Partial<CircuitPart>][]; wires: [string, string][] }
> = {
  led: {
    name: 'LED with resistor',
    parts: [
      ['battery', 120, 140, { V: 9 }],
      ['resistor', 320, 140, { R: 470 }],
      ['led', 520, 140, { color: 'red' }],
    ],
    wires: [['B1:b', 'R1:a'], ['R1:b', 'L1:a'], ['L1:b', 'B1:a']],
  },
  burn: {
    name: 'LED with no resistor (burns out)',
    parts: [
      ['battery', 160, 160, { V: 9 }],
      ['led', 440, 160, { color: 'red' }],
    ],
    wires: [['B1:b', 'L1:a'], ['L1:b', 'B1:a']],
  },
  short: {
    name: 'Short circuit',
    parts: [
      ['battery', 200, 160, { V: 9 }],
      ['switch', 440, 160, { closed: true }],
    ],
    wires: [['B1:b', 'S1:a'], ['S1:b', 'B1:a']],
  },
  divider: {
    name: 'Voltage divider',
    parts: [
      ['battery', 120, 220, { V: 10 }],
      ['resistor', 340, 120, { R: 10000 }],
      ['resistor', 560, 220, { R: 10000, rot: 90 }],
    ],
    wires: [['B1:b', 'R1:a'], ['R1:b', 'R2:a'], ['R2:b', 'B1:a']],
  },
  series: {
    name: 'Two LEDs in series',
    parts: [
      ['battery', 120, 140, { V: 9 }],
      ['resistor', 290, 140, { R: 330 }],
      ['led', 460, 140, { color: 'red' }],
      ['led', 630, 140, { color: 'green' }],
    ],
    wires: [['B1:b', 'R1:a'], ['R1:b', 'L1:a'], ['L1:b', 'L2:a'], ['L2:b', 'B1:a']],
  },
  bulb: {
    name: 'Switch and bulb',
    parts: [
      ['battery', 120, 140, { V: 6 }],
      ['switch', 320, 140, { closed: false }],
      ['bulb', 520, 140, { R: 60 }],
    ],
    wires: [['B1:b', 'S1:a'], ['S1:b', 'H1:a'], ['H1:b', 'B1:a']],
  },
};

function hwDiodeModel(p: CircuitPart) {
  const Vf = p.type === 'led' ? HW_LED[p.color || 'red'] || 2.0 : 0.7;
  const Is = p.type === 'led' ? 1e-18 : 1e-12;
  const nVt = Vf / Math.log(0.01 / Is);
  return { Is, nVt, vmax: nVt * Math.log(1e3 / Is) };
}

function hwSolveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, idx) => [...row, b[idx]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k];
    x[i] = s / M[i][i];
  }
  return x;
}

export function hwFmtI(i: number): string {
  const a = Math.abs(i);
  if (a >= 1) return i.toFixed(2) + ' A';
  if (a >= 0.0005) return (i * 1000).toFixed(a >= 0.1 ? 0 : 1) + ' mA';
  if (a > 1e-9) return (i * 1e6).toFixed(0) + ' µA';
  return '0 mA';
}

export function hwSimulate(circuit: CircuitState): CircuitSimResult {
  const parts = circuit.parts;
  const wires = circuit.wires;
  const faults: CircuitFault[] = [];
  const parent: Record<string, string> = {};
  const find = (k: string): string => (parent[k] === undefined ? (parent[k] = k) : parent[k] === k ? k : (parent[k] = find(parent[k])));
  const uni = (a: string, b: string) => { parent[find(a)] = find(b); };

  parts.forEach((p) => { find(p.id + ':a'); find(p.id + ':b'); });
  wires.forEach(([a, b]) => uni(a, b));
  const connected: Record<string, boolean> = {};
  wires.forEach(([a, b]) => { connected[a] = connected[b] = true; });
  parts.forEach((p) =>
    (['a', 'b'] as const).forEach((s) => {
      if (!connected[p.id + ':' + s]) {
        faults.push({
          sev: 'warn',
          part: p.id,
          title: (p.label || HW_PARTS[p.type].name) + ' has an unconnected leg',
          fix: 'Click the loose pin, then click the pin it should connect to.',
        });
      }
    })
  );

  const batt = parts.filter((p) => p.type === 'battery');
  if (!batt.length) {
    faults.unshift({ sev: 'info', title: 'There is no battery yet', fix: 'Add a battery to power the circuit.' });
    return { ok: false, parts: {}, faults, nodeV: {} };
  }

  const gnd = find(batt[0].id + ':a');
  const nets: string[] = [];
  const netIdx: Record<string, number> = {};
  const idx = (pin: string) => {
    const r = find(pin);
    if (r === gnd) return -1;
    if (netIdx[r] === undefined) { netIdx[r] = nets.length; nets.push(r); }
    return netIdx[r];
  };
  parts.forEach((p) => { idx(p.id + ':a'); idx(p.id + ':b'); });

  const n = nets.length;
  const m = batt.length;
  const N = n + m;
  const diodes = parts.filter((p) => p.type === 'led' || p.type === 'diode');
  const vd: Record<string, number> = {};
  diodes.forEach((d) => { vd[d.id] = 0.5; });

  const resOf = (p: CircuitPart) =>
    p.type === 'resistor'
      ? Math.max(1e-3, +(p.R ?? 1))
      : p.type === 'bulb' || p.type === 'buzzer'
      ? Math.max(1e-3, +(p.R ?? 1))
      : p.type === 'switch'
      ? p.closed
        ? 1e-3
        : 1e9
      : null;

  let x: number[] | null = null;
  let singular = false;
  for (let it = 0; it < 120; it++) {
    const A = Array.from({ length: N }, () => new Array<number>(N).fill(0));
    const z = new Array<number>(N).fill(0);
    for (let i = 0; i < n; i++) A[i][i] += 1e-12;
    const stampG = (a: number, b: number, g: number) => {
      if (a >= 0) A[a][a] += g;
      if (b >= 0) A[b][b] += g;
      if (a >= 0 && b >= 0) { A[a][b] -= g; A[b][a] -= g; }
    };
    const stampI = (a: number, b: number, I: number) => {
      if (a >= 0) z[a] -= I;
      if (b >= 0) z[b] += I;
    };
    parts.forEach((p) => {
      const a = idx(p.id + ':a'), b = idx(p.id + ':b'), R = resOf(p);
      if (R !== null) stampG(a, b, 1 / R);
      else if (p.type === 'led' || p.type === 'diode') {
        const M = hwDiodeModel(p);
        const v = vd[p.id];
        const e = Math.exp(Math.min(v, M.vmax) / M.nVt);
        const g = (M.Is / M.nVt) * e + 1e-12;
        const I = M.Is * (e - 1);
        stampG(a, b, g);
        stampI(a, b, I - g * v);
      }
    });
    batt.forEach((p, k) => {
      const a = idx(p.id + ':a'), b = idx(p.id + ':b'), row = n + k;
      if (b >= 0) { A[b][row] += 1; A[row][b] += 1; }
      if (a >= 0) { A[a][row] -= 1; A[row][a] -= 1; }
      z[row] = +(p.V ?? 0);
    });
    x = hwSolveLinear(A, z);
    if (!x) { singular = true; break; }
    let worst = 0;
    diodes.forEach((d) => {
      const a = idx(d.id + ':a'), b = idx(d.id + ':b');
      const va = a >= 0 ? x![a] : 0, vb = b >= 0 ? x![b] : 0;
      let nv = va - vb;
      const dv = nv - vd[d.id];
      if (Math.abs(dv) > 0.15) nv = vd[d.id] + Math.sign(dv) * 0.15;
      worst = Math.max(worst, Math.abs(nv - vd[d.id]));
      vd[d.id] = nv;
    });
    if (worst < 1e-7) break;
  }

  if (singular || !x || x.some((v) => !isFinite(v))) {
    faults.unshift({
      sev: 'fault',
      title: 'Short circuit: the battery is connected with no resistance',
      fix: 'Something joins the battery + and − directly. Put a resistor, bulb or LED (with a resistor) in the path.',
    });
    return { ok: false, parts: {}, faults, nodeV: {}, short: true };
  }

  const V = (pin: string) => { const i = idx(pin); return i < 0 ? 0 : x![i]; };
  const out: Record<string, { va: number; vb: number; i: number; p: number }> = {};
  parts.forEach((p) => {
    const va = V(p.id + ':a'), vb = V(p.id + ':b');
    let I = 0;
    const R = resOf(p);
    if (R !== null) I = (va - vb) / R;
    else if (p.type === 'led' || p.type === 'diode') {
      const M = hwDiodeModel(p);
      I = M.Is * (Math.exp(Math.min(va - vb, M.vmax) / M.nVt) - 1);
    } else if (p.type === 'battery') {
      const k = batt.indexOf(p);
      I = -x![n + k];
    }
    out[p.id] = { va, vb, i: I, p: Math.abs((vb - va) * I) };
  });

  const L = (p: CircuitPart) => p.label || HW_PARTS[p.type].name;
  parts.forEach((p) => {
    const r = out[p.id];
    if (p.type === 'battery' && r.i > 5) {
      faults.unshift({
        sev: 'fault',
        part: p.id,
        title: `Short circuit: ${L(p)} is delivering ${r.i > 100 ? 'over 100' : r.i.toFixed(1)} A`,
        fix: 'Add resistance to prevent overheating.',
      });
    } else if (p.type === 'battery' && r.i > 1) {
      faults.push({
        sev: 'warn',
        part: p.id,
        title: `${L(p)} supplies ${(r.i * 1000).toFixed(0)} mA`,
        fix: 'Small batteries cannot supply this for long. Increase the resistance.',
      });
    }
    if (p.type === 'led') {
      const mA = r.i * 1000;
      const Vf = HW_LED[p.color || 'red'] || 2;
      const Vs = +(batt[0].V ?? 0);
      const rmin = Math.max(0, Math.ceil((Vs - Vf) / 0.015));
      if (mA > 30) {
        faults.unshift({
          sev: 'fault',
          part: p.id,
          title: `${L(p)} would burn out: ${mA > 1000 ? 'over 1000' : mA.toFixed(0)} mA flows through it`,
          fix: `LEDs need a series resistor. For ${Vs} V use about ${rmin} Ω or more (330 Ω is common).`,
        });
      } else if (mA > 22) {
        faults.push({
          sev: 'warn',
          part: p.id,
          title: `${L(p)} is above its 20 mA limit (${mA.toFixed(0)} mA)`,
          fix: 'Raise the resistor value a little to make it last.',
        });
      } else if (mA < 0.05 && r.va - r.vb < -0.5) {
        faults.push({
          sev: 'warn',
          part: p.id,
          title: `${L(p)} is connected backwards`,
          fix: 'The longer leg (anode, triangle side) must face the + of the battery.',
        });
      }
    }
    if (p.type === 'resistor' && r.p > 0.25) {
      faults.push({
        sev: 'fault',
        part: p.id,
        title: `${L(p)} dissipates ${r.p.toFixed(2)} W (a normal resistor handles 0.25 W)`,
        fix: 'Use a bigger resistance or a higher-watt resistor.',
      });
    }
    if (p.type === 'bulb' && r.p > +(p.W ?? 0.6) * 1.5) {
      faults.push({
        sev: 'warn',
        part: p.id,
        title: `${L(p)} is overdriven (${r.p.toFixed(2)} W, rated ${p.W ?? 0.6} W)`,
        fix: 'Lower the battery voltage or add a resistor in series.',
      });
    }
  });

  const total = Math.abs(out[batt[0].id].i);
  if (total < 1e-6 && !faults.some((f) => f.sev === 'fault')) {
    faults.push({
      sev: 'info',
      title: 'No current is flowing',
      fix: 'The loop is not complete. Check for a loose pin, an open switch, or a part facing the wrong way.',
    });
  }

  const nodeV: Record<string, number> = {};
  nets.forEach((root, i) => { nodeV[root] = x![i]; });
  return { ok: true, parts: out, faults, nodeV };
}

const HW_RULES: [RegExp, CircuitFault['sev'], string, string][] = [
  [/brown-?out|BOD detected/i, 'fault', 'Power dip (brownout)', 'Supply voltage dropped. Use a better USB cable or powered hub, add 100–470 µF decoupling cap.'],
  [/Guru Meditation|Backtrace:|abort\(\) was called|assert failed|Stack canary|LoadProhibited|StoreProhibited|IllegalInstruction|Fatal exception/i, 'fault', 'The program crashed', 'Usually a null pointer or stack overflow. Inspect the Backtrace or ask Knight AI.'],
  [/task_wdt|Task watchdog|watchdog|\bWDT\b|wdt reset/i, 'fault', 'Watchdog reset', 'A loop ran too long without yielding. Add delay(1) or yield().'],
  [/out of memory|malloc failed|heap.*(low|fail|corrupt)|stack overflow|Free heap: ?\d{1,3}\b/i, 'fault', 'Memory problem', 'Board ran out of RAM. Use smaller buffers and avoid Strings in loops.'],
  [/(sensor|device|module|chip|sd card|display|oled|bme|dht|mpu|ds18).{0,25}(not found|not detected|failed|error)/i, 'fault', 'A sensor or module was not detected', 'Check power/GND, SDA/SCL wiring, 3.3V vs 5V, and add 4.7 kΩ pull-ups.'],
  [/overheat|too hot|thermal (shutdown|runaway)|temperature (too high|exceeded)/i, 'fault', 'Overheating', 'Switch off and cool. Check for shorts or undersized resistors.'],
  [/nack|i2c.{0,20}(error|fail|timeout)|bus error|crc (error|fail)|checksum (error|mismatch|fail)/i, 'warn', 'Communication errors (I²C / SPI / UART)', 'Loose wires or missing pull-ups. Shorten wires and lower bus speed.'],
  [/time(d)? ?out/i, 'warn', 'Something timed out', 'Device waited for an answer that never came.'],
  [/\bnan\b|\binf\b|-inf/i, 'warn', 'NaN or infinity in the readings', 'Divide by zero or disconnected sensor.'],
  [/wifi.{0,25}(fail|disconnect|timeout|lost)|connection (lost|failed|refused)/i, 'warn', 'Network connection problem', 'Check SSID/password and use 2.4 GHz band for ESP boards.'],
  [/low battery|undervolt|battery (low|critical)/i, 'warn', 'Low battery or undervoltage', 'Charge or replace battery.'],
  [/sd.{0,12}(mount|fail|error)|mount failed/i, 'warn', 'SD card problem', 'Format FAT32 and verify CS pin.'],
];

export function hwAnalyze(lines: string[], meta?: { silentFor?: number }): CircuitFault[] {
  const out: CircuitFault[] = [];
  const text = lines.join('\n');
  if (!lines.length) {
    out.push({ sev: 'info', title: 'No data to check yet', fix: 'Connect a device or paste a serial log.' });
    return out;
  }
  const bad = (text.match(/[\uFFFD\u0000-\u0008\u000E-\u001F]/g) || []).length;
  if (text.length > 40 && bad / text.length > 0.06) {
    out.push({ sev: 'fault', title: 'The text is garbled', fix: 'Baud rate likely mismatches Serial.begin() (try 9600, 115200, or 74880).' });
  }
  HW_RULES.forEach(([re, sev, title, fix]) => {
    const hit = lines.find((l) => re.test(l));
    if (hit) out.push({ sev, title, fix, ev: hit.slice(0, 140) });
  });
  const boots = lines.filter((l) => /rst:0x|ets (Jun|Jan|Jul)|boot:0x|^\s*(booting|starting up|setup\b)/i.test(l)).length;
  if (boots >= 3) out.push({ sev: 'fault', title: 'The board keeps restarting (boot loop)', fix: 'Common causes: power dip, crash right after startup, or strapping pin pulled wrong.' });
  else if (boots >= 1) out.push({ sev: 'info', title: 'The board restarted', fix: 'Normal after reset; inspect lines before restart if unexpected.' });

  const nums = lines.map((l) => { const m = l.match(/-?\d+(?:\.\d+)?/); return m && l.length < 80 ? +m[0] : null; }).filter((v): v is number => v !== null && isFinite(v));
  if (nums.length >= 25) {
    const mn = Math.min(...nums), mx = Math.max(...nums);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const sd = Math.sqrt(nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length);
    if (mx === mn) {
      out.push({ sev: 'warn', title: `The reading never changes (stuck at ${mn})`, fix: 'Check wiring or pull-up/pull-down resistor.' });
    } else if (sd > 0 && nums.filter((v) => Math.abs(v - mean) > 6 * sd).length / nums.length > 0.03) {
      out.push({ sev: 'warn', title: 'Readings have big random spikes', fix: 'Add a 0.1 µF capacitor near sensor and average readings.' });
    }
  }
  if (meta?.silentFor && meta.silentFor > 5000) {
    out.push({ sev: 'fault', title: 'No data is arriving', fix: 'Verify baud rate, TX/RX wiring, and USB data cable.' });
  }
  if (!out.length) out.push({ sev: 'ok', title: 'No faults found in this log', fix: 'Nothing looks wrong in the text.' });
  return out;
}
