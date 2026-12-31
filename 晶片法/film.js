import { clamp, lerp, seg } from '/core/lib.js';
import { CHAPTERS, NARRATION, TOTAL_DUR } from './timeline.js';

// Fixed Swiss Editorial Motion Graphics Palette (紹年股神)
const C = {
  bg:            '#0F172A', // Deep Slate Blue
  surface:       '#162033', // Card Surface
  surfaceElev:   '#1E293B', // Elevated Surface
  surfaceInset:  '#0B1324', // Inset Field
  text:          '#F8FAFC', // Off-white Primary Text
  textMuted:     '#94A3B8', // Muted Slate
  textDim:       '#64748B', // Subtle Slate
  cyan:          '#38BDF8', // Accent 1: Steel Cyan (info, nodes, neutral)
  cyanSoft:      'rgba(56, 189, 248, 0.12)',
  cyanBorder:    'rgba(56, 189, 248, 0.48)',
  amber:         '#F59E0B', // Accent 2: Amber Yellow (pivots, chip block, alerts, brush)
  amberSoft:     'rgba(245, 158, 11, 0.13)',
  amberBorder:   'rgba(245, 158, 11, 0.56)',
  emerald:       '#34D399', // Accent 3: Soft Emerald (truce, buffer, beneficiaries)
  emeraldSoft:   'rgba(52, 211, 153, 0.13)',
  emeraldBorder: 'rgba(52, 211, 153, 0.52)',
  grid:          'rgba(148, 163, 184, 0.06)',
  gridFine:      'rgba(148, 163, 184, 0.03)',
  gridStrong:    'rgba(148, 163, 184, 0.16)',
  border:        'rgba(148, 163, 184, 0.24)',
};

const FONT_ZH = '"Noto Sans TC", "PingFang TC", "Hiragino Sans CNS", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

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

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const chars = Array.from(String(text));
  const lines = [];
  let cur = '';
  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
      if (lines.length === maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return lines.length;
}

function drawTopBar(ctx, x, y, w, h, r, color, thick = 7) {
  ctx.save();
  rrect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, thick);
  ctx.restore();
}

function drawGrid(ctx, W, H) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  // Low-opacity fine grid
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 48; x < W; x += 48) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 48; y < H; y += 48) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  // 12-column Swiss editorial grid
  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const xL = 96 + i * 146;
    const xR = xL + 122;
    ctx.moveTo(xL + 0.5, 92); ctx.lineTo(xL + 0.5, H - 156);
    ctx.moveTo(xR + 0.5, 92); ctx.lineTo(xR + 0.5, H - 156);
  }
  ctx.stroke();

  // Registration crosses
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.beginPath();
  for (const x of [96, 534, 960, 1386, 1824]) {
    for (const y of [104, 480, 900]) {
      ctx.moveTo(x - 5, y + 0.5); ctx.lineTo(x + 5, y + 0.5);
      ctx.moveTo(x + 0.5, y - 5); ctx.lineTo(x + 0.5, y + 5);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawHeader(ctx, W, ch, localT) {
  if (ch.id === 'outro') return;
  const prog = clamp((ch.t0 + localT) / TOTAL_DUR, 0, 1);

  ctx.save();
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, 82.5);
  ctx.lineTo(1824, 82.5);
  ctx.stroke();

  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 82.5);
  ctx.lineTo(96 + 1728 * prog, 82.5);
  ctx.stroke();

  ctx.fillStyle = C.cyan;
  ctx.fillRect(96, 48, 8, 8);
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('紹年股神  //  US-CHINA CHIP & TRADE BRIEFING', 116, 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.text;
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillText(`CH${ch.num} / 07`, 1824, 52);
  ctx.fillStyle = C.textMuted;
  ctx.font = `500 15px ${FONT_ZH}`;
  ctx.fillText(`${ch.label}   ·`, 1712, 52);
  ctx.restore();
}

function drawChip(ctx, x, y, text, color, bg, fontSize = 14) {
  ctx.save();
  ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + 28;
  const h = 32;
  rrect(ctx, x, y, w, h, 4);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2);
  ctx.restore();
  return w;
}

function drawZhBadge(ctx, x, y, text, color, bg, fontSize = 16, h = 34) {
  ctx.save();
  ctx.font = `700 ${fontSize}px ${FONT_ZH}`;
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + 30;
  rrect(ctx, x, y, w, h, 6);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  return w;
}

function drawSubtitles(ctx, W, chId, localT, showSubs) {
  if (!showSubs || chId === 'outro') return;
  const list = NARRATION[chId] || [];
  const sub = list.find(s => localT >= s.t0 && localT < s.t1);
  if (!sub) return;
  const fadeIn = easeOut(seg(localT, sub.t0, sub.t0 + 0.16));
  const fadeOut = 1 - easeOut(seg(localT, sub.t1 - 0.16, sub.t1));
  const a = clamp(fadeIn * fadeOut, 0, 1);
  if (a <= 0.001) return;

  const barY = 922, barH = 116;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(11, 18, 33, 0.92)';
  ctx.fillRect(96, barY, W - 192, barH);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, barY + 0.5);
  ctx.lineTo(W - 96, barY + 0.5);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 28px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  if (sub.lines.length === 1) {
    ctx.fillText(sub.lines[0], W / 2, barY + barH / 2);
  } else {
    ctx.fillText(sub.lines[0], W / 2, barY + 38);
    ctx.fillText(sub.lines[1], W / 2, barY + 80);
  }
  ctx.restore();
}

function drawSectionHead(ctx, x, y, chipText, chipColor, chipBg, title, subtitle) {
  drawChip(ctx, x, y, chipText, chipColor, chipBg);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 44px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(title, x, y + 72);
  if (subtitle) {
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(subtitle, x, y + 116);
  }
}

function drawArrow(ctx, x1, y1, x2, y2, color, lw = 2.5, head = 10) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// VECTOR ICON LIBRARY (pure Swiss geometric Canvas 2D)
// =========================================================================
function drawChipIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  const b = s * 0.56;
  rrect(ctx, cx - b / 2, cy - b / 2, b, b, 6);
  ctx.stroke();
  rrect(ctx, cx - b * 0.24, cy - b * 0.24, b * 0.48, b * 0.48, 3);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  // Pins
  for (let i = -1; i <= 1; i++) {
    const off = i * b * 0.28;
    ctx.beginPath();
    ctx.moveTo(cx + off, cy - b / 2); ctx.lineTo(cx + off, cy - s * 0.48);
    ctx.moveTo(cx + off, cy + b / 2); ctx.lineTo(cx + off, cy + s * 0.48);
    ctx.moveTo(cx - b / 2, cy + off); ctx.lineTo(cx - s * 0.48, cy + off);
    ctx.moveTo(cx + b / 2, cy + off); ctx.lineTo(cx + s * 0.48, cy + off);
    ctx.stroke();
  }
  ctx.restore();
}

function drawChainIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  const pts = [-0.42, -0.14, 0.14, 0.42].map(f => cx + f * s);
  ctx.beginPath();
  ctx.moveTo(pts[0], cy);
  ctx.lineTo(pts[3], cy);
  ctx.stroke();
  pts.forEach((px, i) => {
    ctx.beginPath();
    ctx.arc(px, cy, i === 0 ? 8 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = i === 3 ? color : C.surface;
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawCloudShieldIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx - s * 0.2, cy + s * 0.04, s * 0.18, Math.PI * 0.5, Math.PI * 1.42);
  ctx.arc(cx + s * 0.0, cy - s * 0.12, s * 0.22, Math.PI * 1.02, Math.PI * 1.88);
  ctx.arc(cx + s * 0.22, cy + s * 0.04, s * 0.17, Math.PI * 1.5, Math.PI * 0.5);
  ctx.lineTo(cx - s * 0.2, cy + s * 0.22);
  ctx.closePath();
  ctx.stroke();
  // Inner lock shield
  const sw = s * 0.22, sh = s * 0.25;
  ctx.fillStyle = C.surface;
  ctx.beginPath();
  ctx.moveTo(cx, cy - sh * 0.45);
  ctx.lineTo(cx + sw * 0.55, cy - sh * 0.2);
  ctx.lineTo(cx + sw * 0.45, cy + sh * 0.35);
  ctx.lineTo(cx, cy + sh * 0.65);
  ctx.lineTo(cx - sw * 0.45, cy + sh * 0.35);
  ctx.lineTo(cx - sw * 0.55, cy - sh * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGearWrenchIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  const rOut = s * 0.36, rIn = s * 0.26;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 - 0.18;
    const a2 = (i / 8) * Math.PI * 2 + 0.18;
    const a3 = ((i + 0.5) / 8) * Math.PI * 2 - 0.18;
    const a4 = ((i + 0.5) / 8) * Math.PI * 2 + 0.18;
    if (i === 0) ctx.moveTo(cx + Math.cos(a1) * rOut, cy + Math.sin(a1) * rOut);
    else ctx.lineTo(cx + Math.cos(a1) * rOut, cy + Math.sin(a1) * rOut);
    ctx.lineTo(cx + Math.cos(a2) * rOut, cy + Math.sin(a2) * rOut);
    ctx.lineTo(cx + Math.cos(a3) * rIn, cy + Math.sin(a3) * rIn);
    ctx.lineTo(cx + Math.cos(a4) * rIn, cy + Math.sin(a4) * rIn);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  // Diagonal slash mark (maintenance restriction)
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.42, cy + s * 0.42);
  ctx.lineTo(cx + s * 0.42, cy - s * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawPhoneIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  rrect(ctx, cx - s * 0.28, cy - s * 0.46, s * 0.56, s * 0.92, 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.1, cy - s * 0.34);
  ctx.lineTo(cx + s * 0.1, cy - s * 0.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.33, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.04, s * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEvMotorIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  // Lightning bolt center
  ctx.beginPath();
  ctx.moveTo(cx + 3, cy - s * 0.28);
  ctx.lineTo(cx - 8, cy + 2);
  ctx.lineTo(cx + 1, cy + 2);
  ctx.lineTo(cx - 4, cy + s * 0.28);
  ctx.lineTo(cx + 9, cy - 3);
  ctx.lineTo(cx - 1, cy - 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWindTurbineIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.8;
  // Tower
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.06);
  ctx.lineTo(cx, cy + s * 0.44);
  ctx.moveTo(cx - s * 0.22, cy + s * 0.44);
  ctx.lineTo(cx + s * 0.22, cy + s * 0.44);
  ctx.stroke();
  // 3 blades
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.08);
    ctx.lineTo(cx + Math.cos(a) * s * 0.38, cy - s * 0.08 + Math.sin(a) * s * 0.38);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.08, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMagnetChipIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'butt';
  // U-shaped magnet
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.02, s * 0.28, 0, Math.PI, false);
  ctx.moveTo(cx - s * 0.28, cy - s * 0.02);
  ctx.lineTo(cx - s * 0.28, cy - s * 0.34);
  ctx.moveTo(cx + s * 0.28, cy - s * 0.02);
  ctx.lineTo(cx + s * 0.28, cy - s * 0.34);
  ctx.stroke();
  // Tips
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = C.text;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.33, cy - s * 0.22); ctx.lineTo(cx - s * 0.23, cy - s * 0.22);
  ctx.moveTo(cx + s * 0.23, cy - s * 0.22); ctx.lineTo(cx + s * 0.33, cy - s * 0.22);
  ctx.stroke();
  // Core chip square
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  rrect(ctx, cx - s * 0.12, cy - s * 0.16, s * 0.24, s * 0.22, 3);
  ctx.stroke();
  ctx.restore();
}

function drawAlertIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42);
  ctx.lineTo(cx + s * 0.44, cy + s * 0.36);
  ctx.lineTo(cx - s * 0.44, cy + s * 0.36);
  ctx.closePath();
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.14);
  ctx.lineTo(cx, cy + s * 0.12);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.24, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// CH01 — 0:00–0:50: 4-DAY TIMELINE / DUAL TRACK / ROADMAP
// =========================================================================
function drawCH01(ctx, W, H, t) {
  const s0 = NARRATION.ch01[0].t1;
  const s1 = NARRATION.ch01[1].t1;
  if (t < s0) {
    // Seg 1: 4-day horizontal timeline (2026/12/21 - 12/25)
    const enter = easeOut(seg(t, 0.0, 0.7));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'OPENING HOOK  ·  2026/12/21 — 12/25', C.amber, C.amberSoft,
      '四天內，美中連出兩張完全矛盾的牌？',
      '一邊談「貿易休戰延長半年」，隔天白宮卻證實要簽「史上最嚴晶片封鎖法」'
    );

    const lineY = 504;
    const x0 = 160, x1 = 1760;
    const drawP = swiss(seg(t, 0.3, 2.2));
    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, lineY);
    ctx.lineTo(x1, lineY);
    ctx.stroke();

    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, lineY);
    ctx.lineTo(lerp(x0, x1, drawP), lineY);
    ctx.stroke();

    const events = [
      {
        date: '12/21', tag: '科技鎖喉', color: C.amber, bg: C.amberSoft,
        title: '眾院 331:0 通過晶片封鎖法',
        desc: '零異議通過 S.6088，升級成文法',
        above: true, delay: 0.7,
      },
      {
        date: '12/23', tag: '經貿給糖', color: C.emerald, bg: C.emeraldSoft,
        title: '美中貿易休戰延長半年',
        desc: '關稅凍結延至 2027/07/10',
        above: false, delay: 4.5,
      },
      {
        date: '12/24', tag: '關鍵轉折', color: C.amber, bg: C.amberSoft,
        title: '川普證實將簽署法案',
        desc: '不否決但暗示執法面保留彈性',
        above: true, delay: 8.6,
      },
      {
        date: '12/25', tag: '北京反擊', color: C.cyan, bg: C.cyanSoft,
        title: '中國祭出五個嚴重警告',
        desc: '警告堅決反制，呼籲加速替代',
        above: false, delay: 12.2,
      },
    ];

    events.forEach((ev, idx) => {
      const cx = lerp(330, 1590, idx / 3);
      const cp = easeOut(seg(t, ev.delay, ev.delay + 0.65));
      if (cp <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = cp;
      const cw = 368, ch = 152;
      const cardX = cx - cw / 2;
      const cardY = ev.above ? lineY - 56 - ch - (1 - cp) * 14 : lineY + 56 + (1 - cp) * 14;

      // Vertical connector + node dot
      ctx.strokeStyle = ev.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, lineY);
      ctx.lineTo(cx, ev.above ? cardY + ch : cardY);
      ctx.stroke();

      ctx.fillStyle = C.bg;
      ctx.beginPath();
      ctx.arc(cx, lineY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ev.color;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = ev.color;
      ctx.beginPath();
      ctx.arc(cx, lineY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Card body
      rrect(ctx, cardX, cardY, cw, ch, 12);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = ev.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Left accent bar
      ctx.fillStyle = ev.color;
      ctx.fillRect(cardX, cardY + 18, 5, ch - 36);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `600 22px ${FONT_MONO}`;
      ctx.fillStyle = ev.color;
      ctx.fillText(ev.date, cardX + 24, cardY + 34);

      drawZhBadge(ctx, cardX + cw - 116, cardY + 18, ev.tag, ev.color, ev.bg, 14, 28);

      ctx.font = `700 22px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(ev.title, cardX + 24, cardY + 80);

      ctx.font = `400 17px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(ev.desc, cardX + 24, cardY + 118);

      ctx.restore();
    });

    // Axis end labels
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.textDim;
    ctx.textAlign = 'left';
    ctx.fillText('2026/12/21', x0, lineY + 30);
    ctx.textAlign = 'right';
    ctx.fillText('2026/12/25', x1, lineY + 30);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Dual parallel tracks (A Emerald vs B Amber)
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'STRATEGIC FRAME  ·  雙軌策略', C.cyan, C.cyanSoft,
      '這不是政策混亂，而是標準的「雙軌策略」',
      '一般經貿求穩壓通膨，但先進 AI 科技底線絕不退讓'
    );

    const drawTrack = (y, label, tag, color, bg, desc, items, p) => {
      ctx.save();
      ctx.globalAlpha = p;
      const x = 128, w = 1664, h = 232;
      rrect(ctx, x, y, w, h, 14);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Solid rail line along top
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w * swiss(p), 6);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      drawZhBadge(ctx, x + 42, y + 34, tag, color, bg, 16, 34);
      ctx.font = `900 38px ${FONT_ZH}`;
      ctx.fillStyle = color;
      ctx.fillText(label, x + 42, y + 112);

      ctx.font = `400 22px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(desc, x + 42, y + 168);

      // Right 3 pill tags
      let rx = x + 980;
      items.forEach((txt, i) => {
        const iw = 200;
        rrect(ctx, rx + i * 218, y + 84, iw, 68, 10);
        ctx.fillStyle = C.surfaceInset;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.font = `700 20px ${FONT_ZH}`;
        ctx.fillStyle = C.text;
        ctx.fillText(txt, rx + i * 218 + iw / 2, y + 118);
      });
      ctx.restore();
    };

    const pA = easeOut(seg(lt, 0.3, 1.1));
    const pB = easeOut(seg(lt, 2.2, 3.0));
    drawTrack(
      298,
      '軌道 A：一般經貿降溫（給糖）',
      'TRADE TRUCE // 緩衝',
      C.emerald, C.emeraldSoft,
      '關稅凍結再延半年至 2027/07/10，穩定日常消費品物價',
      ['壓低美國通膨', '穩住美股情緒', '維持黃豆／稀土'],
      pA
    );
    drawTrack(
      596,
      '軌道 B：AI 科技鎖喉（畫底線）',
      'CHIP CONTROL // 封鎖',
      C.amber, C.amberSoft,
      'S.6088 升級成文法，收緊高階晶片、算力租用與設備維運',
      ['高階晶片限賣', '全鏈防轉運', '施壓盟友管制'],
      pB
    );
    ctx.restore();
    return;
  }

  // Seg 3: 4-part roadmap
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.6));
  ctx.save();
  ctx.globalAlpha = enter;
  drawChip(ctx, 128, 168, 'EPISODE ROADMAP  ·  本集導覽', C.cyan, C.cyanSoft);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('零基礎也能看懂', 128, 286);
  ctx.fillStyle = C.cyan;
  ctx.fillText('美中雙軌策略', 128, 366);
  ctx.fillStyle = C.text;
  ctx.fillText('× 台灣供應鏈', 128, 446);

  ctx.font = `400 22px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  drawWrappedText(ctx, '就算平常沒在追蹤總經，今天從頭白話拆解：休戰邏輯、S.6088 條款、稀土王牌與台股五大族群。', 128, 540, 560, 36, 3);

  const items = [
    ['01', '什麼是美中貿易休戰', '關稅＝過路費，先給糖的外交防爆閥', C.emerald],
    ['02', 'S.6088 晶片法案四大防線', '從白板公告刻進石板成文法', C.amber],
    ['03', '中國王牌「稀土」是什麼', '工業味精科普 × 2027/01/10 未爆彈', C.cyan],
    ['04', '台股五大產業大洗牌', '承壓／大者恆大／避風港一圖總覽', C.emerald],
  ];

  items.forEach((it, idx) => {
    const p = easeOut(seg(lt, 0.5 + idx * 1.1, 1.1 + idx * 1.1));
    const y = 200 + idx * 164;
    ctx.save();
    ctx.globalAlpha = p;
    rrect(ctx, 820, y, 972, 134, 12);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = it[3];
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = it[3];
    ctx.fillRect(820, y, 8, 134);

    ctx.textAlign = 'left';
    ctx.font = `600 44px ${FONT_MONO}`;
    ctx.fillStyle = it[3];
    ctx.fillText(it[0], 858, y + 67);

    ctx.font = `700 30px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(it[1], 954, y + 48);

    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(it[2], 954, y + 92);
    ctx.restore();
  });
  ctx.restore();
}

// =========================================================================
// CH02 — 0:50–2:05: TRADE TRUCE 101 / BUSAN TABLE / RELIEF VALVE
// =========================================================================
function drawCH02(ctx, W, H, t) {
  const s0 = NARRATION.ch02[0].t1;
  const s1 = NARRATION.ch02[1].t1;
  if (t < s0) {
    // Seg 1: Cargo ship -> US Customs Gate (Tariff = Import Toll) -> Inflation
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'ECONOMICS 101  ·  關稅與通膨', C.cyan, C.cyanSoft,
      '什麼是「美中貿易戰」與「關稅」？',
      '關稅白話就是進口商品過美國海關要繳的「過路費」'
    );

    // Stage flow
    const baseY = 588;
    // Ocean / road line
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(150, baseY);
    ctx.lineTo(1770, baseY);
    ctx.stroke();

    // Cargo ship moving gently toward customs gate
    const shipP = swiss(seg(t, 0.4, 8.0));
    const sx = lerp(220, 480, shipP);
    ctx.save();
    ctx.fillStyle = C.surfaceElev;
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.5;
    // Hull
    ctx.beginPath();
    ctx.moveTo(sx - 104, baseY - 36);
    ctx.lineTo(sx + 104, baseY - 36);
    ctx.lineTo(sx + 80, baseY);
    ctx.lineTo(sx - 86, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Containers
    const conts = [[-76, -80, 46, 42, C.cyan], [-26, -80, 46, 42, C.surfaceElev], [24, -80, 46, 42, C.emerald], [-50, -124, 46, 42, C.emerald], [0, -124, 46, 42, C.cyan]];
    conts.forEach(([dx, dy, cw, ch, col]) => {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(sx + dx, baseY + dy, cw, ch);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.bg;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + dx, baseY + dy, cw, ch);
    });
    ctx.textAlign = 'center';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('中國出口商品', sx, baseY + 42);
    ctx.font = `400 17px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('消費品・零組件・電子產品', sx, baseY + 74);
    ctx.restore();

    // Arrow to customs gate
    drawArrow(ctx, 610, baseY - 76, 740, baseY - 76, C.cyan, 3);

    // US Customs Gate
    const gx = 768, gw = 264, gy = 344, gh = baseY - gy;
    rrect(ctx, gx, gy, gw, gh, 12);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Toll bar across gate
    const barDrop = swiss(seg(t, 3.0, 4.5));
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(gx + 34, gy + 114);
    ctx.lineTo(gx + 34 + (gw - 68) * barDrop, gy + 114);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('US CUSTOMS GATE', gx + gw / 2, gy + 38);
    ctx.font = `900 28px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('美國海關閘門', gx + gw / 2, gy + 78);

    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('關稅（Tariff）', gx + gw / 2, gy + 162);
    ctx.font = `700 20px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('＝ 進口過路費 ↑', gx + gw / 2, gy + 198);

    // Arrow to Supermarket
    drawArrow(ctx, 1060, baseY - 76, 1170, baseY - 76, C.amber, 3);

    // Supermarket price card
    const px = 1196, pw = 256, py = 374, ph = baseY - py;
    rrect(ctx, px, py, pw, ph, 12);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('RETAIL PRICE', px + pw / 2, py + 42);
    ctx.font = `900 28px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('美國超市售價', px + pw / 2, py + 94);
    ctx.font = `600 48px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('$ ↑', px + pw / 2, py + 158);

    // Arrow to Inflation
    drawArrow(ctx, 1480, baseY - 76, 1560, baseY - 76, C.amber, 3);

    // Inflation Box
    const ix = 1580, iw = 200, iy = 374, ih = baseY - iy;
    rrect(ctx, ix, iy, iw, ih, 12);
    ctx.fillStyle = C.amberSoft;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('MACRO IMPACT', ix + iw / 2, iy + 42);
    ctx.font = `900 32px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('通膨升溫', ix + iw / 2, iy + 114);
    ctx.font = `400 17px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('壓力轉嫁民眾', ix + iw / 2, iy + 162);

    // Bottom takeaway strip
    rrect(ctx, 128, 728, 1664, 108, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('所以「貿易休戰」＝ 雙方約好暫時不加徵新關稅，避免把物價與股市一起拉下水', W / 2, 782);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Busan Agreement Benefit Exchange Table (KEYFRAME)
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'BUSAN AGREEMENT  ·  12/23 財長貝森特 & 貿易代表葛里爾公布', C.emerald, C.emeraldSoft,
      '釜山協議利益交換表：貿易休戰延長半年',
      '白宮用暫緩一般消費品關稅，交換中國維持稀土出口與採購美國黃豆'
    );

    // Top date timeline banner
    const tx = 128, ty = 290, tw = 1664, th = 104;
    rrect(ctx, tx, ty, tw, th, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.emeraldBorder;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('TARIFF FREEZE EXTENSION', tx + 38, ty + 32);
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('一般商品關稅凍結期限', tx + 38, ty + 70);

    // Right date transition pill
    ctx.textAlign = 'right';
    ctx.font = `600 32px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('2027/01/10', tx + 1120, ty + 54);
    drawArrow(ctx, tx + 1150, ty + 52, tx + 1252, ty + 52, C.emerald, 3.5, 13);
    ctx.font = `600 38px ${FONT_MONO}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('2027/07/10', tx + 1490, ty + 54);
    drawZhBadge(ctx, tx + 1520, ty + 34, '延半年', C.emerald, C.emeraldSoft, 18, 38);

    // Two Exchange Cards
    const cardY = 432, cardH = 330, cardW = 758;
    // Left US (Emerald)
    rrect(ctx, 128, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawTopBar(ctx, 128, cardY, cardW, cardH, 14, C.emerald, 7);

    drawZhBadge(ctx, 168, cardY + 34, '美國端讓步（給糖）', C.emerald, C.emeraldSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('暫緩一般商品加稅', 168, cardY + 116);

    const usPts = [
      '原訂 2027/1/10 到期 → 延至 2027/7/10',
      '避免零售物價飆漲、壓低美國通膨壓力',
      '穩定美股與一般消費電子拉貨預期',
    ];
    usPts.forEach((p, i) => {
      ctx.fillStyle = C.emerald;
      ctx.fillRect(168, cardY + 168 + i * 48, 8, 8);
      ctx.font = `500 22px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(p, 192, cardY + 172 + i * 48);
    });

    // Center Bidirectional Exchange Arrow
    drawArrow(ctx, 904, cardY + 144, 1016, cardY + 144, C.emerald, 3.5, 12);
    drawArrow(ctx, 1016, cardY + 188, 904, cardY + 188, C.cyan, 3.5, 12);
    ctx.textAlign = 'center';
    ctx.font = `600 14px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('EXCHANGE', W / 2, cardY + 116);

    // Right China (Steel Cyan)
    const rx = 1034;
    rrect(ctx, rx, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawTopBar(ctx, rx, cardY, cardW, cardH, 14, C.cyan, 7);

    drawZhBadge(ctx, rx + 40, cardY + 34, '中國端對價（維持承諾）', C.cyan, C.cyanSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('維持稀土出口 ＋ 採購美國黃豆', rx + 40, cardY + 116);

    const cnPts = [
      '暫緩進一步升級關鍵礦物出口管制',
      '持續採購美國農產品（黃豆等），顧及票倉',
      '注意：稀土暫緩是否同步延至 7 月仍未明朗',
    ];
    cnPts.forEach((p, i) => {
      ctx.fillStyle = i === 2 ? C.amber : C.cyan;
      ctx.fillRect(rx + 40, cardY + 168 + i * 48, 8, 8);
      ctx.font = `500 22px ${FONT_ZH}`;
      ctx.fillStyle = i === 2 ? C.amber : C.textMuted;
      ctx.fillText(p, rx + 64, cardY + 172 + i * 48);
    });

    // Attribution footer bar
    rrect(ctx, 128, 796, 1664, 70, 8);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `500 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('公布者：美國財長貝森特（Scott Bessent）& 貿易代表葛里爾（Jamieson Greer）｜2026/12/23 宣布', W / 2, 831);
    ctx.restore();
    return;
  }

  // Seg 3: Diplomatic Pressure-Relief Valve
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'TIMING STRATEGY  ·  簽法前 24 小時', C.emerald, C.emeraldSoft,
    '刻意的「外交防爆閥」：先給糖、再簽法',
    '吸收國會 S.6088 強硬法案衝擊波，避免引爆全面關稅戰'
  );

  // Pipeline horizontal diagram
  const py = 540;
  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.fillRect(160, py - 42, 1600, 84);
  ctx.strokeRect(160, py - 42, 1600, 84);

  // Left pressure wave (Amber — Congress S.6088)
  ctx.save();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 180; x <= 840; x += 6) {
    const wave = Math.sin((x - lt * 180) * 0.05) * 24;
    if (x === 180) ctx.moveTo(x, py + wave);
    else ctx.lineTo(x, py + wave);
  }
  ctx.stroke();
  ctx.restore();

  // Right damped smooth wave (Emerald — Trade Stability)
  ctx.save();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = 1080; x <= 1740; x += 6) {
    const damp = Math.exp(-(x - 1080) / 280);
    const wave = Math.sin((x - lt * 180) * 0.04) * (10 * damp + 2.5);
    if (x === 1080) ctx.moveTo(x, py + wave);
    else ctx.lineTo(x, py + wave);
  }
  ctx.stroke();
  ctx.restore();

  // Center Valve Housing (Emerald)
  const vx = W / 2, vy = py;
  ctx.fillStyle = C.bg;
  ctx.beginPath();
  ctx.arc(vx, vy, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = C.emeraldBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(vx, vy, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating valve crosswheel
  ctx.save();
  ctx.translate(vx, vy);
  ctx.rotate(lt * 0.45);
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -54, Math.sin(a) * -54);
    ctx.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
    ctx.stroke();
  }
  ctx.fillStyle = C.emerald;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = `900 28px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.fillText('外交防爆閥', vx, vy - 156);
  ctx.font = `500 19px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('12/23 貿易休戰延半年（先給糖）', vx, vy + 156);

  // Left & right callout cards
  rrect(ctx, 160, 312, 490, 138, 12);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('CONGRESS PRESSURE WAVE', 192, 344);
  ctx.font = `700 25px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('國會 S.6088 高壓衝擊波', 192, 386);
  ctx.font = `400 18px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('331:0 通過，12/24 川普證實簽署', 192, 422);

  rrect(ctx, 1270, 312, 490, 138, 12);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.fillText('WHITE HOUSE SIGNAL', 1302, 344);
  ctx.font = `700 25px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('行政部門顧經貿大局', 1302, 386);
  ctx.font = `400 18px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('傳遞緩衝訊號，避免全面關稅戰', 1302, 422);

  // Bottom timing note
  ctx.textAlign = 'center';
  ctx.font = `600 22px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('這法是國會推的，白宮還是想穩住經貿與股市 — 把「政治紅臉」與「經貿白臉」拆開操作', W / 2, 796);
  ctx.restore();
}

// =========================================================================
// CH03 — 2:05–3:40: S.6088 DEEP DIVE (WHITEBOARD VS STONE / PIVOT / 4 DEFENSES)
// =========================================================================
function drawCH03(ctx, W, H, t) {
  const s0 = NARRATION.ch03[0].t1;
  const s1 = NARRATION.ch03[1].t1;
  const s2mid = (NARRATION.ch03[2].t0 + NARRATION.ch03[2].t1) / 2;
  const s3start = NARRATION.ch03[3].t0;
  const s3mid = (NARRATION.ch03[3].t0 + NARRATION.ch03[3].t1) / 2;
  if (t < s0) {
    // Seg 1: Executive Order (Whiteboard) vs Statute (Stone Lock)
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'LEGAL UPGRADE  ·  S.6088 2026 出口管制現代化法案', C.amber, C.amberSoft,
      '從「行政命令」鎖死成「成文法」',
      '白宮想談判就能隨時微調鬆綁的時代，正式被眾院 331:0 零異議終結'
    );

    const cardY = 296, cardH = 540, cardW = 768;
    // Left Card: Executive Order (Whiteboard)
    rrect(ctx, 128, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawZhBadge(ctx, 168, cardY + 34, '過去 // 彈性較高', C.cyan, C.cyanSoft, 16, 34);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('行政命令（BIS 規則）', 168, cardY + 112);

    // Whiteboard illustration
    rrect(ctx, 210, cardY + 162, 604, 198, 8);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.textMuted;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Marker & eraser tray
    ctx.fillStyle = C.cyan;
    ctx.fillRect(580, cardY + 340, 120, 10);
    ctx.fillStyle = C.textMuted;
    ctx.fillRect(720, cardY + 332, 62, 18);
    ctx.font = `500 24px ${FONT_ZH}`;
    ctx.fillStyle = C.cyan;
    ctx.textAlign = 'center';
    ctx.fillText('可擦寫白板公告（商務部 BIS）', 512, cardY + 236);
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('白宮想談判就能隨時微調、鬆綁或豁免', 512, cardY + 286);

    ctx.textAlign = 'left';
    ctx.font = `500 21px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('• 如同「店長貼在門口的公告」', 168, cardY + 420);
    ctx.fillText('• 換總統或談判交換條件即可快速改寫', 168, cardY + 468);

    // Center Arrow
    drawArrow(ctx, 916, cardY + 270, 1004, cardY + 270, C.amber, 4.5, 14);

    // Right Card: Statute (Stone Tablet + Padlock)
    const rx = 1024;
    rrect(ctx, rx, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, rx, cardY, cardW, cardH, 14, C.amber, 7);

    drawZhBadge(ctx, rx + 40, cardY + 34, '現在 // 鎖死門檻', C.amber, C.amberSoft, 16, 34);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('S.6088 成文法', rx + 40, cardY + 112);

    // Stone tablet + Padlock illustration
    rrect(ctx, rx + 82, cardY + 162, 604, 198, 12);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Carved padlock icon
    const lx = rx + 206, ly = cardY + 264;
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(lx, ly - 18, 22, Math.PI, 0, false);
    ctx.stroke();
    rrect(ctx, lx - 30, ly - 14, 60, 48, 8);
    ctx.fillStyle = C.amber;
    ctx.fill();
    ctx.fillStyle = C.bg;
    ctx.beginPath();
    ctx.arc(lx, ly + 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(lx - 3, ly + 10, 6, 14);

    ctx.textAlign = 'left';
    ctx.font = `600 40px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('331 : 0', rx + 286, cardY + 234);
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('眾院零異議通過參院版本', rx + 286, cardY + 284);
    ctx.font = `400 18px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('升級成聯邦法律・大幅限縮白宮權限', rx + 286, cardY + 322);

    ctx.font = `500 21px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('• 如同「刻進石板的總部規章」', rx + 40, cardY + 420);
    ctx.fillText('• 除非國會重新修法，白宮難以輕易鬆綁', rx + 40, cardY + 468);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Trump 12/22 -> 12/24 Pivot
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'EXECUTIVE PIVOT  ·  48 小時態度轉折', C.amber, C.amberSoft,
      '面對 331:0 絕對多數，川普 48 小時改口',
      '否決權恐遭國會推翻 → 證實將簽署成法，但口頭保留執法彈性'
    );

    const drawPivot = (x, date, tag, col, bg, quote, bullets) => {
      rrect(ctx, x, 316, 758, 420, 14);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(x, 316, 758, 7);

      ctx.textAlign = 'left';
      ctx.font = `600 44px ${FONT_MONO}`;
      ctx.fillStyle = col;
      ctx.fillText(date, x + 44, 388);
      drawZhBadge(ctx, x + 220, 368, tag, col, bg, 16, 36);

      ctx.font = `900 34px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(quote, x + 44, 480);

      ctx.strokeStyle = C.gridStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 44, 534);
      ctx.lineTo(x + 714, 534);
      ctx.stroke();

      bullets.forEach((b, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(x + 44, 578 + i * 52, 8, 8);
        ctx.font = `500 22px ${FONT_ZH}`;
        ctx.fillStyle = C.textMuted;
        ctx.fillText(b, x + 68, 582 + i * 52);
      });
    };

    drawPivot(
      128, '12/22', '原本保留態度', C.cyan, C.cyanSoft,
      '受訪稱「再看看」',
      ['擔憂過嚴禁令傷害美國晶片大廠', '怕打壞美中談判並引爆全面貿易戰']
    );
    drawArrow(ctx, 906, 526, 1014, 526, C.amber, 4.5, 14);
    drawPivot(
      1034, '12/24', '證實不否決', C.amber, C.amberSoft,
      '證實將簽署成法',
      ['面對眾院 331:0，否決也可能被推翻', '強調美中關係良好，暗示執法保有彈性']
    );

    rrect(ctx, 128, 774, 1664, 88, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `600 23px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('關鍵觀察點：法案簽署成法已成定局，接下來真正的變數在於商務部（BIS）執法細則有多嚴', W / 2, 818);
    ctx.restore();
    return;
  }

  // Seg 3: S.6088 Four Ironclad Defenses 2x2 Grid
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 114,
    'S.6088 CORE  ·  四大鐵壁防線', C.amber, C.amberSoft,
    '包裹法案直接寫死的「四大鐵壁防線」',
    '不只禁賣最高階晶片，更封死轉運、雲端租算力與盟友設備維修漏洞'
  );

  // Active highlight synced to narration cues ch03_03 (0,1) and ch03_04 (2,3)
  const activeIdx = t < s2mid ? 0 : t < s3start ? 1 : t < s3mid ? 2 : 3;

  const defenses = [
    {
      num: '01', badge: 'CHIP LIMIT', color: C.amber, bg: C.amberSoft,
      title: '先進 AI 晶片禁售',
      line1: '收緊最高階與 H200 級別對中出口門檻',
      line2: '阻斷中國透過次高階規格堆疊高算力集群',
      icon: drawChipIcon,
    },
    {
      num: '02', badge: 'ANTI-SMUGGLING', color: C.amber, bg: C.amberSoft,
      title: '全鏈防轉運追蹤＋重罰',
      line1: '原廠 → 客戶 → 客戶的客戶 → 第三層終端',
      line2: '大幅加重違規罰則，堵死第三地洗產地轉運',
      icon: drawChainIcon,
    },
    {
      num: '03', badge: 'CLOUD & MODEL', color: C.cyan, bg: C.cyanSoft,
      title: '雲端算力與 AI 模型納管',
      line1: '堵住海外機房「遠端租用 AI 算力」漏洞',
      line2: '同步納入模型權重防竊取與遠端存取審查',
      icon: drawCloudShieldIcon,
    },
    {
      num: '04', badge: 'ALLY PRESSURE', color: C.amber, bg: C.amberSoft,
      title: '施壓盟友管制設備與維運',
      line1: '要求歐盟、荷蘭 ASML、日本同步配合限制',
      line2: '連既有設備維修保養也波及，引爆歐日反彈',
      icon: drawGearWrenchIcon,
    },
  ];

  const gx = 128, gy = 278, gw = 816, gh = 282, gapX = 32, gapY = 28;
  defenses.forEach((d, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = gx + col * (gw + gapX);
    const y = gy + row * (gh + gapY);
    const isAct = idx === activeIdx;
    const showP = easeOut(seg(lt, idx * 0.18, idx * 0.18 + 0.6));

    ctx.save();
    ctx.globalAlpha = showP;
    rrect(ctx, x, y, gw, gh, 14);
    ctx.fillStyle = isAct ? C.surfaceElev : C.surface;
    ctx.fill();
    ctx.strokeStyle = isAct ? d.color : (d.color === C.amber ? C.amberBorder : C.cyanBorder);
    ctx.lineWidth = isAct ? 3 : 1.75;
    ctx.stroke();

    // Left vertical bar
    ctx.fillStyle = d.color;
    ctx.fillRect(x, y + 18, isAct ? 8 : 5, gh - 36);

    // Top row: Numeral + Badge
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `600 40px ${FONT_MONO}`;
    ctx.fillStyle = d.color;
    ctx.fillText(d.num, x + 36, y + 48);
    drawChip(ctx, x + 106, y + 32, d.badge, d.color, d.bg, 13);

    // Right geometric icon circle
    ctx.fillStyle = C.surfaceInset;
    ctx.beginPath();
    ctx.arc(x + gw - 74, y + 72, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    d.icon(ctx, x + gw - 74, y + 72, 62, d.color);

    // Title & lines
    ctx.font = `900 32px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(d.title, x + 36, y + 132);

    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 36, y + 166);
    ctx.lineTo(x + gw - 36, y + 166);
    ctx.stroke();

    ctx.font = `600 22px ${FONT_ZH}`;
    ctx.fillStyle = d.color;
    ctx.fillText(d.line1, x + 36, y + 206);

    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(d.line2, x + 36, y + 246);

    ctx.restore();
  });
  ctx.restore();
}

// =========================================================================
// CH04 — 3:40–5:05: CHINA RESPONSE / RARE EARTHS "工業味精" / 2027/01/10
// =========================================================================
function drawCH04(ctx, W, H, t) {
  const s0 = NARRATION.ch04[0].t1;
  const s2 = NARRATION.ch04[2].t1;
  if (t < s0) {
    // Seg 1: 12/25 Five Serious + CSIA
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'BEIJING RESPONSE  ·  2026/12/25 官方與產業定調', C.cyan, C.cyanSoft,
      '中國高強度定調：「五個嚴重」與國產替代',
      '外交部（郭嘉昆）與商務部同步發聲，強調美方承擔全部責任'
    );

    // Left Card: Five Serious
    rrect(ctx, 128, 294, 920, 560, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawZhBadge(ctx, 168, 326, '外交部 ＆ 商務部同步祭出', C.cyan, C.cyanSoft, 16, 34);
    ctx.textAlign = 'left';
    ctx.font = `900 38px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('「五個嚴重」摘要關鍵字', 168, 404);

    const pills = [
      ['01', '嚴重違背元首共識'],
      ['02', '嚴重損害兩國關係'],
      ['03', '嚴重衝擊經貿秩序'],
      ['04', '嚴重破壞產供鏈穩定'],
      ['05', '嚴重阻礙國際 AI 合作'],
    ];
    pills.forEach(([n, txt], i) => {
      const y = 456 + i * 64;
      rrect(ctx, 168, y, 840, 50, 8);
      ctx.fillStyle = C.surfaceInset;
      ctx.fill();
      ctx.strokeStyle = C.cyanBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.font = `600 20px ${FONT_MONO}`;
      ctx.fillStyle = C.cyan;
      ctx.fillText(n, 194, y + 25);
      ctx.font = `700 22px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(txt, 246, y + 25);
    });

    ctx.font = `700 21px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('美方承擔全部責任 ・ 警告必將採取堅決反制措施', 168, 814);

    // Right Card: CSIA
    rrect(ctx, 1084, 294, 708, 560, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.fillRect(1084, 294, 708, 7);

    drawZhBadge(ctx, 1124, 326, '產業協會公開定調', C.amber, C.amberSoft, 16, 34);
    ctx.font = `700 28px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('中國半導體行業協會', 1124, 410);

    rrect(ctx, 1124, 456, 628, 128, 10);
    ctx.fillStyle = C.amberSoft;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('「不要再抱有任何幻想」', 1438, 520);

    ctx.textAlign = 'left';
    const cPts = [
      '→ 全力衝刺成熟製程自主擴產',
      '→ 加速國產 AI 晶片與設備替代',
      '→ 降低對美、歐、日設備與維運依賴',
    ];
    cPts.forEach((p, i) => {
      ctx.font = `500 23px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(p, 1124, 650 + i * 56);
    });
    ctx.restore();
    return;
  }

  if (t < s2) {
    // Seg 2: Rare Earths "工業味精" Hub-and-Spoke Explainer Diagram
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 114,
      'PLAIN-LANGUAGE 101  ·  中國王牌科普', C.cyan, C.cyanSoft,
      '什麼是稀土（Rare Earths）？科技業的「工業味精」',
      '稀土不是土，而是 17 種金屬元素的統稱；用量極少，少了它高科技產品就無法運作'
    );

    const cx = W / 2, cy = 488;
    const nodes = [
      { x: 354, y: 368, title: '智慧型手機', desc: '鏡頭對焦・微型馬達・顯示器', icon: drawPhoneIcon, color: C.cyan },
      { x: 1566, y: 368, title: '電動車馬達', desc: '高效率永磁驅動馬達關鍵原料', icon: drawEvMotorIcon, color: C.emerald },
      { x: 354, y: 604, title: '風力發電機', desc: '離岸風電大型發電機磁鐵組', icon: drawWindTurbineIcon, color: C.emerald },
      { x: 1566, y: 604, title: '晶片製造與軍工磁鐵', desc: '先進研磨材・雷達與飛彈導引', icon: drawMagnetChipIcon, color: C.amber },
    ];

    // Connecting spokes from center jar to 4 cards
    nodes.forEach((n, idx) => {
      const startX = n.x < cx ? cx - 168 : cx + 168;
      const endX = n.x < cx ? n.x + 226 : n.x - 226;
      const p = swiss(seg(lt, 0.3 + idx * 0.2, 1.1 + idx * 0.2));
      ctx.save();
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(startX, cy);
      ctx.bezierCurveTo(
        lerp(startX, endX, 0.45), cy,
        lerp(startX, endX, 0.55), n.y,
        lerp(startX, endX, p), lerp(cy, n.y, p)
      );
      ctx.stroke();
      ctx.fillStyle = n.color;
      ctx.beginPath();
      ctx.arc(startX, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Center "工業味精" Seasoning Shaker Jar
    ctx.save();
    ctx.fillStyle = C.surfaceInset;
    ctx.beginPath();
    ctx.arc(cx, cy, 168, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 152, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Shaker cap + glass body (shifted up cleanly for label clearance)
    rrect(ctx, cx - 32, cy - 118, 64, 24, 8);
    ctx.fillStyle = C.amber;
    ctx.fill();
    // Shaker holes
    ctx.fillStyle = C.bg;
    for (let dx = -15; dx <= 15; dx += 15) {
      ctx.beginPath(); ctx.arc(cx + dx, cy - 106, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Jar glass body
    rrect(ctx, cx - 48, cy - 90, 96, 114, 15);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.text;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Crystals/powder inside jar
    ctx.fillStyle = C.amber;
    ctx.globalAlpha = 0.28;
    rrect(ctx, cx - 42, cy - 32, 84, 50, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Jar label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 22px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('味精', cx, cy - 14);
    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.fillStyle = C.text;
    ctx.fillText('17 ELEMENTS', cx, cy + 8);

    // Center captions cleanly inside ring below jar
    ctx.font = `900 29px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('工業味精', cx, cy + 62);
    ctx.font = `500 16px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('少量但不可或缺', cx, cy + 96);
    ctx.restore();

    // 4 Application Cards
    nodes.forEach((n) => {
      const cw = 452, ch = 152;
      const x = n.x - cw / 2, y = n.y - ch / 2;
      rrect(ctx, x, y, cw, ch, 14);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Icon container
      rrect(ctx, x + 22, y + 26, 98, 98, 12);
      ctx.fillStyle = C.surfaceInset;
      ctx.fill();
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      n.icon(ctx, x + 71, y + 75, 72, n.color);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `900 27px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(n.title, x + 142, y + 58);

      ctx.font = `400 19px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      drawWrappedText(ctx, n.desc, x + 142, y + 96, 286, 28, 2);
    });

    // Bottom horizontal bar: China refining & processing dominance (no made-up exact %)
    const bx = 128, by = 736, bw = 1664, bh = 134;
    rrect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `700 23px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('全球稀土「提煉與加工鏈」集中度示意', bx + 36, by + 38);
    ctx.textAlign = 'right';
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('MINING + REFINING & PROCESSING ADVANTAGE', bx + bw - 36, by + 38);

    const barX = bx + 36, barY = by + 68, barW = bw - 72, barH = 40;
    rrect(ctx, barX, barY, barW, barH, 8);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    const fillP = swiss(seg(lt, 1.0, 2.4));
    const cnW = barW * 0.84 * fillP;
    rrect(ctx, barX, barY, Math.max(cnW, 12), barH, 8);
    ctx.fillStyle = C.amber;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = `700 19px ${FONT_ZH}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('中國掌握全球極高比重的稀土提煉與加工技術（短期難以完全取代）', barX + 22, barY + barH / 2 + 1);
    ctx.textAlign = 'right';
    ctx.font = `600 17px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('其他國家', barX + barW - 20, barY + barH / 2 + 1);
    ctx.restore();
    return;
  }

  // Seg 3: 2027/01/10 Countdown & US Rare Earth Stocks
  const lt = t - s2;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'KEY DEADLINE  ·  稀土反制未爆彈', C.amber, C.amberSoft,
    '2027/01/10 倒數：稀土暫緩是否同步延長？',
    '目前尚未確認是否跟著貿易休戰一起延至 2027 年 7 月，市場高度緊繃'
  );

  // Left giant countdown card
  rrect(ctx, 128, 304, 880, 520, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  drawZhBadge(ctx, 168, 344, '稀土暫緩管制原訂到期日', C.amber, C.amberSoft, 17, 36);
  ctx.textAlign = 'left';
  ctx.font = `600 104px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('2027/01/10', 168, 496);

  rrect(ctx, 168, 594, 800, 94, 10);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.amberBorder;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.font = `700 24px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('是否隨貿易休戰延至 2027/07/10？  目前：未知', 200, 641);

  ctx.font = `400 20px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('距資料基準日（2026/12/26）僅剩 15 天，成為明年初最大觀察點', 168, 748);

  // Right card: US rare-earth stocks rebound on 12/24
  rrect(ctx, 1044, 304, 748, 520, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  drawZhBadge(ctx, 1084, 344, '12/24 市場避險反應', C.emerald, C.emeraldSoft, 17, 36);
  ctx.font = `900 32px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('美股稀土概念股逆勢反彈', 1084, 434);

  const stocks = [
    ['MP Materials', '北美稀土開採與分離代表企業'],
    ['USA Rare Earth', '美國本土稀土磁材供應鏈布局'],
  ];
  stocks.forEach(([name, desc], i) => {
    const y = 502 + i * 116;
    rrect(ctx, 1084, y, 668, 92, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.emeraldBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = `600 26px ${FONT_MONO}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText(name, 1118, y + 34);
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(desc, 1118, y + 66);
    ctx.textAlign = 'right';
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('▲ 逆勢反彈', 1720, y + 46);
    ctx.textAlign = 'left';
  });

  ctx.font = `400 17px ${FONT_ZH}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('註：上述個股僅為市場反應案例說明，非投資建議', 1084, 774);
  ctx.restore();
}

// =========================================================================
// CH05 — 5:05–6:30: US SPLIT MARKET / SECTORS 01, 02, 03
// =========================================================================
function drawSectorCard(ctx, cfg, t0, localT) {
  const lt = localT - t0;
  const enter = easeOut(seg(lt, 0.0, 0.6));
  ctx.save();
  ctx.globalAlpha = enter;

  // Top Header Strip
  drawChip(ctx, 128, 122, `TAIWAN SECTOR ${cfg.num} / 05`, cfg.color, cfg.bg);
  drawZhBadge(ctx, 128 + 266, 122, cfg.tag, cfg.color, cfg.bg, 16, 32);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 44px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(cfg.title, 128, 198);
  ctx.font = `400 21px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText(cfg.subtitle, 128, 242);

  // Two split contrast cards
  const cardY = 294, cardH = 446, cardW = 812;
  [cfg.left, cfg.right].forEach((side, i) => {
    const x = i === 0 ? 128 : 980;
    rrect(ctx, x, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = side.color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = side.color;
    ctx.fillRect(x, cardY, cardW, 7);

    drawZhBadge(ctx, x + 40, cardY + 38, side.badge, side.color, side.bg, 16, 34);
    ctx.textAlign = 'left';
    ctx.font = `900 32px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(side.heading, x + 40, cardY + 114);

    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 40, cardY + 156);
    ctx.lineTo(x + cardW - 40, cardY + 156);
    ctx.stroke();

    side.bullets.forEach((b, bi) => {
      const by = cardY + 206 + bi * 74;
      ctx.fillStyle = side.color;
      ctx.fillRect(x + 40, by - 4, 8, 8);
      ctx.font = `500 22px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      drawWrappedText(ctx, b, x + 64, by, cardW - 108, 32, 2);
    });
  });

  // Bottom summary bar
  rrect(ctx, 128, 774, 1664, 92, 10);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = cfg.color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `700 23px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(cfg.footer, 960, 820);
  ctx.restore();
}

function drawCH05(ctx, W, H, t) {
  const s0 = NARRATION.ch05[0].t1;
  const s1 = NARRATION.ch05[1].t1;
  const s2 = NARRATION.ch05[2].t1;
  if (t < s0) {
    // Seg 1: 12/24 US Split Market + ADR Explainer (KEYFRAME at t = 18s)
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 120,
      'US MARKET SPLIT  ·  2026/12/24 收盤表現', C.cyan, C.cyanSoft,
      '美股立刻走出極端分裂：三大指數紅、費半收黑',
      '同一套「貿易休戰 ＋ 晶片封鎖」組合拳，直接預演台股的結構洗牌'
    );

    const cardY = 290, cardH = 418, cardW = 804;
    // Left: Emerald Up
    rrect(ctx, 128, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, 128, cardY, cardW, cardH, 14, C.emerald, 7);

    drawZhBadge(ctx, 168, cardY + 34, '受惠貿易休戰延長', C.emerald, C.emeraldSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 44px ${FONT_ZH}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('▲ 全面收紅', 168, cardY + 128);

    const upIdx = [
      ['道瓊工業指數', '關稅延後緩解消費與工業成本'],
      ['標普 500 指數', '企業獲利與通膨預期獲喘息'],
      ['那斯達克指數', '大型雲端與軟體族群撐盤'],
    ];
    upIdx.forEach(([n, d], i) => {
      const y = cardY + 206 + i * 64;
      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(n, 168, y);
      ctx.font = `400 19px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(d, 386, y);
    });

    // Right: Amber Down (SOX -0.90%)
    const rx = 988;
    rrect(ctx, rx, cardY, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, rx, cardY, cardW, cardH, 14, C.amber, 7);

    drawZhBadge(ctx, rx + 40, cardY + 34, '受 S.6088 封鎖衝擊', C.amber, C.amberSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('▼ 費城半導體指數', rx + 40, cardY + 124);
    ctx.textAlign = 'right';
    ctx.font = `600 58px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('-0.90%', rx + cardW - 44, cardY + 124);

    ctx.textAlign = 'left';
    rrect(ctx, rx + 40, cardY + 186, cardW - 80, 92, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('US & EU SEMI', rx + 64, cardY + 216);
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('ASML・英特爾・超微・美光 全面收黑', rx + 64, cardY + 252);

    rrect(ctx, rx + 40, cardY + 298, cardW - 80, 92, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('TAIWAN ADR', rx + 64, cardY + 328);
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('台積電・日月光・聯電 ADR 全面走弱', rx + 64, cardY + 364);

    // Bottom ADR Explainer Strip
    rrect(ctx, 128, 748, 1664, 114, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawZhBadge(ctx, 168, 788, '白話科普', C.cyan, C.cyanSoft, 16, 34);
    ctx.textAlign = 'left';
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('ADR（美國存託憑證）＝ 台灣企業在美國股市掛牌交易的憑證', 300, 790);
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('美股 ADR 的漲跌，往往是隔天台股半導體開盤情緒的重要先行指標', 300, 828);
    ctx.restore();
    return;
  }

  if (t < s1) {
    drawSectorCard(ctx, {
      num: '01', tag: '衝擊最直接・偏空分化', color: C.amber, bg: C.amberSoft,
      title: '半導體設備與廠務／耗材',
      subtitle: '法案施壓盟友連既有設備維修保養一起納管，中國營收佔比高者首當其衝',
      left: {
        badge: '承壓族群 // 風險升溫', color: C.amber, bg: C.amberSoft,
        heading: '高度依賴中國擴產',
        bullets: [
          '荷蘭 ASML 中國營收佔比約 2–4 成，首當其衝',
          '若連既有維修保養受限，相關設備耗材面臨砍單風險',
          '中國客戶若轉向國產替代，訂單能見度下修',
        ],
      },
      right: {
        badge: '相對安全 // 具支撐', color: C.emerald, bg: C.emeraldSoft,
        heading: '專攻台積電與美日擴廠',
        bullets: [
          '營收主力綁定台積電先進製程（2nm／CoWoS）',
          '受惠美國、日本、歐洲新廠建置資本支出',
          '受對中維運限制的直接波及幅度相對有限',
        ],
      },
      footer: '核心判斷：不能只看「設備股」三個字，關鍵在於「中國營收佔比」有多高',
    }, s0, t);
    return;
  }

  if (t < s2) {
    drawSectorCard(ctx, {
      num: '02', tag: '大者恆大・一線受惠、二線承壓', color: C.cyan, bg: C.cyanSoft,
      title: 'AI 伺服器與組裝代工',
      subtitle: '防轉運一路追查到「客戶的客戶的客戶」，法遵與海外產能成為硬門檻',
      left: {
        badge: '一線受惠 // 轉單優勢', color: C.emerald, bg: C.emeraldSoft,
        heading: '一線大廠（如鴻海）',
        bullets: [
          '具備完整法遵審查體系與終端客戶稽核能力',
          '墨西哥、美國、越南等非中產能布局成熟',
          '更能承接美系雲端大廠去中化轉單',
        ],
      },
      right: {
        badge: '二線承壓 // 成本放大', color: C.amber, bg: C.amberSoft,
        heading: '二線組裝與中小網通',
        bullets: [
          '全鏈追蹤導致合規與稽核成本大幅墊高',
          '誤觸實體清單或間接轉運連帶罰則風險升溫',
          '議價與海外快速設廠能力不如一線巨頭',
        ],
      },
      footer: '核心判斷：AI 需求並未消失，但訂單加速向「合規能力最強」的一線大廠集中',
    }, s1, t);
    return;
  }

  drawSectorCard(ctx, {
    num: '03', tag: '短線估值承壓・赴美壓力增', color: C.cyan, bg: C.cyanSoft,
    title: '晶圓代工與封測',
    subtitle: '先進製程基本面受影響有限，但地緣政治與成熟製程審查增添短線震盪',
    left: {
      badge: '先進製程 // 政治壓力升溫', color: C.cyan, bg: C.cyanSoft,
      heading: '台積電',
      bullets: [
        '先進製程以美系客戶為主，禁令對基本面影響有限',
        '美方商務部長點名台灣地緣位置風險',
        '要求擴大赴美投資設廠的政治壓力只會更高',
      ],
    },
    right: {
      badge: '封測與成熟製程 // 短線震盪', color: C.amber, bg: C.amberSoft,
      heading: '日月光・聯電等',
      bullets: [
        '短線易受中國供應鏈審查與客戶調整影響',
        '12/24 美股 ADR 領跌放大短線估值震盪',
        '需留意中國同業加速成熟製程擴產的價格競爭',
      ],
    },
    footer: '核心判斷：基本面強韌但短線情緒承壓，持續追蹤美方對赴美擴產的談判節奏',
  }, s2, t);
}

// =========================================================================
// CH06 — 6:30–7:45: SECTORS 04, 05 & FULL 5-SECTOR SUMMARY MATRIX
// =========================================================================
function drawCH06(ctx, W, H, t) {
  const s0 = NARRATION.ch06[0].t1;
  const s1 = NARRATION.ch06[1].t1;
  if (t < s0) {
    // Seg 1: Sector 04 AI Networking / Optical / Power (3 converging arrows)
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawChip(ctx, 128, 122, 'TAIWAN SECTOR 04 / 05', C.emerald, C.emeraldSoft);
    drawZhBadge(ctx, 394, 122, '相對受惠・轉單＋休戰雙紅利', C.emerald, C.emeraldSoft, 16, 32);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('AI 網通、光通訊與重電／電力', 128, 198);
    ctx.font = `400 21px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('三大順風匯聚，成為內外資相對青睞的資金避風港', 128, 242);

    const drivers = [
      { title: '關稅焦慮緩解', desc: '貿易休戰延長半年，穩定零組件出口預期', y: 318 },
      { title: '美系資料中心建置', desc: '美國本土擴建 AI 機房，急需電力與散熱設備', y: 492 },
      { title: '去中化轉單趨勢', desc: '美系網通與光通訊加速排除中國供應商', y: 666 },
    ];
    drivers.forEach((d, i) => {
      rrect(ctx, 128, d.y, 640, 140, 12);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.emerald;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = C.emerald;
      ctx.fillRect(128, d.y + 16, 6, 108);

      ctx.font = `600 18px ${FONT_MONO}`;
      ctx.fillStyle = C.emerald;
      ctx.fillText(`DRIVER 0${i + 1}`, 164, d.y + 38);
      ctx.font = `900 29px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(d.title, 164, d.y + 78);
      ctx.font = `400 19px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(d.desc, 164, d.y + 114);

      drawArrow(ctx, 790, d.y + 70, 1024, 562, C.emerald, 3, 11);
    });

    // Target Safe-Haven Hub Card
    rrect(ctx, 1044, 344, 748, 436, 16);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 3;
    ctx.stroke();

    drawZhBadge(ctx, 1094, 386, '資金避風港 // 雙紅利匯聚', C.emerald, C.emeraldSoft, 17, 36);
    const winners = [
      ['台達電', 'AI 伺服器電源與資料中心能源管理'],
      ['AI 網通／光通訊', '高速交換器與光收發模組去中化受惠'],
      ['重電族群', '美國電網升級與資料中心電力剛需'],
    ];
    winners.forEach(([wTitle, wDesc], i) => {
      const y = 468 + i * 96;
      rrect(ctx, 1094, y, 648, 76, 10);
      ctx.fillStyle = C.surfaceInset;
      ctx.fill();
      ctx.strokeStyle = C.emeraldBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.font = `900 26px ${FONT_ZH}`;
      ctx.fillStyle = C.emerald;
      ctx.fillText(wTitle, 1126, y + 38);
      ctx.textAlign = 'right';
      ctx.font = `400 18px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(wDesc, 1712, y + 38);
      ctx.textAlign = 'left';
    });
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Sector 05 Auto / Consumer Electronics / Leadframes
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawChip(ctx, 128, 122, 'TAIWAN SECTOR 05 / 05', C.emerald, C.emeraldSoft);
    drawZhBadge(ctx, 394, 122, '短線利空出盡・偏多看待', C.emerald, C.emeraldSoft, 16, 32);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('車用、消費性電子與導線架', 128, 198);
    ctx.font = `400 21px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('關稅凍結延長至 2027 年 7 月，解除上半年拉貨急凍的恐慌', 128, 242);

    // Top Extension Timeline Bar
    rrect(ctx, 128, 294, 1664, 134, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const barX = 186, barY = 368, barW = 1548;
    ctx.fillStyle = C.surfaceInset;
    rrect(ctx, barX, barY, barW, 24, 12);
    ctx.fill();
    ctx.fillStyle = C.emerald;
    rrect(ctx, barX, barY, barW * swiss(seg(lt, 0.3, 1.8)), 24, 12);
    ctx.fill();

    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('2026/12/23 宣布延長', barX, 336);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.emerald;
    ctx.fillText('關稅凍結保護傘（解除 2027 H1 拉貨急凍風險）', W / 2, 336);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.emerald;
    ctx.fillText('2027/07/10', barX + barW, 336);

    // Three beneficiary sub-cards
    const subs = [
      ['功率元件', '通路庫存長期偏低', '隨車用與工業需求回溫，訂單恢復穩定能見度'],
      ['中高階導線架', '順德・界霖・長科*', '具關鍵封裝材料地位，受惠拉貨節奏正常化'],
      ['一般消費電子', 'PC・家電・消費 IC', '不受高階 AI 禁令鎖喉，直接吃到休戰緩衝紅利'],
    ];
    subs.forEach(([title, sub, desc], i) => {
      const x = 128 + i * 568, w = 528, y = 474, h = 290;
      rrect(ctx, x, y, w, h, 14);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.emeraldBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = C.emerald;
      ctx.fillRect(x, y, w, 6);

      ctx.textAlign = 'left';
      ctx.font = `600 15px ${FONT_MONO}`;
      ctx.fillStyle = C.emerald;
      ctx.fillText(`SUB-SECTOR 0${i + 1}`, x + 34, y + 40);
      ctx.font = `900 32px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(title, x + 34, y + 92);
      drawZhBadge(ctx, x + 34, y + 128, sub, C.emerald, C.emeraldSoft, 16, 32);
      ctx.font = `400 20px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      drawWrappedText(ctx, desc, x + 34, y + 196, w - 68, 32, 2);
    });

    ctx.textAlign = 'center';
    ctx.font = `400 17px ${FONT_ZH}`;
    ctx.fillStyle = C.textDim;
    ctx.fillText('註：提及企業僅為產業供應鏈案例說明，不構成任何投資建議', W / 2, 824);
    ctx.restore();
    return;
  }

  // Seg 3: FULL 5-SECTOR DIFFERENTIATION SUMMARY MATRIX
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 108,
    'MASTER MATRIX  ·  一圖總覽', C.cyan, C.cyanSoft,
    '台股五大產業分化總覽表',
    '沾到中國設備與轉運風險的承壓；擁有非中產能、受惠關稅延後的相對抗跌'
  );

  const tx = 128, ty = 264, tw = 1664, rh = 96;
  // Header row
  rrect(ctx, tx, ty, tw, 52, 8);
  ctx.fillStyle = C.surfaceElev;
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 17px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('族群', tx + 32, ty + 26);
  ctx.fillText('核心影響邏輯', tx + 440, ty + 26);
  ctx.fillText('影響方向與色條', tx + 1140, ty + 26);

  const rows = [
    {
      num: '01', name: '半導體設備／廠務／耗材',
      logic: '中國擴產與既有維運受限（台積電與美日鏈相對安全）',
      badge: '衝擊最直接・偏空分化', color: C.amber, bg: C.amberSoft, barW: 0.90,
    },
    {
      num: '02', name: 'AI 伺服器與組裝代工',
      logic: '防轉運墊高法遵成本（一線如鴻海吃轉單、二線承壓）',
      badge: '大者恆大・強弱分明', color: C.cyan, bg: C.cyanSoft, barW: 0.62,
    },
    {
      num: '03', name: '晶圓代工與封測',
      logic: '台積電基本面穩但赴美壓力增；封測／成熟受 ADR 震盪',
      badge: '短線估值承壓・震盪', color: C.cyan, bg: C.cyanSoft, barW: 0.56,
    },
    {
      num: '04', name: 'AI 網通／光通訊／重電電力',
      logic: '休戰減關稅焦慮 ＋ 美系資料中心與去中化雙紅利',
      badge: '相對受惠・資金避風港', color: C.emerald, bg: C.emeraldSoft, barW: 0.88,
    },
    {
      num: '05', name: '車用／消費電子／導線架',
      logic: '關稅凍至 2027/7，解除上半年急凍風險，利低庫存拉貨',
      badge: '利空出盡・偏多看待', color: C.emerald, bg: C.emeraldSoft, barW: 0.80,
    },
  ];

  rows.forEach((r, idx) => {
    const y = ty + 62 + idx * rh;
    const h = rh - 10;
    const p = easeOut(seg(lt, 0.1 + idx * 0.16, 0.65 + idx * 0.16));
    ctx.save();
    ctx.globalAlpha = p;

    rrect(ctx, tx, y, tw, h, 8);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Left vertical color bar
    ctx.fillStyle = r.color;
    ctx.fillRect(tx, y, 7, h);

    // Num + Sector Name
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = r.color;
    ctx.fillText(r.num, tx + 28, y + h / 2);

    ctx.font = `900 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(r.name, tx + 72, y + h / 2);

    // Logic text
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(r.logic, tx + 440, y + h / 2);

    // Right color bar meter + badge
    const bx = tx + 1140;
    rrect(ctx, bx, y + 18, 190, 12, 6);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    rrect(ctx, bx, y + 18, 190 * r.barW * swiss(p), 12, 6);
    ctx.fillStyle = r.color;
    ctx.fill();

    drawZhBadge(ctx, bx, y + 38, r.badge, r.color, r.bg, 16, 32);

    // Summary note on far right
    ctx.textAlign = 'right';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = r.color;
    ctx.fillText(r.color === C.amber ? 'RISK ↑' : r.color === C.cyan ? 'SPLIT ↔' : 'BUFFER ↑', tx + tw - 28, y + h / 2);
    ctx.restore();
  });

  // Color Legend Strip at bottom of table
  const ly = ty + 62 + 5 * rh + 6;
  ctx.textAlign = 'center';
  ctx.font = `500 18px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('色標說明：  琥珀黃＝偏空分化／高敏感風險     鋼青色＝大者恆大／短線震盪     翡翠綠＝相對受惠／利空出盡', W / 2, ly + 18);
  ctx.restore();
}

// =========================================================================
// CH07 — 7:45–8:50: 2027 WATERSHED / 2 WATCHPOINTS / DISCLAIMER
// =========================================================================
function drawCH07(ctx, W, H, t) {
  const s0 = NARRATION.ch07[0].t1;
  const s1 = NARRATION.ch07[1].t1;
  if (t < s0) {
    // Seg 1: Formula Shift Animation
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      '2027 PARADIGM SHIFT  ·  競爭門檻改寫', C.cyan, C.cyanSoft,
      '台灣供應鏈迎來「2027 新估值分水嶺」',
      '這四天給市場最大的長期訊號：遊戲規則已經從拼成本，走向拼合規與產能地緣'
    );

    // Old Formula Card (crossed out with Swiss knife line)
    rrect(ctx, 168, 304, 1584, 178, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillStyle = C.textDim;
    ctx.fillText('OLD THRESHOLD  //  過去十年門檻', W / 2, 348);

    ctx.font = `700 46px ${FONT_ZH}`;
    ctx.fillStyle = C.textDim;
    ctx.fillText('技術領先  ＋  低成本', W / 2, 412);

    // Knife-cut strikethrough
    const strikeP = swiss(seg(t, 2.0, 3.2));
    if (strikeP > 0.01) {
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(640, 412);
      ctx.lineTo(lerp(640, 1280, strikeP), 412);
      ctx.stroke();
    }

    // Down arrow
    drawArrow(ctx, W / 2, 502, W / 2, 566, C.cyan, 4, 14);

    // New Formula Card (bright Cyan + Emerald)
    rrect(ctx, 168, 586, 1584, 240, 16);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('2027 NEW VALUATION WATERSHED  //  新估值溢價分水嶺', W / 2, 642);

    ctx.font = `900 54px ${FONT_ZH}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('高合規能力', W / 2 - 260, 728);
    ctx.fillStyle = C.text;
    ctx.fillText('＋', W / 2 - 30, 728);
    ctx.fillStyle = C.emerald;
    ctx.fillText('非中產能布局', W / 2 + 230, 728);

    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('能同時符合法遵稽核、並提供非中國產能的台廠，才享有長期高估值溢價', W / 2, 790);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Two Short-term Watchpoints
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'SHORT-TERM WATCHLIST  ·  明年初關鍵變數', C.amber, C.amberSoft,
      '短期必盯「兩大未爆彈」',
      '這兩件事的開牌結果，將直接決定 2027 年初全球科技股的震盪幅度'
    );

    const cards = [
      {
        num: '01', date: 'DEADLINE: 2027/01/10',
        title: '中國「稀土暫緩管制」\n是否同步延至 2027/7？',
        bullets: [
          '關稅凍結已確認延至 7/10，但稀土暫緩仍在倒數中',
          '若北京確認同步延期 → 科技與軍工供應鏈大鬆一口氣',
          '若拿稀土當反制牌 → 相關原物料與族群恐再起波動',
        ],
      },
      {
        num: '02', date: 'ENFORCEMENT: US BIS',
        title: '美國商務部（BIS）防轉運\n與「子公司規則」執法細則',
        bullets: [
          'S.6088 升級成文法後，執行面有多嚴全看 BIS 細則',
          '觀察焦點：母公司受管制時，子公司是否連帶適用',
          '以及「客戶的客戶的客戶」追查範圍與罰則認定標準',
        ],
      },
    ];

    cards.forEach((c, idx) => {
      const x = 128 + idx * 848, w = 816, y = 300, h = 496;
      rrect(ctx, x, y, w, h, 16);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      drawTopBar(ctx, x, y, w, h, 16, C.amber, 8);

      // Top bar: num + date chip + icon
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `600 50px ${FONT_MONO}`;
      ctx.fillStyle = C.amber;
      ctx.fillText(c.num, x + 42, y + 60);
      drawChip(ctx, x + 132, y + 44, c.date, C.amber, C.amberSoft, 14);
      drawAlertIcon(ctx, x + w - 70, y + 60, 56, C.amber);

      // Title (2 lines)
      const tLines = c.title.split('\n');
      ctx.font = `900 33px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(tLines[0], x + 42, y + 148);
      ctx.fillText(tLines[1], x + 42, y + 196);

      ctx.strokeStyle = C.amberBorder;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 42, y + 238);
      ctx.lineTo(x + w - 42, y + 238);
      ctx.stroke();

      c.bullets.forEach((b, bi) => {
        const by = y + 286 + bi * 64;
        ctx.fillStyle = C.amber;
        ctx.fillRect(x + 42, by - 4, 8, 8);
        ctx.font = `500 21px ${FONT_ZH}`;
        ctx.fillStyle = C.textMuted;
        drawWrappedText(ctx, b, x + 66, by, w - 108, 30, 2);
      });
    });

    ctx.textAlign = 'center';
    ctx.font = `600 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('追蹤以上兩個時間與政策節點，比單看每日漲跌更能掌握 2027 產業脈動', W / 2, 846);
    ctx.restore();
    return;
  }

  // Seg 3: Clean Disclaimer Card
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.6));
  ctx.save();
  ctx.globalAlpha = enter;
  rrect(ctx, 260, 286, 1400, 396, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyanBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawChip(ctx, W / 2 - 140, 344, 'DATA CUTOFF  ·  2026/12/26', C.cyan, C.cyanSoft, 15);

  ctx.textAlign = 'center';
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('資料整理截至 2026/12/26 公開資訊', W / 2, 444);

  ctx.font = `400 25px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('本片提及之產業與企業僅為市場邏輯案例說明，', W / 2, 520);
  ctx.fillText('供總經與供應鏈科普參考，不構成任何投資建議。', W / 2, 566);

  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('SHAONIAN STOCK  //  DATA × LOGIC × VISUAL', W / 2, 636);
  ctx.restore();
}

// =========================================================================
// OUTRO — 紹年股神 EXCLUSIVE ENDING (CIRCUIT × AMBER BRUSHSTROKE × AVATAR)
// =========================================================================
function drawAmberBrushstroke(ctx, x, y, w, h, progress) {
  if (progress <= 0.01) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 20, y - 30, (w + 40) * progress, h + 60);
  ctx.clip();

  const layers = [
    { dy: -8, lh: h * 0.72, a: 0.24 },
    { dy: 0,  lh: h * 0.62, a: 0.42 },
    { dy: 10, lh: h * 0.48, a: 0.58 },
  ];
  layers.forEach((L, idx) => {
    ctx.fillStyle = `rgba(245, 158, 11, ${L.a})`;
    ctx.beginPath();
    ctx.moveTo(x, y + L.dy + 12);
    ctx.bezierCurveTo(x + w * 0.30, y + L.dy - 14, x + w * 0.68, y + L.dy + 18, x + w, y + L.dy - 2);
    ctx.lineTo(x + w - 18, y + L.dy + L.lh + (idx === 2 ? 4 : -4));
    ctx.bezierCurveTo(x + w * 0.62, y + L.dy + L.lh + 16, x + w * 0.28, y + L.dy + L.lh - 10, x - 8, y + L.dy + L.lh);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
}

function drawOutro(ctx, W, H, t, avatarImg) {
  const lineIn = swiss(seg(t, 0.0, 2.5));
  const lineFade = 1 - easeOut(seg(t, 3.0, 4.6));
  const brushP = swiss(seg(t, 2.3, 3.4));
  const brandIn = easeOut(seg(t, 3.0, 3.9));

  ctx.save();
  // Steel-cyan circuit / supply-chain lines weaving smoothly from edges
  if (lineFade > 0.01) {
    const paths = [
      [[0, 220], [340, 220], [420, 160], [660, 160]],
      [[1920, 180], [1460, 180], [1380, 260], [1020, 260]],
      [[1920, 740], [1560, 740], [1480, 660], [1180, 660]],
      [[240, 1080], [240, 760], [340, 680], [520, 680]],
    ];
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 * lineFade})`;
    ctx.lineWidth = 2;
    paths.forEach(pts => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], lineIn), lerp(pts[i - 1][1], pts[i][1], lineIn));
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(56, 189, 248, ${0.75 * lineFade})`;
      ctx.beginPath();
      ctx.arc(pts[pts.length - 1][0], pts[pts.length - 1][1], 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Sweeping amber watercolor brushstroke upper-left
  drawAmberBrushstroke(ctx, 130, 118, 690, 148, brushP);

  // Circular Avatar + Brand Name「紹年股神」+ DATA × LOGIC × VISUAL
  ctx.save();
  ctx.globalAlpha = brandIn;
  const ax = 220, ay = 192, ar = 66;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
    const iw = avatarImg.naturalWidth, ih = avatarImg.naturalHeight;
    const s = Math.max((ar * 2) / iw, (ar * 2) / ih);
    const dw = iw * s, dh = ih * s;
    ctx.drawImage(avatarImg, ax - dw / 2, ay - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = C.surfaceElev;
    ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
    ctx.fillStyle = C.cyan;
    ctx.beginPath();
    ctx.arc(ax, ay - 10, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('紹年股神', 318, 174);

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('DATA × LOGIC × VISUAL', 320, 230);

  // Right 16:9 YouTube NEXT VIDEO placeholder frame
  const vx = 1040, vy = 310, vw = 720, vh = 405;
  rrect(ctx, vx, vy, vw, vh, 10);
  ctx.fillStyle = 'rgba(22, 32, 51, 0.35)';
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `600 22px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('NEXT VIDEO', vx + vw / 2, vy + vh / 2 - 14);
  ctx.font = `400 16px ${FONT_MONO}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('16:9  RECOMMENDED SLOT', vx + vw / 2, vy + vh / 2 + 22);

  // Bottom-left circular SUBSCRIBE placeholder frame
  const sx = 290, sy = 640, sr = 100;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(22, 32, 51, 0.35)';
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('SUBSCRIBE', sx, sy);

  ctx.textAlign = 'left';
  ctx.font = `500 24px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('訂閱頻道，下支影片見', sx + 140, sy);

  // Bottom fine disclaimer
  ctx.textAlign = 'center';
  ctx.font = `400 16px ${FONT_ZH}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('公開資訊整理｜僅供總經與產業科普，非投資建議', W / 2, 1018);
  ctx.restore();

  ctx.restore();
}

export function createFilm(canvas, avatarImg) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const chParam = params.get('ch') || 'ch01';
  const showSubs = params.get('nosub') !== '1';
  const activeCh = CHAPTERS.find(c => c.id === chParam) || CHAPTERS[0];

  function render(t) {
    const W = canvas.width;
    const H = canvas.height;
    drawGrid(ctx, W, H);
    drawHeader(ctx, W, activeCh, t);

    if (activeCh.id === 'ch01') drawCH01(ctx, W, H, t);
    else if (activeCh.id === 'ch02') drawCH02(ctx, W, H, t);
    else if (activeCh.id === 'ch03') drawCH03(ctx, W, H, t);
    else if (activeCh.id === 'ch04') drawCH04(ctx, W, H, t);
    else if (activeCh.id === 'ch05') drawCH05(ctx, W, H, t);
    else if (activeCh.id === 'ch06') drawCH06(ctx, W, H, t);
    else if (activeCh.id === 'ch07') drawCH07(ctx, W, H, t);
    else if (activeCh.id === 'outro') drawOutro(ctx, W, H, t, avatarImg);

    drawSubtitles(ctx, W, activeCh.id, t, showSubs);
  }

  return { dur: activeCh.dur, render, ev: [] };
}
