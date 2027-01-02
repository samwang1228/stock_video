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
  cyanBorder:    'rgba(56, 189, 248, 0.50)',
  amber:         '#F59E0B',
  amberSoft:     'rgba(245, 158, 11, 0.14)',
  amberBorder:   'rgba(245, 158, 11, 0.58)',
  emerald:       '#34D399',
  emeraldSoft:   'rgba(52, 211, 153, 0.14)',
  emeraldBorder: 'rgba(52, 211, 153, 0.55)',
  grid:          'rgba(148, 163, 184, 0.055)',
  gridFine:      'rgba(148, 163, 184, 0.028)',
  gridStrong:    'rgba(148, 163, 184, 0.18)',
  border:        'rgba(148, 163, 184, 0.24)',
};

const FONT_ZH = '"Noto Sans TC", "PingFang TC", "Hiragino Sans CNS", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// YouTube Shorts strict safe box: top 180px, bottom 380px, right 160px, left 60px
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

function drawGrid(ctx, W, H) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 60; x < W; x += 60) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 60; y < H; y += 60) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let x = SX0; x <= SX1; x += SW / 4) {
    ctx.moveTo(x + 0.5, 180);
    ctx.lineTo(x + 0.5, 1540);
  }
  ctx.stroke();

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
  // Thin progress bar at top of safe zone
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.fillRect(SX0, 186, SW, 4);
  ctx.fillStyle = activeSeg.id === 's4' || activeSeg.id === 's5' ? C.emerald : (activeSeg.id === 's1' ? C.amber : C.cyan);
  ctx.fillRect(SX0, 186, SW * pct, 4);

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

function drawSubtitle(ctx, t) {
  const item = NARRATION.find(n => t >= n.t0 - 0.12 && t <= n.t1 + 0.18);
  if (!item) return;
  const fadeIn = clamp((t - (item.t0 - 0.12)) / 0.18, 0, 1);
  const fadeOut = clamp(((item.t1 + 0.18) - t) / 0.22, 0, 1);
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  // Subtitle bar strictly inside y = 1382..1498
  const bx = SX0 + 10;
  const bw = SW - 20;
  const by = 1384;
  const bh = 112;
  rrect(ctx, bx, by, bw, bh, 14);
  ctx.fillStyle = 'rgba(11, 19, 36, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 36px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (item.lines.length === 1) {
    ctx.fillText(item.lines[0], CX, by + bh / 2);
  } else {
    ctx.fillText(item.lines[0], CX, by + 35);
    ctx.fillText(item.lines[1], CX, by + 79);
  }
  ctx.restore();
}

