import { clamp, lerp, seg } from '/core/lib.js';
import { CHAPTERS, NARRATION, TOTAL_DUR } from './timeline.js';

// Palette (Swiss Editorial Motion Graphics)
const C = {
  bg:           '#0F172A', // Deep Slate Blue
  surface:      '#162033', // Card Surface
  surfaceElev:  '#1E293B', // Elevated Surface
  surfaceInset: '#0B1324', // Inset Field
  text:         '#F8FAFC', // Off-white Primary Text
  textMuted:    '#94A3B8', // Muted Slate
  textDim:      '#64748B', // Subtle Slate
  cyan:         '#38BDF8', // Accent 1: Steel Cyan
  cyanSoft:     'rgba(56, 189, 248, 0.12)',
  cyanBorder:   'rgba(56, 189, 248, 0.45)',
  amber:        '#F59E0B', // Accent 2: Amber Yellow
  amberSoft:    'rgba(245, 158, 11, 0.12)',
  amberBorder:  'rgba(245, 158, 11, 0.55)',
  emerald:      '#34D399', // Accent 3: Soft Emerald (ONLY for ideal/Goldilocks/2% target)
  emeraldSoft:  'rgba(52, 211, 153, 0.13)',
  emeraldBorder:'rgba(52, 211, 153, 0.52)',
  grid:         'rgba(148, 163, 184, 0.065)',
  gridFine:     'rgba(148, 163, 184, 0.032)',
  gridStrong:   'rgba(148, 163, 184, 0.16)',
  border:       'rgba(148, 163, 184, 0.24)',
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

function drawGrid(ctx, W, H) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 48; x < W; x += 48) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 48; y < H; y += 48) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const xL = 96 + i * 146;
    const xR = xL + 122;
    ctx.moveTo(xL + 0.5, 92); ctx.lineTo(xL + 0.5, H - 156);
    ctx.moveTo(xR + 0.5, 92); ctx.lineTo(xR + 0.5, H - 156);
  }
  ctx.stroke();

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
  ctx.fillText('紹年股神  //  US MACRO DATA GUIDE', 116, 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.text;
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillText(`CH${ch.num} / 05`, 1824, 52);
  ctx.fillStyle = C.textMuted;
  ctx.font = `500 15px ${FONT_ZH}`;
  ctx.fillText(`${ch.label}   ·`, 1712, 52);
  ctx.restore();
}

function drawChip(ctx, x, y, text, color, bg) {
  ctx.save();
  ctx.font = `600 14px ${FONT_MONO}`;
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + 26;
  const h = 30;
  rrect(ctx, x, y, w, h, 4);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2);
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
  ctx.fillStyle = 'rgba(11, 18, 33, 0.90)';
  ctx.fillRect(96, barY, W - 192, barH);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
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

