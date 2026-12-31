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
  ctx.restore();
}

function drawHeader(ctx, t) {
  const prog = clamp(t / MAIN_DUR, 0, 1);
  const active = SEGMENTS.find(s => t >= s.t0 && t < s.t1) || SEGMENTS[SEGMENTS.length - 1];

  ctx.save();
  ctx.fillStyle = C.cyan;
  ctx.fillRect(SX0, 188, 10, 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('紹年股神  //  S.6088 UPDATE', SX0 + 22, 193);

  ctx.textAlign = 'right';
  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.fillStyle = C.text;
  ctx.fillText(`${active.num} / 04`, SX1, 193);

  // Progress bar across safe width
  ctx.strokeStyle = C.gridStrong;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SX0, 224);
  ctx.lineTo(SX1, 224);
  ctx.stroke();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SX0, 224);
  ctx.lineTo(SX0 + SW * prog, 224);
  ctx.stroke();
  ctx.restore();
}

function drawPill(ctx, cx, y, text, color, bg, fontSize = 20, h = 44) {
  ctx.save();
  ctx.font = `700 ${fontSize}px ${FONT_ZH}`;
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + 44;
  rrect(ctx, cx - w / 2, y, w, h, 8);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 1);
  ctx.restore();
}

function drawArrowDown(ctx, cx, y1, y2, color, lw = 4) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(cx, y1);
  ctx.lineTo(cx, y2 - 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, y2);
  ctx.lineTo(cx - 11, y2 - 16);
  ctx.lineTo(cx + 11, y2 - 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSubtitles(ctx, t) {
  const sub = NARRATION.find(s => t >= s.t0 && t < s.t1);
  if (!sub) return;
  const fadeIn = easeOut(seg(t, sub.t0, sub.t0 + 0.14));
  const fadeOut = 1 - easeOut(seg(t, sub.t1 - 0.14, sub.t1));
  const a = clamp(fadeIn * fadeOut, 0, 1);
  if (a <= 0.01) return;

  // Subtitle strictly at 72%–78% height (y = 1382..1498), centered inside safe box
  const barY = 1382, barH = 116;
  ctx.save();
  ctx.globalAlpha = a;
  rrect(ctx, SX0, barY, SW, barH, 14);
  ctx.fillStyle = 'rgba(11, 18, 33, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 36px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText(sub.lines[0], CX, barY + 37);
  ctx.fillText(sub.lines[1], CX, barY + 82);
  ctx.restore();
}

// =========================================================================
// S1 (0–8s): HOOK — S.6088 Bill Card + Unsigned + Auto-Enactment Banner
// =========================================================================
function drawS1(ctx, t) {
  const enter = easeOut(seg(t, 0.0, 0.55));
  ctx.save();
  ctx.globalAlpha = enter;

  drawPill(ctx, CX, 256, '最新追蹤｜2026/12/27', C.amber, C.amberSoft, 22, 46);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('川普「不簽字」', CX, 370);
  ctx.fillStyle = C.amber;
  ctx.fillText('法案卻自動生效？', CX, 444);

  // S.6088 Document Card
  const dx = 92, dy = 514, dw = SW - 64, dh = 566;
  rrect(ctx, dx, dy, dw, dh, 18);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyanBorder;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  drawTopBar(ctx, dx, dy, dw, dh, 18, C.cyan, 9);

  ctx.textAlign = 'left';
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('US CONGRESS  ·  BILL S.6088', dx + 42, dy + 56);

  ctx.font = `900 40px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('S.6088 晶片法案', dx + 42, dy + 114);
  ctx.font = `500 22px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('2026 出口管制現代化法案（眾院 331:0）', dx + 42, dy + 158);

  // Minimal document text skeleton lines
  ctx.fillStyle = 'rgba(148, 163, 184, 0.20)';
  for (let i = 0; i < 3; i++) {
    rrect(ctx, dx + 42, dy + 206 + i * 26, i === 2 ? dw * 0.56 : dw - 84, 10, 5);
    ctx.fill();
  }

  // Signature area with dashed blank line
  const sy = dy + 318;
  ctx.textAlign = 'left';
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('PRESIDENT SIGNATURE', dx + 42, sy);

  ctx.save();
  ctx.setLineDash([12, 8]);
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dx + 42, sy + 64);
  ctx.lineTo(dx + dw - 42, sy + 64);
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = `500 22px ${FONT_ZH}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('（簽名欄空白）', CX, sy + 36);

  // Two X badges: 不簽署 & 不否決
  const xP = easeOut(seg(t, 1.4, 2.2));
  const bw = (dw - 108) / 2;
  const drawXBox = (bx, label) => {
    ctx.save();
    ctx.globalAlpha = xP;
    rrect(ctx, bx, dy + 426, bw, 96, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText(`✕  ${label}`, bx + bw / 2, dy + 474);
    ctx.restore();
  };
  drawXBox(dx + 42, '不簽署');
  drawXBox(dx + 66 + bw, '不否決');

  // Bottom highlighted Amber status bar: 法案自動生效！
  const barP = easeOut(seg(t, 2.4, 3.1));
  ctx.save();
  ctx.globalAlpha = barP;
  const pulse = 1 + 0.015 * Math.sin(t * 5);
  ctx.translate(CX, 1210);
  ctx.scale(pulse, pulse);
  rrect(ctx, -SW / 2 + 24, -66, SW - 48, 132, 16);
  ctx.fillStyle = C.amber;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 54px ${FONT_ZH}`;
  ctx.fillStyle = C.bg;
  ctx.fillText('法案自動生效！', 0, 2);
  ctx.restore();

  ctx.restore();
}