// ── Scene 1: HOOK (0.0 – 12.0s) ─────────────────────────────────────────────
function drawS1(ctx, lt) {
  const pTitle = easeOut(seg(lt, 0.0, 0.55));
  const pCard = swiss(seg(lt, 0.35, 1.05));
  const pMatch = easeOut(seg(lt, 2.2, 2.9));
  const pulse = 0.55 + 0.45 * Math.sin(lt * 5.0);

  // Headline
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

  // Main BIS record card
  ctx.save();
  ctx.globalAlpha = pCard;
  ctx.translate(0, lerp(36, 0, pCard));
  drawCard(ctx, SX0, 565, SW, 430, C.amber, { border: C.amberBorder });

  ctx.font = `600 21px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('U.S. DEPT. OF COMMERCE · BIS ENTRY', SX0 + 34, 602);

  // Row 1: Entity Name
  ctx.font = `500 22px ${FONT_MONO}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('ENTITY NAME', SX0 + 34, 658);
  ctx.font = `700 32px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('華運國際物流', SX0 + 34, 690);
  ctx.font = `400 22px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('Fortune Global Logistics Co.', SX0 + 34, 738);

  // Divider
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(SX0 + 34, 790); ctx.lineTo(SX1 - 34, 790);
  ctx.stroke();

  // Row 2: Alias highlight
  ctx.font = `600 22px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('a.k.a. ALIAS FIELD（別名欄位）', SX0 + 34, 818);

  rrect(ctx, SX0 + 34, 860, SW - 68, 92, 12);
  ctx.fillStyle = C.amberSoft;
  ctx.fill();
  ctx.strokeStyle = `rgba(245, 158, 11, ${lerp(0.45, 0.95, pulse * pMatch)})`;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.font = `600 26px ${FONT_MONO}`;
  ctx.fillStyle = C.text;
  ctx.textBaseline = 'middle';
  ctx.fillText('Accton Technology Corporation', SX0 + 58, 906);
  ctx.restore();

  // Comparison chip below
  ctx.save();
  ctx.globalAlpha = pMatch;
  ctx.translate(0, lerp(24, 0, pMatch));
  drawCard(ctx, SX0, 1055, SW, 210, C.cyan, { border: C.cyanBorder });

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SAME ENGLISH NAME DETECTED', SX0 + 34, 1090);

  ctx.font = `700 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('智邦科技股份有限公司', SX0 + 34, 1130);

  ctx.font = `500 24px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('Accton Technology Corporation', SX0 + 34, 1184);

  // Connecting vertical indicator between the two cards
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(CX, 995); ctx.lineTo(CX, 1055);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ── Scene 2: CLARIFY (12.0 – 25.0s) ─────────────────────────────────────────
function drawS2(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pDiag = swiss(seg(lt, 0.4, 1.1));
  const pItems = [
    easeOut(seg(lt, 1.2, 1.8)),
    easeOut(seg(lt, 2.0, 2.6)),
    easeOut(seg(lt, 2.8, 3.4)),
  ];

  ctx.save();
  ctx.globalAlpha = pHead;
  drawBadge(ctx, SX0, 290, '19日 18:00 重大訊息澄清', C.cyan, C.cyanSoft);
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('智邦非屬列管清單', SX0, 354);
  ctx.font = `500 28px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('獨立運作台灣上市公司・徹底切割控制關係', SX0, 432);
  ctx.restore();

  // Two separated entities diagram
  ctx.save();
  ctx.globalAlpha = pDiag;
  const cw = 368;
  const ch = 220;
  const cy = 530;

  // Left: Accton (Independent)
  drawCard(ctx, SX0, cy, cw, ch, C.emerald, { border: C.emeraldBorder });
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NOT LISTED', SX0 + 24, cy + 28);
  ctx.font = `900 40px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('智邦科技', SX0 + 24, cy + 68);
  ctx.font = `500 21px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('獨立台灣上市公司', SX0 + 24, cy + 132);
  ctx.fillText('非別名 / 非子公司', SX0 + 24, cy + 168);

  // Right: Fortune Global Logistics (Listed)
  const rx = SX1 - cw;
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

  // Center X barrier
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(CX, cy + 18); ctx.lineTo(CX, cy + ch - 18);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(CX, cy + ch / 2, 32, 0, Math.PI * 2);
  ctx.fillStyle = C.bg;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('≠', CX, cy + ch / 2 + 1);
  ctx.restore();

  // Four "ZERO" checklist items
  const checks = [
    { k: 'NO EQUITY',       title: '無任何股權投資',     sub: '不存在相互持股或投資關係' },
    { k: 'NO OWNERSHIP',    title: '無所有權與經營管理', sub: '董事與管理階層完全獨立' },
    { k: 'NO CONTROL',      title: '無實質控制關係',     sub: '非關係企業、非母子公司' },
  ];
  checks.forEach((it, i) => {
    const p = pItems[i];
    const yy = 815 + i * 162;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(lerp(-24, 0, p), 0);
    drawCard(ctx, SX0, yy, SW, 134, C.cyan);

    // Status circle
    ctx.beginPath();
    ctx.arc(SX0 + 54, yy + 67, 26, 0, Math.PI * 2);
    ctx.fillStyle = C.emeraldSoft;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.fillStyle = C.emerald;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('0', SX0 + 54, yy + 68);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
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

// ── Scene 3: SCOPE (25.0 – 41.0s) ───────────────────────────────────────────
function drawS3(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pC1 = swiss(seg(lt, 0.5, 1.2));
  const pC2 = swiss(seg(lt, 2.0, 2.7));
  const pFoot = easeOut(seg(lt, 3.6, 4.2));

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

  // Contract 1: Warehouse Lease
  ctx.save();
  ctx.globalAlpha = pC1;
  ctx.translate(0, lerp(30, 0, pC1));
  drawCard(ctx, SX0, 525, SW, 320, C.cyan, { border: C.cyanBorder });

  drawBadge(ctx, SX0 + 34, 562, 'CONTRACT 01 · 倉庫租賃', C.cyan, C.cyanSoft);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('桃園市大園區', SX0 + 34, 622);
  ctx.font = `700 40px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('航翔路 9 號及 85 號', SX0 + 34, 676);

  rrect(ctx, SX0 + 34, 748, SW - 68, 64, 10);
  ctx.fillStyle = C.emeraldSoft;
  ctx.fill();
  ctx.strokeStyle = C.emeraldBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `600 23px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.textBaseline = 'middle';
  ctx.fillText('已依法公告揭露｜2025 / 12 / 18', SX0 + 56, 780);
  ctx.restore();

  // Contract 2: Logistics & Customs
  ctx.save();
  ctx.globalAlpha = pC2;
  ctx.translate(0, lerp(30, 0, pC2));
  drawCard(ctx, SX0, 885, SW, 290, C.cyan, { border: C.cyanBorder });

  drawBadge(ctx, SX0 + 34, 922, 'CONTRACT 02 · 委外運輸', C.cyan, C.cyanSoft);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('報關及運輸承攬合約', SX0 + 34, 982);

  // Two mini tags
  const tags = [
    { x: SX0 + 34, w: 382, t: '國內貨櫃運輸服務' },
    { x: SX0 + 444, w: 382, t: '進出口報關承攬' },
  ];
  tags.forEach(tg => {
    rrect(ctx, tg.x, 1060, tg.w, 72, 10);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tg.t, tg.x + tg.w / 2, 1096);
  });
  ctx.restore();

  // Summary note
  ctx.save();
  ctx.globalAlpha = pFoot;
  rrect(ctx, SX0, 1220, SW, 84, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `500 25px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('除此之外，無任何合資、代工或控制關係', CX, 1262);
  ctx.restore();
}

// ── Scene 4: ACTION (41.0 – 58.0s) ──────────────────────────────────────────
function drawS4(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pStep1 = swiss(seg(lt, 0.4, 1.05));
  const pStep2 = swiss(seg(lt, 2.2, 2.85));
  const pStep3 = swiss(seg(lt, 6.2, 6.95));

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

  // Step 1: Operational Quarantine
  ctx.save();
  ctx.globalAlpha = pStep1;
  ctx.translate(0, lerp(26, 0, pStep1));
  drawCard(ctx, SX0, 520, SW, 240, C.emerald, { border: C.emeraldBorder });
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STEP 01 · IMMEDIATE ISOLATION', SX0 + 34, 558);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('立即啟動營運隔離', SX0 + 34, 598);
  ctx.font = `500 26px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('暫停所有涉及華運之倉儲、報關與運輸', SX0 + 34, 658);
  ctx.fillText('並由符合法規標準的物流業者接替', SX0 + 34, 698);
  ctx.restore();

  // Step 2: Impact Status pill
  ctx.save();
  ctx.globalAlpha = pStep2;
  rrect(ctx, SX0, 795, SW, 110, 14);
  ctx.fillStyle = C.emeraldSoft;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `900 36px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✓ 公司整體營運不受影響', CX, 850);
  ctx.restore();

  // Step 3: Legal Petition to BIS ERC
  ctx.save();
  ctx.globalAlpha = pStep3;
  ctx.translate(0, lerp(26, 0, pStep3));
  drawCard(ctx, SX0, 945, SW, 345, C.cyan, { border: C.cyanBorder });
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STEP 02 · LEGAL CORRECTION', SX0 + 34, 982);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('委任美國出口管制顧問', SX0 + 34, 1024);

  // Target block
  rrect(ctx, SX0 + 34, 1094, SW - 68, 160, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('TARGET: BIS ERC（最終用戶審查委員會）', SX0 + 58, 1122);
  ctx.font = `700 28px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('申請自 Fortune Global Logistics Co.', SX0 + 58, 1164);
  ctx.fillText('條目之「別名欄位」移除本公司名稱', SX0 + 58, 1206);
  ctx.restore();
}

// ── Scene 5: SUMMARY (59.45 – 77.95s) ───────────────────────────────────────
function drawS5(ctx, lt) {
  const pHead = easeOut(seg(lt, 0.0, 0.55));
  const pChart = swiss(seg(lt, 0.45, 1.25));
  const pLine = easeOut(seg(lt, 1.2, 4.2));
  const pStat = easeOut(seg(lt, 4.0, 4.7));
  const pTip = swiss(seg(lt, 7.6, 8.35));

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

  // Clean Swiss editorial trajectory card (no sensationalist K-line callouts)
  ctx.save();
  ctx.globalAlpha = pChart;
  ctx.translate(0, lerp(28, 0, pChart));
  drawCard(ctx, SX0, 518, SW, 430, C.cyan, { border: C.cyanBorder });

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('PRICE REACTION SUMMARY · 2345.TW', SX0 + 34, 554);

  // Key horizontal baseline markers
  const gx0 = SX0 + 68;
  const gx1 = SX1 - 68;
  const gyTop = 640;   // ~1890
  const gyBot = 820;   // ~-20% dip

  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(gx0, gyTop); ctx.lineTo(gx1, gyTop);
  ctx.moveTo(gx0, gyBot); ctx.lineTo(gx1, gyBot);
  ctx.stroke();
  ctx.setLineDash([]);

  // Minimal V-recovery polyline
  const pts = [
    [gx0, gyTop + 4],
    [lerp(gx0, gx1, 0.24), gyTop + 10],
    [lerp(gx0, gx1, 0.50), gyBot],
    [lerp(gx0, gx1, 0.72), lerp(gyBot, gyTop, 0.42)],
    [lerp(gx0, gx1, 0.88), lerp(gyBot, gyTop, 0.58)],
    [gx1, gyTop + 12],
  ];

  // Progressively draw polyline
  ctx.save();
  ctx.beginPath();
  ctx.rect(gx0 - 12, gyTop - 40, (gx1 - gx0 + 24) * pLine, gyBot - gyTop + 90);
  ctx.clip();

  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Amber segment on the drop
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(pts[1][0], pts[1][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.stroke();
  ctx.restore();

  // Nodes and labels
  // 1. Pre-event high
  ctx.beginPath();
  ctx.arc(pts[0][0], pts[0][1], 9, 0, Math.PI * 2);
  ctx.fillStyle = C.cyan;
  ctx.fill();
  ctx.font = `600 22px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('前高 1,890', pts[0][0] - 8, gyTop - 14);

  // 2. Dip node
  ctx.save();
  ctx.globalAlpha = pStat;
  ctx.beginPath();
  ctx.arc(pts[2][0], pts[2][1], 11, 0, Math.PI * 2);
  ctx.fillStyle = C.amber;
  ctx.fill();
  ctx.font = `700 24px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('公布後急跌近 -20%', pts[2][0], gyBot + 18);

  // 3. 12/31 recovery node
  ctx.beginPath();
  ctx.arc(pts[5][0], pts[5][1], 12, 0, Math.PI * 2);
  ctx.fillStyle = C.emerald;
  ctx.fill();
  ctx.font = `700 26px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('12/31 收 1,875 (+9.97%)', pts[5][0] + 10, gyTop - 12);
  ctx.restore();

  // Bottom stat pill inside card
  ctx.save();
  ctx.globalAlpha = pStat;
  rrect(ctx, SX0 + 34, 876, SW - 68, 46, 10);
  ctx.fillStyle = C.emeraldSoft;
  ctx.fill();
  ctx.font = `600 22px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2026/12/31 漲停 +170.00 元 · 完整收復前段跌幅', CX, 899);
  ctx.restore();
  ctx.restore();

  // Main takeaway card
  ctx.save();
  ctx.globalAlpha = pTip;
  ctx.translate(0, lerp(24, 0, pTip));
  drawCard(ctx, SX0, 995, SW, 265, C.amber, { border: C.amberBorder });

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

  // Tiny disclaimer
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

    drawGrid(ctx, W, H);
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
