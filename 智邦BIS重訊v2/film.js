import { clamp, lerp, seg } from '/core/lib.js';
import { MAIN_DUR, SEGMENTS, NARRATION } from './timeline.js';

// Fixed Swiss Editorial Motion Graphics Palette (紹年股神)
const C = {
  bg:            '#0F172A',
  surface:       '#162033',
  surfaceElev:   '#1E293B',
  surfaceInset:  '#0B1324',
  text:          '#F8FAFC',
  textMuted:     '#94A3B8',
  textDim:       '#64748B',
  cyan:          '#38BDF8',
  cyanSoft:      'rgba(56, 189, 248, 0.13)',
  cyanBorder:    'rgba(56, 189, 248, 0.52)',
  amber:         '#F59E0B',
  amberSoft:     'rgba(245, 158, 11, 0.14)',
  amberBorder:   'rgba(245, 158, 11, 0.62)',
  emerald:       '#34D399',
  emeraldSoft:   'rgba(52, 211, 153, 0.14)',
  emeraldBorder: 'rgba(52, 211, 153, 0.58)',
  grid:          'rgba(148, 163, 184, 0.055)',
  gridFine:      'rgba(148, 163, 184, 0.032)',
  gridStrong:    'rgba(148, 163, 184, 0.20)',
  border:        'rgba(148, 163, 184, 0.24)',
};

const FONT_ZH = '"Noto Sans TC", "PingFang TC", "Hiragino Sans CNS", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const SX0 = 60;
const SX1 = 920;
const SW = SX1 - SX0; // 860
const CX = (SX0 + SX1) / 2; // 490

function cubicBezier(p1x, p1y, p2x, p2y) {
  return (x) => {
    x = clamp(x, 0, 1);
    if (x === 0 || x === 1) return x;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 12; i++) {
      t = 0.5 * (lo + hi);
      const u = 1 - t;
      const bx = 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t;
      if (bx < x) lo = t; else hi = t;
    }
    const u = 1 - t;
    return 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t;
  };
}
const swiss = cubicBezier(0.7, 0, 0.2, 1);
const easeOut = cubicBezier(0.16, 1, 0.3, 1);

function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTopBar(ctx, x, y, w, h, r, color, thick = 8) {
  ctx.save();
  rrect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, thick);
  ctx.restore();
}

