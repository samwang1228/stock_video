import { clamp, lerp, seg } from '/core/lib.js';
import { DUR, SCENES, SUBS, EV } from './timeline.js';

// Palette (strictly following brief)
const C = {
  bg:           '#0F172A', // Deep Slate Blue
  surface:      '#162033', // Card Surface
  surfaceElev:  '#1E293B', // Elevated Block
  surfaceInset: '#0D1526', // Inset Field
  text:         '#F8FAFC', // Off-white Primary Text
  textMuted:    '#94A3B8', // Muted Slate Metadata
  textDim:      '#64748B', // Subtle Slate
  cyan:         '#38BDF8', // Steel Cyan (general business & info flow)
  cyanSoft:     'rgba(56, 189, 248, 0.11)',
  cyanBorder:   'rgba(56, 189, 248, 0.42)',
  amber:        '#F59E0B', // Amber Yellow (ONLY for Alias field)
  amberSoft:    'rgba(245, 158, 11, 0.10)',
  grid:         'rgba(148, 163, 184, 0.075)',
  gridStrong:   'rgba(148, 163, 184, 0.14)',
  border:       'rgba(148, 163, 184, 0.22)',
  dashedGray:   '#94A3B8',
};

const FONT_ZH = '"Noto Sans TC", "PingFang TC", "Hiragino Sans CNS", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// Precise Swiss cubic-bezier(0.7, 0, 0.2, 1) — zero bounce, zero overshoot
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

function drawGrid(ctx, W, H, t) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  const reveal = easeOut(seg(t, 0, 0.65));

  // Fine architectural 48px sub-grid
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 48; x < W; x += 48) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H * reveal);
  }
  for (let y = 48; y < H; y += 48) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W * reveal, y + 0.5);
  }
  ctx.stroke();

  // 12-column Swiss editorial grid (margin 96, gutter 24, colW 122)
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const xL = 96 + i * (122 + 24);
    const xR = xL + 122;
    ctx.moveTo(xL + 0.5, 96);
    ctx.lineTo(xL + 0.5, 96 + (H - 192) * reveal);
    ctx.moveTo(xR + 0.5, 96);
    ctx.lineTo(xR + 0.5, 96 + (H - 192) * reveal);
  }
  ctx.stroke();

  // Subtle registration crosshairs at major intersections
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1;
  const xs = [96, 534, 960, 1386, 1824];
  const ys = [112, 480, 888];
  ctx.beginPath();
  for (const x of xs) {
    for (const y of ys) {
      const s = 5 * reveal;
      ctx.moveTo(x - s, y + 0.5);
      ctx.lineTo(x + s, y + 0.5);
      ctx.moveTo(x + 0.5, y - s);
      ctx.lineTo(x + 0.5, y + s);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawHeader(ctx, W, t) {
  const a = easeOut(seg(t, 0.1, 0.6));
  const scene = SCENES.find(s => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];

  ctx.save();
  ctx.globalAlpha = a;

  // Top hairline rule across 12-col span (96..1824)
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, 86.5);
  ctx.lineTo(1824, 86.5);
  ctx.stroke();

  // Progress bar along top hairline in steel cyan (#38BDF8)
  const prog = clamp(t / DUR, 0, 1);
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 86.5);
  ctx.lineTo(96 + (1824 - 96) * prog, 86.5);
  ctx.stroke();

  // Left editorial kicker
  ctx.fillStyle = C.cyan;
  ctx.fillRect(96, 51, 8, 8);
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DATA BRIEFING  //  SUPPLY CHAIN & EXPORT CONTROL', 116, 55);

  // Right section readout
  ctx.textAlign = 'right';
  ctx.fillStyle = C.text;
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillText(`${scene.num} / 04`, 1824, 55);

  ctx.fillStyle = C.textMuted;
  ctx.font = `500 15px ${FONT_MONO}`;
  ctx.fillText(`${scene.label}   ·`, 1742, 55);

  ctx.restore();
}

