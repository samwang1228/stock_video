import { clamp, lerp, seg } from '/core/lib.js';
import { MAIN_DUR, CHAPTERS, NARRATION } from './timeline.js';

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
  amberBorder:   'rgba(245, 158, 11, 0.60)',
  emerald:       '#34D399',
  emeraldSoft:   'rgba(52, 211, 153, 0.14)',
  emeraldBorder: 'rgba(52, 211, 153, 0.58)',
  copper:        '#D97706',
  copperLight:   '#FBBF24',
  grid:          'rgba(148, 163, 184, 0.055)',
  gridFine:      'rgba(148, 163, 184, 0.028)',
  gridStrong:    'rgba(148, 163, 184, 0.20)',
  border:        'rgba(148, 163, 184, 0.24)',
};

const FONT_ZH = '"Noto Sans TC", "PingFang TC", "Hiragino Sans CNS", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// 16:9 Safe stage: x = 120..1800 (w=1680), y = 108..896 (h=788), center cx=960
const SX0 = 120;
const SX1 = 1800;
const SW = SX1 - SX0; // 1680
const CX = 960;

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

function drawTopBar(ctx, x, y, w, h, r, color, thick = 6) {
  ctx.save();
  rrect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, thick);
  ctx.restore();
}

function drawCard(ctx, x, y, w, h, accentColor = C.cyan, opts = {}) {
  ctx.save();
  rrect(ctx, x, y, w, h, opts.r || 16);
  ctx.fillStyle = opts.bg || C.surface;
  ctx.fill();
  ctx.strokeStyle = opts.border || C.border;
  ctx.lineWidth = opts.lw || 1.5;
  ctx.stroke();
  if (accentColor) {
    drawTopBar(ctx, x, y, w, h, opts.r || 16, accentColor, opts.barThick || 6);
  }
  ctx.restore();
}

function drawBadge(ctx, x, y, text, color, bg, size = 18) {
  ctx.save();
  ctx.font = `600 ${size}px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 26;
  const ph = size + 16;
  rrect(ctx, x, y, pw, ph, 7);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 13, y + ph / 2);
  ctx.restore();
  return pw;
}

// Animated parallax background grid + floating subtle nodes
function drawBackground(ctx, W, H, t) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  const g = ctx.createRadialGradient(CX, 490, 120, CX, 490, 980);
  g.addColorStop(0, 'rgba(56, 189, 248, 0.055)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const ox = (t * 6) % 60;
  const oy = (t * 4) % 60;
  ctx.save();
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -60 + ox; x < W + 60; x += 60) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = -60 + oy; y < H + 60; y += 60) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  // 12-column Swiss guides
  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const x = 96 + (i * (1920 - 192)) / 12;
    ctx.moveTo(x + 0.5, 82); ctx.lineTo(x + 0.5, 916);
  }
  ctx.stroke();

  // Ambient drifting circuit particles
  for (let i = 0; i < 12; i++) {
    const bx = 140 + ((i * 157) % 1640);
    const by = 140 + ((i * 211) % 720);
    const px = bx + Math.sin(t * (0.25 + (i % 3) * 0.1) + i) * 18;
    const py = by + Math.cos(t * (0.2 + (i % 4) * 0.07) + i * 1.7) * 16;
    const a = 0.11 + 0.08 * Math.sin(t * 1.4 + i);
    ctx.fillStyle = `rgba(56, 189, 248, ${a})`;
    ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
  }

  // Registration crosshairs
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1.4;
  for (const [cx, cy] of [[96, 82], [1824, 82], [96, 916], [1824, 916]]) {
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 9, cy);
    ctx.moveTo(cx, cy - 9); ctx.lineTo(cx, cy + 9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeader(ctx, t, ch) {
  const pct = clamp(t / MAIN_DUR, 0, 1);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.fillRect(0, 0, 1920, 5);
  ctx.fillStyle = ch.id === 'ch07' ? C.amber : (ch.id === 'ch04' ? C.amber : C.cyan);
  ctx.fillRect(0, 0, 1920 * pct, 5);
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.7;
  ctx.fillRect(Math.max(0, 1920 * pct - 8), 0, 8, 6);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.fillStyle = 'rgba(11, 19, 36, 0.65)';
  ctx.fillRect(0, 5, 1920, 72);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(96, 77); ctx.lineTo(1824, 77); ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'left';
  ctx.fillText(`紹年股神 // 紹年帶你看產業 EP.01 · ${ch.title}`, 96, 41);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.textMuted;
  ctx.fillText(`CH${ch.num} / 07 · ${ch.label}`, 1824, 41);
  ctx.restore();
}

function drawSubtitle(ctx, t) {
  const item = NARRATION.find(n => t >= n.t0 - 0.15 && t <= n.t1 + 0.2);
  if (!item) return;
  const a = Math.min(clamp((t - (item.t0 - 0.15)) / 0.2, 0, 1), clamp(((item.t1 + 0.2) - t) / 0.25, 0, 1));
  if (a <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = a;
  rrect(ctx, 180, 932, 1560, 102, 12);
  ctx.fillStyle = 'rgba(11, 19, 36, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = `500 28px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (item.lines.length === 1) {
    ctx.fillText(item.lines[0], CX, 983);
  } else {
    ctx.fillText(item.lines[0], CX, 963);
    ctx.fillText(item.lines[1], CX, 1003);
  }
  ctx.restore();
}

// Helper: draw isometric flat diamond slab
function drawIsoSlab(ctx, cx, cy, rx, ry, thickness, topColor, leftColor, rightColor, strokeColor) {
  ctx.save();
  // Bottom faces (left & right)
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx, cy + ry + thickness);
  ctx.lineTo(cx - rx, cy + thickness);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.5; ctx.stroke(); }

  ctx.beginPath();
  ctx.moveTo(cx, cy + ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx + rx, cy + thickness);
  ctx.lineTo(cx, cy + ry + thickness);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.5; ctx.stroke(); }

  // Top diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.restore();
}

