const R = '\x1b[0m';
const B = '\x1b[1m';
const D = '\x1b[2m';

const rgb = (r, g, b, s) => `\x1b[38;2;${r | 0};${g | 0};${b | 0}m${s}`;
const mix = (a, b, t) => {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.floor(a[0] + (b[0] - a[0]) * k + 0.5),
    Math.floor(a[1] + (b[1] - a[1]) * k + 0.5),
    Math.floor(a[2] + (b[2] - a[2]) * k + 0.5)
  ];
};
const strip = (s) => String(s || '').replace(/\x1b\[[0-9;]*m/g, '');

const cw = (ch) => {
  const cp = ch.codePointAt(0);
  if (cp === 0xfe0e || cp === 0xfe0f || cp === 0x200d) return 0;
  if (cp >= 0x1f300 && cp <= 0x1faff) return 2;
  if (cp >= 0x1100 && (cp <= 0x115f || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe6f) || (cp >= 0xff00 && cp <= 0xff60) || (cp >= 0xffe0 && cp <= 0xffe6))) return 2;
  return 1;
};
const vl = (s) => {
  let n = 0;
  for (const ch of strip(s)) n += cw(ch);
  return n;
};

const MC = {
  '0': '#1f1f1f', '1': '#2a4bd8', '2': '#1d8f3c', '3': '#1aa3a3', '4': '#c22b2b',
  '5': '#8f3fc2', '6': '#d98f1f', '7': '#9e9e9e', '8': '#5a5a5a', '9': '#4a7dff',
  'a': '#4fd65b', 'b': '#4fd6d6', 'c': '#ff5252', 'd': '#ff6ef0', 'e': '#ffe14f', 'f': '#ffffff'
};
const hx = (h) => {
  const n = parseInt(String(h).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mc = (text) => {
  const ps = String(text).split(/(&[0-9a-fk-orA-FK-OR])/g);
  let out = '';
  for (const p of ps) {
    if (/^&.$/.test(p)) {
      const c = p[1].toLowerCase();
      if (c === 'r') out += R;
      else if (c === 'l') out += B;
      else if (c === 'm') out += '\x1b[9m';
      else if (c === 'n') out += '\x1b[4m';
      else if (c === 'o') out += '\x1b[3m';
      else if (MC[c]) {
        const [r, g, b] = hx(MC[c]);
        out += rgb(r, g, b, '');
      }
    } else if (p) out += p;
  }
  return out + R;
};

const parse = (str, w) => {
  const cs = [];
  let fg = null, bg = null, bd = false, dm = false, it = false, un = false, st = false;
  let i = 0;
  const s = String(str || '');
  while (i < s.length && cs.length < w) {
    if (s[i] === '\x1b') {
      const m = /^\x1b\[([0-9;]*)m/.exec(s.slice(i));
      if (m) {
        const p = m[1] ? m[1].split(';').map(Number) : [0];
        for (let k = 0; k < p.length; k++) {
          const c = p[k];
          if (c === 0) { fg = null; bg = null; bd = false; dm = false; it = false; un = false; st = false; }
          else if (c === 1) bd = true;
          else if (c === 2) dm = true;
          else if (c === 3) it = true;
          else if (c === 4) un = true;
          else if (c === 9) st = true;
          else if (c === 22) { bd = false; dm = false; }
          else if (c === 23) it = false;
          else if (c === 24) un = false;
          else if (c === 29) st = false;
          else if (c === 39) fg = null;
          else if (c === 49) bg = null;
          else if ((c >= 30 && c <= 37) || (c >= 90 && c <= 97)) fg = String(c);
          else if (c >= 40 && c <= 47) bg = String(c);
          else if (c >= 100 && c <= 107) bg = String(c);
          else if (c === 38 && p[k + 1] === 2) { fg = '38;2;' + p[k + 2] + ';' + p[k + 3] + ';' + p[k + 4]; k += 4; }
          else if (c === 38 && p[k + 1] === 5) { fg = '38;5;' + p[k + 2]; k += 2; }
          else if (c === 48 && p[k + 1] === 2) { bg = '48;2;' + p[k + 2] + ';' + p[k + 3] + ';' + p[k + 4]; k += 4; }
          else if (c === 48 && p[k + 1] === 5) { bg = '48;5;' + p[k + 2]; k += 2; }
        }
        i += m[0].length;
        continue;
      }
      const m2 = /^\x1b\[[0-9;?]*[A-Za-z]/.exec(s.slice(i));
      if (m2) { i += m2[0].length; continue; }
      i++;
      continue;
    }
    const ch = String.fromCodePoint(s.codePointAt(i));
    i += ch.length;
    const wd = cw(ch);
    cs.push({ ch, fg, bg, bd, dm, it, un, st, ct: false });
    if (wd === 2) cs.push({ ch: '', fg, bg, bd, dm, it, un, st, ct: true });
  }
  return cs;
};

const ser = (cs) => {
  let out = '';
  let cb = null, cf = null, ca = '';
  for (const c of cs) {
    if (c.ct) continue;
    let a = '';
    if (c.bd) a += '1;';
    if (c.dm) a += '2;';
    if (c.it) a += '3;';
    if (c.un) a += '4;';
    if (c.st) a += '9;';
    if (a !== ca) {
      if (ca || a) { out += R; cb = null; cf = null; }
      if (a) out += '\x1b[' + a.slice(0, -1) + 'm';
      ca = a;
    }
    const bg = c.bg || null;
    if (bg !== cb) { out += bg ? '\x1b[' + bg + 'm' : '\x1b[49m'; cb = bg; }
    if (c.fg !== cf) { out += c.fg ? '\x1b[' + c.fg + 'm' : '\x1b[39m'; cf = c.fg; }
    out += c.ch;
  }
  return out;
};

const wrap = (text, w, fp, np) => {
  const s = String(text == null ? '' : text).replace(/\r?\n/g, ' ');
  const tk = [];
  let i = 0, pd = '';
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\x1b') {
      const m = /^\x1b\[[0-9;]*m/.exec(s.slice(i));
      if (m) { pd += m[0]; i += m[0].length; continue; }
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      let sp = '';
      while (i < s.length && /\s/.test(s[i]) && s[i] !== '\x1b') { sp += ' '; i++; }
      tk.push({ t: 's', r: sp, w: sp.length });
      continue;
    }
    let raw = pd;
    pd = '';
    let wd = 0;
    while (i < s.length) {
      if (s[i] === '\x1b') {
        const m = /^\x1b\[[0-9;]*m/.exec(s.slice(i));
        if (m) { raw += m[0]; i += m[0].length; continue; }
        i++;
        continue;
      }
      if (/\s/.test(s[i])) break;
      const c = String.fromCodePoint(s.codePointAt(i));
      i += c.length;
      raw += c;
      wd += cw(c);
    }
    tk.push({ t: 'w', r: raw, w: wd });
  }
  if (pd) tk.push({ t: 'w', r: pd, w: 0 });
  const ls = [];
  let ac = '';
  const up = (raw) => {
    const re = /\x1b\[([0-9;]*)m/g;
    let m;
    while ((m = re.exec(raw))) {
      const p = m[1];
      if (p === '' || p === '0' || /^0(;|$)/.test(p)) ac = '';
      else ac += m[0];
    }
  };
  const fw = vl(fp), nw = vl(np);
  let ln = fp, lw = fw, ct = false;
  const add = () => ls.push(ln + R);
  for (const t of tk) {
    if (t.t === 's') {
      if (!ct) continue;
      if (lw + t.w > w) continue;
      ln += t.r;
      lw += t.w;
      continue;
    }
    if (ct && lw + t.w > w) {
      add();
      ln = np + ac;
      lw = nw;
      ct = false;
    }
    ln += t.r;
    lw += t.w;
    ct = true;
    up(t.r);
  }
  add();
  return ls;
};

const ArtP = 4600;
const ArtR = 3;
const ArtW = 3.8;
const ArtT = 9.5;
const ArtA = 0.55;
const ArtTA = 0.16;
const ArtBA = 0.05;
const ArtBS = 0.0008;
const ArtO = 0.29;
const ArtBG = [0, 0, 0];
const ArtC = [92, 156, 245];
const PanelBG = new Set(['48;2;16;16;16', '48;2;20;20;20', '48;2;28;28;28', '48;2;30;30;30']);

const ease = (p) => {
  const e = Math.sin(p * Math.PI);
  return e * e * (3 - 2 * e);
};
const comp = (line, ar, y, w) => {
  const cs = parse(line, w);
  let out = '';
  let cb = null, cf = null, ca = '';
  for (let x = 0; x < w; x++) {
    const c = cs[x];
    const a = ar[y * w + x];
    let ch, fg, bg, bd = false, dm = false, it = false, un = false, st = false;
    if (!c || c.ct) {
      if (c && c.ct) continue;
      ch = a.ch;
      bg = '48;2;' + a.bg.join(';');
      fg = a.ch === ' ' ? null : '38;2;' + a.fg.join(';');
    } else if (c.ch === ' ' && !c.fg && !c.bg && !c.bd && !c.dm && !c.it && !c.un && !c.st) {
      ch = a.ch;
      bg = '48;2;' + a.bg.join(';');
      fg = a.ch === ' ' ? null : '38;2;' + a.fg.join(';');
    } else {
      const pb = c.bg && PanelBG.has(c.bg);
      ch = c.ch;
      fg = c.fg;
      bg = (c.bg && !pb) ? c.bg : ('48;2;' + a.bg.join(';'));
      bd = c.bd;
      dm = c.dm;
      it = c.it;
      un = c.un;
      st = c.st;
    }
    let at = '';
    if (bd) at += '1;';
    if (dm) at += '2;';
    if (it) at += '3;';
    if (un) at += '4;';
    if (st) at += '9;';
    if (at !== ca) {
      if (ca || at) { out += R; cb = null; cf = null; }
      if (at) out += '\x1b[' + at.slice(0, -1) + 'm';
      ca = at;
    }
    if (bg !== cb) { out += '\x1b[' + bg + 'm'; cb = bg; }
    if (fg !== cf) { out += fg ? '\x1b[' + fg + 'm' : '\x1b[39m'; cf = fg; }
    out += ch;
  }
  return out;
};

const art = (t, w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy) * 2) + ArtT;
  const br = (0.5 + 0.5 * Math.sin(t * ArtBS)) * ArtBA;
  const rings = [];
  for (let i = 0; i < ArtR; i++) {
    let p = (t / ArtP + i / ArtR - ArtO + 1) % 1;
    if (p < 0) p += 1;
    rings.push([p * reach, ease(p)]);
  }
  const cs = new Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 2);
      const fd = d / (reach * 0.85);
      const fo = Math.max(0, 1 - fd * fd);
      let lv = 0;
      for (const [hd, ez] of rings) {
        const dl = d - hd;
        const cr = Math.abs(dl) < ArtW ? 0.5 + 0.5 * Math.cos((dl / ArtW) * Math.PI) : 0;
        const tl = dl < 0 && dl > -ArtT ? Math.pow(1 + dl / ArtT, 2.3) : 0;
        lv += (cr * ArtA + tl * ArtTA) * ez;
      }
      const pu = mix(ArtBG, ArtC, Math.min(1, (lv / ArtR + br) * fo * 2.0));
      cs[y * w + x] = { ch: ' ', fg: pu, bg: pu };
    }
  }
  return cs;
};