// Parallax animated background grid + floating subtle data nodes
function drawGrid(ctx, W, H, t) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // Very subtle ambient radial tint behind safe stage
  const g = ctx.createRadialGradient(CX, 760, 80, CX, 760, 760);
  g.addColorStop(0, 'rgba(56, 189, 248, 0.055)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Gently drifting fine grid
  const ox = (t * 8) % 60;
  const oy = (t * 5) % 60;
  ctx.save();
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -60 + ox; x < W + 60; x += 60) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = -60 + oy; y < H + 60; y += 60) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  // Safe-stage grid lines
  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let x = SX0; x <= SX1; x += SW / 4) {
    ctx.moveTo(x + 0.5, 180);
    ctx.lineTo(x + 0.5, 1540);
  }
  ctx.stroke();

  // Subtle floating circuit nodes (ambient life)
  const nodes = [
    [110, 260, 0.3], [880, 320, 0.5], [140, 1280, 0.4],
    [870, 1180, 0.6], [70, 760, 0.25], [910, 710, 0.35],
    [490, 1520, 0.3], [280, 500, 0.2], [720, 960, 0.25],
  ];
  nodes.forEach(([bx, by, spd], i) => {
    const px = bx + Math.sin(t * spd + i * 1.3) * 14;
    const py = by + Math.cos(t * spd * 0.8 + i * 2.1) * 18;
    const a = 0.14 + 0.10 * Math.sin(t * 1.6 + i);
    ctx.fillStyle = `rgba(56, 189, 248, ${a})`;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Registration crosshairs
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1.5;
  for (const [cx, cy] of [[SX0, 180], [SX1, 180], [SX0, 1540], [SX1, 1540]]) {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeader(ctx, t, activeSeg) {
  const pct = clamp(t / MAIN_DUR, 0, 1);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.fillRect(SX0, 186, SW, 5);
  const barColor = (activeSeg.id === 's4' || activeSeg.id === 's5') ? C.emerald : (activeSeg.id === 's1' ? C.amber : C.cyan);
  ctx.fillStyle = barColor;
  ctx.fillRect(SX0, 186, SW * pct, 5);

  // Subtle moving shimmer tip on progress bar
  const tipX = SX0 + SW * pct;
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.75;
  ctx.fillRect(Math.max(SX0, tipX - 6), 185, 6, 7);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `600 21px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'left';
  ctx.fillText('紹年股神 // BIS ENTITY LIST', SX0, 224);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.textMuted;
  ctx.fillText(`${activeSeg.num} / 05 · ${activeSeg.label}`, SX1, 224);
  ctx.restore();
}

function drawBadge(ctx, x, y, text, color, bg) {
  ctx.save();
  ctx.font = `600 20px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 28;
  rrect(ctx, x, y, pw, 38, 8);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 14, y + 19);
  ctx.restore();
  return pw;
}

function drawCard(ctx, x, y, w, h, accentColor = C.cyan, opts = {}) {
  ctx.save();
  rrect(ctx, x, y, w, h, 18);
  ctx.fillStyle = opts.bg || C.surface;
  ctx.fill();
  ctx.strokeStyle = opts.border || C.border;
  ctx.lineWidth = opts.lw || 1.5;
  ctx.stroke();
  if (accentColor) {
    drawTopBar(ctx, x, y, w, h, 18, accentColor, 7);
  }
  ctx.restore();
}

// ── Minimalist Swiss Vector Icons ───────────────────────────────────────────
function drawWarehouseIcon(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  // Roof + body
  ctx.beginPath();
  ctx.moveTo(0, s * 0.42);
  ctx.lineTo(s * 0.5, s * 0.08);
  ctx.lineTo(s, s * 0.42);
  ctx.lineTo(s, s * 0.92);
  ctx.lineTo(0, s * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Shutter door
  ctx.strokeRect(s * 0.24, s * 0.54, s * 0.52, s * 0.38);
  for (let i = 1; i <= 2; i++) {
    const yy = s * (0.54 + i * 0.125);
    ctx.beginPath(); ctx.moveTo(s * 0.24, yy); ctx.lineTo(s * 0.76, yy); ctx.stroke();
  }
  ctx.restore();
}

function drawTruckIcon(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  // Container box
  ctx.fillRect(0, s * 0.22, s * 0.62, s * 0.44);
  ctx.strokeRect(0, s * 0.22, s * 0.62, s * 0.44);
  // Cab
  ctx.beginPath();
  ctx.moveTo(s * 0.62, s * 0.34);
  ctx.lineTo(s * 0.84, s * 0.34);
  ctx.lineTo(s * 0.96, s * 0.50);
  ctx.lineTo(s * 0.96, s * 0.66);
  ctx.lineTo(s * 0.62, s * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wheels
  ctx.fillStyle = C.bg;
  for (const wx of [s * 0.20, s * 0.78]) {
    ctx.beginPath(); ctx.arc(wx, s * 0.70, s * 0.11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawShieldCheckIcon(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.82, -r * 0.62);
  ctx.lineTo(r * 0.72, r * 0.24);
  ctx.quadraticCurveTo(0, r * 1.02, 0, r * 1.02);
  ctx.quadraticCurveTo(0, r * 1.02, -r * 0.72, r * 0.24);
  ctx.lineTo(-r * 0.82, -r * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Check
  ctx.beginPath();
  ctx.moveTo(-r * 0.32, 0);
  ctx.lineTo(-r * 0.06, r * 0.28);
  ctx.lineTo(r * 0.36, -r * 0.22);
  ctx.stroke();
  ctx.restore();
}

function drawCornerBrackets(ctx, x, y, w, h, len, color, lw = 3) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
  ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
  ctx.moveTo(x, y + h - len); ctx.lineTo(x, y + h); ctx.lineTo(x + len, y + h);
  ctx.moveTo(x + w - len, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
  ctx.restore();
}

function drawSubtitle(ctx, t) {
  const item = NARRATION.find(n => t >= n.t0 - 0.12 && t <= n.t1 + 0.18);
  if (!item) return;
  const fadeIn = clamp((t - (item.t0 - 0.12)) / 0.18, 0, 1);
  const fadeOut = clamp(((item.t1 + 0.18) - t) / 0.22, 0, 1);
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const bx = SX0 + 10;
  const bw = SW - 20;
  const by = 1384;
  const bh = 112;
  rrect(ctx, bx, by, bw, bh, 14);
  ctx.fillStyle = 'rgba(11, 19, 36, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 36px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.lines[0], CX, by + 35);
  ctx.fillText(item.lines[1], CX, by + 79);
  ctx.restore();
}

// ── Scene 1: HOOK with Document Scanner Beam (0.0 – 11.55s) ─────────────────
function drawS1(ctx, lt) {
  const pTitle = easeOut(seg(lt, 0.0, 0.55));
  const pCard = swiss(seg(lt, 0.35, 1.0));
  const pScan = clamp((lt - 0.8) / 1.5, 0, 1);
  const pMatch = easeOut(seg(lt, 2.25, 2.85));
  const pulse = 0.5 + 0.5 * Math.sin(lt * 5.2);

  ctx.save();
  ctx.globalAlpha = pTitle;
  ctx.translate(0, lerp(28, 0, pTitle));
  drawBadge(ctx, SX0, 290, 'BIS ENTITY LIST ALERT', C.amber, C.amberSoft);
  ctx.font = `900 64px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('華運列管別名', SX0, 352);
  ctx.fillStyle = C.amber;
  ctx.fillText('竟撞名智邦科技？', SX0, 434);
  ctx.restore();

  // Main BIS entry card
  ctx.save();
  ctx.globalAlpha = pCard;
  ctx.translate(0, lerp(36, 0, pCard));
  const cy = 558;
  const ch = 438;
  drawCard(ctx, SX0, cy, SW, ch, C.amber, { border: C.amberBorder });

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('U.S. DEPT. OF COMMERCE · BIS ENTRY SCAN', SX0 + 34, cy + 34);

  // Subtle decorative document lines icon on top-right
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 2;
  rrect(ctx, SX1 - 86, cy + 28, 52, 62, 6);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(SX1 - 74, cy + 44 + i * 11);
    ctx.lineTo(SX1 - 46 - (i === 3 ? 10 : 0), cy + 44 + i * 11);
    ctx.stroke();
  }
  ctx.restore();

  ctx.font = `500 21px ${FONT_MONO}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('ENTITY NAME', SX0 + 34, cy + 92);
  ctx.font = `700 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('華運國際物流', SX0 + 34, cy + 124);
  ctx.font = `400 22px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('Fortune Global Logistics Co.', SX0 + 34, cy + 172);

  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(SX0 + 34, cy + 224); ctx.lineTo(SX1 - 34, cy + 224);
  ctx.stroke();

  ctx.font = `600 22px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('a.k.a. ALIAS FIELD（別名欄位）', SX0 + 34, cy + 252);

  const ax = SX0 + 34, ay = cy + 294, aw = SW - 68, ah = 96;
  rrect(ctx, ax, ay, aw, ah, 12);
  ctx.fillStyle = C.amberSoft;
  ctx.fill();
  ctx.strokeStyle = `rgba(245, 158, 11, ${lerp(0.42, 0.95, pulse * pMatch)})`;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (pMatch > 0.1) {
    drawCornerBrackets(ctx, ax - 6, ay - 6, aw + 12, ah + 12, 18, C.amber, 3);
  }

  ctx.font = `600 26px ${FONT_MONO}`;
  ctx.fillStyle = C.text;
  ctx.textBaseline = 'middle';
  ctx.fillText('Accton Technology Corporation', ax + 24, ay + ah / 2);

  // Moving scanner beam during scan phase
  if (lt >= 0.7 && lt <= 2.4) {
    const sy = lerp(cy + 80, ay + ah - 10, swiss(pScan));
    const beam = ctx.createLinearGradient(0, sy - 42, 0, sy + 6);
    beam.addColorStop(0, 'rgba(245, 158, 11, 0)');
    beam.addColorStop(1, 'rgba(245, 158, 11, 0.34)');
    ctx.fillStyle = beam;
    ctx.fillRect(SX0 + 18, sy - 42, SW - 36, 48);
    ctx.fillStyle = C.amber;
    ctx.fillRect(SX0 + 18, sy, SW - 36, 3);
  }
  ctx.restore();

  // Flowing pulse connector + Comparison card
  ctx.save();
  ctx.globalAlpha = pMatch;
  ctx.translate(0, lerp(24, 0, pMatch));
  // Animated dashed connector with moving dot
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(CX, 996); ctx.lineTo(CX, 1060);
  ctx.stroke();
  ctx.setLineDash([]);
  const dotY = lerp(998, 1058, (lt * 1.4) % 1);
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath(); ctx.arc(CX, dotY, 5.5, 0, Math.PI * 2); ctx.fill();

  drawCard(ctx, SX0, 1060, SW, 210, C.cyan, { border: C.cyanBorder });
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('MATCH ALERT · IDENTICAL STRING', SX0 + 34, 1094);

  ctx.font = `700 35px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('智邦科技股份有限公司', SX0 + 34, 1134);

  ctx.font = `500 24px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('Accton Technology Corporation', SX0 + 34, 1188);
  ctx.restore();
}

// ── Scene 2: CLARIFY with Severing Equity Link Graph (11.55 – 24.30s) ───────
function drawS2(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pDiag = swiss(seg(lt, 0.3, 0.95));
  const pCut = easeOut(seg(lt, 1.0, 1.5));
  const pItems = [
    easeOut(seg(lt, 1.5, 2.0)),
    easeOut(seg(lt, 4.4, 4.9)),
    easeOut(seg(lt, 7.6, 8.1)),
  ];
  // Active focus cycles across the 3 checklist items
  const focusIdx = lt < 4.4 ? 0 : (lt < 7.6 ? 1 : 2);

  ctx.save();
  ctx.globalAlpha = pHead;
  drawBadge(ctx, SX0, 290, '19日 18:00 重大訊息澄清', C.cyan, C.cyanSoft);
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('智邦非屬列管清單', SX0, 354);
  ctx.font = `500 27px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('獨立運作台灣上市公司・徹底切割控制關係', SX0, 430);
  ctx.restore();

  // Separated entities diagram with animated severing link
  ctx.save();
  ctx.globalAlpha = pDiag;
  const cw = 356, ch = 220, cy = 524;
  const lx = SX0, rx = SX1 - cw;

  // Fading dashed lines before cut
  ctx.strokeStyle = `rgba(148, 163, 184, ${lerp(0.65, 0.08, pCut)})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 6]);
  for (const dy of [70, 110, 150]) {
    ctx.beginPath();
    ctx.moveTo(lx + cw, cy + dy);
    ctx.lineTo(rx, cy + dy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  drawCard(ctx, lx, cy, cw, ch, C.emerald, { border: C.emeraldBorder });
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NOT LISTED', lx + 24, cy + 28);
  ctx.font = `900 40px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('智邦科技', lx + 24, cy + 68);
  ctx.font = `500 21px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('獨立台灣上市公司', lx + 24, cy + 132);
  ctx.fillText('非別名 / 非子公司', lx + 24, cy + 168);

  drawCard(ctx, rx, cy, cw, ch, C.amber, { border: C.amberBorder });
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('BIS ENTITY LIST', rx + 24, cy + 28);
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('華運國際物流', rx + 24, cy + 72);
  ctx.font = `400 19px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('Fortune Global', rx + 24, cy + 132);
  ctx.fillText('Logistics Co.', rx + 24, cy + 162);

  // Center sever barrier
  ctx.save();
  ctx.globalAlpha = pCut;
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(CX, cy + 12); ctx.lineTo(CX, cy + ch - 12);
  ctx.stroke();
  ctx.setLineDash([]);

  const ringR = lerp(22, 34, pCut);
  ctx.beginPath();
  ctx.arc(CX, cy + ch / 2, ringR, 0, Math.PI * 2);
  ctx.fillStyle = C.bg;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('≠', CX, cy + ch / 2 + 1);
  ctx.restore();
  ctx.restore();

  // Checklist with dynamic Focus highlighting
  const checks = [
    { k: 'NO EQUITY',    title: '無任何股權投資',     sub: '不存在相互持股或投資關係' },
    { k: 'NO OWNERSHIP', title: '無所有權與經營管理', sub: '董事與管理階層完全獨立' },
    { k: 'NO CONTROL',   title: '無實質控制關係',     sub: '非關係企業、非母子公司' },
  ];
  checks.forEach((it, i) => {
    const p = pItems[i];
    const isFocus = (i === focusIdx);
    const yy = 805 + i * 164;
    ctx.save();
    ctx.globalAlpha = p * (isFocus ? 1.0 : 0.62);
    ctx.translate(lerp(-24, 0, p), 0);
    drawCard(ctx, SX0, yy, SW, 136, isFocus ? C.emerald : C.cyan, {
      border: isFocus ? C.emeraldBorder : C.border,
      lw: isFocus ? 2.2 : 1.2,
    });

    ctx.beginPath();
    ctx.arc(SX0 + 54, yy + 68, 27, 0, Math.PI * 2);
    ctx.fillStyle = C.emeraldSoft;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.fillStyle = C.emerald;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('0', SX0 + 54, yy + 69);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = isFocus ? C.emerald : C.cyan;
    ctx.fillText(it.k, SX0 + 102, yy + 24);
    ctx.font = `700 32px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(it.title, SX0 + 102, yy + 52);
    ctx.font = `400 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(it.sub, SX0 + 102, yy + 94);
    ctx.restore();
  });
}

// ── Scene 3: SCOPE with Icons + Moving Truck + Focus Switch (24.30 – 38.95s) ─
function drawS3(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pC1 = swiss(seg(lt, 0.35, 1.0));
  const pC2 = swiss(seg(lt, 1.1, 1.8));
  const pFoot = easeOut(seg(lt, 2.2, 2.8));

  // Focus switches from Contract 1 (0–8.2s) to Contract 2 (8.2s+)
  const f1 = lt < 8.2 ? 1.0 : 0.62;
  const f2 = lt >= 8.2 ? 1.0 : 0.62;

  ctx.save();
  ctx.globalAlpha = pHead;
  drawBadge(ctx, SX0, 290, 'ARM\'S-LENGTH TRANSACTIONS', C.cyan, C.cyanSoft);
  ctx.font = `900 56px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('商業往來僅兩項合約', SX0, 354);
  ctx.font = `500 27px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('皆屬依獨立交易原則簽訂之一般委外業務', SX0, 430);
  ctx.restore();

  // Contract 1: Warehouse Lease + vector icon
  ctx.save();
  ctx.globalAlpha = pC1 * f1;
  ctx.translate(0, lerp(28, 0, pC1));
  drawCard(ctx, SX0, 515, SW, 325, lt < 8.2 ? C.amber : C.cyan, {
    border: lt < 8.2 ? C.amberBorder : C.border,
    lw: lt < 8.2 ? 2.2 : 1.3,
  });

  drawWarehouseIcon(ctx, SX1 - 122, 558, 76, lt < 8.2 ? C.amber : C.cyan);

  drawBadge(ctx, SX0 + 34, 552, 'CONTRACT 01 · 倉庫租賃', C.cyan, C.cyanSoft);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('桃園市大園區', SX0 + 34, 612);
  ctx.font = `700 40px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('航翔路 9 號及 85 號', SX0 + 34, 666);

  rrect(ctx, SX0 + 34, 742, SW - 68, 64, 10);
  ctx.fillStyle = C.emeraldSoft;
  ctx.fill();
  ctx.strokeStyle = C.emeraldBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `600 23px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.textBaseline = 'middle';
  ctx.fillText('✓ 已依法公告揭露｜2025 / 12 / 18', SX0 + 56, 774);
  ctx.restore();

  // Contract 2: Logistics + animated moving container truck along route line
  ctx.save();
  ctx.globalAlpha = pC2 * f2;
  ctx.translate(0, lerp(28, 0, pC2));
  drawCard(ctx, SX0, 875, SW, 325, lt >= 8.2 ? C.cyan : C.border, {
    border: lt >= 8.2 ? C.cyanBorder : C.border,
    lw: lt >= 8.2 ? 2.2 : 1.3,
  });

  drawBadge(ctx, SX0 + 34, 912, 'CONTRACT 02 · 委外運輸', C.cyan, C.cyanSoft);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('報關及運輸承攬合約', SX0 + 34, 970);

  // Moving route lane
  const rx0 = SX0 + 52, rx1 = SX1 - 52, ry = 1072;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(rx0, ry); ctx.lineTo(rx1, ry);
  ctx.stroke();
  ctx.setLineDash([]);

  // Flowing truck icon
  const truckT = (lt * 0.22) % 1;
  const tx = lerp(rx0, rx1 - 68, truckT);
  drawTruckIcon(ctx, tx, ry - 52, 68, C.cyan);

  // Route endpoint labels
  ctx.font = `600 22px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText('國內貨櫃運輸服務', rx0, 1110);
  ctx.textAlign = 'right';
  ctx.fillText('進出口報關承攬', rx1, 1110);
  ctx.restore();

  // Footer note
  ctx.save();
  ctx.globalAlpha = pFoot;
  rrect(ctx, SX0, 1236, SW, 80, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `500 25px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('除此之外，無任何合資、代工或控制關係', CX, 1276);
  ctx.restore();
}

// ── Scene 4: ACTION with Supply-Chain Reroute Animation (38.95 – 57.45s) ────
function drawS4(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pStep1 = swiss(seg(lt, 0.35, 1.0));
  const pReroute = easeOut(seg(lt, 1.2, 2.3));
  const pStep2 = swiss(seg(lt, 9.6, 10.25));
  const pulse = 0.5 + 0.5 * Math.sin(lt * 4.5);

  ctx.save();
  ctx.globalAlpha = pHead;
  drawBadge(ctx, SX0, 290, 'RESPONSE & NEXT STEPS', C.emerald, C.emeraldSoft);
  ctx.font = `900 56px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('智邦兩大因應行動', SX0, 354);
  ctx.font = `500 27px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('先穩住營運合規，再啟動美國法律更正程序', SX0, 430);
  ctx.restore();

  // Step 1: Operational Isolation + Reroute diagram
  ctx.save();
  ctx.globalAlpha = pStep1;
  drawCard(ctx, SX0, 512, SW, 372, C.emerald, { border: C.emeraldBorder });

  drawShieldCheckIcon(ctx, SX1 - 68, 578, 30, C.emerald);

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STEP 01 · IMMEDIATE ISOLATION', SX0 + 34, 548);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('立即啟動營運隔離', SX0 + 34, 588);

  // Mini animated reroute diagram inside card
  const ox = SX0 + 115, oy = 716;
  const rxLineEnd = SX1 - 210;
  const rxLabelX = SX1 - 192;
  const ryTop = 682;
  const ryBot = 758;

  // Halted route (dimmed amber)
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(rxLineEnd, ryTop); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `600 20px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('華運（已暫停）', rxLabelX, ryTop);

  // Active compliant route (emerald with flowing particle)
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(lerp(ox, rxLineEnd, pReroute), lerp(oy, ryBot, pReroute));
  ctx.stroke();
  if (pReroute > 0.8) {
    const pt = (lt * 0.85) % 1;
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.arc(lerp(ox, rxLineEnd - 10, pt), lerp(oy, ryBot, pt), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = C.emerald;
  ctx.fillText('合規物流接替', rxLabelX, ryBot);

  // Source node
  ctx.beginPath(); ctx.arc(ox - 12, oy, 16, 0, Math.PI * 2);
  ctx.fillStyle = C.cyanSoft; ctx.fill();
  ctx.strokeStyle = C.cyan; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.font = `700 18px ${FONT_ZH}`; ctx.fillStyle = C.text;
  ctx.textAlign = 'right';
  ctx.fillText('智邦', ox - 38, oy);

  // Status pill
  rrect(ctx, SX0 + 34, 800, SW - 68, 56, 10);
  ctx.fillStyle = `rgba(52, 211, 153, ${lerp(0.12, 0.22, pulse)})`;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = `700 28px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'center';
  ctx.fillText('✓ 公司整體營運不受影響', CX, 828);
  ctx.restore();

  // Step 2: Legal Correction
  ctx.save();
  ctx.globalAlpha = lerp(0.55, 1.0, pStep2);
  ctx.translate(0, lerp(18, 0, pStep2));
  drawCard(ctx, SX0, 922, SW, 360, C.cyan, {
    border: pStep2 > 0.2 ? C.cyanBorder : C.border,
    lw: pStep2 > 0.2 ? 2.2 : 1.3,
  });
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STEP 02 · LEGAL CORRECTION', SX0 + 34, 960);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('委任美國出口管制顧問', SX0 + 34, 1002);

  rrect(ctx, SX0 + 34, 1074, SW - 68, 170, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('TARGET: BIS ERC（最終用戶審查委員會）', SX0 + 58, 1106);
  ctx.font = `700 28px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('申請自 Fortune Global Logistics Co.', SX0 + 58, 1150);
  ctx.fillText('條目之「別名欄位」移除本公司名稱', SX0 + 58, 1194);
  ctx.restore();
}

// ── Scene 5: SUMMARY with Gradient Area Chart + Rolling Counter (57.45–76.15s)
function drawS5(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pChart = swiss(seg(lt, 0.35, 1.0));
  const pLine = easeOut(seg(lt, 1.0, 4.6));
  const pStat = easeOut(seg(lt, 4.3, 5.0));
  const pTip = swiss(seg(lt, 7.6, 8.3));
  const ping = (lt * 0.9) % 1;

  // Rolling price counter synced to trajectory
  let displayPrice = 1890;
  let displayColor = C.cyan;
  if (pLine < 0.50) {
    displayPrice = Math.round(lerp(1890, 1512, pLine / 0.50));
    displayColor = pLine > 0.2 ? C.amber : C.cyan;
  } else {
    displayPrice = Math.round(lerp(1512, 1875, (pLine - 0.50) / 0.50));
    displayColor = C.emerald;
  }

  ctx.save();
  ctx.globalAlpha = pHead;
  drawBadge(ctx, SX0, 290, 'TAKEAWAY · 2345 智邦', C.amber, C.amberSoft);
  ctx.font = `900 54px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('烏龍消息仍跌近 20%', SX0, 354);
  ctx.font = `700 40px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.fillText('12/31 強勢拉漲停收復', SX0, 428);
  ctx.restore();

  // Gradient Area Chart card
  ctx.save();
  ctx.globalAlpha = pChart;
  drawCard(ctx, SX0, 514, SW, 444, C.cyan, { border: C.cyanBorder });

  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('PRICE REACTION · 2345.TW', SX0 + 34, 548);

  // Live rolling price readout (top-right inside card)
  ctx.font = `700 40px ${FONT_MONO}`;
  ctx.fillStyle = displayColor;
  ctx.textAlign = 'right';
  ctx.fillText(displayPrice.toLocaleString(), SX1 - 34, 538);

  const gx0 = SX0 + 68, gx1 = SX1 - 68;
  const gyTop = 656, gyBot = 824;

  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(gx0, gyTop); ctx.lineTo(gx1, gyTop);
  ctx.moveTo(gx0, gyBot); ctx.lineTo(gx1, gyBot);
  ctx.stroke();
  ctx.setLineDash([]);

  const pts = [
    [gx0, gyTop + 4],
    [lerp(gx0, gx1, 0.24), gyTop + 12],
    [lerp(gx0, gx1, 0.50), gyBot],
    [lerp(gx0, gx1, 0.72), lerp(gyBot, gyTop, 0.42)],
    [lerp(gx0, gx1, 0.88), lerp(gyBot, gyTop, 0.58)],
    [gx1, gyTop + 12],
  ];

  // Clipped progressive area fill + line
  ctx.save();
  ctx.beginPath();
  ctx.rect(gx0 - 12, gyTop - 36, (gx1 - gx0 + 24) * pLine, gyBot - gyTop + 70);
  ctx.clip();

  const areaGrad = ctx.createLinearGradient(0, gyTop, 0, gyBot + 24);
  areaGrad.addColorStop(0, 'rgba(52, 211, 153, 0.30)');
  areaGrad.addColorStop(1, 'rgba(52, 211, 153, 0.00)');
  ctx.fillStyle = areaGrad;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], gyBot + 20);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], gyBot + 20);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 6.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(pts[1][0], pts[1][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.stroke();
  ctx.restore();

  // Pre-event node
  ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 9, 0, Math.PI * 2);
  ctx.fillStyle = C.cyan; ctx.fill();
  ctx.font = `600 21px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('前高 1,890', pts[0][0] - 8, gyTop - 14);

  // Dip + recovery nodes with radar ping ring
  ctx.save();
  ctx.globalAlpha = pStat;
  ctx.beginPath(); ctx.arc(pts[2][0], pts[2][1], 11, 0, Math.PI * 2);
  ctx.fillStyle = C.amber; ctx.fill();
  ctx.font = `700 24px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('公布後急跌近 -20%', pts[2][0], gyBot + 16);

  // Radar ping on 12/31 node
  ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - ping) * 0.7})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pts[5][0], pts[5][1], lerp(12, 38, ping), 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath(); ctx.arc(pts[5][0], pts[5][1], 12, 0, Math.PI * 2);
  ctx.fillStyle = C.emerald; ctx.fill();
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('12/31 1,875 (+9.97%)', pts[5][0] + 10, gyTop - 12);

  rrect(ctx, SX0 + 34, 886, SW - 68, 48, 10);
  ctx.fillStyle = C.emeraldSoft;
  ctx.fill();
  ctx.font = `600 22px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2026/12/31 漲停 +170.00 元 · 完整收復前段跌幅', CX, 910);
  ctx.restore();
  ctx.restore();

  // Takeaway card
  ctx.save();
  ctx.globalAlpha = pTip;
  ctx.translate(0, lerp(24, 0, pTip));
  drawCard(ctx, SX0, 996, SW, 265, C.amber, { border: C.amberBorder });
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('CORE LESSON · 投資資訊判讀', SX0 + 34, 1032);

  ctx.font = `900 40px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('別因新聞標題就急著操作', SX0 + 34, 1076);

  ctx.font = `500 27px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('突發利空容易引發短線恐慌，下單前', SX0 + 34, 1144);
  ctx.fillStyle = C.cyan;
  ctx.fillText('務必先查證公司重訊與官方原始條目。', SX0 + 34, 1188);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = pTip * 0.85;
  ctx.font = `400 20px ${FONT_ZH}`;
  ctx.fillStyle = C.textDim;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('僅供產業與資訊判讀科普參考，不構成任何投資建議', CX, 1318);
  ctx.restore();
}

export function createFilm(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  function render(t) {
    t = clamp(t, 0, MAIN_DUR);
    const activeSeg = SEGMENTS.find(s => t >= s.t0 && t < s.t1) || SEGMENTS[SEGMENTS.length - 1];
    const lt = t - activeSeg.t0;

    drawGrid(ctx, W, H, t);
    drawHeader(ctx, t, activeSeg);

    if (activeSeg.id === 's1') drawS1(ctx, lt);
    else if (activeSeg.id === 's2') drawS2(ctx, lt);
    else if (activeSeg.id === 's3') drawS3(ctx, lt);
    else if (activeSeg.id === 's4') drawS4(ctx, lt);
    else drawS5(ctx, lt);

    drawSubtitle(ctx, t);
  }

  return {
    dur: MAIN_DUR,
    ev: SEGMENTS.map(s => ({ t: s.t0, label: s.label })),
    render,
  };
}