// =========================================================================
// CH01 — 21:30 / 20:30 CLOCK SPIKE + MONTHLY 5-NODE TIMELINE
// =========================================================================
function drawCH01(ctx, W, H, t) {
  if (t < 10.2) {
    const enter = easeOut(seg(t, 0.1, 0.7));
    const exit = 1 - swiss(seg(t, 9.6, 10.1));
    const spiked = t >= 3.6;
    ctx.save();
    ctx.globalAlpha = enter * exit;

    // Background wave line (flat smooth -> sudden spike at 21:30:00)
    const baseY = 540;
    ctx.strokeStyle = spiked ? C.amber : C.cyan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 96; x <= 1824; x += 6) {
      const xn = (x - 96) / 1728;
      let y = baseY + Math.sin(xn * 10 + t * 1.4) * 10;
      if (spiked && xn > 0.48) {
        const k = (xn - 0.48) / 0.52;
        const env = Math.sin(Math.min(1, k * 1.2) * Math.PI);
        y += Math.sin(k * 38 - t * 6) * 195 * env;
      }
      if (x === 96) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = enter * exit * 0.42;
    ctx.stroke();
    ctx.globalAlpha = enter * exit;

    // Central minimalist clock card
    const cw = 760, ch = 280, cx = (W - cw) / 2, cy = 340;
    rrect(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = 'rgba(22, 32, 51, 0.94)';
    ctx.fill();
    ctx.strokeStyle = spiked ? C.amber : C.cyan;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = spiked ? C.amber : C.cyan;
    ctx.fillText('TAIWAN TIME  ·  美股開盤前數據時刻', W / 2, cy + 52);

    const timeStr = t < 2.2 ? '21:29:58' : (t < 4.2 ? '21:29:59' : '21:30:00');
    ctx.font = `900 108px ${FONT_MONO}`;
    ctx.fillStyle = C.text;
    ctx.fillText(timeStr, W / 2, cy + 148);

    // DST side-by-side label
    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('夏令 20:30   /   冬令 21:30', W / 2, cy + 230);

    // Top kicker
    drawChip(ctx, W / 2 - 146, 178, 'MACRO VOLATILITY  ·  盤前震盪密碼', C.cyan, C.cyanSoft);
    ctx.font = `700 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('為什麼每月總有幾天，盤前突然劇烈震盪？', W / 2, 268);

    ctx.restore();
    return;
  }

  // Segment 2 & 3 (10.2–31.3s): Horizontal 1–30 Calendar Timeline + 5 Nodes + 2 Group Tags
  const enter = swiss(seg(t, 10.1, 10.8));
  const showGroups = t >= 22.8;
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  drawChip(ctx, 168, 138, '5 CORE INDICATORS  ·  美國五大核心總經數據', C.cyan, C.cyanSoft);
  ctx.font = `700 44px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('每月固定登場的五張「美股成績單」', 168, 218);

  // Horizontal 1..30 timeline rail
  const rx0 = 168, rx1 = 1752, ry = 530;
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(rx0, ry);
  ctx.lineTo(rx1, ry);
  ctx.stroke();

  // Day ticks
  ctx.font = `500 14px ${FONT_MONO}`;
  ctx.fillStyle = C.textDim;
  ctx.textAlign = 'center';
  for (const d of [1, 5, 10, 15, 20, 25, 30]) {
    const dx = lerp(rx0, rx1, (d - 1) / 29);
    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dx, ry - 10);
    ctx.lineTo(dx, ry + 10);
    ctx.stroke();
    ctx.fillText(`${d} 日`, dx, ry + 32);
  }

  const nodes = [
    { x: 260,  tag: '月初',     title: 'NFP',    sub: '非農就業報告', color: C.cyan,  grp: 'jobs' },
    { x: 640,  tag: '月中',     title: 'CPI',    sub: '消費者物價',   color: C.amber, grp: 'inf' },
    { x: 860,  tag: '隔天',     title: 'PPI',    sub: '生產者物價',   color: C.amber, grp: 'inf' },
    { x: 1120, tag: '15日前後', title: '零售銷售', sub: '消費力道',    color: C.cyan,  grp: 'jobs' },
    { x: 1580, tag: '月底',     title: 'PCE',    sub: 'Fed 最愛通膨', color: C.emerald, grp: 'inf' },
  ];

  nodes.forEach((n, idx) => {
    const p = easeOut(seg(t, 10.5 + idx * 0.4, 11.2 + idx * 0.4));
    ctx.save();
    ctx.globalAlpha = enter * p;

    // Connector line up to card
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(n.x, ry);
    ctx.lineTo(n.x, ry - 64);
    ctx.stroke();

    // Glowing dot on rail
    ctx.beginPath();
    ctx.arc(n.x, ry, 10, 0, Math.PI * 2);
    ctx.fillStyle = n.color;
    ctx.fill();

    // Node card
    const cw = 196, ch = 128;
    rrect(ctx, n.x - cw / 2, ry - 194, cw, ch, 10);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 15px ${FONT_ZH}`;
    ctx.fillStyle = n.color;
    ctx.fillText(n.tag, n.x, ry - 166);
    ctx.font = `900 30px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(n.title, n.x, ry - 126);
    ctx.font = `400 17px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(n.sub, n.x, ry - 90);
    ctx.restore();
  });

  // Two large group labels above (30–45s)
  if (showGroups) {
    const gp = easeOut(seg(t, 22.9, 23.7));
    ctx.save();
    ctx.globalAlpha = enter * gp;

    const drawGroupBanner = (x, w, color, title, items) => {
      rrect(ctx, x, 648, w, 128, 12);
      ctx.fillStyle = C.surfaceInset;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `700 30px ${FONT_ZH}`;
      ctx.fillStyle = color;
      ctx.fillText(title, x + w / 2, 694);
      ctx.font = `500 20px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(items, x + w / 2, 740);
    };
    drawGroupBanner(168, 764, C.cyan, '看就業與景氣（經濟冷熱）', 'NFP 非農就業報告  ·  零售銷售');
    drawGroupBanner(988, 764, C.amber, '看通膨壓力（物價走勢）', 'CPI 消費者物價  ·  PPI 生產者物價  ·  PCE');
    ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// CH02 — NFP & GOLDILOCKS SEMICIRCULAR THERMOMETER GAUGE
// =========================================================================
function drawCH02(ctx, W, H, t) {
  // Segment 1 (0–15.0s): Header + Factory/Office new hires visual
  if (t < 15.0) {
    const enter = easeOut(seg(t, 0.1, 0.8));
    const exit = 1 - swiss(seg(t, 14.3, 14.9));
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChip(ctx, 168, 132, '01  ·  每月第一個週五  21:30 / 20:30（遇連假順延，如 2027/1 延至 1/8）', C.cyan, C.cyanSoft);
    ctx.font = `900 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('非農就業報告（NFP）與失業率', 168, 214);

    // Minimalist Factory + Office + New Hires Card
    const cardY = 300, cardH = 440;
    rrect(ctx, 168, cardY, 1584, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Left: Minimalist Factory icon
    const drawIconBox = (x, label, sub, isOffice) => {
      rrect(ctx, x, cardY + 72, 260, 260, 12);
      ctx.fillStyle = C.surfaceInset;
      ctx.fill();
      ctx.strokeStyle = C.cyanBorder;
      ctx.lineWidth = 1.75;
      ctx.stroke();

      ctx.strokeStyle = C.cyan;
      ctx.lineWidth = 3;
      const cx = x + 130, cy = cardY + 186;
      if (!isOffice) {
        // Sawtooth factory silhouette
        ctx.beginPath();
        ctx.moveTo(cx - 64, cy + 44);
        ctx.lineTo(cx - 64, cy - 10);
        ctx.lineTo(cx - 20, cy - 36);
        ctx.lineTo(cx - 20, cy - 10);
        ctx.lineTo(cx + 24, cy - 36);
        ctx.lineTo(cx + 24, cy - 10);
        ctx.lineTo(cx + 64, cy - 10);
        ctx.lineTo(cx + 64, cy + 44);
        ctx.closePath();
        ctx.stroke();
      } else {
        // Clean office tower
        rrect(ctx, cx - 44, cy - 52, 88, 96, 4);
        ctx.stroke();
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            ctx.fillStyle = C.cyan;
            ctx.fillRect(cx - 28 + c * 22, cy - 36 + r * 24, 12, 12);
          }
        }
      }
      ctx.textAlign = 'center';
      ctx.font = `700 22px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(label, cx, cardY + 278);
      ctx.font = `400 17px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(sub, cx, cardY + 308);
    };

    drawIconBox(260, '製造業與工廠', '排除農業部門', false);
    drawIconBox(580, '企業與辦公室', '服務與科技產業', true);

    // Arrow to summary stat
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(885, cardY + 202);
    ctx.lineTo(1005, cardY + 202);
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.moveTo(1018, cardY + 202);
    ctx.lineTo(996, cardY + 190);
    ctx.lineTo(996, cardY + 214);
    ctx.closePath();
    ctx.fill();

    // Right: Explanation card
    rrect(ctx, 1054, cardY + 72, 608, 260, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('ANALOGY  ·  白話理解', 1098, cardY + 124);
    ctx.font = `700 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('把美國想像成一間超大公司', 1098, cardY + 184);
    ctx.font = `400 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('統計上個月「總共新招了多少人」', 1098, cardY + 240);
    ctx.fillText('同步公布失業率，判斷景氣冷熱', 1098, cardY + 278);

    ctx.restore();
    return;
  }

  // Segment 2 & 3 (15.0–45.2s): Large Semicircular Thermometer Gauge (Goldilocks Zone!)
  const enter = swiss(seg(t, 14.9, 15.6));
  const settled = t >= 37.3;
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'center';
  drawChip(ctx, W / 2 - 166, 126, 'NFP THERMOMETER  ·  就業溫度計邏輯', C.emerald, C.emeraldSoft);
  ctx.font = `700 42px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(settled ? '不冷不熱的「金髮女孩區間」' : '為什麼就業超好，美股有時反而大跌？', W / 2, 206);

  // Semicircular gauge centered at (960, 560)
  const gx = W / 2, gy = 568, gr = 250, thick = 48;

  const drawArcSeg = (a0, a1, color) => {
    ctx.beginPath();
    ctx.arc(gx, gy, gr, a0, a1);
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.lineCap = 'butt';
    ctx.stroke();
  };

  // Left: Cold (#38BDF8), Center: Just Right (#34D399), Right: Too Hot (#F59E0B)
  drawArcSeg(Math.PI, Math.PI * 1.33, C.cyan);
  drawArcSeg(Math.PI * 1.34, Math.PI * 1.66, C.emerald);
  drawArcSeg(Math.PI * 1.67, Math.PI * 2.0, C.amber);

  // Animated needle angle: swings hot -> cold -> settles dead-center emerald!
  let angle = Math.PI * 1.5; // center straight up
  if (!settled) {
    const cycle = (t - 25) % 12;
    if (cycle < 4) angle = lerp(Math.PI * 1.5, Math.PI * 1.84, easeOut(cycle / 4));
    else if (cycle < 8) angle = lerp(Math.PI * 1.84, Math.PI * 1.16, swiss((cycle - 4) / 4));
    else angle = lerp(Math.PI * 1.16, Math.PI * 1.5, easeOut((cycle - 8) / 4));
  } else {
    angle = Math.PI * 1.5;
  }

  // Needle line
  const nx = gx + Math.cos(angle) * (gr - 14);
  const ny = gy + Math.sin(angle) * (gr - 14);
  ctx.strokeStyle = C.text;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(nx, ny);
  ctx.stroke();

  // Pivot hub
  ctx.beginPath();
  ctx.arc(gx, gy, 18, 0, Math.PI * 2);
  ctx.fillStyle = C.bg;
  ctx.fill();
  ctx.strokeStyle = C.text;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Three crisp zone explanation cards
  const drawZoneCard = (x, y, w, color, title, l1, l2) => {
    rrect(ctx, x, y, w, 134, 10);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = color;
    ctx.fillText(title, x + w / 2, y + 40);
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(l1, x + w / 2, y + 78);
    ctx.fillStyle = C.textMuted;
    ctx.fillText(l2, x + w / 2, y + 108);
  };

  drawZoneCard(144, 628, 460, C.cyan,    '太冷（招人太少）', '擔心經濟衰退與失業飆高', '→ 股市易跌');
  drawZoneCard(730, 628, 460, C.emerald, '剛剛好（溫和成長）', '不冷不熱「金髮女孩區間」', '→ 股市最愛');
  drawZoneCard(1316, 628, 460, C.amber,  '太熱（招人太猛）', '擔心通膨升溫與延後降息', '→ 股市易跌');

  ctx.restore();
}

// =========================================================================
// CH03 — CPI, PPI COFFEE PASS-THROUGH CHAIN + SEESAW
// =========================================================================
function drawCH03(ctx, W, H, t) {
  if (t < 39.4) {
    const enter = easeOut(seg(t, 0.1, 0.8));
    const exit = 1 - swiss(seg(t, 38.7, 39.3));
    const showCore = t >= 22.1;
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChip(ctx, 168, 128, '02 CPI（每月月中）  ·  03 PPI（CPI 隔天或當週）  ·  21:30 / 20:30', C.amber, C.amberSoft);
    ctx.font = `700 42px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('用一杯咖啡看懂：PPI 與 CPI 的漲價傳導鏈', 168, 206);

    const cardY = 278, cardH = showCore ? 344 : 430;
    const drawChainNode = (x, color, kicker, title, items, barH) => {
      rrect(ctx, x, cardY, 560, cardH, 14);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = `600 15px ${FONT_MONO}`;
      ctx.fillStyle = color;
      ctx.fillText(kicker, x + 36, cardY + 46);

      ctx.font = `900 32px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(title, x + 36, cardY + 100);

      // Animated mini price bar on right side of card
      const bx = x + 460, by = cardY + cardH - 52;
      ctx.fillStyle = C.surfaceInset;
      ctx.fillRect(bx, cardY + 56, 56, cardH - 108);
      ctx.fillStyle = color;
      ctx.fillRect(bx, by - barH, 56, barH);

      ctx.font = `400 22px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      items.forEach((it, idx) => ctx.fillText('· ' + it, x + 36, cardY + 168 + idx * 44));
    };

    const ppiJump = easeOut(seg(t, 3.0, 6.0));
    const cpiJump = easeOut(seg(t, 5.2, 8.2));
    drawChainNode(
      168, C.cyan,
      'PRODUCER PRICE INDEX  ·  批發成本端',
      'PPI 生產者物價',
      ['咖啡豆、牛奶批發價', '紙杯與包裝原物料', '老闆進貨成本指標'],
      lerp(70, showCore ? 175 : 220, ppiJump)
    );

    // Connecting pass-through arrow
    const ax0 = 758, ax1 = 1152, ay = cardY + cardH / 2;
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ax0, ay);
    ctx.lineTo(ax1 - 14, ay);
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.moveTo(ax1, ay);
    ctx.lineTo(ax1 - 22, ay - 13);
    ctx.lineTo(ax1 - 22, ay + 13);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('成本轉嫁傳導', W / 2, ay - 28);
    ctx.font = `500 18px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('PPI ＝ 通膨前瞻指標', W / 2, ay + 34);

    drawChainNode(
      1192, C.amber,
      'CONSUMER PRICE INDEX  ·  終端售價端',
      'CPI 消費者物價',
      ['櫃檯實際結帳價格', '生活食衣住行開銷', '反映民眾有感通膨'],
      lerp(70, showCore ? 165 : 210, cpiJump)
    );

    // Core CPI breakdown bar below (30–55s)
    if (showCore) {
      const cp = easeOut(seg(t, 22.3, 23.1));
      ctx.save();
      ctx.globalAlpha = enter * exit * cp;
      rrect(ctx, 168, 666, 1584, 148, 12);
      ctx.fillStyle = C.surfaceInset;
      ctx.fill();
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = `700 30px ${FONT_ZH}`;
      ctx.fillStyle = C.amber;
      ctx.fillText('核心 CPI（Core CPI）', 214, 720);
      ctx.font = `500 22px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText('剔除波動劇烈的「食品」與「能源」，更能反映長期物價黏性', 214, 766);

      // Excluded pill tags
      drawChip(ctx, 1260, 725, '✕ 剔除 食品', C.textDim, C.surface);
      drawChip(ctx, 1480, 725, '✕ 剔除 能源', C.textDim, C.surface);
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // Segment 3 (39.4–56.2s): Minimalist Seesaw
  const enter = swiss(seg(t, 39.3, 40.0));
  const tilt = 0.16 * easeOut(seg(t, 40.4, 42.2));
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'center';
  drawChip(ctx, W / 2 - 172, 134, 'VALUATION SEESAW  ·  通膨與估值蹺蹺板', C.amber, C.amberSoft);
  ctx.font = `700 42px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('為什麼核心 CPI 一高，科技股常首當其衝？', W / 2, 214);

  // Fulcrum triangle at (960, 620)
  const fx = W / 2, fy = 610;
  ctx.fillStyle = C.surfaceElev;
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx - 54, fy + 92);
  ctx.lineTo(fx + 54, fy + 92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tilting beam (left side rises, right side presses down)
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(tilt); // positive radians rotates right end DOWN, left end UP!
  ctx.fillStyle = C.cyan;
  rrect(ctx, -560, -10, 1120, 20, 6);
  ctx.fill();

  // Left Box: Core CPI ↑ -> Treasury Yields ↑
  rrect(ctx, -540, -184, 420, 160, 12);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `900 32px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('核心 CPI ↑', -330, -124);
  ctx.font = `600 22px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('美債殖利率 ↑（借錢成本變高）', -330, -72);

  // Right Box: Tech Valuation ↓
  rrect(ctx, 120, -184, 420, 160, 12);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.font = `900 32px ${FONT_ZH}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('科技股估值 ↓', 330, -124);
  ctx.font = `600 22px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('未來獲利折現空間遭到壓縮', 330, -72);

  ctx.restore();

  ctx.font = `500 22px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('利率就像地心引力，無風險利率越高，高成長資產估值壓力越大', W / 2, 790);

  ctx.restore();
}

// =========================================================================
// CH04 — RETAIL SALES (PIE + RECEIPT) & PCE (SUBSTITUTION + 2% TARGET)
// =========================================================================
function drawCH04(ctx, W, H, t) {
  if (t < 16.6) {
    const enter = easeOut(seg(t, 0.1, 0.8));
    const exit = 1 - swiss(seg(t, 15.9, 16.5));
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChip(ctx, 168, 132, '04 RETAIL SALES  ·  每月 15 日前後  21:30 / 20:30', C.cyan, C.cyanSoft);
    ctx.font = `700 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('零售銷售：全美國人的「月度刷卡總帳單」', 168, 212);

    // Left: Minimalist Pie Chart card
    rrect(ctx, 168, 286, 760, 480, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const px = 548, py = 500, pr = 148;
    // Consumption (~70% illustration)
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, pr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.68);
    ctx.closePath();
    ctx.fillStyle = C.cyan;
    ctx.fill();
    // Other
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, pr, -Math.PI / 2 + Math.PI * 2 * 0.68, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('民間消費佔美國 GDP 比重極高', px, 704);
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('檢驗美國經濟消費韌性的關鍵指標', px, 738);

    // Right: Minimalist Receipt Card
    rrect(ctx, 988, 286, 764, 480, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    const rx = 1054, ry = 340;
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('MONTHLY RECEIPT  //  統計項目', rx, ry + 18);

    const rows = [
      ['賣場與零售通路', '百貨・超市・量販'],
      ['餐飲與外出消費', '餐廳・飲料・外送'],
      ['線上電商與網購', '數位消費動能'],
    ];
    rows.forEach((r, idx) => {
      const y = ry + 96 + idx * 96;
      ctx.font = `700 28px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(r[0], rx, y);
      ctx.font = `400 20px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(r[1], rx, y + 36);
      ctx.strokeStyle = C.gridStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, y + 60);
      ctx.lineTo(rx + 632, y + 60);
      ctx.stroke();
    });

    ctx.restore();
    return;
  }

  // Segment 2 (16.6–39.8s): PCE vs CPI Substitution Effect + Fed 2% Emerald Target Line
  const enter = swiss(seg(t, 16.5, 17.2));
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  drawChip(ctx, 168, 130, '05 PCE  ·  每月底最後一週  21:30 / 20:30', C.emerald, C.emeraldSoft);
  ctx.font = `700 42px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('聯準會官方最愛：個人消費支出物價指數（PCE）', 168, 208);

  // Left: CPI fixed basket vs Right: PCE substitution effect
  const drawCmp = (x, color, title, desc, l1, l2) => {
    rrect(ctx, x, 282, 764, 300, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `700 32px ${FONT_ZH}`;
    ctx.fillStyle = color;
    ctx.fillText(title, x + 44, 344);
    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(desc, x + 44, 394);

    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 44, 432);
    ctx.lineTo(x + 720, 432);
    ctx.stroke();

    ctx.font = `600 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(l1, x + 44, 488);
    ctx.fillText(l2, x + 44, 534);
  };

  drawCmp(
    168, C.amber,
    'CPI（消費者物價）',
    '籃子權重更新較慢',
    '· 牛肉大漲（$ ↑）',
    '· 仍依原權重計算漲幅壓力'
  );

  drawCmp(
    988, C.emerald,
    'PCE（聯準會偏好指標）',
    '動態調整權重・納入「替代效應」',
    '· 牛肉變貴 → 民眾改買雞肉',
    '· 更貼近真實消費習慣'
  );

  // Bottom Fed 2% official target bar in Emerald
  rrect(ctx, 168, 636, 1584, 156, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.emeraldBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(220, 714);
  ctx.lineTo(1320, 714);
  ctx.stroke();
  ctx.setLineDash([]);

  drawChip(ctx, 1344, 699, '聯準會官方目標：2%', C.emerald, C.emeraldSoft);

  ctx.textAlign = 'left';
  ctx.font = `700 24px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('聯準會常掛在嘴邊的「通膨 2% 目標」，看的就是 PCE 這張成績單', 220, 678);

  ctx.restore();
}

// =========================================================================
// CH05 — MONTHLY CALENDAR TABLE + EXPECTATION FORMULA CARD
// =========================================================================
function drawCH05(ctx, W, H, t) {
  const showFormula = t >= 16.1;
  const enter = easeOut(seg(t, 0.1, 0.8));
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  drawChip(ctx, 168, 128, 'MONTHLY CHEAT SHEET  ·  美股總經月曆總整理', C.cyan, C.cyanSoft);
  ctx.font = `700 42px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(showFormula ? '看懂數據公布瞬間的關鍵心法' : '一圖存起來：五大總經數據月曆總表', 168, 206);

  if (!showFormula) {
    const rows = [
      ['月初（首週五）', 'NFP 非農就業',   '就業與景氣冷熱',   C.cyan],
      ['月中（第二週）', 'CPI 消費者物價', '終端消費通膨',     C.amber],
      ['CPI 隔天／當週', 'PPI 生產者物價', '批發成本前瞻指標', C.amber],
      ['每月 15 日前後', '零售銷售',       '消費力道與韌性',   C.cyan],
      ['每月底最後一週', 'PCE 物價指數',   'Fed 官方 2% 目標', C.emerald],
    ];

    const tx = 168, ty = 266, tw = 1584, rh = 96;
    // Header row
    rrect(ctx, tx, ty, tw, 58, 8);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.font = `600 18px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('公布時間', tx + 36, ty + 29);
    ctx.fillText('指標名稱', tx + 360, ty + 29);
    ctx.fillText('核心觀察重點', tx + 760, ty + 29);
    ctx.textAlign = 'right';
    ctx.fillText('台灣時間', tx + tw - 36, ty + 29);

    rows.forEach((r, idx) => {
      const y = ty + 68 + idx * rh;
      rrect(ctx, tx, y, tw, rh - 10, 8);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.border;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = r[3];
      ctx.fillRect(tx, y, 6, rh - 10);

      ctx.textAlign = 'left';
      ctx.font = `500 23px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(r[0], tx + 36, y + (rh - 10) / 2);

      ctx.font = `700 28px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(r[1], tx + 360, y + (rh - 10) / 2);

      ctx.font = `500 24px ${FONT_ZH}`;
      ctx.fillStyle = r[3];
      ctx.fillText(r[2], tx + 760, y + (rh - 10) / 2);

      ctx.textAlign = 'right';
      ctx.font = `600 21px ${FONT_MONO}`;
      ctx.fillStyle = C.text;
      ctx.fillText('冬令 21:30 / 夏令 20:30', tx + tw - 36, y + (rh - 10) / 2);
    });
  } else {
    // Core formula card (30–50s)
    rrect(ctx, 168, 300, 1584, 340, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('CORE TAKEAWAY  ·  最重要心法', W / 2, 372);

    ctx.font = `900 50px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('市場波動 ＝「實際公布值」vs.「市場預期值」', W / 2, 466);
    ctx.fillStyle = C.amber;
    ctx.fillText('之間的預期落差', W / 2, 540);

    ctx.font = `400 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('本片僅供總經與股市科普，不構成任何投資建議', W / 2, 740);
  }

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

  // Multi-layered semi-transparent watercolor/amber brush stroke
  const layers = [
    { dy: -8,  lh: h * 0.72, a: 0.24 },
    { dy: 0,   lh: h * 0.62, a: 0.42 },
    { dy: 10,  lh: h * 0.48, a: 0.58 },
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
  // Steel-cyan circuit / supply-chain lines weaving from edges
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
      // Tiny node dot
      ctx.fillStyle = `rgba(56, 189, 248, ${0.75 * lineFade})`;
      ctx.beginPath();
      ctx.arc(pts[pts.length - 1][0], pts[pts.length - 1][1], 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Amber watercolor brushstroke sweeping upper-left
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
    // Center-crop avatar into circle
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

  // Bottom disclaimer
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
    else if (activeCh.id === 'outro') drawOutro(ctx, W, H, t, avatarImg);

    drawSubtitles(ctx, W, activeCh.id, t, showSubs);
  }

  return { dur: activeCh.dur, render, ev: [] };
}
