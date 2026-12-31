import { clamp, lerp, seg } from '/core/lib.js';
import { CHAPTERS, NARRATION, TOTAL_DUR } from './timeline.js';

// Strict Swiss Editorial Motion Graphics Palette
const C = {
  bg:           '#0F172A', // Deep Slate Blue
  surface:      '#162033', // Card Surface
  surfaceElev:  '#1E293B', // Elevated Surface
  surfaceInset: '#0B1324', // Inset Field
  text:         '#F8FAFC', // Off-white Primary Text
  textMuted:    '#94A3B8', // Muted Slate
  textDim:      '#64748B', // Dim Slate
  cyan:         '#38BDF8', // Accent 1: Steel Cyan
  cyanSoft:     'rgba(56, 189, 248, 0.12)',
  cyanBorder:   'rgba(56, 189, 248, 0.45)',
  amber:        '#F59E0B', // Accent 2: Amber Yellow
  amberSoft:    'rgba(245, 158, 11, 0.12)',
  amberBorder:  'rgba(245, 158, 11, 0.55)',
  slateBlue:    '#475569', // Mid-tone bar for cloud share
  slateBar:     '#64748B',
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
  // Fine 48px architectural grid
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 48; x < W; x += 48) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 48; y < H; y += 48) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  // 12-column Swiss editorial grid (margin 96, gutter 24, colW 122)
  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const xL = 96 + i * 146;
    const xR = xL + 122;
    ctx.moveTo(xL + 0.5, 92); ctx.lineTo(xL + 0.5, H - 156);
    ctx.moveTo(xR + 0.5, 92); ctx.lineTo(xR + 0.5, H - 156);
  }
  ctx.stroke();

  // Registration crosshairs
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
  if (ch.id === 'outro') return; // Outro has clean unobstructed top-left node area
  const globalT = ch.t0 + localT;
  const prog = clamp(globalT / TOTAL_DUR, 0, 1);

  ctx.save();
  // Top rule
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, 82.5);
  ctx.lineTo(1824, 82.5);
  ctx.stroke();

  // Global progress bar
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 82.5);
  ctx.lineTo(96 + 1728 * prog, 82.5);
  ctx.stroke();

  // Left kicker
  ctx.fillStyle = C.cyan;
  ctx.fillRect(96, 48, 8, 8);
  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DATA BRIEFING  //  AI CHIP EXPORT CONTROL & BUSINESS MODEL', 116, 52);

  // Right chapter label & counter
  ctx.textAlign = 'right';
  ctx.fillStyle = C.text;
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillText(`CH${ch.num} / 05`, 1824, 52);

  ctx.fillStyle = C.textMuted;
  ctx.font = `500 15px ${FONT_ZH}`;
  ctx.fillText(`${ch.label}   ·`, 1712, 52);
  ctx.restore();
}