// ── CH01: HOOK ──────────────────────────────────────────────────────────────
function drawCH01(ctx, lt) {
  const s1 = getRelSplit('ch01', 'ch01_02', 8.15);
  const s2 = getRelSplit('ch01', 'ch01_03', 28.06);
  const upgradeT = lerp(s1, s2, 0.50);

  // Phase 1A: Series Title Card
  if (lt < s1) {
    const p = easeOut(seg(lt, 0.0, 0.7));
    const pScan = clamp((lt - 0.5) / 1.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = p;
    drawBadge(ctx, CX - 190, 290, '紹年帶你看產業 ｜ EP.01', C.cyan, C.cyanSoft, 22);
    ctx.font = `900 84px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('今年大爆發的 PCB 族群', CX, 455);

    // Animated circuit scan line
    const lw = 1100 * swiss(pScan);
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(CX - lw / 2, 530); ctx.lineTo(CX + lw / 2, 530); ctx.stroke();
    for (const dx of [-550, -280, 0, 280, 550]) {
      if (Math.abs(dx) <= lw / 2) {
        ctx.fillStyle = dx === 0 ? C.amber : C.cyan;
        ctx.beginPath(); ctx.arc(CX + dx, 530, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.font = `500 30px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('從景氣循環股（PE 8–12 倍）到 AI 算力與太空動脈的估值大翻轉', CX, 595);
    ctx.restore();
    return;
  }

  // Phase 1B: Wireframe green PCB -> glowing AI substrate
  if (lt < s2) {
    const pIn = easeOut(seg(lt, s1, s1 + 0.8));
    const pUp = swiss(seg(lt, upgradeT, upgradeT + 1.3));
    const pulse = 0.5 + 0.5 * Math.sin(lt * 3.5);

    ctx.save();
    ctx.globalAlpha = pIn;
    ctx.textAlign = 'center';
    ctx.font = `900 48px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(pUp < 0.5 ? '過去十幾年：PCB 的刻板印象' : '估值邏輯徹底改變！AI 時代新定位', CX, 162);

    // Left old label card
    drawCard(ctx, SX0, 270, 420, 320, C.textDim, { border: C.border, bg: 'rgba(22,32,51,0.75)' });
    ctx.globalAlpha = pIn * lerp(1.0, 0.52, pUp);
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.textDim;
    ctx.fillText('PAST · OLD LABEL', SX0 + 30, 316);
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('景氣循環股', SX0 + 30, 370);
    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillText('· 電子業黑手印象', SX0 + 30, 430);
    ctx.fillText('· 看手機筆電臉色', SX0 + 30, 472);
    ctx.fillText('· 本益比 8–12 倍', SX0 + 30, 514);
    ctx.globalAlpha = pIn;

    // Center PCB morphing diagram
    const layers = pUp < 0.5 ? 1 : 4;
    for (let i = 0; i < layers; i++) {
      const yy = 520 - i * lerp(0, 26, pUp);
      const isTop = (i === layers - 1);
      drawIsoSlab(
        ctx, CX, yy, 215, 95, 16,
        pUp < 0.5 ? 'rgba(52, 211, 153, 0.16)' : (isTop ? 'rgba(56, 189, 248, 0.25)' : 'rgba(22, 32, 51, 0.90)'),
        pUp < 0.5 ? '#064E3B' : '#0C4A6E',
        pUp < 0.5 ? '#065F46' : '#075985',
        pUp < 0.5 ? '#10B981' : (isTop ? C.cyan : 'rgba(56,189,248,0.45)')
      );
    }
    // Central chip socket on top layer
    const topY = 520 - (layers - 1) * lerp(0, 26, pUp);
    drawIsoSlab(ctx, CX, topY - 12, 62, 28, 12, pUp < 0.5 ? '#1E293B' : '#0EA5E9', '#0B1324', '#0F172A', pUp < 0.5 ? '#34D399' : '#BAE6FD');
    if (pUp > 0.2) {
      // Glowing pulsing radial traces
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + 0.5 * pulse})`;
      ctx.lineWidth = 2.5;
      for (const [dx, dy] of [[-120, -20], [120, -20], [-115, 24], [115, 24]]) {
        ctx.beginPath(); ctx.moveTo(CX, topY - 10); ctx.lineTo(CX + dx, topY + dy); ctx.stroke();
        ctx.fillStyle = C.emerald;
        ctx.beginPath(); ctx.arc(CX + dx, topY + dy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Right new label card
    ctx.globalAlpha = lerp(0.18, 1.0, pUp);
    drawCard(ctx, SX1 - 420, 270, 420, 320, C.emerald, { border: C.emeraldBorder, lw: 2.2 });
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('NOW · AI RE-RATING', SX1 - 390, 316);
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('高本益比成長股', SX1 - 390, 370);
    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('· AI 算力與太空動脈', SX1 - 390, 430);
    ctx.fillText('· 技術壁壘與高毛利', SX1 - 390, 472);
    ctx.fillText('· 估值邏輯全面重塑', SX1 - 390, 514);
    ctx.restore();
    return;
  }

  // Phase 1C: 4 Core Sectors overview
  const pHead = easeOut(seg(lt, s2, s2 + 0.6));
  ctx.save();
  ctx.globalAlpha = pHead;
  drawBadge(ctx, SX0, 128, 'FOUR CORE SECTORS · 8 COMPANIES', C.cyan, C.cyanSoft);
  ctx.font = `900 46px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText('一次看懂台灣 PCB 八大天王四大板塊', SX0, 224);

  const cards = [
    { n: '01', t: 'CCL 銅箔基板',   s: '台光電 · 台燿 · 聯茂', d: '上游低損耗關鍵建材', c: C.amber },
    { n: '02', t: '高階伺服器 PCB', s: '金像電',               d: 'OAM / UBB 與自研 ASIC', c: C.cyan },
    { n: '03', t: 'ABF 載板',       s: '欣興 · 南電 · 景碩',   d: 'AI 晶片微米級轉接頭', c: C.emerald },
    { n: '04', t: '低軌衛星 PCB',   s: '華通',                 d: 'SpaceX 與太空算力', c: C.cyan },
  ];
  const cw = 396, gap = 32;
  cards.forEach((it, i) => {
    const p = swiss(seg(lt, s2 + 0.8 + i * 0.45, s2 + 1.5 + i * 0.45));
    const x = SX0 + i * (cw + gap);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, lerp(30, 0, p));
    drawCard(ctx, x, 310, cw, 410, it.c, { border: i === 0 ? C.amberBorder : (i === 2 ? C.emeraldBorder : C.cyanBorder) });
    ctx.font = `700 48px ${FONT_MONO}`;
    ctx.fillStyle = it.c;
    ctx.textAlign = 'left';
    ctx.fillText(it.n, x + 32, 390);
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(it.t, x + 32, 470);
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = it.c;
    ctx.fillText(it.s, x + 32, 540);
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 32, 595); ctx.lineTo(x + cw - 32, 595); ctx.stroke();
    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(it.d, x + 32, 646);
    ctx.restore();
  });
  ctx.restore();
}

// ── CH02: BASICS ────────────────────────────────────────────────────────────
function drawCH02(ctx, lt) {
  const s1 = getRelSplit('ch02', 'ch02_02', 20.18);
  const s2 = getRelSplit('ch02', 'ch02_03', 41.31);
  const s3 = getRelSplit('ch02', 'ch02_04', 62.73);
  ctx.save();
  drawBadge(ctx, SX0, 124, 'PLAIN-LANGUAGE GUIDE · LAYER ANATOMY', C.cyan, C.cyanSoft);
  ctx.font = `900 46px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText('白話科普：PCB、CCL、ABF 到底負責什麼？', SX0, 214);

  // Top flow strip inspired by flow.png (visible across chapter)
  const steps = ['銅箔 + 玻纖布 + 樹脂', 'CCL 銅箔基板', 'PCB 印刷電路板', 'AI 伺服器 / 衛星'];
  const sw = 382, sgap = 50;
  steps.forEach((lbl, i) => {
    const x = SX0 + i * (sw + sgap);
    const active = (lt >= s1 && lt < s2 && i === 2) || (lt >= s2 && lt < s3 && i <= 1) || (lt >= s3 && i === 3);
    rrect(ctx, x, 260, sw, 56, 10);
    ctx.fillStyle = active ? C.cyanSoft : C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = active ? C.cyan : C.border;
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = active ? C.text : C.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, x + sw / 2, 288);
    if (i < 3) {
      ctx.strokeStyle = C.cyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x + sw + 10, 288); ctx.lineTo(x + sw + sgap - 10, 288); ctx.stroke();
      ctx.fillStyle = C.cyan;
      ctx.beginPath();
      ctx.moveTo(x + sw + sgap - 8, 288);
      ctx.lineTo(x + sw + sgap - 18, 281);
      ctx.lineTo(x + sw + sgap - 18, 295);
      ctx.closePath(); ctx.fill();
    }
  });

  if (lt < s1) {
    // CPU / Memory analogy
    drawCard(ctx, SX0, 380, 520, 320, C.cyan);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = C.cyan; ctx.fillText('CPU / GPU', SX0 + 36, 422);
    ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText('大腦（負責運算）', SX0 + 36, 472);
    ctx.font = `500 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText('執行 AI 模型推論與高速運算', SX0 + 36, 550);

    drawCard(ctx, SX1 - 520, 380, 520, 320, C.emerald);
    ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = C.emerald; ctx.fillText('MEMORY / HBM', SX1 - 484, 422);
    ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText('倉庫（儲存資料）', SX1 - 484, 472);
    ctx.font = `500 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText('暫存與讀取海量參數與檔案', SX1 - 484, 550);

    // Center question badge
    const pulse = 0.6 + 0.4 * Math.sin(lt * 4.5);
    ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(SX0 + 520, 540); ctx.lineTo(SX1 - 520, 540); ctx.stroke();
    ctx.setLineDash([]);
    drawCard(ctx, CX - 260, 465, 520, 150, C.amber, { border: C.amberBorder, bg: C.surfaceElev });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 32px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('誰負責把電力與訊號串起來？', CX, 540);
  } else {
    // Left: Exploded 3-layer isometric stack (inspired by CCL.png + 多層PCB.png)
    const lx = 540;
    const focus = lt < s2 ? 'pcb' : (lt < s3 ? 'ccl' : 'abf');

    // Bottom: CCL Sandwich (Copper - Core - Copper)
    const cclY = 715;
    const cclBoost = focus === 'ccl' ? 1.0 : 0.45;
    ctx.save(); ctx.globalAlpha = cclBoost;
    drawIsoSlab(ctx, lx, cclY + 34, 240, 82, 8, '#B45309', '#92400E', '#78350F', '#FBBF24'); // Bottom copper
    drawIsoSlab(ctx, lx, cclY + 6,  240, 82, 22, '#D97706', '#B45309', '#92400E', '#FDE68A'); // Glass fiber core
    drawIsoSlab(ctx, lx, cclY - 12, 240, 82, 8, '#F59E0B', '#D97706', '#B45309', '#FEF3C7'); // Top copper
    ctx.font = `600 18px ${FONT_MONO}`; ctx.fillStyle = C.amber; ctx.textAlign = 'right';
    ctx.fillText('1.6 mm / 63 mil', lx - 255, cclY + 24);
    ctx.restore();

    // Middle: Multi-layer PCB
    const pcbY = 560;
    const pcbBoost = focus === 'pcb' ? 1.0 : 0.50;
    ctx.save(); ctx.globalAlpha = pcbBoost;
    drawIsoSlab(ctx, lx, pcbY + 18, 255, 88, 12, 'rgba(16,185,129,0.28)', '#064E3B', '#065F46', '#34D399');
    drawIsoSlab(ctx, lx, pcbY,      255, 88, 12, 'rgba(56,189,248,0.25)', '#0C4A6E', '#075985', C.cyan);
    // Traces
    ctx.strokeStyle = C.emerald; ctx.lineWidth = 2;
    for (const [dx, dy] of [[-120, 0], [120, 0], [-90, 32], [90, 32], [-90, -32], [90, -32]]) {
      ctx.beginPath(); ctx.moveTo(lx, pcbY); ctx.lineTo(lx + dx, pcbY + dy); ctx.stroke();
    }
    ctx.restore();

    // Top: ABF Substrate + AI Chip die
    const abfY = 435;
    const abfBoost = focus === 'abf' ? 1.0 : 0.50;
    ctx.save(); ctx.globalAlpha = abfBoost;
    drawIsoSlab(ctx, lx, abfY + 14, 150, 52, 12, 'rgba(56,189,248,0.34)', '#0369A1', '#075985', '#7DD3FC');
    drawIsoSlab(ctx, lx, abfY - 6,  80, 28, 14, '#38BDF8', '#0284C7', '#0369A1', '#E0F2FE');
    // Micro fan-out dots
    ctx.fillStyle = '#FDE68A';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.arc(lx + i * 24, abfY + 38 - Math.abs(i) * 6, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Right: Explanation card
    const rx = 900, rw = 900;
    if (focus === 'pcb') {
      drawCard(ctx, rx, 370, rw, 440, C.emerald, { border: C.emeraldBorder, lw: 2.2 });
      drawBadge(ctx, rx + 36, 412, 'MIDDLE LAYER · PCB', C.emerald, C.emeraldSoft);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText('PCB 印刷電路板', rx + 36, 474);
      ctx.font = `700 30px ${FONT_ZH}`; ctx.fillStyle = C.emerald; ctx.fillText('功用：整台設備的「骨架與神經網路」', rx + 36, 548);
      ctx.font = `500 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      ctx.fillText('· 承載 CPU、記憶體、電源等所有電子零件', rx + 36, 618);
      ctx.fillText('· 在多層線路間傳遞電力與高速運算訊號', rx + 36, 668);
      ctx.fillText('· 沒有它，大腦與倉庫彼此無法溝通', rx + 36, 718);
    } else if (focus === 'ccl') {
      drawCard(ctx, rx, 370, rw, 440, C.amber, { border: C.amberBorder, lw: 2.2 });
      drawBadge(ctx, rx + 36, 412, 'BASE MATERIAL · CCL', C.amber, C.amberSoft);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText('CCL 銅箔基板', rx + 36, 474);
      ctx.font = `700 30px ${FONT_ZH}`; ctx.fillStyle = C.amber; ctx.fillText('功用：決定訊號品質的「底層建材」', rx + 36, 548);
      ctx.font = `500 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      ctx.fillText('· 結構：上下銅箔 ＋ 中間玻纖布與樹脂', rx + 36, 618);
      ctx.fillText('· 決定高速訊號是否衰減、失真或過熱', rx + 36, 668);
      ctx.fillText('· AI 高速資料需換上頂級低損耗材料', rx + 36, 718);
    } else {
      drawCard(ctx, rx, 370, rw, 440, C.cyan, { border: C.cyanBorder, lw: 2.2 });
      drawBadge(ctx, rx + 36, 412, 'TOP LAYER · ABF SUBSTRATE', C.cyan, C.cyanSoft);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText('ABF 載板', rx + 36, 474);
      ctx.font = `700 30px ${FONT_ZH}`; ctx.fillStyle = C.cyan; ctx.fillText('功用：微米級「精密轉接頭與交流道」', rx + 36, 548);
      ctx.font = `500 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      ctx.fillText('· 把 AI 晶片極細密接腳扇出（Fan-out）至主機板', rx + 36, 618);
      ctx.fillText('· 提供結構保護與高速散熱通道', rx + 36, 668);
      ctx.fillStyle = C.emerald;
      ctx.fillText('· 另：低軌衛星板＝耐輻射與極端溫差特規高頻板', rx + 36, 728);
    }
  }
  ctx.restore();
}

// Helper to find relative segment split time dynamically from NARRATION
function getRelSplit(chId, nextNarId, fallback) {
  const ch = CHAPTERS.find(c => c.id === chId);
  const nar = NARRATION.find(n => n.id === nextNarId);
  if (ch && nar) return Math.max(0.5, nar.t0 - ch.t0 - 0.15);
  return fallback;
}

// ── CH03: Page 3A (FR-4 vs High-End CCL) -> Page 3B (CCL Three Kings) ───────
function drawCH03(ctx, lt) {
  const splitT = getRelSplit('ch03', 'ch03_02', 28.4);
  ctx.save();

  if (lt < splitT) {
    // ── PAGE 3A: Dedicated Traditional FR-4 vs High-End Ultra-Low Loss CCL ──
    drawBadge(ctx, SX0, 116, 'CCL MATERIAL UPGRADE · 傳統材料 vs 高階材料', C.amber, C.amberSoft);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text;
    ctx.fillText('為何必須升級？傳統 FR-4 vs 高階超低損耗 CCL', SX0, 174);

    const cw = 820, gap = 40;
    // Left Card: Standard FR-4
    drawCard(ctx, SX0, 236, cw, 646, C.amber, { border: C.amberBorder, lw: 2 });
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `700 20px ${FONT_MONO}`; ctx.fillStyle = C.amber;
    ctx.fillText('STANDARD CCL · 傳統材料（FR-4）', SX0 + 34, 266);

    // Exploded isometric diagram (Standard: rougher copper + standard E-Glass)
    const lx = SX0 + 230, ly = 398;
    drawIsoSlab(ctx, lx, ly + 36, 155, 50, 10, '#B45309', '#92400E', '#78350F', '#F59E0B');
    drawIsoSlab(ctx, lx, ly + 10, 155, 50, 22, '#CA8A04', '#A16207', '#854D0E', '#FDE047');
    drawIsoSlab(ctx, lx, ly - 10, 155, 50, 10, '#D97706', '#B45309', '#92400E', '#FBBF24');
    // Microscopic callout circle (rough tooth interface)
    const mx1 = SX0 + 605, my1 = 396;
    ctx.strokeStyle = C.amber; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(lx + 110, ly - 4); ctx.lineTo(mx1 - 76, my1); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(mx1, my1, 76, 0, Math.PI * 2); ctx.fillStyle = C.surfaceInset; ctx.fill(); ctx.clip();
    // Rough jagged copper profile
    ctx.strokeStyle = C.amber; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = mx1 - 80; x <= mx1 + 80; x += 10) {
      const y = my1 - 14 + (((x - mx1) / 10) % 2 === 0 ? -9 : 9);
      if (x === mx1 - 80) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Coarse weave lines
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 4;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath(); ctx.moveTo(mx1 - 70, my1 + 18 + k * 14); ctx.lineTo(mx1 + 70, my1 + 26 + k * 14); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(mx1, my1, 76, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.font = `600 17px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('微觀：常規粗糙銅面 / E-Glass', mx1, my1 + 88);

    // Spec list (FR-4)
    const frSpecs = [
      ['介電常數 Dk', '~4.4（常規）'],
      ['損耗因子 Df', '~0.02（高損耗、高速易發熱）'],
      ['銅箔粗糙度', '常規粗糙面（Standard Profile）'],
      ['主要應用', '消費電子、家電、普通電路板'],
    ];
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    frSpecs.forEach(([k, v], i) => {
      const yy = 524 + i * 44;
      ctx.font = `600 20px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText(k, SX0 + 36, yy);
      ctx.font = `700 20px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(v, SX0 + 188, yy);
    });

    // Attenuated wave strip inside card bottom
    rrect(ctx, SX0 + 34, 706, cw - 68, 146, 12);
    ctx.fillStyle = C.surfaceInset; ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `600 18px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('高頻訊號完整性：訊號衰減快、多雜訊（High Loss）', SX0 + 54, 722);
    ctx.strokeStyle = C.amber; ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const u = i / 140;
      const x = lerp(SX0 + 54, SX0 + cw - 54, u);
      const amp = 32 * Math.exp(-u * 2.6);
      const y = 796 + Math.sin(u * 28 - lt * 8) * amp;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Right Card: High-End Ultra-Low Loss CCL
    const rx = SX0 + cw + gap;
    drawCard(ctx, rx, 236, cw, 646, C.emerald, { border: C.emeraldBorder, lw: 2.2 });
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `700 20px ${FONT_MONO}`; ctx.fillStyle = C.emerald;
    ctx.fillText('HIGH-END CCL · 高階超低損耗（M8 / M9 / M10）', rx + 34, 266);

    // Exploded isometric diagram (High-End: ultra-smooth HVLP copper + dark low-loss core)
    const rxC = rx + 230;
    drawIsoSlab(ctx, rxC, ly + 36, 155, 50, 8, '#0284C7', '#0369A1', '#075985', C.cyan);
    drawIsoSlab(ctx, rxC, ly + 12, 155, 50, 20, '#1E293B', '#0F172A', '#0B1324', C.emerald);
    drawIsoSlab(ctx, rxC, ly - 8,  155, 50, 8, '#38BDF8', '#0284C7', '#0369A1', '#BAE6FD');
    // Microscopic callout circle (ultra-smooth HVLP + dense flat weave)
    const mx2 = rx + 605, my2 = 396;
    ctx.strokeStyle = C.emerald; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(rxC + 110, ly - 4); ctx.lineTo(mx2 - 76, my2); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(mx2, my2, 76, 0, Math.PI * 2); ctx.fillStyle = C.surfaceInset; ctx.fill(); ctx.clip();
    // Ultra-smooth flat line
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(mx2 - 80, my2 - 14); ctx.lineTo(mx2 + 80, my2 - 14); ctx.stroke();
    // Fine dense Low-DK weave
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)'; ctx.lineWidth = 2;
    for (let k = -3; k <= 4; k++) {
      ctx.beginPath(); ctx.moveTo(mx2 - 75, my2 + 4 + k * 9); ctx.lineTo(mx2 + 75, my2 + 4 + k * 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx2 + k * 14, my2 + 2); ctx.lineTo(mx2 + k * 14, my2 + 75); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = C.emerald; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(mx2, my2, 76, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.font = `600 17px ${FONT_ZH}`; ctx.fillStyle = C.emerald;
    ctx.fillText('微觀：HVLP 超平銅面 / Low-DK', mx2, my2 + 88);

    // Spec list (High-End)
    const hiSpecs = [
      ['介電常數 Dk', '~3.2 – 3.6（低介電）'],
      ['損耗因子 Df', '< 0.002（極低損耗 Ultra-Low Loss）'],
      ['銅箔粗糙度', 'HVLP 超低粗糙度（減少集膚效應）'],
      ['主要應用', 'AI 伺服器、800G / 1.6T 交換器、IC 載板'],
    ];
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    hiSpecs.forEach(([k, v], i) => {
      const yy = 524 + i * 44;
      ctx.font = `600 20px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText(k, rx + 36, yy);
      ctx.font = `700 20px ${FONT_ZH}`; ctx.fillStyle = i <= 1 ? C.emerald : C.text; ctx.fillText(v, rx + 188, yy);
    });

    // Clean straight fast wave strip inside card bottom
    rrect(ctx, rx + 34, 706, cw - 68, 146, 12);
    ctx.fillStyle = C.surfaceInset; ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.38)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `600 18px ${FONT_ZH}`; ctx.fillStyle = C.emerald;
    ctx.fillText('高頻訊號完整性：800G / 1.6T 極低衰減、筆直高速通過', rx + 54, 722);
    ctx.strokeStyle = C.emerald; ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const u = i / 140;
      const x = lerp(rx + 54, rx + cw - 54, u);
      const y = 796 + Math.sin(u * 22 - lt * 10) * 24;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    // ── PAGE 3B: Dedicated CCL Three Kings (台光電 / 台燿 / 聯茂) ────────────
    const pIn = easeOut(seg(lt, splitT, splitT + 0.6));
    const tRel = lt - splitT;
    const focus = tRel < 16 ? 0 : (tRel < 28 ? 1 : (tRel < 38 ? 2 : -1));

    ctx.globalAlpha = pIn;
    drawBadge(ctx, SX0, 118, 'TAIWAN CCL LEADERS · 上游材料三雄', C.amber, C.amberSoft);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `900 46px ${FONT_ZH}`; ctx.fillStyle = C.text;
    ctx.fillText('上游材料霸主：台灣 CCL 三雄戰場定位', SX0, 176);

    const cos = [
      {
        name: '台光電', code: '2383', role: '全球高階 CCL 霸主', c: C.amber,
        tag: 'M8 市佔領先 · M9 率先量產',
        b: ['通吃輝達 AI 伺服器主力材料', '深度切入北美 CSP 自研 ASIC', '同步搶佔 800G / 1.6T 高速交換器', '技術與認證門檻遙遙領先同業'],
      },
      {
        name: '台燿', code: '6274', role: '高速網通交換器強將', c: C.cyan,
        tag: '800G / 1.6T 交換器主力',
        b: ['長期深耕高速高頻網通領域', '高階 AI 伺服器材料比重持續拉升', '受惠資料中心高速升級循環', '產品組合優化帶動毛利上行'],
      },
      {
        name: '聯茂', code: '6213', role: '伺服器基板資深要角', c: C.emerald,
        tag: '切入 AI M8 / M9 升級潮',
        b: ['深耕全球一般與 AI 伺服器板材', '積極搶進高階低損耗升級商機', '受惠高階 CCL 供需吃緊與漲價', '產能規模大、彈性補位能力強'],
      },
    ];
    const cw = 536, gap = 36;
    cos.forEach((it, i) => {
      const x = SX0 + i * (cw + gap);
      const isF = (focus === -1 || focus === i);
      ctx.save();
      ctx.globalAlpha = pIn * (isF ? 1.0 : 0.52);
      drawCard(ctx, x, 258, cw, 474, it.c, { border: focus === i ? it.c : C.border, lw: focus === i ? 2.6 : 1.4 });
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = it.c; ctx.fillText(`${it.code} · ${it.role}`, x + 34, 298);
      ctx.font = `900 48px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(it.name, x + 34, 338);

      // Highlight tag pill
      rrect(ctx, x + 34, 416, cw - 68, 48, 8);
      ctx.fillStyle = i === 0 ? C.amberSoft : (i === 1 ? C.cyanSoft : C.emeraldSoft); ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 21px ${FONT_ZH}`; ctx.fillStyle = it.c;
      ctx.fillText(it.tag, x + cw / 2, 440);

      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `500 23px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      it.b.forEach((line, j) => ctx.fillText(`· ${line}`, x + 34, 496 + j * 52));
      ctx.restore();
    });

    // Bottleneck moat bar
    const pBot = easeOut(seg(tRel, 36, 40));
    ctx.save();
    ctx.globalAlpha = lerp(0.78, 1.0, pBot);
    rrect(ctx, SX0, 768, SW, 102, 14);
    ctx.fillStyle = C.amberSoft; ctx.fill();
    ctx.strokeStyle = C.amberBorder; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 26px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('關鍵護城河：低介電／低熱膨脹特規玻纖布（Low-DK / Low-CTE）缺料延續至 2027 年', CX, 804);
    ctx.font = `500 22px ${FONT_ZH}`; ctx.fillStyle = C.text;
    ctx.fillText('能優先搶到稀缺原料又通過美系大廠認證的，幾乎都集中在這三大一線贏家手中', CX, 842);
    ctx.restore();
  }
  ctx.restore();
}

// ── CH04: ABF THREE KINGS ───────────────────────────────────────────────────
function drawCH04(ctx, lt) {
  const sSplit = getRelSplit('ch04', 'ch04_03', 45.22);
  ctx.save();
  drawBadge(ctx, SX0, 124, 'AI COMPUTE BOTTLENECK · ABF 載板', C.emerald, C.emeraldSoft);
  ctx.font = `900 46px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.textAlign = 'left';
  ctx.fillText('吃產能怪獸：大面積 ABF 載板與台灣三雄', SX0, 214);

  if (lt < sSplit) {
    // Left: Chip Area Explosion Comparison
    drawCard(ctx, SX0, 265, 820, 560, C.amber);
    ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = C.amber; ctx.fillText('CHIP AREA EXPLOSION', SX0 + 34, 310);
    const bars = [
      { l: '前代晶片基準', v: '100%', s: 96, c: C.textDim },
      { l: 'NVIDIA Rubin', v: '+75%', s: 132, c: C.cyan },
      { l: 'Google TPU', v: '+160%', s: 162, c: C.emerald },
      { l: 'AWS Trainium4', v: '+230%', s: 186, c: C.amber },
    ];
    bars.forEach((b, i) => {
      const bx = SX0 + 48 + i * 190;
      const p = easeOut(seg(lt, 1 + i * 0.8, 2.2 + i * 0.8));
      const sz = lerp(24, b.s * 0.85, p);
      ctx.fillStyle = b.c;
      ctx.globalAlpha = 0.25;
      rrect(ctx, bx + (140 - sz) / 2, 560 - sz, sz, sz, 10); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = b.c; ctx.lineWidth = 2.5;
      rrect(ctx, bx + (140 - sz) / 2, 560 - sz, sz, sz, 10); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `700 24px ${FONT_MONO}`; ctx.fillStyle = b.c; ctx.fillText(b.v, bx + 70, 610);
      ctx.font = `600 20px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(b.l, bx + 70, 650);
    });
    ctx.textAlign = 'left'; ctx.font = `700 24px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('層數破 20 層 ＋ 超大面積 ＝ 消耗數倍產能', SX0 + 34, 760);

    // Right: Panel cutting diagram (16 pcs vs 4 pcs)
    drawCard(ctx, SX0 + 856, 265, 824, 560, C.emerald);
    ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = C.emerald; ctx.fillText('SAME PANEL · CAPACITY DRAIN', SX0 + 890, 310);

    // 4x4 grid (16 pcs)
    const gx1 = SX0 + 910, gy = 370, gsz = 300;
    ctx.strokeStyle = C.cyanBorder; ctx.lineWidth = 2;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      ctx.fillStyle = C.cyanSoft;
      rrect(ctx, gx1 + c * 75 + 4, gy + r * 75 + 4, 67, 67, 6); ctx.fill(); ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.font = `700 28px ${FONT_ZH}`; ctx.fillStyle = C.cyan;
    ctx.fillText('過去：切 16 顆', gx1 + 150, 710);

    // 2x2 grid (4 pcs)
    const gx2 = SX0 + 1310;
    ctx.strokeStyle = C.amberBorder; ctx.lineWidth = 2.5;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      ctx.fillStyle = C.amberSoft;
      rrect(ctx, gx2 + c * 150 + 6, gy + r * 150 + 6, 138, 138, 10); ctx.fill(); ctx.stroke();
    }
    ctx.font = `700 28px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('現在：只剩 4 顆', gx2 + 150, 710);

    ctx.textAlign = 'center'; ctx.font = `600 22px ${FONT_ZH}`; ctx.fillStyle = C.emerald;
    ctx.fillText('T-Glass 玻纖布缺料延續至 2028 → 正式進入賣方市場', SX0 + 856 + 412, 770);
  } else {
    // 3 ABF Leader Cards
    const cos = [
      { name: '欣興', code: '3037', role: '台灣載板龍頭', c: C.emerald, b: ['毛利率強勁反彈', '2027 資本支出 891 億（8 成 ABF）', '新廠預訂一空＋切入 CPO 載板'] },
      { name: '南電', code: '8046', role: '網通與 AI 載板', c: C.cyan, b: ['高階網通交換器實力深厚', '大面積高層數 AI 載板受惠', '直接受惠產業供需缺口擴大'] },
      { name: '景碩', code: '3189', role: '擴產追擊者', c: C.amber, b: ['桃園新廠 2027 年中投產', '輝達專屬產線 2027 下半年啟動', '積極卡位高階載板成長浪潮'] },
    ];
    const cw = 536, gap = 36;
    cos.forEach((it, i) => {
      const x = SX0 + i * (cw + gap);
      drawCard(ctx, x, 310, cw, 450, it.c, { border: it.c, lw: 2 });
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `600 21px ${FONT_MONO}`; ctx.fillStyle = it.c; ctx.fillText(`${it.code} · ${it.role}`, x + 36, 360);
      ctx.font = `900 48px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(it.name, x + 36, 405);
      ctx.strokeStyle = C.border; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 36, 488); ctx.lineTo(x + cw - 36, 488); ctx.stroke();
      ctx.font = `500 24px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      it.b.forEach((line, j) => ctx.fillText(`· ${line}`, x + 36, 530 + j * 56));
    });
  }
  ctx.restore();
}

// ── CH05: Page 5A (金像電 AI Server) -> Page 5B (華通 LEO Satellite) ────────
function drawCH05(ctx, lt) {
  const splitT = getRelSplit('ch05', 'ch05_02', 41.8);
  ctx.save();

  if (lt < splitT) {
    // ── PAGE 5A: Dedicated 金像電 (GCE / 2368) AI Server PCB Champion ──────
    drawBadge(ctx, SX0, 116, 'TRACK 01 · AI SERVER PCB CHAMPION · 2368', C.cyan, C.cyanSoft);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text;
    ctx.fillText('金像電（GCE）：高階 PCB 在 AI 伺服器的核心功能', SX0, 174);

    // Center exploded 3-layer AI server architecture (x = 560..1360, w = 800)
    drawCard(ctx, 560, 240, 800, 560, C.cyan, { border: C.cyanBorder, bg: C.surfaceInset });
    const sxC = 775; // rx = 162 -> spans 613..937
    // Bottom: CPU Motherboard / 800G-1.6T Backplane
    drawIsoSlab(ctx, sxC, 650, 162, 48, 16, 'rgba(30,41,59,0.95)', '#0F172A', '#1E293B', 'rgba(245,158,11,0.65)');
    // Middle: UBB Universal Baseboard
    drawIsoSlab(ctx, sxC, 535, 162, 48, 14, 'rgba(52,211,153,0.22)', '#064E3B', '#065F46', C.emerald);
    // Top: OAM Accelerator Board
    drawIsoSlab(ctx, sxC, 420, 150, 44, 12, 'rgba(56,189,248,0.28)', '#0369A1', '#075985', C.cyan);
    for (const dx of [-58, 0, 58]) {
      drawIsoSlab(ctx, sxC + dx, 412, 24, 8, 8, '#38BDF8', '#0284C7', '#0369A1', '#BAE6FD');
    }
    // Flowing vertical bus pulses
    ctx.strokeStyle = 'rgba(56,189,248,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    for (const dx of [-86, 0, 86]) {
      ctx.beginPath(); ctx.moveTo(sxC + dx, 444); ctx.lineTo(sxC + dx, 650); ctx.stroke();
    }
    ctx.setLineDash([]);
    const pulseY = lerp(448, 646, (lt * 0.65) % 1);
    ctx.fillStyle = '#BAE6FD';
    for (const dx of [-86, 86]) {
      ctx.beginPath(); ctx.arc(sxC + dx, pulseY, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Center right-side callouts (leader lines 942..985, text x = 995 -> 341px available inside 1360)
    const callouts = [
      { y: 420, c: C.cyan,    t: 'OAM 加速器模組板', s: '高密度 HDI 承載極高算力晶片' },
      { y: 535, c: C.emerald, t: 'UBB 通用基板',     s: '20–40+ 層高速串聯多顆 GPU' },
      { y: 650, c: C.amber,   t: 'CPU 主機板 / 背板', s: '16–24+ 層 & 30–56 層背板' },
    ];
    callouts.forEach(cl => {
      ctx.strokeStyle = cl.c; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(942, cl.y); ctx.lineTo(985, cl.y); ctx.stroke();
      ctx.fillStyle = cl.c; ctx.beginPath(); ctx.arc(942, cl.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.font = `700 22px ${FONT_ZH}`; ctx.fillStyle = cl.c;
      ctx.fillText(cl.t, 995, cl.y - 2);
      ctx.textBaseline = 'top';
      ctx.font = `400 18px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      ctx.fillText(cl.s, 995, cl.y + 4);
    });

    // 4 Surrounding capability cards (Left x=120..524, Right x=1396..1800, w=404)
    const sideCards = [
      { x: SX0,  y: 240, c: C.cyan,    k: 'ULTRA-HIGH LAYER COUNT', t: '50+ 層超高層數工藝', d: ['最高達 56 層壓合製程能力', '精準背鑽消除高頻訊號反射'] },
      { x: SX0,  y: 536, c: C.emerald, k: 'SIGNAL INTEGRITY',       t: '超低訊號損耗傳輸',   d: ['支援 PCIe 5.0 / 6.0 高速互連', 'M7 / M8+ 超低損耗確保零失真'] },
      { x: 1396, y: 240, c: C.amber,   k: 'POWER & THERMAL',        t: '極致大功耗厚銅散熱', d: ['承受 1000W+ AI GPU 運算功耗', '高耐熱、高厚銅散熱結構設計'] },
      { x: 1396, y: 536, c: C.cyan,    k: 'CSP CUSTOM ASIC',        t: '北美 CSP 自研 ASIC', d: ['深度綁定 AWS、Google、Meta', '2026–2027 ASIC 爆發最核心贏家'] },
    ];
    sideCards.forEach(sc => {
      drawCard(ctx, sc.x, sc.y, 404, 264, sc.c);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `600 16px ${FONT_MONO}`; ctx.fillStyle = sc.c; ctx.fillText(sc.k, sc.x + 26, sc.y + 28);
      ctx.font = `900 28px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(sc.t, sc.x + 26, sc.y + 62);
      ctx.font = `500 21px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      sc.d.forEach((ln, idx) => ctx.fillText(`· ${ln}`, sc.x + 26, sc.y + 124 + idx * 42));
    });

    // Bottom summary strip
    rrect(ctx, SX0, 822, SW, 58, 10);
    ctx.fillStyle = C.cyanSoft; ctx.fill();
    ctx.strokeStyle = C.cyanBorder; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 23px ${FONT_ZH}`; ctx.fillStyle = C.cyan;
    ctx.fillText('金像電（2368）：高層數 · 低損耗 · 高可靠度，建構全球 AI 算力叢集基石', CX, 851);
  } else {
    // ── PAGE 5B: Dedicated 華通 (Compeq / 2313) LEO Satellite Champion ─────
    const pIn = easeOut(seg(lt, splitT, splitT + 0.6));
    const tRel = lt - splitT;
    ctx.globalAlpha = pIn;

    drawBadge(ctx, SX0, 116, 'TRACK 02 · LEO SATELLITE & SPACE COMPUTE · 2313', C.emerald, C.emeraldSoft);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `900 44px ${FONT_ZH}`; ctx.fillStyle = C.text;
    ctx.fillText('華通（Compeq）：低軌衛星與太空算力的關鍵角色', SX0, 174);

    // Center Space-to-Ground panoramic card (x = 560..1360, y = 240..800)
    const bx = 560, by = 240, bw = 800, bh = 560;
    ctx.save();
    drawCard(ctx, bx, by, bw, bh, C.emerald, { border: C.emeraldBorder, bg: C.surfaceInset });
    rrect(ctx, bx + 4, by + 10, bw - 8, bh - 14, 14); ctx.clip();

    // Shifted cleanly to left half of center box so satellite & RF beam stay inside x=580..1030
    const ex = bx + 275; // 835
    const ey = by + 650; // 890
    // Earth curvature glow (r = 230)
    ctx.beginPath(); ctx.arc(ex, ey, 230, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)'; ctx.fill();
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; ctx.stroke();

    // LEO orbital path (r = 410)
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.arc(ex, ey, 410, Math.PI * 1.24, Math.PI * 1.76); ctx.stroke();
    ctx.setLineDash([]);

    // Moving satellite + bi-directional RF beam (kept well left of x=1054 callouts)
    const ang = lerp(Math.PI * 1.32, Math.PI * 1.61, 0.5 + 0.5 * Math.sin(tRel * 0.45));
    const satX = ex + Math.cos(ang) * 410;
    const satY = ey + Math.sin(ang) * 410;
    const gx = ex - 45, gy = ey - 226;

    // Animated RF wave beam
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(satX, satY); ctx.lineTo(gx, gy); ctx.stroke();
    const beamPt = (tRel * 1.1) % 1;
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath(); ctx.arc(lerp(satX, gx, beamPt), lerp(satY, gy, beamPt), 6, 0, Math.PI * 2); ctx.fill();

    // Satellite icon (solar wings + core)
    ctx.fillStyle = C.cyan; ctx.fillRect(satX - 42, satY - 7, 28, 14); ctx.fillRect(satX + 14, satY - 7, 28, 14);
    ctx.fillStyle = C.amber; rrect(ctx, satX - 12, satY - 12, 24, 24, 4); ctx.fill();

    // Ground dish node
    ctx.fillStyle = C.emerald; ctx.beginPath(); ctx.arc(gx, gy, 10, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.font = `600 17px ${FONT_MONO}`; ctx.fillStyle = C.cyan;
    ctx.fillText('LEO ORBIT · V2 Mini / V3', ex - 20, by + 28);

    // Connector lines from satellite & ground station to the right zoom callouts
    ctx.strokeStyle = 'rgba(245,158,11,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(satX + 44, satY); ctx.lineTo(1054, 365); ctx.stroke();
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.beginPath(); ctx.moveTo(gx + 12, gy); ctx.lineTo(1054, 692); ctx.stroke();
    ctx.setLineDash([]);

    // Zoomed Callout 1: 天上板 / 衛星本體用板 (x=1054..1336, y=274..456)
    drawCard(ctx, 1054, 274, 282, 182, C.amber, { border: C.amberBorder, bg: 'rgba(15,23,42,0.92)' });
    drawIsoSlab(ctx, 1195, 354, 72, 22, 8, 'rgba(245,158,11,0.35)', '#92400E', '#78350F', C.amber);
    drawIsoSlab(ctx, 1195, 338, 72, 22, 6, 'rgba(52,211,153,0.35)', '#065F46', '#064E3B', C.emerald);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.font = `700 20px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('天上板 / 衛星本體用板', 1195, 396);
    ctx.font = `400 16px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
    ctx.fillText('航太規格多層高頻板', 1195, 426);

    // Zoomed Callout 2: 地面接收終端板 (x=1054..1336, y=612..772)
    drawCard(ctx, 1054, 612, 282, 160, C.cyan, { border: C.cyanBorder, bg: 'rgba(15,23,42,0.92)' });
    drawIsoSlab(ctx, 1195, 682, 68, 20, 8, 'rgba(56,189,248,0.35)', '#0369A1', '#075985', C.cyan);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.font = `700 20px ${FONT_ZH}`; ctx.fillStyle = C.cyan;
    ctx.fillText('地面接收終端板', 1195, 718);
    ctx.font = `400 16px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
    ctx.fillText('高密度微盲孔 HDI', 1195, 746);
    ctx.restore();

    // 4 Corner Capability Cards (Left x=120..524, Right x=1396..1800, w=404)
    const wCards = [
      { x: SX0,  y: 240, c: C.cyan,    k: 'HIGH-DENSITY HDI',    t: '高階 HDI 技術',   d: ['極致輕薄、高密度微盲孔', '大幅減輕火箭發射重量'] },
      { x: SX0,  y: 536, c: C.amber,   k: 'EXTREME ENVIRONMENT', t: '抗極端太空環境',   d: ['耐太空劇烈高低溫差衝擊', '抗強烈宇宙輻射長期運作'] },
      { x: 1396, y: 240, c: C.emerald, k: 'HIGH-FREQ SIGNAL',    t: '高頻高速低損耗',   d: ['穩定收發太空高頻訊號', '確保星地連線清晰不失真'] },
      { x: 1396, y: 536, c: C.amber,   k: 'SPACE AI MOAT',       t: '天上板高認證門檻', d: ['SpaceX V2 Mini / V3 主力', '切入 2027 太空算力驗證'] },
    ];
    wCards.forEach(wc => {
      drawCard(ctx, wc.x, wc.y, 404, 264, wc.c);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `600 16px ${FONT_MONO}`; ctx.fillStyle = wc.c; ctx.fillText(wc.k, wc.x + 26, wc.y + 28);
      ctx.font = `900 28px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(wc.t, wc.x + 26, wc.y + 62);
      ctx.font = `500 21px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
      wc.d.forEach((ln, idx) => ctx.fillText(`· ${ln}`, wc.x + 26, wc.y + 124 + idx * 42));
    });

    // Bottom summary strip
    rrect(ctx, SX0, 822, SW, 58, 10);
    ctx.fillStyle = C.emeraldSoft; ctx.fill();
    ctx.strokeStyle = C.emeraldBorder; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 23px ${FONT_ZH}`; ctx.fillStyle = C.emerald;
    ctx.fillText('華通（2313）：從地面手機 HDI 躍升低軌衛星王者，把電路板戰場打上太空', CX, 851);
  }
  ctx.restore();
}

// ── CH06: VALUATION RE-RATING ───────────────────────────────────────────────
function drawCH06(ctx, lt) {
  const sSplit = getRelSplit('ch06', 'ch06_02', 13.8);
  ctx.save();
  drawBadge(ctx, SX0, 124, 'CORE THESIS · VALUATION RE-RATING', C.amber, C.amberSoft);
  ctx.font = `900 46px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.textAlign = 'left';
  ctx.fillText('為什麼今年從「景氣循環股」變身「高本益比股」？', SX0, 214);

  if (lt < sSplit) {
    // Valuation transformation balance comparison
    drawCard(ctx, SX0, 310, 760, 420, C.textDim);
    ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = C.textDim; ctx.fillText('OLD LOGIC · CYCLICAL', SX0 + 42, 364);
    ctx.font = `900 54px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText('PE 約 8–12 倍', SX0 + 42, 434);
    ctx.font = `500 28px ${FONT_ZH}`;
    ctx.fillText('· 看產能利用率與庫存', SX0 + 42, 520);
    ctx.fillText('· 拚削價、週期短', SX0 + 42, 574);
    ctx.fillText('· 單靠手機筆電換機潮', SX0 + 42, 628);

    ctx.font = `900 72px ${FONT_MONO}`; ctx.fillStyle = C.amber; ctx.textAlign = 'center';
    ctx.fillText('→', CX, 525);

    drawCard(ctx, SX1 - 760, 310, 760, 420, C.emerald, { border: C.emeraldBorder, lw: 2.4 });
    ctx.textAlign = 'left';
    ctx.font = `600 20px ${FONT_MONO}`; ctx.fillStyle = C.emerald; ctx.fillText('NEW LOGIC · STRUCTURAL AI', SX1 - 718, 364);
    ctx.font = `900 54px ${FONT_ZH}`; ctx.fillStyle = C.emerald; ctx.fillText('高本益比成長股', SX1 - 718, 434);
    ctx.font = `500 28px ${FONT_ZH}`; ctx.fillStyle = C.text;
    ctx.fillText('· 量價齊揚、含金量躍進', SX1 - 718, 520);
    ctx.fillText('· 技術壟斷與長約鎖定', SX1 - 718, 574);
    ctx.fillText('· AI / ASIC / 太空多引擎', SX1 - 718, 628);
  } else {
    // 4-Quadrant logic cards + right-side calm checklist
    const logics = [
      { n: '01', t: '從拚數量變拚含金量', d: '層數翻倍、M8→M9→M10，單價大躍進', c: C.cyan },
      { n: '02', t: '吃產能效應鎖死供給', d: '大面積載板耗費數倍產能，不易過剩', c: C.emerald },
      { n: '03', t: '上游缺料築起高牆',   d: 'T-Glass 等特規布短缺至 2028，毛利跳升', c: C.amber },
      { n: '04', t: '多引擎拉長能見度',   d: 'GPU + ASIC + 1.6T + 太空算力並行', c: C.cyan },
    ];
    const cw = 528, ch = 260;
    logics.forEach((it, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = SX0 + col * (cw + 28);
      const y = 278 + row * (ch + 28);
      drawCard(ctx, x, y, cw, ch, it.c);
      ctx.font = `700 26px ${FONT_MONO}`; ctx.fillStyle = it.c; ctx.fillText(`LOGIC ${it.n}`, x + 32, y + 54);
      ctx.font = `900 32px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(it.t, x + 32, y + 114);
      ctx.font = `500 22px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText(it.d, x + 32, y + 178);
    });

    // Engineer's Calm Checklist on the right
    drawCard(ctx, SX0 + 1116, 278, 564, 548, C.amber, { border: C.amberBorder, lw: 2.2 });
    drawBadge(ctx, SX0 + 1152, 318, 'ENGINEER CHECKLIST', C.amber, C.amberSoft);
    ctx.font = `900 34px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText('高本益比三檢驗指標', SX0 + 1152, 412);
    const items = ['01 擴產後資本支出與折舊壓力', '02 上游漲價能否順利轉嫁', '03 AI 巨頭資本支出節奏'];
    ctx.font = `600 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted;
    items.forEach((txt, k) => {
      rrect(ctx, SX0 + 1152, 466 + k * 96, 492, 72, 10);
      ctx.fillStyle = C.surfaceInset; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.amber; ctx.fillText(txt, SX0 + 1178, 510 + k * 96);
    });
  }
  ctx.restore();
}

// ── CH07: PANORAMA & TURNAROUND TIMELINE ────────────────────────────────────
function drawCH07(ctx, lt) {
  const sSplit = getRelSplit('ch07', 'ch07_02', 24.16);
  const sDisc = getRelSplit('ch07', 'ch07_03', 57.32);
  ctx.save();
  drawBadge(ctx, SX0, 124, 'SUMMARY & NEXT EPISODE', C.amber, C.amberSoft);
  ctx.font = `900 46px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.textAlign = 'left';
  ctx.fillText(lt < sSplit ? '2027 台灣 PCB 八大天王產業全景圖' : '歷史規律：轉機股最有機會誕生「十倍股」', SX0, 214);

  if (lt < sSplit) {
    const groups = [
      { t: 'CCL 材料', s: '台光電 · 台燿 · 聯茂', c: C.amber },
      { t: '伺服器 PCB', s: '金像電', c: C.cyan },
      { t: 'ABF 載板', s: '欣興 · 南電 · 景碩', c: C.emerald },
      { t: '太空賽道', s: '華通', c: C.cyan },
    ];
    const cw = 396, gap = 32;
    groups.forEach((g, i) => {
      const x = SX0 + i * (cw + gap);
      drawCard(ctx, x, 330, cw, 370, g.c, { border: g.c, lw: 2 });
      ctx.textAlign = 'center';
      ctx.font = `700 22px ${FONT_MONO}`; ctx.fillStyle = g.c; ctx.fillText(`0${i + 1}`, x + cw / 2, 405);
      ctx.font = `900 38px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(g.t, x + cw / 2, 485);
      ctx.font = `700 26px ${FONT_ZH}`; ctx.fillStyle = g.c; ctx.fillText(g.s, x + cw / 2, 575);
      if (i < 3) {
        ctx.font = `700 32px ${FONT_MONO}`; ctx.fillStyle = C.textMuted;
        ctx.fillText('→', x + cw + gap / 2, 515);
      }
    });
  } else {
    // Historical turnaround stock timeline
    const eras = [
      { y: '2021 年', t: '航運股', d: '運價與供需大翻轉', c: C.cyan },
      { y: '去年起漲', t: '記憶體族群', d: 'AI 需求與谷底反轉', c: C.emerald },
      { y: '今年爆發', t: 'PCB 族群', d: 'AI 算力規格大升級', c: C.amber },
    ];
    const cw = 520, gap = 60;
    eras.forEach((e, i) => {
      const x = SX0 + i * (cw + gap);
      drawCard(ctx, x, 300, cw, 310, e.c, { border: e.c, lw: 2 });
      ctx.textAlign = 'left';
      ctx.font = `700 22px ${FONT_MONO}`; ctx.fillStyle = e.c; ctx.fillText(e.y, x + 36, 360);
      ctx.font = `900 46px ${FONT_ZH}`; ctx.fillStyle = C.text; ctx.fillText(e.t, x + 36, 440);
      ctx.font = `500 25px ${FONT_ZH}`; ctx.fillStyle = C.textMuted; ctx.fillText(e.d, x + 36, 515);
      if (i < 2) {
        ctx.font = `700 42px ${FONT_MONO}`; ctx.fillStyle = C.amber; ctx.textAlign = 'center';
        ctx.fillText('→', x + cw + gap / 2, 460);
      }
    });

    // Next episode teaser banner
    drawCard(ctx, SX0, 665, SW, 120, C.amber, { border: C.amberBorder, bg: C.amberSoft });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 34px ${FONT_ZH}`; ctx.fillStyle = C.amber;
    ctx.fillText('下一集預告：如何提前抓到轉機股起漲點？記得訂閱開啟小鈴鐺！', CX, 725);

    if (lt >= sDisc) {
      ctx.font = `500 22px ${FONT_ZH}`; ctx.fillStyle = C.textDim;
      ctx.fillText('資料整理截至 2027/01/02 公開產業資訊｜僅供科普與邏輯分享，不構成任何投資建議', CX, 840);
    }
  }
  ctx.restore();
}

export function createFilm(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  function renderGlobal(t) {
    t = clamp(t, 0, MAIN_DUR);
    const ch = CHAPTERS.find(c => t >= c.t0 && t < c.t1) || CHAPTERS[CHAPTERS.length - 1];
    const lt = t - ch.t0;

    drawBackground(ctx, W, H, t);
    drawHeader(ctx, t, ch);

    if (ch.id === 'ch01') drawCH01(ctx, lt);
    else if (ch.id === 'ch02') drawCH02(ctx, lt);
    else if (ch.id === 'ch03') drawCH03(ctx, lt);
    else if (ch.id === 'ch04') drawCH04(ctx, lt);
    else if (ch.id === 'ch05') drawCH05(ctx, lt);
    else if (ch.id === 'ch06') drawCH06(ctx, lt);
    else drawCH07(ctx, lt);

    drawSubtitle(ctx, t);
  }

  const chParam = new URLSearchParams(window.location.search).get('ch');
  const targetCh = chParam ? CHAPTERS.find(c => c.id === chParam) : null;
  if (targetCh) {
    const chDur = Number((targetCh.t1 - targetCh.t0).toFixed(3));
    return {
      dur: chDur,
      ev: [{ t: 0, label: targetCh.label }],
      render: (localT) => renderGlobal(targetCh.t0 + clamp(localT, 0, chDur)),
    };
  }

  return {
    dur: MAIN_DUR,
    ev: CHAPTERS.map(c => ({ t: c.t0, label: c.label })),
    render: renderGlobal,
  };
}