// =========================================================================
// S2 (8–25s): US Constitutional 10-Day Automatic Enactment Flow
// =========================================================================
function drawS2(ctx, t) {
  const lt = t - SEGMENTS[1].t0;
  const enter = easeOut(seg(lt, 0.0, 0.55));
  ctx.save();
  ctx.globalAlpha = enter;

  drawPill(ctx, CX, 250, '美國憲法 10 天自動生效機制', C.cyan, C.cyanSoft, 21, 44);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('為什麼不用簽名也能生效？', CX, 344);

  const steps = [
    { num: 'STEP 01', text: '參院無異議 ＋ 眾院 331:0 通過', sub: '國會絕對多數完成立法程序', col: C.cyan, bg: C.cyanSoft },
    { num: 'STEP 02', text: '送交白宮（不簽、不否決）', sub: '總統未簽署亦未動用否決權', col: C.amber, bg: C.amberSoft },
    { num: 'STEP 03', text: '國會會期內滿 10 天', sub: '不含週日・若國會未休會', col: C.amber, bg: C.amberSoft },
    { num: 'STEP 04', text: '自動成為美國法律', sub: '跳過總統簽名直接落地生效', col: C.emerald, bg: C.emeraldSoft },
  ];

  const cardW = SW - 36;
  const cardX = CX - cardW / 2;
  const cardH = 140;
  const gap = 46;
  let y = 414;

  steps.forEach((st, idx) => {
    const p = easeOut(seg(lt, 0.25 + idx * 1.4, 0.9 + idx * 1.4));
    ctx.save();
    ctx.globalAlpha = p;
    rrect(ctx, cardX, y, cardW, cardH, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = st.col;
    ctx.lineWidth = idx === 3 ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = st.col;
    ctx.fillRect(cardX, y + 18, 7, cardH - 36);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillStyle = st.col;
    ctx.fillText(st.num, cardX + 34, y + 36);

    ctx.font = `900 33px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(st.text, cardX + 34, y + 80);

    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(st.sub, cardX + 34, y + 116);
    ctx.restore();

    if (idx < 3) {
      drawArrowDown(ctx, CX, y + cardH + 4, y + cardH + gap - 4, steps[idx + 1].col, 4);
    }
    y += cardH + gap;
  });

  // Bottom small disclaimer/date note card (y = 1170..1336)
  rrect(ctx, cardX, 1172, cardW, 152, 14);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.amberBorder;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `700 22px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('生效日期說明', CX, 1212);
  ctx.font = `500 24px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('生效日各外電說法不一', CX, 1254);
  ctx.font = `600 23px ${FONT_MONO}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('約 2027/1/1–1/2，待官方公告', CX, 1296);

  ctx.restore();
}

// =========================================================================
// S3 (25–40s): Dual-Track Comparison + 150-Day Ally Coordination Countdown
// =========================================================================
function drawS3(ctx, t) {
  const lt = t - SEGMENTS[2].t0;
  const enter = easeOut(seg(lt, 0.0, 0.55));
  ctx.save();
  ctx.globalAlpha = enter;

  drawPill(ctx, CX, 250, '政治算盤｜兩邊都兼顧', C.amber, C.amberSoft, 21, 44);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('不背鍋、照樣落地', CX, 342);

  const cw = SW - 36;
  const cxLeft = CX - cw / 2;

  // Top Emerald Card: 12/23 Trade Truce
  rrect(ctx, cxLeft, 412, cw, 214, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  drawTopBar(ctx, cxLeft, 412, cw, 214, 16, C.emerald, 8);

  ctx.textAlign = 'left';
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.emerald;
  ctx.fillText('TRACK A  //  經貿給糖緩衝', cxLeft + 38, 464);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('12/23 貿易休戰延長半年', cxLeft + 38, 524);
  ctx.font = `500 26px ${FONT_ZH}`;
  ctx.fillStyle = C.emerald;
  ctx.fillText('關稅凍結至 2027/7/10・不想把關係寫死', cxLeft + 38, 576);

  // Middle VS connector
  drawArrowDown(ctx, CX, 636, 682, C.textMuted, 3);

  // Bottom Amber Card: S.6088 Auto-Enactment
  rrect(ctx, cxLeft, 692, cw, 214, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  drawTopBar(ctx, cxLeft, 692, cw, 214, 16, C.amber, 8);

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('TRACK B  //  國會絕對多數 331:0', cxLeft + 38, 744);
  ctx.font = `900 38px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('S.6088 自動生效', cxLeft + 38, 804);
  ctx.font = `500 26px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('不親手簽字・不背鍋・法案照樣落地', cxLeft + 38, 856);

  // Prominent 150-Day Countdown Card
  const cP = easeOut(seg(lt, 1.8, 2.7));
  ctx.save();
  ctx.globalAlpha = cP;
  rrect(ctx, cxLeft, 962, cw, 354, 18);
  ctx.fillStyle = C.surfaceElev;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `700 28px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('盟國協調管制倒數', CX, 1028);

  const pulse = 1 + 0.02 * Math.sin(t * 4.5);
  ctx.save();
  ctx.translate(CX, 1148);
  ctx.scale(pulse, pulse);
  ctx.font = `600 128px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('150', -54, 0);
  ctx.font = `900 62px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('天', 148, 12);
  ctx.restore();

  ctx.font = `500 24px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('施壓歐盟、荷蘭、日本同步收緊設備管制', CX, 1262);
  ctx.restore();

  ctx.restore();
}

// =========================================================================
// S4 (40–52s): Supply Chain Impact List + Related Video Bottom-Left Arrow
// =========================================================================
function drawS4(ctx, t) {
  const lt = t - SEGMENTS[3].t0;
  const enter = easeOut(seg(lt, 0.0, 0.55));
  ctx.save();
  ctx.globalAlpha = enter;

  drawPill(ctx, CX, 250, '休戰不涵蓋晶片｜短線觀察', C.cyan, C.cyanSoft, 21, 44);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('供應鏈短線承壓清單', CX, 348);

  const cw = SW - 36;
  const cxLeft = CX - cw / 2;

  const groups = [
    {
      badge: 'US MARKET  //  美股',
      title: 'AI 晶片（輝達）與設備股',
      sub: '面對 150 天盟國協調期與執法不確定性',
      col: C.amber,
      bg: C.amberSoft,
      y: 432,
    },
    {
      badge: 'TAIWAN  //  台股',
      title: '半導體・AI 伺服器・先進封裝',
      sub: '關稅休戰未涵蓋晶片，開年留意估值波動',
      col: C.cyan,
      bg: C.cyanSoft,
      y: 684,
    },
  ];

  groups.forEach((g, idx) => {
    const p = easeOut(seg(lt, 0.25 + idx * 0.6, 0.85 + idx * 0.6));
    ctx.save();
    ctx.globalAlpha = p;
    rrect(ctx, cxLeft, g.y, cw, 214, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = g.col;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = g.col;
    ctx.fillRect(cxLeft, g.y + 20, 8, 174);

    ctx.textAlign = 'left';
    ctx.font = `600 20px ${FONT_MONO}`;
    ctx.fillStyle = g.col;
    ctx.fillText(g.badge, cxLeft + 38, g.y + 52);

    ctx.font = `900 38px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(g.title, cxLeft + 38, g.y + 114);

    ctx.font = `400 23px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(g.sub, cxLeft + 38, g.y + 168);
    ctx.restore();
  });

  // Related Video Callout Box + Animated Steel-Cyan Arrow pointing Bottom-Left
  const boxY = 980;
  rrect(ctx, cxLeft, boxY, cw, 204, 16);
  ctx.fillStyle = C.surfaceElev;
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('FULL ANALYSIS  //  相關影片', CX, boxY + 46);

  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('點左下角「相關影片」', CX, boxY + 104);
  ctx.fillStyle = C.emerald;
  ctx.fillText('看完整五大產業洗牌', CX, boxY + 154);

  // Dynamic steel-cyan arrow pointing toward YouTube Shorts bottom-left related video slot
  const bob = Math.sin(t * 5.2) * 10;
  ctx.save();
  ctx.strokeStyle = C.cyan;
  ctx.fillStyle = C.cyan;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const ax1 = 270, ay1 = 1206;
  const ax2 = 152 - bob * 0.5, ay2 = 1336 + bob * 0.8;
  ctx.beginPath();
  ctx.moveTo(ax1, ay1);
  ctx.lineTo(ax2, ay2);
  ctx.stroke();
  const ang = Math.atan2(ay2 - ay1, ax2 - ax1);
  ctx.beginPath();
  ctx.moveTo(ax2, ay2);
  ctx.lineTo(ax2 - 26 * Math.cos(ang - 0.5), ay2 - 26 * Math.sin(ang - 0.5));
  ctx.lineTo(ax2 - 26 * Math.cos(ang + 0.5), ay2 - 26 * Math.sin(ang + 0.5));
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function createFilm(canvas) {
  const ctx = canvas.getContext('2d');

  function render(t) {
    const W = canvas.width;
    const H = canvas.height;
    drawGrid(ctx, W, H);
    drawHeader(ctx, t);

    if (t < SEGMENTS[0].t1) drawS1(ctx, t);
    else if (t < SEGMENTS[1].t1) drawS2(ctx, t);
    else if (t < SEGMENTS[2].t1) drawS3(ctx, t);
    else drawS4(ctx, t);

    drawSubtitles(ctx, t);
  }

  return { dur: MAIN_DUR, render, ev: [] };
}