function drawSubtitles(ctx, W, chId, localT, showSubs) {
  if (!showSubs || chId === 'outro') return;
  const list = NARRATION[chId] || [];
  const sub = list.find(s => localT >= s.t0 && localT < s.t1);
  if (!sub) return;

  const fadeIn = easeOut(seg(localT, sub.t0, sub.t0 + 0.18));
  const fadeOut = 1 - easeOut(seg(localT, sub.t1 - 0.18, sub.t1));
  const a = clamp(fadeIn * fadeOut, 0, 1);
  if (a <= 0.001) return;

  const barY = 922;
  const barH = 116;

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

function drawChipLabel(ctx, x, y, text, color, bg) {
  ctx.save();
  ctx.font = `600 14px ${FONT_MONO}`;
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + 24;
  const h = 28;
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

// Isometric wireframe server rack helper for CH01
function drawServerRack(ctx, cx, cy, s, t, isLease) {
  const accent = isLease ? C.amber : C.cyan;
  const dx = 110 * s;
  const dy = 52 * s;
  const h = 340 * s;

  // Isometric helper
  const iso = (x, y, z) => [cx + (x - y) * dx, cy + (x + y) * dy - z * h];

  ctx.save();
  // Soft inner fill faces for depth without gradients
  ctx.fillStyle = 'rgba(22, 32, 51, 0.72)';
  ctx.beginPath();
  [iso(-1, -1, 0), iso(1, -1, 0), iso(1, 1, 0), iso(-1, 1, 0)].forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.closePath();
  ctx.fill();

  // Left & Right side plates
  const drawFace = (pts, fill, stroke) => {
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  drawFace([iso(-1, -1, 0), iso(-1, 1, 0), iso(-1, 1, 1), iso(-1, -1, 1)], 'rgba(15, 23, 42, 0.85)', accent);
  drawFace([iso(-1, 1, 0), iso(1, 1, 0), iso(1, 1, 1), iso(-1, 1, 1)], 'rgba(22, 32, 51, 0.90)', accent);
  drawFace([iso(1, -1, 0), iso(1, 1, 0), iso(1, 1, 1), iso(1, -1, 1)], 'rgba(30, 41, 59, 0.80)', 'rgba(148, 163, 184, 0.42)');
  drawFace([iso(-1, -1, 1), iso(1, -1, 1), iso(1, 1, 1), iso(-1, 1, 1)], 'rgba(22, 32, 51, 0.95)', accent);

  // Horizontal server blade lines on front face (-1..1 at y=1)
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 7; i++) {
    const z = i / 8;
    const p1 = iso(-0.88, 1, z);
    const p2 = iso(0.88, 1, z);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.35)' : accent;
    ctx.globalAlpha = i % 2 === 0 ? 0.6 : 0.72;
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.stroke();

    // Tiny LED indicator dots
    const led = iso(0.68, 1, z - 0.045);
    ctx.fillStyle = (Math.floor(t * 2 + i) % 3 === 0) ? accent : 'rgba(148, 163, 184, 0.4)';
    ctx.beginPath();
    ctx.arc(led[0], led[1], 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Rack title badge
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VERA RUBIN RACK', cx, cy + 168 * s);
  ctx.restore();
}

// =========================================================================
// CH01 — HOOK (0–45s)
// =========================================================================
function drawCH01(ctx, W, H, t) {
  // Segment 1 (0–18s): Vera Rubin wireframe rack, Sale -> Rent-Only
  if (t < 18.2) {
    const enter = easeOut(seg(t, 0.1, 0.9));
    const exit = 1 - swiss(seg(t, 17.5, 18.1));
    const alpha = enter * exit;
    const lease = swiss(seg(t, 7.6, 8.6));

    ctx.save();
    ctx.globalAlpha = alpha;

    // Top-left section heading
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawChipLabel(ctx, 168, 140, 'OVERSEAS CLOUD SHIFT  ·  2026/12', lease > 0.5 ? C.amber : C.cyan, lease > 0.5 ? C.amberSoft : C.cyanSoft);

    ctx.font = `900 48px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(lease < 0.5 ? '從「賣斷」模式' : '轉向「只租不賣」', 168, 224);

    ctx.font = `500 22px ${FONT_MONO}`;
    ctx.fillStyle = lease < 0.5 ? C.cyan : C.amber;
    ctx.fillText(lease < 0.5 ? 'MODEL A  ·  OUTRIGHT SALE (賣斷)' : 'MODEL B  ·  LEASE / RENT-ONLY (只租不賣)', 168, 276);

    // Center-right wireframe Vera Rubin server rack
    const rx = 1040;
    const ry = 630;
    drawServerRack(ctx, rx, ry, 1.05, t, lease > 0.5);

    // Outward cyan arrows for Sale (0–8s)
    if (lease < 0.95) {
      ctx.save();
      ctx.globalAlpha = alpha * (1 - lease);
      const arrowDirs = [
        { x1: 1185, y1: 420, x2: 1410, y2: 330, lbl: '賣斷交付（Sale）' },
        { x1: 1210, y1: 520, x2: 1460, y2: 520, lbl: '買斷所有權' },
        { x1: 1185, y1: 620, x2: 1410, y2: 710, lbl: '海外資料中心' },
      ];
      arrowDirs.forEach((d, idx) => {
        const p = easeOut(seg(t, 0.7 + idx * 0.18, 1.5 + idx * 0.18));
        const ex = lerp(d.x1, d.x2, p);
        const ey = lerp(d.y1, d.y2, p);
        ctx.strokeStyle = C.cyan;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Arrowhead
        const ang = Math.atan2(d.y2 - d.y1, d.x2 - d.x1);
        ctx.fillStyle = C.cyan;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 12 * Math.cos(ang - 0.45), ey - 12 * Math.sin(ang - 0.45));
        ctx.lineTo(ex - 12 * Math.cos(ang + 0.45), ey - 12 * Math.sin(ang + 0.45));
        ctx.closePath();
        ctx.fill();

        if (p > 0.7) {
          ctx.font = `600 20px ${FONT_ZH}`;
          ctx.fillStyle = C.text;
          ctx.textAlign = 'left';
          ctx.fillText(d.lbl, d.x2 + 16, d.y2);
        }
      });
      ctx.restore();
    }

    // Amber circular lease loop (8–15s)
    if (lease > 0.05) {
      ctx.save();
      ctx.globalAlpha = alpha * lease;
      const cx = rx;
      const cy = ry - 170;
      const rr = 248;

      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -t * 28;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, -0.35 * Math.PI, 1.35 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top & Bottom callout pills on loop
      const drawLoopPill = (px, py, txt) => {
        ctx.font = `700 22px ${FONT_ZH}`;
        const pw = Math.ceil(ctx.measureText(txt).width) + 40;
        rrect(ctx, px - pw / 2, py - 24, pw, 48, 24);
        ctx.fillStyle = C.surface;
        ctx.fill();
        ctx.strokeStyle = C.amber;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = C.amber;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, px, py);
      };
      drawLoopPill(cx + 375, cy - 28, '只租不賣（Lease / Rent-Only）');
      drawLoopPill(cx + 375, cy + 44, '多年期租約 · 保留所有權');

      ctx.restore();
    }

    // Left key-fact callout box
    rrect(ctx, 168, 358, 490, 210, 10);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = lease > 0.5 ? C.amberBorder : C.cyanBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = lease > 0.5 ? C.amber : C.cyan;
    ctx.fillRect(168, 358, 6, 210);

    ctx.textAlign = 'left';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillText('TARGET SCOPE  ·  適用對象', 202, 404);
    ctx.font = `700 28px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('美國以外區域雲端業者', 202, 456);
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('新一代 Vera Rubin 200 系統', 202, 508);

    ctx.restore();
    return;
  }

  // Segment 2 (18–31s): Two news cards + dashed cyan line + question node
  if (t < 31.2) {
    const enter = swiss(seg(t, 18.0, 18.7));
    const exit = 1 - swiss(seg(t, 30.5, 31.1));
    const alpha = enter * exit;
    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('CONVERGENCE  ·  兩大關鍵事件同步發生', W / 2, 178);

    ctx.font = `700 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('監管法案與商業轉向，是否存在連動？', W / 2, 238);

    const cardW = 540, cardH = 310, cardY = 340;
    const drawNewsCard = (x, accent, dateTag, title1, title2, meta) => {
      rrect(ctx, x, cardY, cardW, cardH, 12);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.fillRect(x, cardY, cardW, 5);

      ctx.textAlign = 'left';
      ctx.font = `600 15px ${FONT_MONO}`;
      ctx.fillText(dateTag, x + 38, cardY + 52);

      ctx.strokeStyle = C.gridStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 38, cardY + 78);
      ctx.lineTo(x + cardW - 38, cardY + 78);
      ctx.stroke();

      ctx.font = `700 32px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(title1, x + 38, cardY + 144);
      ctx.fillText(title2, x + 38, cardY + 194);

      ctx.font = `400 19px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(meta, x + 38, cardY + 258);
    };

    drawNewsCard(
      144, C.cyan,
      '2026/12/20  ·  WASHINGTON D.C.',
      '美國參議院一致通過',
      'AI 晶片出口管制法案',
      'S.6088 包裹法案｜定位驗證與國會監督'
    );

    drawNewsCard(
      1236, C.amber,
      'BLOOMBERG REPORT  ·  2026/12/18',
      '彭博報導：輝達海外',
      '伺服器擬改「只租不賣」',
      '傳聞初步條款｜每小時前 $5 分潤設計'
    );

    // Dashed cyan line connecting both cards + question node at center
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(692, cardY + cardH / 2);
    ctx.lineTo(1228, cardY + cardH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center question node
    ctx.beginPath();
    ctx.arc(W / 2, cardY + cardH / 2, 46, 0, Math.PI * 2);
    ctx.fillStyle = C.bg;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 44px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('?', W / 2, cardY + cardH / 2 + 2);

    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('每小時 5 美元分潤怎麼算？台灣供應鏈如何洗牌？', W / 2, 740);
    ctx.restore();
    return;
  }

  // Segment 3 (31–42.4s): Roadmap card
  const enter = swiss(seg(t, 31.0, 31.7));
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('BRIEFING AGENDA  //  本片拆解三大主軸', 168, 224);

  ctx.font = `900 62px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('今天五分鐘', 168, 326);
  ctx.fillStyle = C.cyan;
  ctx.fillText('完整拆解', 168, 412);

  ctx.fillStyle = C.cyan;
  ctx.fillRect(168, 474, 88, 4);

  ctx.font = `400 22px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('依據公開外電、法案條文與', 168, 536);
  ctx.fillText('法人產業分析整理', 168, 574);

  const items = [
    { num: '01', title: '華府法案壓力', desc: '參議院包裹法案與新加坡調查背景', color: C.cyan },
    { num: '02', title: '每小時 5 美元怎麼拆帳', desc: 'GPU 租金分潤結構與三道防走私鎖', color: C.amber },
    { num: '03', title: '台灣供應鏈怎麼洗牌', desc: '統包下單效應與代工毛利觀察點', color: C.cyan },
  ];

  items.forEach((it, idx) => {
    const p = easeOut(seg(t, 31.3 + idx * 0.4, 32.1 + idx * 0.4));
    const ix = 760;
    const iy = 228 + idx * 176 + (1 - p) * 20;
    ctx.save();
    ctx.globalAlpha = enter * p;
    rrect(ctx, ix, iy, 992, 144, 10);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = it.color;
    ctx.fillRect(ix, iy, 6, 144);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 42px ${FONT_MONO}`;
    ctx.fillStyle = it.color;
    ctx.fillText(it.num, ix + 40, iy + 72);

    ctx.font = `700 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(it.title, ix + 132, iy + 54);

    ctx.font = `400 21px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(it.desc, ix + 132, iy + 100);
    ctx.restore();
  });

  ctx.restore();
}

// =========================================================================
// CH02 — POLICY CATALYST (0–75s)
// =========================================================================
function drawCH02(ctx, W, H, t) {
  // Segment 1 (0–27.2s): Minimalist world map
  if (t < 27.3) {
    const enter = easeOut(seg(t, 0.1, 0.9));
    const exit = 1 - swiss(seg(t, 26.6, 27.2));
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChipLabel(ctx, 168, 132, 'POLICY CATALYST  ·  2026/12/20', C.cyan, C.cyanSoft);
    ctx.font = `700 40px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('帳單開在新加坡 ≠ 實體運入新加坡', 168, 208);

    // Map viewport card (minimalist graticule + abstract dot-grid landmasses, zero political borders)
    const mx = 168, my = 258, mw = 1584, mh = 520;
    rrect(ctx, mx, my, mw, mh, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    rrect(ctx, mx, my, mw, mh, 12);
    ctx.clip();

    // Fine lat/lon graticule
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = mx + 88; x < mx + mw; x += 88) { ctx.moveTo(x, my); ctx.lineTo(x, my + mh); }
    for (let y = my + 65; y < my + mh; y += 65) { ctx.moveTo(mx, y); ctx.lineTo(mx + mw, y); }
    ctx.stroke();

    // Minimalist simplified continental silhouettes (coastline geometry only, no borders)
    const blobs = [
      // North America (rough outline)
      [[300,320],[420,295],[570,325],[605,390],[535,470],[475,525],[430,500],[360,425]],
      // South America
      [[515,540],[585,575],[600,660],[550,745],[515,720],[500,615]],
      // Europe / Africa
      [[840,325],[955,305],[1000,375],[935,425],[855,415]],
      [[850,440],[975,445],[1025,535],[970,680],[915,670],[860,550]],
      // Eurasia / Asia
      [[995,305],[1380,295],[1520,370],[1460,465],[1310,500],[1145,495],[1025,435]],
      // Southeast Asia / Oceania
      [[1280,555],[1345,565],[1330,610],[1260,600]],
      [[1415,620],[1540,615],[1560,700],[1450,715]],
    ];
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.25;
    blobs.forEach(poly => {
      ctx.beginPath();
      poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Washington D.C. & Singapore Nodes
    const dc = { x: 525, y: 405 };
    const sg = { x: 1272, y: 545 };
    const other = { x: 1415, y: 455 };

    // Great-circle arc from DC to SG (policy focus)
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(dc.x, dc.y);
    ctx.quadraticCurveTo(900, 265, sg.x, sg.y);
    ctx.stroke();

    // Diverging dashed amber path showing physical shipment elsewhere (Invoicing ≠ Physical)
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(dc.x, dc.y);
    ctx.quadraticCurveTo(980, 220, other.x, other.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw nodes
    const drawGeoNode = (p, color, title, sub, alignLeft) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.45 * enter * exit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20 + Math.sin(t * 3) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = enter * exit;

      const lx = alignLeft ? p.x + 22 : p.x - 22;
      ctx.textAlign = alignLeft ? 'left' : 'right';
      ctx.font = `700 22px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(title, lx, p.y - 8);
      ctx.font = `500 15px ${FONT_MONO}`;
      ctx.fillStyle = color;
      ctx.fillText(sub, lx, p.y + 18);
    };

    drawGeoNode(dc, C.cyan, '華盛頓 D.C.', 'SENATE HEARING', false);
    drawGeoNode(sg, C.amber, '新加坡', 'INVOICING (開票地)', false);
    drawGeoNode(other, C.amber, '其他海外資料中心', 'PHYSICAL SHIPMENT', true);

    // Legend box inside map bottom-left
    rrect(ctx, mx + 28, my + mh - 102, 540, 74, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `700 20px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('Megaspeed 調查（2026/12/20）', mx + 50, my + mh - 74);
    ctx.font = `400 17px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('新加坡官方澄清：開票地不等於實體運入地', mx + 50, my + mh - 46);

    ctx.restore();

    // Bottom contrast strip
    ctx.font = `600 22px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = C.cyan;
    ctx.fillText('Invoicing Address (帳單地)   ≠   Physical Shipment (實體流向)', W / 2, 834);
    ctx.restore();
    return;
  }

  // Segment 2 (27.3–54.3s) & Segment 3 (54.3–63.0s): 3 Bill Cards + Progress Bar
  const enter = swiss(seg(t, 27.2, 27.9));
  const showProg = t >= 54.0;
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  drawChipLabel(ctx, 168, 128, 'S.6088  ·  SENATE UNANIMOUS PASSAGE  2026/12/20', C.cyan, C.cyanSoft);
  ctx.font = `700 40px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('S.6088 參議院出口管制包裹法案（一致通過）', 168, 204);

  const bills = [
    { num: '01', name: 'AI OVERWATCH Act', zh: '國會加強監督出口', desc: '擴大國會對先進 AI 晶片\n出口許可之審查與監督權' },
    { num: '02', name: 'Chip Security Act', zh: '定位驗證與防走私追蹤', desc: '要求導入硬體與軟體定位\n驗證機制，防堵跨國轉運' },
    { num: '03', name: 'MATCH Act', zh: '盟友收緊設備與維修管制', desc: '協調盟友同步收緊半導體\n製造設備與售後維修限制' },
  ];

  const cardW = 504, gap = 36, cardH = showProg ? 316 : 380;
  const startX = 168;
  const cardY = 266;

  bills.forEach((b, idx) => {
    const p = easeOut(seg(t, 27.4 + idx * 0.3, 28.1 + idx * 0.3));
    const bx = startX + idx * (cardW + gap);
    const by = cardY + (1 - p) * 18;
    ctx.save();
    ctx.globalAlpha = enter * p;

    rrect(ctx, bx, by, cardW, cardH, 12);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    ctx.fillStyle = C.cyan;
    ctx.fillRect(bx, by, cardW, 5);

    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText(b.num, bx + 34, by + 56);

    ctx.font = `600 24px ${FONT_MONO}`;
    ctx.fillStyle = C.text;
    ctx.fillText(b.name, bx + 34, by + 114);

    ctx.font = `700 28px ${FONT_ZH}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText(b.zh, bx + 34, by + 168);

    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 34, by + 206);
    ctx.lineTo(bx + cardW - 34, by + 206);
    ctx.stroke();

    const lines = b.desc.split('\n');
    ctx.font = `400 21px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(lines[0], bx + 34, by + 246);
    ctx.fillText(lines[1], bx + 34, by + 282);

    ctx.restore();
  });

  // Legislative progress bar in Segment 3 (54.0–63.0s)
  if (showProg) {
    const pp = easeOut(seg(t, 54.1, 55.0));
    ctx.save();
    ctx.globalAlpha = enter * pp;
    const py = 668;
    rrect(ctx, 168, py, 1584, 156, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.amberBorder;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    const steps = [
      { x: 380, label: '參議院通過', status: '已完成', color: C.cyan },
      { x: 960, label: '眾議院審議', status: '進行中', color: C.amber },
      { x: 1540, label: '總統簽署', status: '待定', color: C.textDim },
    ];

    // Rail
    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(380, py + 58);
    ctx.lineTo(1540, py + 58);
    ctx.stroke();

    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(380, py + 58);
    ctx.lineTo(680, py + 58);
    ctx.stroke();

    steps.forEach(s => {
      ctx.beginPath();
      ctx.arc(s.x, py + 58, 12, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(s.label, s.x, py + 102);
      ctx.font = `600 18px ${FONT_ZH}`;
      ctx.fillStyle = s.color;
      ctx.fillText(s.status, s.x, py + 132);
    });

    // Amber caveat pill
    drawChipLabel(ctx, 1560, py - 16, '尚未正式立法', C.amber, C.bg);
    ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// CH03 — BUSINESS MODEL & THREE LOCKS (0–90s)
// =========================================================================
function drawCH03(ctx, W, H, t) {
  // Segment 1 (0–28.0s): Stacked Hourly GPU Revenue Share Bar
  if (t < 28.0) {
    const enter = easeOut(seg(t, 0.1, 0.9));
    const exit = 1 - swiss(seg(t, 27.3, 27.9));
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChipLabel(ctx, 168, 134, 'BLOOMBERG REPORT  ·  PRELIMINARY TERMS', C.amber, C.amberSoft);
    ctx.font = `700 42px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('GPU 每小時租金拆帳（彭博報導初步條款）', 168, 212);

    // Stacked horizontal bar
    const bx = 168, by = 330, bw = 1584, bh = 164;
    const grow = swiss(seg(t, 0.6, 2.2));
    const w1 = bw * 0.42 * grow; // $0–$5
    const w2 = bw * 0.28 * grow; // $5–$8
    const w3 = bw * 0.30 * grow; // >$8

    // Container frame
    rrect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    rrect(ctx, bx, by, bw, bh, 12);
    ctx.clip();

    // Segment 1: $0–$5 (Steel Cyan — Nvidia)
    ctx.fillStyle = C.cyan;
    ctx.fillRect(bx, by, w1, bh);

    // Segment 2: $5–$8 (Slate Blue — Cloud Provider)
    ctx.fillStyle = C.slateBlue;
    ctx.fillRect(bx + w1, by, w2, bh);

    // Segment 3: >$8 (Amber Yellow — Revenue Share)
    ctx.fillStyle = C.amber;
    ctx.fillRect(bx + w1 + w2, by, w3, bh);
    ctx.restore();

    // Labels inside segments
    if (grow > 0.6) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // 1
      ctx.font = `900 40px ${FONT_MONO}`;
      ctx.fillStyle = C.bg;
      ctx.fillText('$0 – $5 / hr', bx + (bw * 0.42) / 2, by + 64);
      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillText('歸輝達（約前 5 美元）', bx + (bw * 0.42) / 2, by + 116);

      // 2
      ctx.font = `900 36px ${FONT_MONO}`;
      ctx.fillStyle = C.text;
      ctx.fillText('$5 – $8 / hr', bx + bw * 0.42 + (bw * 0.28) / 2, by + 64);
      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillText('歸區域雲端業者', bx + bw * 0.42 + (bw * 0.28) / 2, by + 116);

      // 3
      ctx.font = `900 36px ${FONT_MONO}`;
      ctx.fillStyle = C.bg;
      ctx.fillText('> $8 / hr', bx + bw * 0.70 + (bw * 0.30) / 2, by + 64);
      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillText('雙方分潤（Revenue Share）', bx + bw * 0.70 + (bw * 0.30) / 2, by + 116);
    }

    // Explanatory 3-column summary below bar (semantic line breaks)
    const notes = [
      { c: C.cyan, t: '固定門檻回收', l1: '每小時前 $5 營收優先歸輝達，', l2: '替代一次性硬體售價。' },
      { c: C.slateBar, t: '營運成本緩衝', l1: '$5–$8 區間留給雲端業者，', l2: '支應機房電力與維運成本。' },
      { c: C.amber, t: '超額彈性分潤', l1: '租金超過 $8 部分依比例拆帳，', l2: '共享算力溢價收益。' },
    ];
    notes.forEach((n, idx) => {
      const nx = 168 + idx * 540;
      const ny = 556;
      rrect(ctx, nx, ny, 504, 148, 10);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.border;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = n.c;
      ctx.fillRect(nx + 28, ny + 28, 36, 4);
      ctx.textAlign = 'left';
      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(n.t, nx + 28, ny + 66);
      ctx.font = `400 19px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(n.l1, nx + 28, ny + 104);
      ctx.fillText(n.l2, nx + 28, ny + 130);
    });

    ctx.textAlign = 'right';
    ctx.font = `400 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('註：細節仍在研議，輝達官方不予置評', 1752, 790);
    ctx.restore();
    return;
  }

  // Segment 2 (28.0–52.2s): Three Compliance Locks
  if (t < 52.2) {
    const enter = swiss(seg(t, 27.9, 28.6));
    const exit = 1 - swiss(seg(t, 51.5, 52.1));
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChipLabel(ctx, 168, 134, 'END-TO-END COMPLIANCE  ·  端到端法遵', C.cyan, C.cyanSoft);
    ctx.font = `700 42px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('回應華府疑慮：三道防走私合規鎖', 168, 212);

    const locks = [
      { id: 'LOCK 01', color: C.cyan, title: '保留硬體所有權', sub: 'Ownership Retention', l1: '設備整個使用年限內，所有權留在輝達', l2: '不可私自轉售、不可未經許可搬移' },
      { id: 'LOCK 02', color: C.amber, title: '軟體與位置驗證', sub: 'Fleet Intelligence', l1: '強制導入追蹤與驗證軟體', l2: '即時核驗每顆 GPU 身分與實體位置' },
      { id: 'LOCK 03', color: C.cyan, title: '實體查核與 KYC', sub: 'Audit & End-User', l1: '定期執行機房與硬體實體查核', l2: '要求完整揭露終端客戶身分' },
    ];

    locks.forEach((lk, idx) => {
      const p = easeOut(seg(t, 28.2 + idx * 0.4, 28.9 + idx * 0.4));
      const lx = 168 + idx * 540;
      const ly = 290 + (1 - p) * 20;
      ctx.save();
      ctx.globalAlpha = enter * exit * p;

      rrect(ctx, lx, ly, 504, 430, 12);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = lk.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Minimal geometric padlock icon
      const ix = lx + 56, iy = ly + 66;
      ctx.strokeStyle = lk.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ix, iy - 12, 13, Math.PI, 0);
      ctx.stroke();
      rrect(ctx, ix - 20, iy - 12, 40, 32, 5);
      ctx.stroke();
      ctx.fillStyle = lk.color;
      ctx.beginPath();
      ctx.arc(ix, iy + 4, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.font = `600 18px ${FONT_MONO}`;
      ctx.fillStyle = lk.color;
      ctx.fillText(lk.id, lx + 96, ly + 62);

      ctx.font = `700 32px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(lk.title, lx + 34, ly + 154);

      ctx.font = `500 18px ${FONT_MONO}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(lk.sub, lx + 34, ly + 196);

      ctx.strokeStyle = C.gridStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx + 34, ly + 234);
      ctx.lineTo(lx + 470, ly + 234);
      ctx.stroke();

      ctx.font = `400 22px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText('· ' + lk.l1, lx + 34, ly + 294);
      ctx.fillText('· ' + lk.l2, lx + 34, ly + 344);
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  // Segment 3 (52.2–66.8s): Idle Lease-Back Diagram
  const enter = swiss(seg(t, 52.1, 52.8));
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'center';
  drawChipLabel(ctx, W / 2 - 170, 154, 'CAPACITY FLEXIBILITY  ·  閒置算力彈性', C.amber, C.amberSoft);
  ctx.font = `700 42px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('伺服器閒置時，輝達保留租回算力彈性', W / 2, 238);

  const drawBox = (x, title, sub, color) => {
    rrect(ctx, x, 356, 460, 224, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(title, x + 230, 444);
    ctx.font = `500 19px ${FONT_MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(sub, x + 230, 496);
  };

  drawBox(220, '輝達（出租方）', 'HARDWARE OWNER', C.cyan);
  drawBox(1240, '區域雲端業者', 'REGIONAL CLOUD', C.amber);

  // Bidirectional arrows
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(700, 430);
  ctx.lineTo(1210, 430);
  ctx.stroke();
  ctx.fillStyle = C.cyan;
  ctx.beginPath(); ctx.moveTo(1222, 430); ctx.lineTo(1202, 420); ctx.lineTo(1202, 440); ctx.closePath(); ctx.fill();
  ctx.font = `600 21px ${FONT_ZH}`;
  ctx.textAlign = 'center';
  ctx.fillText('長期租賃硬體與算力', W / 2, 400);

  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(1210, 512);
  ctx.lineTo(700, 512);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = C.amber;
  ctx.beginPath(); ctx.moveTo(688, 512); ctx.lineTo(708, 502); ctx.lineTo(708, 522); ctx.closePath(); ctx.fill();
  ctx.font = `600 21px ${FONT_ZH}`;
  ctx.fillText('閒置時保留租回權利', W / 2, 548);

  ctx.font = `400 20px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('初步條款仍在研議，尚未最終定案', W / 2, 742);
  ctx.restore();
}

// =========================================================================
// CH04 — SUPPLY CHAIN IMPACT (0–75s)
// =========================================================================
function drawCH04(ctx, W, H, t) {
  // Segment 1 (0–30.1s): Before / After Order Flow Comparison
  if (t < 30.1) {
    const enter = easeOut(seg(t, 0.1, 0.9));
    const exit = 1 - swiss(seg(t, 29.4, 30.0));
    ctx.save();
    ctx.globalAlpha = enter * exit;

    ctx.textAlign = 'left';
    drawChipLabel(ctx, 168, 130, 'ORDER FLOW SHIFT  ·  下單流向對比', C.cyan, C.cyanSoft);
    ctx.font = `700 40px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('從分散採購，轉向輝達集中統包下單', 168, 206);

    const drawFlowRow = (y, tag, color, nodes, dashed) => {
      rrect(ctx, 168, y, 1584, 240, 12);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = `700 20px ${FONT_ZH}`;
      ctx.fillStyle = color;
      ctx.fillText(tag, 206, y + 42);

      nodes.forEach((n, idx) => {
        const nw = nodes.length === 2 ? 420 : 340;
        const step = nodes.length === 2 ? 780 : 540;
        const nx = 240 + idx * step;
        const ny = y + 84;
        rrect(ctx, nx, ny, nw, 114, 10);
        ctx.fillStyle = C.surfaceInset;
        ctx.fill();
        ctx.strokeStyle = idx === 1 && nodes.length === 3 ? C.amber : C.border;
        ctx.lineWidth = 1.75;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = `700 26px ${FONT_ZH}`;
        ctx.fillStyle = C.text;
        ctx.fillText(n.t, nx + nw / 2, ny + 48);
        ctx.font = `400 18px ${FONT_ZH}`;
        ctx.fillStyle = C.textMuted;
        ctx.fillText(n.s, nx + nw / 2, ny + 84);

        if (idx < nodes.length - 1) {
          const ax0 = nx + nw + 16;
          const ax1 = nx + step - 16;
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          if (dashed) ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(ax0, ny + 57);
          ctx.lineTo(ax1 - 12, ny + 57);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(ax1, ny + 57);
          ctx.lineTo(ax1 - 16, ny + 47);
          ctx.lineTo(ax1 - 16, ny + 67);
          ctx.closePath();
          ctx.fill();
        }
      });
    };

    drawFlowRow(
      276,
      '過去模式（賣斷）',
      C.slateBar,
      [
        { t: '台灣代工廠', s: '各自承接區域訂單' },
        { t: '各地區域雲端業者', s: '分散採購・買斷持有' },
      ],
      true
    );

    drawFlowRow(
      556,
      '新模式（若落地・只租不賣）',
      C.amber,
      [
        { t: '台灣代工廠', s: '向整機櫃大廠集中' },
        { t: '輝達集中統包下單', s: '掌握硬體與所有權' },
        { t: '區域雲端業者', s: '改採多年期租賃' },
      ],
      false
    );

    ctx.restore();
    return;
  }

  // Segment 2 (30.1–57.6s) & Segment 3 (57.6–65.0s): Dual Analysis Cards + Compliance Extension Line
  const enter = swiss(seg(t, 30.0, 30.7));
  const showTrace = t >= 57.4;
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  drawChipLabel(ctx, 168, 130, 'INDUSTRY IMPACT  ·  產業與供應鏈分析', C.cyan, C.cyanSoft);
  ctx.font = `700 40px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('對輝達與台灣伺服器代工廠的影響', 168, 206);

  const drawAnalysisCard = (x, color, title, items) => {
    rrect(ctx, x, 270, 764, showTrace ? 390 : 450, 12);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillRect(x, 270, 764, 5);

    ctx.textAlign = 'left';
    ctx.font = `700 30px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(title, x + 40, 330);

    ctx.strokeStyle = C.gridStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 40, 368);
    ctx.lineTo(x + 724, 368);
    ctx.stroke();

    items.forEach((it, idx) => {
      const iy = 428 + idx * 78;
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.fillStyle = it.c;
      ctx.fillText(it.mark, x + 40, iy);

      ctx.font = `500 24px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(it.text, x + 84, iy);
    });
  };

  drawAnalysisCard(168, C.amber, '對輝達的雙面刃', [
    { mark: '＋', c: C.cyan,  text: '建立長期穩定算力租金現金流' },
    { mark: '＋', c: C.cyan,  text: '強化出口合規與終端流向掌握' },
    { mark: '－', c: C.amber, text: '資本支出壓力部分回流資產負債表' },
    { mark: '－', c: C.amber, text: '區域雲端業者對分潤接受度待觀察' },
  ]);

  drawAnalysisCard(988, C.cyan, '台灣代工廠觀察點', [
    { mark: '·', c: C.cyan,  text: '總體 AI 算力需求並未消失' },
    { mark: '·', c: C.cyan,  text: '訂單可能向大型整機櫃廠集中' },
    { mark: '·', c: C.amber, text: '中小型新雲端接單恐面臨壓縮' },
    { mark: '·', c: C.amber, text: '輝達掌握規格，代工毛利分配待觀察' },
  ]);

  if (showTrace) {
    const tp = easeOut(seg(t, 57.5, 58.3));
    ctx.save();
    ctx.globalAlpha = enter * tp;
    const ly = 726;
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(168, ly);
    ctx.lineTo(1370, ly);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(1370, ly, 8, 0, Math.PI * 2);
    ctx.fillStyle = C.cyan;
    ctx.fill();

    rrect(ctx, 560, ly - 26, 680, 52, 26);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `600 22px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('合規與追蹤要求將同步延伸至組裝端', 900, ly);
    ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// CH05 — SUMMARY & WATCHLIST (0–45s)
// =========================================================================
function drawCH05(ctx, W, H, t) {
  const enter = easeOut(seg(t, 0.1, 0.9));
  ctx.save();
  ctx.globalAlpha = enter;

  ctx.textAlign = 'left';
  drawChipLabel(ctx, 168, 146, 'SUMMARY & WATCHLIST  ·  後續觀察清單', C.cyan, C.cyanSoft);

  ctx.font = `900 48px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('從算力軍備競賽，邁向「合規與商業重塑」', 168, 228);

  const cards = [
    { num: '01', color: C.cyan,  title: '美國眾議院本週表決結果與白宮態度', sub: '追蹤 S.6088 是否順利完成立法與最終條文調整' },
    { num: '02', color: C.amber, title: '輝達 Vera Rubin 租賃條款是否定案', sub: '觀察每小時租金分潤比例與區域雲端業者接受度' },
    { num: '03', color: C.cyan,  title: '台灣伺服器大廠法說會接單與毛利說明', sub: '檢視統包下單效應與整機櫃廠的市占變化' },
  ];

  cards.forEach((c, idx) => {
    const p = easeOut(seg(t, 0.4 + idx * 0.4, 1.2 + idx * 0.4));
    const cy = 304 + idx * 140 + (1 - p) * 16;
    ctx.save();
    ctx.globalAlpha = enter * p;
    rrect(ctx, 168, cy, 1584, 114, 10);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = c.color;
    ctx.fillRect(168, cy, 6, 114);

    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_MONO}`;
    ctx.fillStyle = c.color;
    ctx.fillText(c.num, 208, cy + 57);

    ctx.font = `700 28px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(c.title, 294, cy + 44);

    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(c.sub, 294, cy + 82);
    ctx.restore();
  });

  // Clean data disclaimer card
  const dp = easeOut(seg(t, 22.8, 23.6));
  rrect(ctx, 168, 756, 1584, 92, 10);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = dp > 0.2 ? C.amberBorder : C.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `500 22px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('資料截至 2026/12/21 公開外電與媒體報導｜本片僅供產業科普，非投資建議', W / 2, 802);

  ctx.restore();
}

// =========================================================================
// OUTRO — FIXED CHANNEL ENDING (0–10s)
// =========================================================================
function drawOutro(ctx, W, H, t) {
  const conv = swiss(seg(t, 0.0, 2.8));
  const typeP = clamp(seg(t, 2.6, 5.4), 0, 1);

  ctx.save();
  // Converging steel-cyan data lines to top-left circular node (fade gently after arrival)
  const nx = 160, ny = 152;
  const lineFade = 1 - easeOut(seg(t, 2.7, 4.2));
  if (lineFade > 0.01) {
    const starts = [
      [1920, 140], [1820, 420], [1640, 880], [980, 1080], [420, 1040],
    ];
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 * lineFade})`;
    ctx.lineWidth = 2;
    starts.forEach(([sx, sy]) => {
      const cx = lerp(sx, nx, conv);
      const cy = lerp(sy, ny, conv);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(cx, cy);
      ctx.stroke();
    });
  }

  // Circular node frame at top-left
  ctx.beginPath();
  ctx.arc(nx, ny, 44, 0, Math.PI * 2 * Math.max(0.05, conv));
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(nx, ny, 10, 0, Math.PI * 2);
  ctx.fillStyle = C.amber;
  ctx.fill();

  // Typewriter tagline
  const fullLine1 = '看懂新聞表象，';
  const fullLine2 = '更看懂背後的底層邏輯';
  const totalChars = fullLine1.length + fullLine2.length;
  const nChars = Math.round(totalChars * typeP);
  const s1 = fullLine1.slice(0, Math.min(nChars, fullLine1.length));
  const s2 = fullLine2.slice(0, Math.max(0, nChars - fullLine1.length));

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 50px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(s1, 240, 132);
  ctx.fillStyle = C.cyan;
  ctx.fillText(s2, 240, 198);

  // Right 16:9 YouTube NEXT VIDEO placeholder frame
  const vx = 1040, vy = 320, vw = 720, vh = 405;
  const frameIn = easeOut(seg(t, 2.2, 3.2));
  ctx.save();
  ctx.globalAlpha = frameIn;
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
  const sx = 290, sy = 640, sr = 104;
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
  ctx.fillText('訂閱頻道，下支影片繼續拆解', sx + 148, sy);

  // Fine bottom disclaimer
  ctx.textAlign = 'center';
  ctx.font = `400 16px ${FONT_ZH}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('公開資訊整理｜僅供產業科普，非投資建議', W / 2, 1020);
  ctx.restore();

  ctx.restore();
}

export function createFilm(canvas) {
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
    else if (activeCh.id === 'outro') drawOutro(ctx, W, H, t);

    drawSubtitles(ctx, W, activeCh.id, t, showSubs);
  }

  return {
    dur: activeCh.dur,
    render,
    ev: [],
  };
}