const SStep = 28;
const scan = (bw, th, fr) => {
  const tr = 6, inact = 0.6, base = [90, 150, 255];
  const bl = (a) => [Math.round(base[0] * a), Math.round(base[1] * a), Math.round(base[2] * a)];
  const pd = 2 * SStep;
  const f = ((fr % pd) + pd) % pd;
  const fw = f <= SStep;
  const u = fw ? f / SStep : (pd - f) / SStep;
  const sp = Math.max(0, th - 1);
  const pos = Math.round(u * sp);
  let out = '';
  for (let i = 0; i < bw; i++) {
    if (i === th) { out += '\x1b[38;2;255;255;255m●'; continue; }
    if (i < th) {
      const dl = fw ? pos - i : i - pos;
      let ix;
      if (dl > 0 && dl < tr) ix = dl;
      else if (dl === 0) ix = 0;
      else ix = -1;
      const lit = ix >= 0 && ix < tr;
      if (lit) {
        let al, br;
        if (ix === 0) { al = 1; br = 1; }
        else if (ix === 1) { al = 0.9; br = 1.15; }
        else { al = Math.pow(0.65, ix - 1); br = 1; }
        const c = [
          Math.min(255, Math.round(base[0] * br * al)),
          Math.min(255, Math.round(base[1] * br * al)),
          Math.min(255, Math.round(base[2] * br * al))
        ];
        out += '\x1b[38;2;' + c[0] + ';' + c[1] + ';' + c[2] + 'm■';
      } else {
        const c = bl(inact);
        out += '\x1b[38;2;' + c[0] + ';' + c[1] + ';' + c[2] + 'm⬝';
      }
    } else out += '\x1b[38;2;50;50;50m■';
  }
  return out;
};

