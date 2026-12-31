import { clamp, lerp, seg, mulberry } from '/core/lib.js';
import { DUR } from './timeline.js';

// Palette: 紹年股神 Swiss Editorial + subtle Christmas ruby micro-accent
const C = {
  bg:            '#0F172A', // Deep Slate Blue
  surface:       '#162033', // Card Surface
  surfaceElev:   '#1E293B', // Elevated Surface
  surfaceInset:  '#0B1324', // Inset Field
  text:          '#F8FAFC', // Off-white Primary Text
  textMuted:     '#94A3B8', // Muted Slate
  textDim:       '#64748B', // Subtle Slate
  cyan:          '#38BDF8', // Steel Cyan
  cyanSoft:      'rgba(56, 189, 248, 0.12)',
  amber:         '#F59E0B', // Amber Gold
  amberSoft:     'rgba(245, 158, 11, 0.14)',
  emerald:       '#34D399', // Emerald Green
  emeraldSoft:   'rgba(52, 211, 153, 0.13)',
  ruby:          '#F43F5E', // Festive Ruby micro-accent (ornaments & Santa hat only)
  rubySoft:      'rgba(244, 63, 94, 0.15)',
  grid:          'rgba(148, 163, 184, 0.055)',
  gridFine:      'rgba(148, 163, 184, 0.025)',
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

// Deterministic seeded snowflakes (crystalline 6-point Swiss flakes + soft snow bokeh)
const SNOW_SEED = mulberry(20261225);
const FLAKES = Array.from({ length: 48 }, (_, i) => ({
  x0: SNOW_SEED() * 1080,
  y0: SNOW_SEED() * 1920,
  speed: 36 + SNOW_SEED() * 58,
  drift: (SNOW_SEED() - 0.5) * 26,
  freq: 0.4 + SNOW_SEED() * 0.9,
  phase: SNOW_SEED() * Math.PI * 2,
  size: i < 14 ? 7 + SNOW_SEED() * 8 : 2.2 + SNOW_SEED() * 3.8,
  crystal: i < 14,
  alpha: i < 14 ? 0.16 + SNOW_SEED() * 0.24 : 0.18 + SNOW_SEED() * 0.36,
  rotSpeed: (SNOW_SEED() - 0.5) * 0.45,
}));

function drawGridAndBg(ctx, W, H, t) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle radial winter slate glow behind the Christmas tree
  const glow = ctx.createRadialGradient(540, 490, 40, 540, 490, 520);
  glow.addColorStop(0, 'rgba(52, 211, 153, 0.08)');
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.04)');
  glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Fine gridlines
  ctx.save();
  ctx.strokeStyle = C.gridFine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 60; x < W; x += 60) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 60; y < H; y += 60) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();

  // 6-column Swiss vertical grid
  ctx.strokeStyle = C.grid;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const xL = 72 + i * 160;
    const xR = xL + 136;
    ctx.moveTo(xL + 0.5, 110); ctx.lineTo(xL + 0.5, 1620);
    ctx.moveTo(xR + 0.5, 110); ctx.lineTo(xR + 0.5, 1620);
  }
  ctx.stroke();

  // Registration crosses
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.beginPath();
  for (const x of [72, 540, 1008]) {
    for (const y of [136, 780, 1480]) {
      ctx.moveTo(x - 6, y + 0.5); ctx.lineTo(x + 6, y + 0.5);
      ctx.moveTo(x + 0.5, y - 6); ctx.lineTo(x + 0.5, y + 6);
    }
  }
  ctx.stroke();
  ctx.restore();

  // Falling snowflakes (behind tree & foreground subtly)
  ctx.save();
  FLAKES.forEach((f) => {
    const y = (f.y0 + t * f.speed) % (H + 60) - 30;
    const x = f.x0 + Math.sin(t * f.freq + f.phase) * f.drift;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = f.alpha;
    if (f.crystal) {
      ctx.rotate(t * f.rotSpeed + f.phase);
      ctx.strokeStyle = C.text;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI) / 3;
        const dx = Math.cos(ang) * f.size;
        const dy = Math.sin(ang) * f.size;
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = C.text;
      ctx.beginPath();
      ctx.arc(0, 0, f.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  ctx.restore();
}

function drawEightPointStar(ctx, cx, cy, rOut, rIn, color, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? (i % 4 === 0 ? rOut : rOut * 0.68) : rIn;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCircuitTree(ctx, t) {
  const cx = 540;
  const lineIn = swiss(seg(t, 0.0, 1.35));
  const tier1P = easeOut(seg(t, 0.35, 1.15));
  const tier2P = easeOut(seg(t, 0.55, 1.35));
  const tier3P = easeOut(seg(t, 0.75, 1.55));
  const starP = easeOut(seg(t, 1.28, 1.85));
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);

  ctx.save();
  // Incoming steel-cyan circuit traces from edges converging to the tree base & sides
  const traces = [
    [[0, 740], [180, 740], [260, 686], [330, 686]],
    [[1080, 740], [900, 740], [820, 686], [750, 686]],
    [[0, 440], [150, 440], [220, 500], [360, 500]],
    [[1080, 440], [930, 440], [860, 500], [720, 500]],
  ];
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 2.2;
  traces.forEach((pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], lineIn), lerp(pts[i - 1][1], pts[i][1], lineIn));
    }
    ctx.stroke();
    if (lineIn > 0.7) {
      const end = pts[pts.length - 1];
      ctx.fillStyle = C.cyan;
      ctx.beginPath();
      ctx.arc(end[0], end[1], 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Base pedestal horizontal line (axis line)
  const baseLineW = 360 * swiss(seg(t, 0.25, 1.1));
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - baseLineW / 2, 746);
  ctx.lineTo(cx + baseLineW / 2, 746);
  ctx.stroke();

  // Trunk (minimalist geometric amber/slate bar)
  ctx.globalAlpha = tier3P;
  rrect(ctx, cx - 22, 684, 44, 62, 5);
  ctx.fillStyle = C.surfaceElev;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Three layered Swiss triangular tiers (bottom -> top)
  const tiers = [
    { topY: 468, botY: 686, halfW: 210, p: tier3P, fill: 'rgba(52, 211, 153, 0.14)', stroke: C.emerald },
    { topY: 382, botY: 572, halfW: 162, p: tier2P, fill: 'rgba(56, 189, 248, 0.13)', stroke: C.cyan },
    { topY: 300, botY: 462, halfW: 112, p: tier1P, fill: 'rgba(52, 211, 153, 0.20)', stroke: C.emerald },
  ];
  tiers.forEach((tr) => {
    if (tr.p <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = tr.p;
    const drop = (1 - tr.p) * 18;
    ctx.beginPath();
    ctx.moveTo(cx, tr.topY - drop);
    ctx.lineTo(cx + tr.halfW, tr.botY - drop);
    ctx.lineTo(cx - tr.halfW, tr.botY - drop);
    ctx.closePath();
    ctx.fillStyle = tr.fill;
    ctx.fill();
    ctx.strokeStyle = tr.stroke;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Subtle internal Swiss crosshatch / data bar lines inside tier
    ctx.strokeStyle = tr.stroke;
    ctx.globalAlpha = tr.p * 0.28;
    ctx.lineWidth = 1.4;
    for (let f of [0.42, 0.72]) {
      const ly = lerp(tr.topY, tr.botY, f) - drop;
      const hw = tr.halfW * f * 0.86;
      ctx.beginPath();
      ctx.moveTo(cx - hw, ly);
      ctx.lineTo(cx + hw, ly);
      ctx.stroke();
    }
    ctx.restore();
  });

  // Circuit-node ornaments & subtle upward garland
  const ornaments = [
    [cx - 46, 424, C.amber, 8, 0.0],
    [cx + 40, 442, C.ruby, 7.5, 0.8],
    [cx - 88, 536, C.cyan, 8.5, 1.5],
    [cx + 12, 514, C.amber, 9, 2.2],
    [cx + 96, 548, C.emerald, 8, 3.0],
    [cx - 128, 650, C.ruby, 9, 0.5],
    [cx - 42, 628, C.cyan, 8.5, 1.7],
    [cx + 52, 656, C.amber, 9.5, 2.6],
    [cx + 132, 636, C.ruby, 8, 3.6],
  ];
  const garP = easeOut(seg(t, 1.15, 1.95));
  if (garP > 0.01) {
    // Diagonal connecting circuit wire across ornaments
    ctx.save();
    ctx.globalAlpha = garP * 0.55;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 46, 424);
    ctx.lineTo(cx + 40, 442);
    ctx.lineTo(cx - 88, 536);
    ctx.lineTo(cx + 12, 514);
    ctx.lineTo(cx + 96, 548);
    ctx.lineTo(cx - 128, 650);
    ctx.lineTo(cx - 42, 628);
    ctx.lineTo(cx + 52, 656);
    ctx.lineTo(cx + 132, 636);
    ctx.stroke();
    ctx.restore();

    ornaments.forEach(([ox, oy, col, rad, ph]) => {
      const tw = 0.72 + 0.28 * Math.sin(t * 3.6 + ph);
      ctx.save();
      ctx.globalAlpha = garP;
      ctx.fillStyle = col;
      ctx.globalAlpha = garP * 0.24 * tw;
      ctx.beginPath();
      ctx.arc(ox, oy, rad * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = garP;
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = C.bg;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    });
  }

  // Top 8-point Amber-Gold Star lighting up at t = 1.35s
  if (starP > 0.01) {
    const sy = 282;
    const haloP = seg(t, 1.32, 2.35);
    if (haloP > 0 && haloP < 1) {
      ctx.save();
      ctx.strokeStyle = C.amber;
      ctx.globalAlpha = (1 - haloP) * 0.65;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, sy, 26 + haloP * 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const glowR = 54 + pulse * 14;
    const sg = ctx.createRadialGradient(cx, sy, 4, cx, sy, glowR);
    sg.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
    sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(cx, sy, glowR, 0, Math.PI * 2);
    ctx.fill();

    drawEightPointStar(ctx, cx, sy, 38 * starP, 12 * starP, C.amber, 0);
    drawEightPointStar(ctx, cx, sy, 18 * starP, 7 * starP, C.text, 0);
  }
  ctx.restore();
}

function drawAmberBrushstroke(ctx, x, y, w, h, progress) {
  if (progress <= 0.01) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 24, y - 36, (w + 48) * progress, h + 72);
  ctx.clip();
  const layers = [
    { dy: -9, lh: h * 0.72, a: 0.25 },
    { dy: 0,  lh: h * 0.62, a: 0.44 },
    { dy: 11, lh: h * 0.48, a: 0.62 },
  ];
  layers.forEach((L, idx) => {
    ctx.fillStyle = `rgba(245, 158, 11, ${L.a})`;
    ctx.beginPath();
    ctx.moveTo(x, y + L.dy + 12);
    ctx.bezierCurveTo(x + w * 0.28, y + L.dy - 14, x + w * 0.68, y + L.dy + 16, x + w, y + L.dy - 2);
    ctx.lineTo(x + w - 20, y + L.dy + L.lh + (idx === 2 ? 4 : -4));
    ctx.bezierCurveTo(x + w * 0.62, y + L.dy + L.lh + 14, x + w * 0.30, y + L.dy + L.lh - 10, x - 8, y + L.dy + L.lh);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
}

function drawMiniSantaHat(ctx, ax, ay, ar) {
  // Minimalist geometric Santa hat perched cleanly on upper-left rim (never covers face)
  ctx.save();
  ctx.translate(ax - ar * 0.48, ay - ar * 0.80);
  ctx.rotate(-0.46);

  // Red cone body
  ctx.fillStyle = C.ruby;
  ctx.beginPath();
  ctx.moveTo(-36, 10);
  ctx.quadraticCurveTo(-8, -56, 22, -46);
  ctx.quadraticCurveTo(38, -40, 44, -18);
  ctx.lineTo(36, 10);
  ctx.closePath();
  ctx.fill();

  // White pom-pom tip
  ctx.fillStyle = C.text;
  ctx.beginPath();
  ctx.arc(44, -18, 10.5, 0, Math.PI * 2);
  ctx.fill();

  // White brim trim
  rrect(ctx, -41, 2, 82, 16, 8);
  ctx.fillStyle = C.text;
  ctx.fill();
  ctx.restore();
}

export function createFilm(canvas, avatarImg) {
  const ctx = canvas.getContext('2d');

  function render(t) {
    const W = canvas.width;
    const H = canvas.height;
    drawGridAndBg(ctx, W, H, t);

    // Top Festive Pill (Shorts-safe top margin y = 166)
    const topP = easeOut(seg(t, 0.2, 0.85));
    ctx.save();
    ctx.globalAlpha = topP;
    const pillText = 'MERRY CHRISTMAS  ·  聖誕限定';
    ctx.font = `600 20px ${FONT_MONO}`;
    const pw = Math.ceil(ctx.measureText(pillText).width) + 52;
    rrect(ctx, (W - pw) / 2, 162, pw, 48, 24);
    ctx.fillStyle = C.amberSoft;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, W / 2, 187);
    ctx.restore();

    // Beat 1: Geometric Data-Circuit Christmas Tree (upper stage y = 260..746)
    drawCircuitTree(ctx, t);

    // Beat 2: Sweeping Amber Watercolor Brushstroke + Avatar + Brand Name
    const brushP = swiss(seg(t, 1.85, 2.85));
    const brandIn = easeOut(seg(t, 2.35, 3.15));
    drawAmberBrushstroke(ctx, 118, 846, 844, 154, brushP);

    ctx.save();
    ctx.globalAlpha = brandIn;
    const ax = 262, ay = 924, ar = 70;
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
      ctx.arc(ax, ay - 10, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(ax, ay, ar, 0, Math.PI * 2);
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Minimalist Santa hat perched cleanly on top-left outer rim
    drawMiniSantaHat(ctx, ax, ay, ar);

    // Brand Name + Tagline
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 72px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('紹年股神', 368, 902);

    ctx.font = `600 22px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('DATA × LOGIC × VISUAL', 372, 964);
    ctx.restore();

    // Beat 3: Holiday Greeting + Shorts-Safe Subscribe CTA Card
    const greetIn = easeOut(seg(t, 2.75, 3.55));
    ctx.save();
    ctx.globalAlpha = greetIn;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 50px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('聖誕快樂', W / 2 - 208, 1118);
    ctx.fillStyle = C.text;
    ctx.fillText('・數據陪你過佳節', W / 2 + 100, 1118);

    ctx.font = `400 26px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('用工程師的視角拆解市場，明年繼續一起看懂數據', W / 2, 1184);
    ctx.restore();

    // Shorts-safe Subscribe CTA Card (y = 1264..1436, clear of Shorts bottom UI > 1580)
    const ctaIn = easeOut(seg(t, 3.35, 4.15));
    const ctaPulse = 1 + 0.025 * Math.sin(t * 4.2) * (t > 4.2 ? 1 : 0);
    ctx.save();
    ctx.globalAlpha = ctaIn;
    const cx = 112, cy = 1266, cw = 856, ch = 172;
    rrect(ctx, cx, cy, cw, ch, 20);
    ctx.fillStyle = 'rgba(22, 32, 51, 0.86)';
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Circular SUBSCRIBE badge inside card left
    ctx.save();
    ctx.translate(cx + 108, cy + ch / 2);
    ctx.scale(ctaPulse, ctaPulse);
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, Math.PI * 2);
    ctx.fillStyle = C.amber;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('SUBSCRIBE', 0, 0);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 36px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('訂閱「紹年股神」開啟小鈴鐺', cx + 202, cy + 66);

    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('按讚 · 訂閱 · 分享給一起研究市場的夥伴', cx + 202, cy + 118);
    ctx.restore();

    // Fine Editorial Disclaimer safely above YouTube Shorts bottom overlay (y = 1528)
    ctx.save();
    ctx.globalAlpha = ctaIn;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textDim;
    ctx.fillText('公開資訊整理｜僅供總經與產業科普，非投資建議', W / 2, 1528);
    ctx.restore();

    // Very gentle fade-out at final 0.35s for clean loop/ending feel
    const tailFade = 1 - easeOut(seg(t, DUR - 0.35, DUR));
    if (tailFade < 0.999) {
      ctx.fillStyle = `rgba(15, 23, 42, ${1 - tailFade})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  return { dur: DUR, render, ev: [{ t: 1.35, type: 'star_chime' }] };
}