// =========================================================================
// SCENE 1 (0–6s) & SCENE 2 (6–14s): BIS Entity List Card + Zoom & Alias
// =========================================================================
function drawScene12(ctx, W, H, t, texts) {
  if (t >= 14.5) return;

  // Fade in during 0.4–1.4s; wipe/fade out during 14.0–14.5s
  const enter = easeOut(seg(t, 0.35, 1.35));
  const exit = 1 - swiss(seg(t, 13.9, 14.45));
  const alpha = enter * exit;
  if (alpha <= 0.001) return;

  // Camera zoom-in in Scene 2 (6.0–7.6s)
  const z = swiss(seg(t, 6.0, 7.6));
  const camScale = lerp(1.0, 1.18, z);
  const camTy = lerp(0, -68, z);

  // Alias row expansion in Scene 2 (6.7–8.1s)
  const expand = swiss(seg(t, 6.7, 8.1));
  const aliasBoxDraw = easeOut(seg(t, 7.6, 8.8));
  const aliasTextIn = easeOut(seg(t, 7.85, 8.6));

  // Primary highlight sweep in Scene 1 (1.1–1.9s)
  const hiIn = easeOut(seg(t, 1.05, 1.85));

  ctx.save();
  ctx.globalAlpha = alpha;

  // Clip stage area (above subtitle bar, below header)
  ctx.beginPath();
  ctx.rect(0, 92, W, 812);
  ctx.clip();

  // Apply 2D camera transform centered on stage center (960, 490)
  ctx.translate(W / 2, 490 + camTy);
  ctx.scale(camScale, camScale);
  ctx.translate(-W / 2, -490);

  // Card geometry
  const cardW = 1140;
  const baseH = 384;
  const extraH = Math.round(206 * expand);
  const cardH = baseH + extraH;
  const cardX = (W - cardW) / 2;
  const cardY = 264 + (1 - enter) * 22 - Math.round(extraH * 0.22);

  // Card container (flat Swiss surface, crisp 1px border)
  rrect(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top steel-cyan structural bar (4px)
  ctx.save();
  rrect(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.clip();
  ctx.fillStyle = C.cyan;
  ctx.fillRect(cardX, cardY, cardW * easeOut(seg(t, 0.45, 1.25)), 4);
  ctx.restore();

  // Card Metadata Header Row
  const padX = 52;
  const metaY = cardY + 42;
  ctx.font = `500 15px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('U.S. DEPARTMENT OF COMMERCE  ·  BUREAU OF INDUSTRY AND SECURITY (BIS)', cardX + padX, metaY);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.cyan;
  ctx.fillText('EFFECTIVE  2026/12/18', cardX + cardW - padX, metaY);

  // Horizontal divider
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + padX, cardY + 72.5);
  ctx.lineTo(cardX + cardW - padX, cardY + 72.5);
  ctx.stroke();

  // Document Title
  const titleY = cardY + 122;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = `700 38px ${FONT_ZH}`;
  ctx.fillText('BIS Entity List（2026/12/18）', cardX + padX, titleY);

  // Small document pill badge on the right
  const badgeW = 186;
  const badgeH = 34;
  const badgeX = cardX + cardW - padX - badgeW;
  const badgeY = titleY - 17;
  rrect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
  ctx.fillStyle = C.surfaceElev;
  ctx.fill();
  ctx.strokeStyle = C.cyanBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `500 14px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'center';
  ctx.fillText('SUPPLEMENT NO. 4', badgeX + badgeW / 2, titleY);

  // =====================================
  // PRIMARY ENTITY FIELD (Highlighted in #38BDF8)
  // =====================================
  const entX = cardX + padX;
  const entY = cardY + 178;
  const entW = cardW - padX * 2;
  const entH = 128;

  // Dim primary field very slightly in Scene 2 so Alias field commands focus
  const primaryDim = lerp(1.0, 0.78, expand);

  ctx.save();
  ctx.globalAlpha = alpha * primaryDim;

  rrect(ctx, entX, entY, entW, entH, 6);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();

  // Cyan highlight fill wash
  if (hiIn > 0) {
    ctx.save();
    rrect(ctx, entX, entY, entW, entH, 6);
    ctx.clip();
    ctx.fillStyle = C.cyanSoft;
    ctx.fillRect(entX, entY, entW * hiIn, entH);
    // Left steel cyan vertical accent bar (5px)
    ctx.fillStyle = C.cyan;
    ctx.fillRect(entX, entY, 5, entH * hiIn);
    ctx.restore();
  }

  rrect(ctx, entX, entY, entW, entH, 6);
  ctx.strokeStyle = hiIn > 0.1 ? C.cyanBorder : C.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Field label
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('PRIMARY FIELD  ·  管制實體主欄位', entX + 28, entY + 34);

  // Main Entity value
  ctx.font = `700 32px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('Entity: Fortune Global Logistics（華運國際物流）', entX + 28, entY + 84);
  ctx.restore();

  // =====================================
  // ALIAS FIELD (Collapsed bar in Scene 1 → Expands in Scene 2 with #F59E0B dashed box)
  // =====================================
  const aliasY = entY + entH + 22;

  if (expand < 0.05) {
    // Subtle collapsed row indicator in Scene 1
    ctx.save();
    ctx.globalAlpha = alpha * 0.65;
    ctx.font = `500 15px ${FONT_MONO}`;
    ctx.fillStyle = C.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('▸  ALIAS FIELD（別名欄位）', entX + 6, aliasY + 18);
    ctx.textAlign = 'right';
    ctx.fillText('1 ENTRY LISTED', entX + entW - 6, aliasY + 18);
    ctx.restore();
  } else {
    // Expanded Alias container
    const boxH = Math.round(166 * expand);
    ctx.save();
    ctx.beginPath();
    ctx.rect(entX - 6, aliasY - 6, entW + 12, boxH + 12);
    ctx.clip();

    // Inset fill with subtle amber wash
    rrect(ctx, entX, aliasY, entW, boxH, 6);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.fillStyle = `rgba(245, 158, 11, ${0.09 * aliasBoxDraw})`;
    ctx.fill();

    // Amber Yellow (#F59E0B) dashed box — ONLY place amber is used!
    if (aliasBoxDraw > 0) {
      ctx.save();
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 2.75;
      ctx.setLineDash([12, 8]);
      // Subtle smooth phase drift along the border for living Swiss precision
      ctx.lineDashOffset = -t * 14;
      ctx.globalAlpha = alpha * aliasBoxDraw;
      rrect(ctx, entX + 1.5, aliasY + 1.5, entW - 3, boxH - 3, 6);
      ctx.stroke();
      ctx.restore();

      // Corner precision L-ticks in #F59E0B
      ctx.save();
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 3;
      ctx.globalAlpha = alpha * aliasBoxDraw;
      const tk = 14;
      const x0 = entX, y0 = aliasY, x1 = entX + entW, y1 = aliasY + boxH;
      ctx.beginPath();
      // top-left
      ctx.moveTo(x0, y0 + tk); ctx.lineTo(x0, y0); ctx.lineTo(x0 + tk, y0);
      // top-right
      ctx.moveTo(x1 - tk, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + tk);
      // bottom-left
      ctx.moveTo(x0, y1 - tk); ctx.lineTo(x0, y1); ctx.lineTo(x0 + tk, y1);
      // bottom-right
      ctx.moveTo(x1 - tk, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - tk);
      ctx.stroke();
      ctx.restore();
    }

    // Alias field label pill (measured for symmetrical padding)
    ctx.save();
    ctx.globalAlpha = alpha * aliasTextIn;
    ctx.font = `700 15px ${FONT_ZH}`;
    const tagText = 'Alias（別名）欄位';
    const tagW = Math.ceil(ctx.measureText(tagText).width) + 28;
    const tagH = 30;
    rrect(ctx, entX + 26, aliasY + 22, tagW, tagH, 4);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.amber;
    ctx.fillText(tagText, entX + 26 + tagW / 2, aliasY + 37);

    // Secondary factual note on right
    ctx.textAlign = 'right';
    ctx.font = `500 16px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('亦即台灣網通廠「智邦科技」英文名稱', entX + entW - 28, aliasY + 37);

    // Main Alias Text
    ctx.textAlign = 'left';
    ctx.font = `700 38px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('Accton Technology Corporation', entX + 28, aliasY + 106);

    ctx.restore();
    ctx.restore();
  }

  ctx.restore();

  // Register readable text boxes for readcheck.mjs
  if (enter > 0.9 && exit > 0.9) {
    texts.push({ id: 's1_title', text: 'BIS Entity List（2026/12/18）', x0: 380, y0: 340, x1: 1100, y1: 410 });
    texts.push({ id: 's1_entity', text: 'Entity: Fortune Global Logistics（華運國際物流）', x0: 380, y0: 440, x1: 1480, y1: 540 });
    if (aliasTextIn > 0.9) {
      texts.push({ id: 's2_alias_lbl', text: 'Alias（別名）欄位', x0: 360, y0: 540, x1: 680, y1: 600 });
      texts.push({ id: 's2_alias_val', text: 'Accton Technology Corporation', x0: 360, y0: 600, x1: 1200, y1: 680 });
    }
  }
}

// =========================================================================
// SCENE 3 (14–22s): Two Rounded Nodes & Dashed Line Severance at 18s
// =========================================================================
function drawScene3(ctx, W, H, t, texts) {
  if (t < 13.95 || t >= 22.5) return;

  const enter = swiss(seg(t, 14.0, 14.95));
  const exit = 1 - swiss(seg(t, 21.95, 22.45));
  const alpha = enter * exit;
  if (alpha <= 0.001) return;

  // Dashed line draws in 14.7–15.5s
  const linkDraw = easeOut(seg(t, 14.65, 15.45));
  // Dashed line smoothly breaks around 17.3–17.95s (fully severed by 18.0s!)
  const sever = swiss(seg(t, 17.25, 17.95));
  // Clarification banner appears 17.45–18.0s (100% crisp at 18.0s!)
  const clarifyIn = easeOut(seg(t, 17.45, 18.0));

  ctx.save();
  ctx.globalAlpha = alpha;

  // Node geometry aligned to 12-column grid (cols 1-4 left, cols 9-12 right)
  const nodeW = 480;
  const nodeH = 224;
  const nodeY = 300;
  const leftX = 168 - (1 - enter) * 36;
  const rightX = 1272 + (1 - enter) * 36;

  // Helper to draw a clean rounded node
  function drawNode(x, y, w, h, accentColor, kicker, title, subtitle) {
    rrect(ctx, x, y, w, h, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle top accent bar inside node
    ctx.save();
    rrect(ctx, x, y, w, h, 16);
    ctx.clip();
    ctx.fillStyle = accentColor;
    ctx.fillRect(x, y, w, 5);
    ctx.restore();

    // Kicker
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = accentColor;
    ctx.fillText(kicker, x + 36, y + 48);

    // Thin divider
    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 36, y + 74.5);
    ctx.lineTo(x + w - 36, y + 74.5);
    ctx.stroke();

    // Main Node Title
    ctx.font = `700 38px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(title, x + 36, y + 128);

    // English / Secondary subtitle
    ctx.font = `500 18px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(subtitle, x + 36, y + 174);
  }

  drawNode(
    leftX, nodeY, nodeW, nodeH,
    C.cyan,
    'ENTITY A  ·  台灣網通廠',
    '智邦科技（Accton）',
    'Accton Technology Corp.'
  );

  drawNode(
    rightX, nodeY, nodeW, nodeH,
    C.dashedGray,
    'ENTITY B  ·  物流業者',
    '華運國際物流',
    'Fortune Global Logistics'
  );

  // =====================================
  // CONNECTION LINE BETWEEN NODES
  // =====================================
  const xStart = leftX + nodeW;
  const xEnd = rightX;
  const midX = (xStart + xEnd) / 2; // 960
  const lineY = nodeY + nodeH / 2;  // 412

  // Endpoint anchor dots on node edges
  ctx.fillStyle = C.cyan;
  ctx.beginPath();
  ctx.arc(xStart, lineY, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = C.dashedGray;
  ctx.beginPath();
  ctx.arc(xEnd, lineY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Dashed line — either intact or smoothly severed with a clean central gap
  const halfSpan = (xEnd - xStart) / 2;
  const gapHalf = lerp(0, 44, sever); // opens a crisp 88px gap at center
  const drawHalf = halfSpan * linkDraw;

  ctx.save();
  ctx.strokeStyle = C.dashedGray;
  ctx.globalAlpha = alpha * lerp(0.95, 0.55, sever);
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]);

  // Left segment (from xStart toward midX - gapHalf)
  const leftEnd = Math.min(xStart + drawHalf, midX - gapHalf);
  if (leftEnd > xStart + 2) {
    ctx.beginPath();
    ctx.moveTo(xStart + 8, lineY);
    ctx.lineTo(leftEnd, lineY);
    ctx.stroke();
  }

  // Right segment (from xEnd toward midX + gapHalf)
  const rightStart = Math.max(xEnd - drawHalf, midX + gapHalf);
  if (xEnd - rightStart > 2) {
    ctx.beginPath();
    ctx.moveTo(xEnd - 8, lineY);
    ctx.lineTo(rightStart, lineY);
    ctx.stroke();
  }
  ctx.restore();

  // Clean Swiss geometric break indicator at center (two crisp parallel diagonal slashes // in #38BDF8)
  if (sever > 0.05) {
    ctx.save();
    ctx.globalAlpha = alpha * sever;
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const h = 22 * sever;
    const dx = 7;
    // Left slash
    ctx.beginPath();
    ctx.moveTo(midX - 10 - dx, lineY + h);
    ctx.lineTo(midX - 10 + dx, lineY - h);
    // Right slash
    ctx.moveTo(midX + 10 - dx, lineY + h);
    ctx.lineTo(midX + 10 + dx, lineY - h);
    ctx.stroke();

    // Small vertical end-caps on the severed dashed ends
    ctx.strokeStyle = C.dashedGray;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX - gapHalf, lineY - 8);
    ctx.lineTo(midX - gapHalf, lineY + 8);
    ctx.moveTo(midX + gapHalf, lineY - 8);
    ctx.lineTo(midX + gapHalf, lineY + 8);
    ctx.stroke();
    ctx.restore();
  }

  // Relation label above the dashed line: 「倉儲租賃／業務往來」
  if (linkDraw > 0.2) {
    const lblA = easeOut(seg(t, 14.9, 15.5));
    const pillW = 292;
    const pillH = 44;
    const pillX = midX - pillW / 2;
    const pillY = lineY - 82;

    ctx.save();
    ctx.globalAlpha = alpha * lblA * lerp(1.0, 0.55, sever);
    rrect(ctx, pillX, pillY, pillW, pillH, 22);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('倉儲租賃／業務往來', midX, pillY + pillH / 2);

    // Subtle crisp strikethrough once severed
    if (sever > 0.25) {
      const sw = 216 * easeOut(seg(t, 17.4, 17.95));
      ctx.strokeStyle = C.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(midX - sw / 2, pillY + pillH / 2);
      ctx.lineTo(midX + sw / 2, pillY + pillH / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // =====================================
  // CLARIFICATION BANNER (Appears cleanly as line breaks at 18s)
  // =====================================
  if (clarifyIn > 0.01) {
    const banW = 1040;
    const banH = 114;
    const banX = (W - banW) / 2;
    const banY = 616 + (1 - clarifyIn) * 18;

    ctx.save();
    ctx.globalAlpha = alpha * clarifyIn;

    // Vertical thin connector hairline from break point down to banner
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(midX, lineY + 32);
    ctx.lineTo(midX, banY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Banner card
    rrect(ctx, banX, banY, banW, banH, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    // Top cyan accent strip
    ctx.save();
    rrect(ctx, banX, banY, banW, banH, 10);
    ctx.clip();
    ctx.fillStyle = C.cyan;
    ctx.fillRect(banX, banY, banW, 4);
    ctx.restore();

    // Small status kicker
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 14px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('OFFICIAL CLARIFICATION  ·  重大訊息澄清', midX, banY + 32);

    // Exact required clarification label
    ctx.font = `700 32px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('無股權與控制關係｜2026/12/19 終止往來並申請移除', midX, banY + 76);

    ctx.restore();
  }

  ctx.restore();

  if (enter > 0.9 && exit > 0.9) {
    texts.push({ id: 's3_left', text: '智邦科技（Accton）', x0: leftX, y0: nodeY, x1: leftX + nodeW, y1: nodeY + nodeH });
    texts.push({ id: 's3_right', text: '華運國際物流', x0: rightX, y0: nodeY, x1: rightX + nodeW, y1: nodeY + nodeH });
    if (linkDraw > 0.9) {
      texts.push({ id: 's3_rel', text: '倉儲租賃／業務往來', x0: 814, y0: 330, x1: 1106, y1: 374 });
    }
    if (clarifyIn > 0.9) {
      texts.push({ id: 's3_clarify', text: '無股權與控制關係｜2026/12/19 終止往來並申請移除', x0: 440, y0: 616, x1: 1480, y1: 730 });
    }
  }
}

// =========================================================================
// SCENE 4 (22–30s): Clean Ending Summary Card
// =========================================================================
function drawScene4(ctx, W, H, t, texts) {
  if (t < 21.95) return;

  const enter = swiss(seg(t, 22.0, 22.95));
  if (enter <= 0.001) return;

  const pillarsIn = easeOut(seg(t, 22.65, 23.45));
  const discIn = easeOut(seg(t, 22.9, 23.6));

  ctx.save();
  ctx.globalAlpha = enter;

  // Flush-left Swiss editorial alignment on 12-column grid (x = 168..1752)
  const leftM = 168;
  const rightM = 1752;
  const spanW = rightM - leftM;

  // Kicker + accent rule
  const topY = 196 + (1 - enter) * 18;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('EDITORIAL SUMMARY  //  SUPPLY CHAIN GOVERNANCE', leftM, topY);

  ctx.fillStyle = C.cyan;
  ctx.fillRect(leftM, topY + 26, 96 * enter, 3);

  // Main Closing Headline (exact wording from brief)
  const hY = topY + 96;
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('供應鏈合規啟示：', leftM, hY);
  ctx.fillStyle = C.cyan;
  ctx.fillText('留意合作夥伴風險外溢', leftM, hY + 80);

  // Subtle horizontal editorial divider
  const divY = hY + 150;
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftM, divY + 0.5);
  ctx.lineTo(leftM + spanW * enter, divY + 0.5);
  ctx.stroke();

  // Three clean Swiss summary pillars on the grid
  const pillars = [
    { num: '01', title: '定期合規核查', lines: ['持續檢視物流與供應鏈夥伴', '之出口管制清單狀態'] },
    { num: '02', title: '關注別名欄位', lines: ['防範外部名單因業務關聯', '產生交叉外溢風險'] },
    { num: '03', title: '即時書面澄清', lines: ['保留獨立往來紀錄，', '迅速啟動法務移除程序'] },
  ];

  const gap = 36;
  const colW = (spanW - gap * 2) / 3;
  const cardY = divY + 42;
  const cardH = 196;

  pillars.forEach((p, idx) => {
    const pIn = easeOut(seg(t, 22.55 + idx * 0.16, 23.25 + idx * 0.16));
    const cx = leftM + idx * (colW + gap);
    const cy = cardY + (1 - pIn) * 16;

    ctx.save();
    ctx.globalAlpha = enter * pIn;
    rrect(ctx, cx, cy, colW, cardH, 8);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Top cyan hairline
    ctx.fillStyle = C.cyan;
    ctx.fillRect(cx + 28, cy + 28, 32, 3);

    // Index
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText(p.num, cx + 28, cy + 54);

    // Pillar title
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(p.title, cx + 28, cy + 96);

    // Pillar description (semantic line breaks, no mid-word splits)
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(p.lines[0], cx + 28, cy + 138);
    if (p.lines[1]) ctx.fillText(p.lines[1], cx + 28, cy + 168);
    ctx.restore();
  });

  // Bottom-right disclaimer (placed cleanly at y = 846, well above subtitle bar at y = 916)
  ctx.save();
  ctx.globalAlpha = enter * discIn;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `400 19px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('資料截至 2026/12/20 公開重訊｜僅供科普，非投資建議', rightM, 850);
  ctx.restore();

  ctx.restore();

  if (enter > 0.9) {
    texts.push({ id: 's4_title', text: '供應鏈合規啟示：留意合作夥伴風險外溢', x0: leftM, y0: hY - 30, x1: 1100, y1: hY + 120 });
    texts.push({ id: 's4_disc', text: '資料截至 2026/12/20 公開重訊｜僅供科普，非投資建議', x0: 1120, y0: 830, x1: rightM, y1: 870, pass: true });
  }
}

// =========================================================================
// CLEAN EDITORIAL BOTTOM SUBTITLE BAR
// =========================================================================
function drawSubtitles(ctx, W, H, t, showSubs) {
  if (!showSubs) return;
  const sub = SUBS.find(s => t >= s.t0 && t < s.t1);
  if (!sub) return;

  const fadeIn = easeOut(seg(t, sub.t0, sub.t0 + 0.16));
  const fadeOut = 1 - easeOut(seg(t, sub.t1 - 0.14, sub.t1));
  const a = clamp(fadeIn * fadeOut, 0, 1);
  if (a <= 0.001) return;

  const barY = 910;
  const barH = 122;

  ctx.save();
  ctx.globalAlpha = a;

  // Clean subtle translucent slate plate across bottom
  ctx.fillStyle = 'rgba(11, 18, 33, 0.88)';
  ctx.fillRect(96, barY, W - 192, barH);

  // Thin top border line
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, barY + 0.5);
  ctx.lineTo(W - 96, barY + 0.5);
  ctx.stroke();

  // Centered crisp Traditional Chinese subtitle lines (no clipping, no overlap)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 30px ${FONT_ZH}`;
  ctx.fillStyle = C.text;

  const lines = sub.lines;
  if (lines.length === 1) {
    ctx.fillText(lines[0], W / 2, barY + barH / 2);
  } else {
    ctx.fillText(lines[0], W / 2, barY + 40);
    ctx.fillText(lines[1], W / 2, barY + 84);
  }

  ctx.restore();
}

export function createFilm(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const showSubs = params.get('nosub') !== '1';
  let lastTexts = [];

  function render(t) {
    const W = canvas.width;
    const H = canvas.height;
    lastTexts = [];

    drawGrid(ctx, W, H, t);
    drawHeader(ctx, W, t);
    drawScene12(ctx, W, H, t, lastTexts);
    drawScene3(ctx, W, H, t, lastTexts);
    drawScene4(ctx, W, H, t, lastTexts);
    drawSubtitles(ctx, W, H, t, showSubs);
  }

  return {
    dur: DUR,
    ev: EV,
    render,
    texts(t) {
      render(t);
      return lastTexts;
    },
  };
}