const fit = (line, w) => {
  if (vl(line) <= w) return line;
  let out = '', n = 0, i = 0;
  while (i < line.length && n < w - 1) {
    if (line[i] === '\x1b') {
      const m = line.slice(i).match(/^\x1b\[[0-9;]*m/);
      if (m) { out += m[0]; i += m[0].length; continue; }
    }
    const ch = String.fromCodePoint(line.codePointAt(i));
    const wd = cw(ch);
    if (n + wd > w - 1) break;
    out += ch;
    n += wd;
    i += ch.length;
  }
  return out + '…' + R;
};

const NC = [
  [255, 205, 86], [120, 220, 140], [255, 130, 110], [110, 215, 215],
  [255, 160, 200], [230, 220, 130], [250, 150, 80], [160, 230, 190]
];
const hc = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.codePointAt(i)) >>> 0;
  return NC[h % NC.length];
};
const ts = (t) => {
  const d = new Date(t || Date.now());
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const ft = (s) => {
  s = Math.max(0, Math.floor(Number(s) || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const pad = (s, w) => {
  let out = '', n = 0;
  for (const ch of String(s)) {
    const c = cw(ch);
    if (n + c > w) break;
    out += ch;
    n += c;
  }
  return out + ' '.repeat(Math.max(0, w - n));
};
const cut = (s, st, ln) => {
  let out = '', pos = 0;
  for (const ch of String(s)) {
    const c = cw(ch);
    if (pos + c > st && pos < st + ln) out += ch;
    pos += c;
    if (pos >= st + ln) break;
  }
  return pad(out, ln);
};
const selSt = (lines, sl, w, rows) => {
  if (!sl) return;
  const r1 = Math.max(0, Math.min(rows - 1, Math.min(sl.r1, sl.r2)));
  const r2 = Math.max(0, Math.min(rows - 1, Math.max(sl.r1, sl.r2)));
  const sg = sl.r1 === sl.r2;
  const c1 = sg ? Math.min(sl.c1, sl.c2) : (sl.r1 < sl.r2 ? sl.c1 : sl.c2);
  const c2 = sg ? Math.max(sl.c1, sl.c2) : (sl.r1 < sl.r2 ? sl.c2 : sl.c1);
  for (let r = r1; r <= r2; r++) {
    const cs = parse(lines[r] || '', Math.max(w, sl.c1 + 1, sl.c2 + 1));
    while (cs.length <= Math.max(sl.c1, sl.c2)) cs.push({ ch: ' ', fg: null, bg: null, bd: false, dm: false, it: false, un: false, st: false, ct: false });
    const fr = r === r1 ? c1 : 0;
    const to = r === r2 ? c2 : Math.max(cs.length - 1, c2);
    for (let c = Math.max(0, fr); c <= to && c < cs.length; c++) {
      const x = cs[c];
      if (x.ct) continue;
      x.bg = '48;2;255;255;255';
      x.fg = '38;2;0;0;0';
      x.bd = false;
      x.dm = false;
    }
    lines[r] = ser(cs);
  }
};

class Ui {
  constructor() {
    this.tabs = [{ k: 'a', n: 'example' }, { k: 'b', n: 'example2' }];
    this.tab = 'a';
    this.sub = 'home';
    this.input = '';
    this.title = '';
    this.focus = 'input';
    this.alt = false;
    this.pending = null;
    this.anim = 0;
    this.hot = [];
    this.sel = null;
    this.drag = null;
    this.dragSeek = null;
    this.seek = null;
    this.sbtn = {};
    this.scroll = 0;
    this.cscroll = 0;
    this.tscroll = 0;
    this.lu = 0;
    this.mAt = Date.now();
    this.pos = 42;
    this.dur = 214;
    this.playing = true;
    this.paused = false;
    this.loop = true;
    this.shuffle = false;
    this.vol = 0.8;
    this.speed = 1;
    this.pitch = 1;
    this.curId = 1;
    this.tracks = [
      { id: 1, title: 'Track 01', dur: 214 }
    ];
    this.entries = [];
    this.logs = [];
    this.subLines = [];
    this.keys();
    process.stdout.on('resize', () => this.go());
    const an = setInterval(() => {
      if (!this.alt) return;
      this.anim++;
      this.run();
    }, 40);
    if (an.unref) an.unref();
  }

  enter() {
    if (this.alt) return;
    this.alt = true;
    process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1002h\x1b[?1006h\x1b[2J');
    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    process.stdin.resume();
    this.go();
  }

  leave() {
    if (!this.alt) return;
    this.alt = false;
    process.stdout.write('\x1b[?1006l\x1b[?1002l\x1b[?1000l\x1b[?25h\x1b[?1049l');
    if (process.stdin.isTTY) process.stdin.setRawMode(false);
  }

  go() {
    if (this.pending) return;
    this.pending = setTimeout(() => {
      this.pending = null;
      this.run();
    }, 25);
  }

  find(r, c) {
    for (let i = this.hot.length - 1; i >= 0; i--) {
      const h = this.hot[i];
      if (h.y === r && c >= h.x1 && c <= h.x2) return h;
    }
    return null;
  }

  click(r, c, right) {
    const h = this.find(r, c);
    if (!h) {
      if (!right) {
        this.sel = { r1: r, c1: c, r2: r, c2: c, ac: true };
        this.go();
      }
      return;
    }
    if (h.ty === 'sl') {
      this.drag = h;
      this.dragGo(h, c, true);
      return;
    }
    if (h.ty === 'focus') {
      this.focus = h.v;
      this.go();
      return;
    }
    if (h.ty === 'tab') {
      this.tab = h.v;
      this.focus = 'input';
      this.go();
      return;
    }
    if (h.ty === 'sub') {
      this.sub = h.v;
      this.tscroll = 0;
      this.focus = 'input';
      this.go();
      return;
    }
    if (h.ty === 'scroll') {
      this.scrollBy((h.d || 1) * 3);
      return;
    }
    if (h.ty === 'act') {
      this.act(h.v, h.arg);
      this.go();
    }
  }

  act(v, arg) {
    if (v === 'play') {
      const tr = this.tracks.find((x) => x.id === arg);
      if (tr) {
        this.curId = tr.id;
        this.pos = 0;
        this.dur = tr.dur;
        this.playing = true;
        this.paused = false;
        this.mAt = Date.now();
      }
    } else if (v === 'pause') {
      this.paused = !this.paused;
      this.mAt = Date.now();
    } else if (v === 'prev') {
      const i = this.tracks.findIndex((x) => x.id === this.curId);
      const tr = this.tracks[(i - 1 + this.tracks.length) % this.tracks.length];
      if (tr) this.act('play', tr.id);
    } else if (v === 'next') {
      const i = this.tracks.findIndex((x) => x.id === this.curId);
      const tr = this.tracks[(i + 1) % this.tracks.length];
      if (tr) this.act('play', tr.id);
    } else if (v === 'loop') this.loop = !this.loop;
    else if (v === 'shuffle') this.shuffle = !this.shuffle;
    else if (v === 'up' || v === 'down') {
      const i = this.tracks.findIndex((x) => x.id === arg);
      const j = i + (v === 'up' ? -1 : 1);
      if (i >= 0 && j >= 0 && j < this.tracks.length) {
        const t = this.tracks[i];
        this.tracks[i] = this.tracks[j];
        this.tracks[j] = t;
      }
    }
  }

  scrollBy(d) {
    if (this.tab === 'a') this.scroll = Math.max(0, (this.scroll || 0) - d);
    else if (this.tab === 'c') this.cscroll = Math.max(0, (this.cscroll || 0) - d);
    else if (this.tab === 'b' && this.sub === 'home') this.tscroll = Math.max(0, (this.tscroll || 0) + d);
    this.lu = Date.now();
    this.go();
  }

  sAct(am) {
    if (this.tab === 'a') this.scroll = Math.max(0, Math.min(this.entries.length, (this.scroll || 0) + am));
    else if (this.tab === 'c') this.cscroll = Math.max(0, Math.min(this.logs.length, (this.cscroll || 0) + am));
    else if (this.tab === 'b' && this.sub === 'home') this.tscroll = Math.max(0, (this.tscroll || 0) - am);
    this.lu = Date.now();
    this.go();
  }

  dragGo(h, c, click) {
    const t = Math.max(0, Math.min(1, (c - h.x1) / Math.max(1, h.x2 - h.x1)));
    const v = h.mn + t * (h.mx - h.mn);
    if (h.k === 'seek') {
      this.dragSeek = v;
      this.seek = v;
      this.go();
      return;
    }
    if (h.k === 'speed') this.speed = v;
    else if (h.k === 'pitch') this.pitch = v;
    else if (h.k === 'vol') this.vol = v;
    this.go();
    const now = Date.now();
    const last = this.sbtn[h.k] || 0;
    if (click || now - last > 60) this.sbtn[h.k] = now;
  }

  rel() {
    if (this.drag && this.drag.k === 'seek' && this.dragSeek != null) {
      this.pos = this.dragSeek;
      this.mAt = Date.now();
    }
    this.drag = null;
    this.dragSeek = null;
    this.seek = null;
    this.go();
  }

  keys() {
    process.stdin.on('data', (buf) => {
      if (!this.alt) return;
      let s = buf.toString('utf8');
      const re = /\x1b\[<(\d+);(\d+);(\d+)([Mm])/g;
      let mm, mo = false;
      while ((mm = re.exec(s))) {
        mo = true;
        const b = parseInt(mm[1], 10);
        const col = parseInt(mm[2], 10) - 1;
        const row = parseInt(mm[3], 10) - 1;
        if (mm[4] === 'M' && b === 64) this.scrollBy(-3);
        else if (mm[4] === 'M' && b === 65) this.scrollBy(3);
        else if (mm[4] === 'M' && (b === 0 || b === 1 || b === 2)) this.click(row, col, b === 2);
        else if (mm[4] === 'M' && b === 32) {
          if (this.drag) this.dragGo(this.drag, col, false);
          else if (this.sel && this.sel.ac) {
            this.sel.r2 = row;
            this.sel.c2 = col;
            this.go();
          }
        } else if (mm[4] === 'm') {
          if (this.drag) this.rel();
          else if (this.sel && this.sel.ac) {
            this.sel.ac = false;
            this.go();
          }
        }
      }
      if (mo) s = s.replace(/\x1b\[<\d+;\d+;\d+[Mm]/g, '');
      if (!s) return;
      let i = 0, tp = false;
      while (i < s.length) {
        const ch = s[i];
        if (ch === '\x1b') {
          const rest = s.slice(i);
          if (rest.startsWith('\x1b[A')) { this.sAct(1); i += 3; continue; }
          if (rest.startsWith('\x1b[B')) { this.sAct(-1); i += 3; continue; }
          if (rest.startsWith('\x1b[5~')) { this.sAct(10); i += 4; continue; }
          if (rest.startsWith('\x1b[6~')) { this.sAct(-10); i += 4; continue; }
          if (rest.startsWith('\x1b[F') || rest.startsWith('\x1b[4~')) { this.sAct(-999999); i += rest.startsWith('\x1b[F') ? 3 : 4; continue; }
          if (rest.startsWith('\x1b[H') || rest.startsWith('\x1b[1~')) { this.sAct(999999); i += rest.startsWith('\x1b[H') ? 3 : 4; continue; }
          const m = rest.match(/^\x1b\[[0-9;]*[A-Za-z~]/);
          i += m ? m[0].length : 1;
          continue;
        }
        if (ch === '\u0003') {
          this.leave();
          process.exit(0);
        }
        if (ch === '\t') {
          const ix = this.tabs.findIndex((t) => t.k === this.tab);
          this.tab = this.tabs[(ix + 1) % this.tabs.length].k;
          i++;
          continue;
        }
        if (ch === '\x7f' || ch === '\b') {
          if (this.focus === 'title') this.title = [...this.title].slice(0, -1).join('');
          else this.input = [...this.input].slice(0, -1).join('');
          i++;
          continue;
        }
        if (ch === '\r' || ch === '\n') {
          if (this.focus === 'title') {
            this.focus = 'input';
            this.go();
            i++;
            continue;
          }
          const tx = this.input.trim();
          this.input = '';
          this.go();
          if (tx) {
            this.entries.push({ k: 'chat', t: Date.now(), ch: 'local', n: 'user', x: tx });
            if (this.entries.length > 600) this.entries.splice(0, this.entries.length - 600);
            this.scroll = 0;
          }
          i++;
          continue;
        }
        if (ch >= ' ') {
          if (this.focus === 'title') this.title += ch;
          else this.input += ch;
          tp = true;
        }
        i++;
      }
      if (tp || !mo) this.go();
    });
  }

  item(e, w) {
    const tm = rgb(100, 100, 100, ts(e.t));
    const cl = (s) => String(s == null ? '' : s).replace(/\r?\n/g, ' ');
    if (e.k === 'log') {
      const c = e.lv === 'err' ? [255, 100, 100] : e.lv === 'warn' ? [250, 190, 90] : [140, 140, 140];
      const raw = cl(e.x);
      const mk = /&[0-9a-fk-or]/i.test(raw);
      const col = mk ? mc(raw) : rgb(c[0], c[1], c[2], raw) + R;
      if (vl(col) <= w) return [col];
      const wr = wrap(col, w, '', '  ');
      if (mk) return wr;
      return wr.map((l) => rgb(c[0], c[1], c[2], strip(l)) + R);
    }
    if (e.k === 'chat') {
      if (e.an && strip(e.an).trim()) {
        const pf = tm + '  ' + R;
        const col = cl(e.an);
        if (vl(pf) + vl(col) <= w) return [pf + col];
        return wrap(col, w, pf, ' '.repeat(vl(strip(pf))));
      }
      const nc = hc(e.n || '?');
      const nk = rgb(nc[0], nc[1], nc[2], B + (e.n || '?') + R);
      const pf = tm + '  ' + nk + '  ' + R;
      const pd = ' '.repeat(vl(strip(pf)));
      const col = mc(cl(e.x || ''));
      if (vl(pf) + vl(col) <= w) return [pf + col];
      return wrap(col, w, pf, pd);
    }
    if (e.k === 'bot' || e.k === 'server') {
      const pf = tm + '  ';
      const pd = ' '.repeat(vl(strip(pf)));
      const col = e.k === 'server' && !e.an ? rgb(235, 235, 235, cl(e.x || '')) + R : mc(cl(e.x || ''));
      if (vl(pf) + vl(col) <= w) return [pf + col];
      return wrap(col, w, pf, pd);
    }
    return [];
  }

  frame() {
    const cs = Math.max(20, process.stdout.columns || 100);
    const rs = Math.max(18, process.stdout.rows || 30);
    const fr = [];
    this.hot = [];
    const C = {
      t: (s) => rgb(235, 235, 235, s),
      d: (s) => rgb(130, 130, 130, s),
      w: (s) => rgb(255, 255, 255, s)
    };
    const mk = () => ({
      p: [], c: 0, h: [],
      pad(n) { if (n > 0) { this.p.push(' '.repeat(n)); this.c += n; } return this; },
      add(x, h) {
        const st = this.c;
        const w = vl(strip(x));
        if (h) this.h.push(Object.assign({ x1: st, x2: st + Math.max(0, w - 1) }, h));
        this.p.push(x);
        this.c += w;
        return this;
      },
      to(x) { if (x > this.c) this.pad(x - this.c); return this; },
      get() { return this.p.join(''); }
    });
    const push = (l) => {
      const y = fr.length;
      for (const h of l.h) this.hot.push(Object.assign({ y }, h));
      fr.push(l.get());
    };

    const ih = 5;
    const th = 2;
    const eh = (this.tab === 'b' && this.sub === 'home') ? 1 : 0;
    const ch = Math.max(8, rs - ih - th - eh);
    const re = cs - 1;
    const iw = cs - 6;

    if (this.tab === 'a') {
      const all = [];
      for (const e of this.entries) all.push(...this.item(e, iw));
      const tot = all.length;
      const mx = Math.max(0, tot - ch);
      if (this.scroll > mx) this.scroll = mx;
      if (this.scroll < 0) this.scroll = 0;
      const st = Math.max(0, tot - ch - this.scroll);
      const vis = all.slice(st, st + ch);
      for (let i = 0; i < ch; i++) {
        const l = mk();
        l.pad(2);
        let tx = vis[i] || '';
        if (vl(tx) > iw) tx = fit(tx, iw);
        l.add(tx + R);
        push(l);
      }
    } else if (this.tab === 'c') {
      const tot = this.logs.length;
      const mx = Math.max(0, tot - ch);
      if (this.cscroll > mx) this.cscroll = mx;
      if (this.cscroll < 0) this.cscroll = 0;
      const st = Math.max(0, tot - ch - this.cscroll);
      const ls = this.logs.slice(st, st + ch);
      for (let i = 0; i < ch; i++) {
        const l = mk();
        l.pad(2);
        let tx = ls[i] || '';
        if (vl(tx) > iw) tx = fit(tx, iw);
        l.add(C.t(tx) + R);
        push(l);
      }
    } else {
      const shs = this.sub === 'home';
      const ph = shs ? 5 : 2;
      const lh = Math.max(5, ch - ph);
      const inn = lh - 1;
      const hd = mk();
      hd.pad(2);
      const ti = ' The List ';
      const cst = Math.max(3, Math.floor((cs - ti.length) / 2));
      hd.to(cst);
      hd.add(B + C.w(ti));
      const sb = [{ n: 'Home', v: 'home' }, { n: 'Script', v: 'script' }];
      const rr = sb.map((x) => ({
        n: x.n,
        a: this.sub === x.v,
        h: { ty: 'sub', v: x.v }
      }));
      rr.push({ n: '▲', h: { ty: 'scroll', d: -1 } });
      rr.push({ n: '▼', h: { ty: 'scroll', d: 1 } });
      const rw = rr.reduce((a, x) => a + x.n.length + 2, 0);
      const rsx = re - rw - 1;
      hd.to(rsx);
      for (const x of rr) {
        hd.add(' ');
        hd.add(x.a ? B + C.w(x.n) : C.d(x.n + R), x.h);
        hd.add(' ');
      }
      hd.to(re);
      hd.add(R);
      push(hd);

      if (shs) {
        const tot = this.tracks.length;
        const mx = Math.max(0, tot - inn);
        if (this.tscroll > mx) this.tscroll = mx;
        if (this.tscroll < 0) this.tscroll = 0;
        const sh = this.tracks.slice(this.tscroll, this.tscroll + inn);
        for (let i = 0; i < inn; i++) {
          const tr = sh[i];
          const l = mk();
          const is = tr && tr.id === this.curId;
          l.pad(2);
          if (!tr) {
            l.to(re);
            l.add(R);
            push(l);
            continue;
          }
          const ix = this.tscroll + i;
          const ac = (ch) => rgb(180, 180, 190, ch);
          l.add(ac('▲'), ix > 0 ? { ty: 'act', v: 'up', arg: tr.id } : null);
          l.add(ac('▼'), ix < tot - 1 ? { ty: 'act', v: 'down', arg: tr.id } : null);
          l.add('  ');
          l.add((is ? B : '') + rgb(120, 170, 255, ft(tr.dur).padStart(5, ' ') + '  '));
          const rw2 = 6;
          const mw = Math.max(6, re - l.c - rw2 - 2);
          let t = String(tr.title);
          if (vl(t) > mw) t = t.slice(0, Math.max(1, mw - 1)) + '…';
          const lb = (is ? '▶ ' : '') + t;
          l.add(is ? B + rgb(255, 255, 255, lb) : rgb(235, 235, 235, lb), { ty: 'act', v: 'play', arg: tr.id });
          l.to(re);
          l.add(R);
          push(l);
        }
      } else {
        for (let i = 0; i < inn; i++) {
          const l = mk();
          l.pad(2);
          let t = this.subLines[i] || '';
          if (vl(t) > iw) t = fit(t, iw);
          l.add(C.t(t) + R);
          l.to(re);
          l.add(R);
          push(l);
        }
      }

      const dur = this.dur || 0;
      let cp = this.seek != null ? this.seek : this.pos || 0;
      if (this.playing && !this.paused) {
        const age = Math.max(0, (Date.now() - this.mAt) / 1000);
        cp += age * this.speed;
      }
      if (dur > 0) cp = Math.min(cp, dur);
      const ct = mk();
      ct.pad(2);
      const chip = (lb, act, v) => {
        const h = v ? { ty: 'act', v } : null;
        const x = ' ' + lb + ' ';
        ct.add(act ? B + rgb(255, 255, 255, x) : rgb(140, 140, 140, x), h);
        ct.add(' ');
      };
      chip('<<', false, 'prev');
      chip(this.playing && !this.paused ? 'PAUSE' : 'PLAY', this.playing && !this.paused, 'pause');
      chip('>>', false, 'next');
      ct.add('  ');
      chip('loop:' + (this.loop ? 'on' : 'off'), this.loop, 'loop');
      chip('shuffle:' + (this.shuffle ? 'on' : 'off'), this.shuffle, 'shuffle');
      chip('voice:off', false, null);
      ct.to(re);
      ct.add(R);
      push(ct);

      const tl = mk();
      tl.pad(2);
      tl.add(rgb(120, 170, 255, ft(cp) + ' '));
      const bw = Math.max(10, re - tl.c - ft(dur).length - 4);
      const fnn = dur > 0 ? Math.round((cp / Math.max(0.001, dur)) * bw) : 0;
      let bs = '';
      for (let i = 0; i < bw; i++) {
        if (i === Math.min(bw - 1, Math.max(0, fnn))) bs += '\x1b[97m●';
        else if (i < fnn) bs += rgb(150, 150, 150, '─');
        else bs += rgb(68, 68, 68, '─');
      }
      tl.add(bs + R, { ty: 'sl', k: 'seek', mn: 0, mx: Math.max(1, dur) });
      tl.add(' ' + rgb(120, 170, 255, ft(dur)) + R);
      tl.to(re);
      tl.add(R);
      push(tl);

      const sl = (lb, k, v, mn, mx, dsp) => {
        const l = mk();
        l.pad(2);
        l.add(C.d(lb.padEnd(6, ' ')));
        const dp = ' ' + dsp + ' ';
        const bw2 = Math.max(10, re - l.c - dp.length - 1);
        const t = mx > mn ? Math.max(0, Math.min(1, (v - mn) / (mx - mn))) : 0;
        const thb = Math.round(t * (bw2 - 1));
        l.add(scan(bw2, thb, this.anim || 0) + R, { ty: 'sl', k, mn, mx });
        l.add(dp + R);
        l.to(re);
        l.add(R);
        push(l);
      };
      if (shs) {
        sl('speed', 'speed', this.speed, 0.5, 2, this.speed.toFixed(2) + 'x');
        sl('pitch', 'pitch', this.pitch, 0.5, 2, this.pitch.toFixed(2));
        sl('vol', 'vol', this.vol, 0, 2, Math.round(this.vol * 100) + '%');
      }
    }

    while (fr.length < ch) fr.push('');
    const pd = cs < 44 ? 1 : 2;
    const bw = cs - 2;
    const br = (x) => {
      const w = vl(strip(x));
      return ' ' + ' '.repeat(pd) + x + ' '.repeat(Math.max(0, bw - 1 - pd - w)) + R;
    };
    fr.push('');
    fr.push(' '.repeat(bw) + R);
    let ct;
    if (this.input) {
      ct = '\x1b[97m' + mc(this.input) + '\x1b[97m█';
      if (vl(strip(ct)) > bw - 1 - pd) ct = fit(ct, bw - 1 - pd);
    } else {
      let ph = 'type message...';
      if (this.tab === 'c') ph = 'type console command';
      if (this.tab === 'b') ph = this.sub === 'home' ? 'paste track url and press enter' : 'type script command';
      ct = '\x1b[90m' + ph;
    }
    fr.push(br(ct));
    const iy = fr.length - 1;
    this.hot.push({ y: iy, x1: 0, x2: cs - 1, ty: 'focus', v: 'input' });
    if (this.tab === 'b' && this.sub === 'home') {
      const tr = this.title ? mc(this.title) + '\x1b[97m█' : '';
      let nc;
      if (tr) {
        nc = '\x1b[97m' + tr;
        if (vl(strip(nc)) > bw - 1 - pd) nc = fit(nc, bw - 1 - pd);
      } else nc = '\x1b[90mtrack title (optional)';
      fr.push(br(nc));
      const ny = fr.length - 1;
      this.hot.push({ y: ny, x1: 0, x2: cs - 1, ty: 'focus', v: 'title' });
    }
    fr.push('');
    fr.push('');

    const tr = mk();
    tr.pad(3);
    const tp = {};
    for (let i = 0; i < this.tabs.length; i++) {
      const x = this.tabs[i];
      if (i > 0) tr.add('   ');
      const px = tr.c;
      tp[x.k] = { x: px, w: x.n.length };
      tr.add(this.tab === x.k ? B + C.w(x.n) : C.d(x.n), { ty: 'tab', v: x.k });
    }
    push(tr);
    const tpos = tp[this.tab];
    fr.push(' '.repeat(tpos.x) + rgb(255, 255, 255, '▔'.repeat(tpos.w)) + R);

    while (fr.length < rs) fr.push('');
    let ls = fr.slice(0, rs);
    const aw = Math.max(10, cs - 1);
    const ar = art(Date.now(), aw, rs);
    for (let y = 0; y < rs; y++) ls[y] = comp(ls[y] || '', ar, y, aw);
    if (this.sel) selSt(ls, this.sel, Math.max(10, cs - 1), rs);
    return ls.map((l) => (l.endsWith(R) ? l : l + R)).join('\n') + R;
  }

  run() {
    if (!this.alt) return;
    const cs = Math.max(20, process.stdout.columns || 100);
    const ls = this.frame().split('\n').map((l) => (l.endsWith(R) ? l : l + R));
    let out = '\x1b[?2026h' + R;
    for (let i = 0; i < ls.length; i++) {
      const ln = B + fit(ls[i], cs - 1).replace(/\x1b\[0m/g, '\x1b[0m\x1b[1m') + R;
      out += '\x1b[' + (i + 1) + ';1H' + ln + '\x1b[K';
    }
    process.stdout.write(out + '\x1b[0J\x1b[?2026l');
  }
}

module.exports = { Ui };

if (require.main === module) {
  const u = new Ui();
  u.enter();
  const stop = () => {
    u.leave();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
