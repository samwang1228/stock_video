import { clamp, lerp, seg, mulberry } from '/core/lib.js';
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
  cyan:          '#38BDF8', // Accent 1: Steel Cyan
  cyanSoft:      'rgba(56, 189, 248, 0.12)',
  cyanBorder:    'rgba(56, 189, 248, 0.48)',
  amber:         '#F59E0B', // Accent 2: Amber Gold
  amberSoft:     'rgba(245, 158, 11, 0.13)',
  amberBorder:   'rgba(245, 158, 11, 0.56)',
  goldGlow:      '#FDE68A', // Warm gold glow (2027 New Year outro accent)
  emerald:       '#34D399', // Accent 3: Soft Emerald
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

function drawTopBar(ctx, x, y, w, h, r, color, thick = 7) {
  ctx.save();
  rrect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, thick);
  ctx.restore();
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const chars = Array.from(String(text));
  const lines = [];
  let cur = '';
  for (const ch of chars) {
    if (ch === '\n') { lines.push(cur); cur = ''; continue; }
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
      if (lines.length === maxLines) break;
    } else { cur = test; }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return lines.length;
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
  ctx.fillText('紹年股神  //  AI FINANCING & BOND RATES BRIEFING', 116, 52);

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

function drawArrow(ctx, x1, y1, x2, y2, color, lw = 2.8, head = 11) {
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

// =========================================================================
// CH01 — 0:00–0:50: $15.7B RUMOR / H1 VS H2 FLIP / ROADMAP
// =========================================================================
function drawCH01(ctx, W, H, t) {
  const s0 = NARRATION.ch01[0].t1;
  const s1 = NARRATION.ch01[1].t1;

  if (t < s0) {
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'BREAKING REPORT  ·  2026/12/29', C.amber, C.amberSoft,
      '一樣是砸錢買晶片，市場態度 180° 大轉彎？',
      '一則 157 億美元的 AI 晶片融資傳聞，照出下半年華爾街最敏感的神經'
    );

    // Central Event Card
    const cx = 196, cy = 310, cw = 1528, ch = 456;
    rrect(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, cx, cy, cw, ch, 16, C.amber, 8);

    drawZhBadge(ctx, cx + 52, cy + 44, '外媒報導｜2026/12/29', C.amber, C.amberSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('SOURCE: THE INFORMATION', cx + 310, cy + 62);

    ctx.font = `900 44px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('Oracle 傳向博通借款最高', cx + 52, cy + 150);
    ctx.font = `600 92px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('$15.7B', cx + 52, cy + 258);
    ctx.font = `900 40px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('（約 157 億美元）', cx + 446, cy + 266);

    ctx.font = `700 28px ${FONT_ZH}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('購買 OpenAI 與博通共同設計的客製化晶片：Jalapeño', cx + 52, cy + 344);

    // Fact-check footnote inside card
    rrect(ctx, cx + 52, cy + 382, cw - 104, 48, 8);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.font = `400 18px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('事實查核說明：Reuters 尚未獨立查證，Oracle、博通、OpenAI 三家公司均未立即回應。', cx + 76, cy + 406);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: H1 Emerald vs H2 Amber Split (KEYFRAME at t = 25s)
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'SENTIMENT SHIFT  ·  市場邏輯 180° 轉向', C.cyan, C.cyanSoft,
      '同樣一筆 AI 大單，上半年與下半年完全不同',
      '從「砸越多越興奮」轉變為「追問錢從哪裡來、還得起嗎？」'
    );

    const cardY = 296, cardH = 516, cardW = 796;
    // Left: H1 Emerald
    rrect(ctx, 128, cardY, cardW, cardH, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, 128, cardY, cardW, cardH, 16, C.emerald, 8);

    drawZhBadge(ctx, 168, cardY + 38, '2026 上半年市場邏輯', C.emerald, C.emeraldSoft, 18, 38);
    ctx.textAlign = 'left';
    ctx.font = `900 40px ${FONT_ZH}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('砸越多錢買晶片', 168, cardY + 144);
    ctx.fillStyle = C.text;
    ctx.fillText('＝ AI 成長越猛（利多）', 168, cardY + 206);

    ['• 投資人只在意訂單與算力規模', '• 資本支出喊越大聲，股價越受追捧', '• 很少人追問融資來源與利率成本'].forEach((p, i) => {
      ctx.font = `500 23px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(p, 168, cardY + 306 + i * 58);
    });

    // Center Arrow
    drawArrow(ctx, 938, cardY + 258, 982, cardY + 258, C.amber, 4.5, 13);

    // Right: H2 Amber
    const rx = 996;
    rrect(ctx, rx, cardY, cardW, cardH, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, rx, cardY, cardW, cardH, 16, C.amber, 8);

    drawZhBadge(ctx, rx + 40, cardY + 38, '2026 下半年市場邏輯', C.amber, C.amberSoft, 18, 38);
    ctx.textAlign = 'left';
    ctx.font = `900 40px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('錢從哪來？利息多貴？', rx + 40, cardY + 144);
    ctx.fillStyle = C.text;
    ctx.fillText('現金流撐得住嗎？（警戒）', rx + 40, cardY + 206);

    ['• 債券利率與升息陰影同時壓頂', '• 開始檢視供應商融資與貸款年限', '• 營收成長不再是唯一通行證'].forEach((p, i) => {
      ctx.font = `500 23px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(p, rx + 40, cardY + 306 + i * 58);
    });
    ctx.restore();
    return;
  }

  // Seg 3: 4-part roadmap
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.6));
  ctx.save();
  ctx.globalAlpha = enter;
  drawChip(ctx, 128, 168, 'EPISODE ROADMAP  ·  本集四大拆解', C.cyan, C.cyanSoft);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('白話讀懂', 128, 286);
  ctx.fillStyle = C.amber;
  ctx.fillText('AI 融資危機', 128, 366);
  ctx.fillStyle = C.text;
  ctx.fillText('× 升息估值', 128, 446);
  ctx.font = `400 22px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  drawWrappedText(ctx, '從一則 157 億美元傳聞出發，用九分鐘一次拆解債務循環、利率公式與折現邏輯。', 128, 540, 560, 36, 3);

  const items = [
    ['01', '什麼是供應商融資', '烘焙坊比喻 × Oracle／博通／OpenAI', C.cyan],
    ['02', '2000 年真實歷史前車之鑑', '朗訊、北電電信泡沫與循環融資教訓', C.amber],
    ['03', '公司債利率與貸款縮水', '公債殖利率 ＋ 信用利差公式拆解', C.amber],
    ['04', '升息如何打出估值雙重暴擊', '五年後 100 元折現算術 × 台灣供應鏈', C.emerald],
  ];
  items.forEach((it, idx) => {
    const p = easeOut(seg(lt, 0.4 + idx * 0.9, 1.0 + idx * 0.9));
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
// CH02 — 0:50–2:20: VENDOR FINANCING (BAKERY -> ORACLE/BROADCOM/OPENAI -> SCALE)
// =========================================================================
function drawTriangleDiagram(ctx, cx, nodes, arrows, footerNote) {
  // Draw triangle arrows first
  arrows.forEach(([i, j, label, col, curveOff]) => {
    const a = nodes[i], b = nodes[j];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    drawArrow(ctx, lerp(a.x, b.x, 0.24), lerp(a.y, b.y, 0.24), lerp(a.x, b.x, 0.76), lerp(a.y, b.y, 0.76), col, 3.5, 12);

    ctx.save();
    ctx.font = `700 18px ${FONT_ZH}`;
    const lw = Math.ceil(ctx.measureText(label).width) + 28;
    const lx = mx + (curveOff?.dx || 0);
    const ly = my + (curveOff?.dy || 0);
    rrect(ctx, lx - lw / 2, ly - 18, lw, 36, 18);
    ctx.fillStyle = C.bg;
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly + 1);
    ctx.restore();
  });

  // Draw 3 node cards
  nodes.forEach((n) => {
    const cw = 396, ch = 152;
    const x = n.x - cw / 2, y = n.y - ch / 2;
    rrect(ctx, x, y, cw, ch, 14);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = n.col;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, x, y, cw, ch, 14, n.col, 6);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = n.col;
    ctx.fillText(n.tag, n.x, y + 36);
    ctx.font = `900 30px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(n.title, n.x, y + 78);
    ctx.font = `400 18px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(n.sub, n.x, y + 118);
  });

  if (footerNote) {
    rrect(ctx, 128, 786, 1664, 86, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `500 19px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    drawWrappedText(ctx, footerNote, cx, 822, 1580, 28, 2);
  }
}

function drawCH02(ctx, W, H, t) {
  const s0 = NARRATION.ch02[0].t1;
  const s1 = NARRATION.ch02[1].t1;

  if (t < s0) {
    // Seg 1: Bakery Analogy
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 118,
      'PLAIN-LANGUAGE 101  ·  供應商融資（Vendor Financing）', C.cyan, C.cyanSoft,
      '什麼是「供應商融資」？先從開烘焙坊看懂',
      '買家現金不夠時，賣家先借錢給買家回頭買自己的設備，再靠租賃營收慢慢還款'
    );

    drawTriangleDiagram(
      ctx, W / 2,
      [
        { x: 360,  y: 416, tag: 'NODE A // 賣家＆債主', title: '烤箱廠商',   sub: '借錢給你買自家頂級烤箱', col: C.amber },
        { x: 960,  y: 660, tag: 'NODE B // 買家＆房東', title: '烘焙坊老闆', sub: '持有烤箱・背負借款義務', col: C.cyan },
        { x: 1560, y: 416, tag: 'NODE C // 終端租戶',   title: '網紅甜點師', sub: '租烤箱時段・付租金賺錢', col: C.emerald },
      ],
      [
        [0, 1, '① 借錢 ＋ 賣烤箱', C.amber, { dx: -56, dy: 28 }],
        [1, 2, '② 租出烤箱時段',   C.cyan,  { dx: 56,  dy: 28 }],
        [2, 0, '③ 終端租金回流 → 還債', C.emerald, { dx: 0, dy: -26 }],
      ],
      '關鍵考驗：這張三角循環能否安全運轉，完全取決於「甜點師賣出的蛋糕」是否夠多、夠賺錢'
    );
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Oracle / Broadcom / OpenAI Triangle (KEYFRAME at t = 48s)
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 118,
      'CASE MAPPING  ·  157 億美元融資傳聞拆解', C.amber, C.amberSoft,
      '把烘焙坊換成 AI 巨頭：一模一樣的三角結構',
      '從供應商借款 → 買進客製化晶片 → 再把算力租回給共同設計者'
    );

    drawTriangleDiagram(
      ctx, W / 2,
      [
        { x: 360,  y: 416, tag: 'NODE A // 賣家＆借款方', title: '博通 Broadcom', sub: '借款高達 157 億美元 ＋ 賣晶片', col: C.amber },
        { x: 960,  y: 660, tag: 'NODE B // 持有＆出租方', title: 'Oracle 甲骨文', sub: '持有 Jalapeño 晶片硬體', col: C.cyan },
        { x: 1560, y: 416, tag: 'NODE C // 算力承租方',   title: 'OpenAI',        sub: '租回算力提供終端 AI 服務', col: C.emerald },
      ],
      [
        [0, 1, '① 借最高 $15.7B ＋ 賣晶片', C.amber,   { dx: -68, dy: 28 }],
        [1, 2, '② 出租 Jalapeño 算力',      C.cyan,    { dx: 64,  dy: 28 }],
        [2, 0, '③ 終端營收能否覆蓋還款？',  C.emerald, { dx: 0,   dy: -26 }],
      ],
      'The Information 12/29 報導｜Reuters 尚未獨立查證，但 Oracle 與博通先前申報文件確曾揭露相近條件之 157 億美元融資安排'
    );
    ctx.restore();
    return;
  }

  // Seg 3: Accounting Revenue vs Real External Cash Inflow Scale
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'MARKET CONCERN  ·  為什麼華爾街會皺眉頭？', C.amber, C.amberSoft,
    '帳面營收暴衝 vs. 真實外部現金流入',
    '錢在產業小圈圈裡左口袋轉右口袋，最終還是要看終端 AI 客戶付多少錢'
  );

  // Minimalist Balance Scale
  const fx = W / 2, fy = 610;
  // Fulcrum base
  ctx.fillStyle = C.surfaceElev;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 42);
  ctx.lineTo(fx + 56, fy + 110);
  ctx.lineTo(fx - 56, fy + 110);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.textMuted;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Tilted beam (left heavy down, right light up)
  const tilt = -0.14 * swiss(seg(lt, 0.3, 1.5));
  ctx.save();
  ctx.translate(fx, fy - 42);
  ctx.rotate(tilt);
  ctx.strokeStyle = C.text;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-480, 0);
  ctx.lineTo(480, 0);
  ctx.stroke();

  // Left Pan (Cyan — Accounting Revenue)
  rrect(ctx, -640, -196, 420, 174, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('LEFT PAN // 財報短期表象', -430, -152);
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('帳面營收暴衝', -430, -104);
  ctx.font = `400 19px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('賣家立刻認列超級大單業績', -430, -58);

  // Right Pan (Amber — External Cash Inflow ?)
  rrect(ctx, 220, -196, 420, 174, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.font = `600 16px ${FONT_MONO}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('RIGHT PAN // 關鍵未知數 ?', 430, -152);
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('真實外部現金流入', 430, -104);
  ctx.font = `400 19px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('終端 AI 客戶到底付了多少錢？', 430, -58);
  ctx.restore();

  rrect(ctx, 128, 768, 1664, 96, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.amberBorder;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `700 24px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('核心風險：如果「終端 AI 變現速度」趕不上「還債速度」，這個循環就會卡死', W / 2, 816);
  ctx.restore();
}

// =========================================================================
// CH03 — 2:20–3:45: 2000 TELECOM BUBBLE HISTORY LESSON
// =========================================================================
function drawCH03(ctx, W, H, t) {
  const s0 = NARRATION.ch03[0].t1;
  const s1 = NARRATION.ch03[1].t1;

  if (t < s0) {
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'HISTORY CASE  ·  2000 年網路與電信基礎建設泡沫', C.amber, C.amberSoft,
      '華爾街為什麼敏感？2000 年真的爆過一次',
      '當年為了鋪設全美光纖網路，設備巨頭瘋狂借錢給新興電信商回頭買自家設備'
    );

    // Circular funding loop (intact)
    const cx = W / 2, cy = 540, r = 198;
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Left Card: Telecom Giants
    rrect(ctx, 160, 444, 520, 192, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('TELECOM EQUIPMENT GIANTS', 420, 490);
    ctx.font = `900 32px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('朗訊 Lucent・北電 Nortel', 420, 542);
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('借出數十億美元衝刺出貨量', 420, 588);

    // Right Card: Emerging Carriers
    rrect(ctx, 1240, 444, 520, 192, 14);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('EMERGING CARRIERS', 1500, 490);
    ctx.font = `900 32px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('新興電信商', 1500, 542);
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('拿借款回頭買光纖與交換器', 1500, 588);

    // Top & bottom flow labels
    drawZhBadge(ctx, W / 2 - 142, 326, '① 巨頭提供融資借款', C.amber, C.bg, 18, 38);
    drawZhBadge(ctx, W / 2 - 142, 718, '② 回頭採購自家設備', C.cyan, C.bg, 18, 38);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Loop cracks under rate hike & weak traffic monetization
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'CHAIN REACTION  ·  循環融資破裂三部曲', C.amber, C.amberSoft,
      '升息 ＋ 流量變現不及預期 → 循環裂開',
      '景氣熱時財報美得不可思議；潮水退去後，借款瞬間變成巨額呆帳'
    );

    const steps = [
      ['01 外部逆風', '聯準會升息', '資金成本飆升 ＋ 短期付費網路流量遠不如預期', C.amber],
      ['02 買家違約', '新興電信商倒閉', '光纖鋪完卻賺不到現金，還不出設備融資貸款', C.amber],
      ['03 賣家重傷', '認列巨額呆帳', '昔日設備霸主財報與股價斷崖式下墜', C.cyan],
    ];
    steps.forEach(([tag, title, desc, col], i) => {
      const y = 314 + i * 176;
      rrect(ctx, 196, y, 1528, 136, 14);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(196, y + 18, 8, 100);

      drawZhBadge(ctx, 240, y + 50, tag, col, C.surfaceInset, 17, 36);
      ctx.textAlign = 'left';
      ctx.font = `900 34px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(title, 444, y + 68);
      ctx.font = `400 22px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(desc, 780, y + 68);

      if (i < 2) drawArrow(ctx, W / 2, y + 140, W / 2, y + 172, C.amber, 3.5, 11);
    });
    ctx.restore();
    return;
  }

  // Seg 3: 2000 Telecom Bubble vs 2026 AI Wave (KEYFRAME at t = 68s)
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'REALITY CHECK  ·  歷史對比：這次哪裡一樣、哪裡不同？', C.cyan, C.cyanSoft,
    '2000 年電信泡沫 vs. 2026 年 AI 浪潮',
    '巨頭本業確實強得多，但資本支出規模龐大到開始舉債，防呆雷達自然亮起'
  );

  const cardY = 304, cardH = 492, cardW = 796;
  rrect(ctx, 128, cardY, cardW, cardH, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  drawTopBar(ctx, 128, cardY, cardW, cardH, 16, C.amber, 8);
  drawZhBadge(ctx, 168, cardY + 38, '2000 年電信泡沫', C.amber, C.amberSoft, 18, 38);
  ctx.textAlign = 'left';
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('多數買家是虧損小新創', 168, cardY + 136);
  ['• 幾乎沒有本業獲利與穩定現金流', '• 高度仰賴設備商借錢衝高營收', '• 升息後迅速引發連鎖倒帳崩潰'].forEach((p, i) => {
    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(p, 168, cardY + 230 + i * 62);
  });

  const rx = 996;
  rrect(ctx, rx, cardY, cardW, cardH, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  drawTopBar(ctx, rx, cardY, cardW, cardH, 16, C.emerald, 8);
  drawZhBadge(ctx, rx + 40, cardY + 38, '2026 年 AI 浪潮', C.emerald, C.emeraldSoft, 18, 38);
  ctx.textAlign = 'left';
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('巨頭本業強，但資本支出空前', rx + 40, cardY + 136);
  ['• 雲端巨頭本業現金流仍強、需求真實', '• 但砸錢規模史無前例，難全靠自有現金', '• 正開始大量動用舉債、發債與租賃'].forEach((p, i) => {
    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(p, rx + 40, cardY + 230 + i * 62);
  });
  ctx.restore();
}

// =========================================================================
// CH04 — 3:45–5:20: CORPORATE BOND FORMULA / DEC 2026 ALERTS / DEPRECIATION
// =========================================================================
function drawCH04(ctx, W, H, t) {
  const s0 = NARRATION.ch04[0].t1;
  const s1 = NARRATION.ch04[1].t1;

  if (t < s0) {
    // Seg 1: Corporate Bond Rate Stacked Formula Bar (KEYFRAME at t = 15s)
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 120,
      'BONDS 101  ·  白話看懂「公司債利率」', C.cyan, C.cyanSoft,
      '企業發債借錢要付多少利息？看這條堆疊公式',
      '美國公債殖利率是市場的「地板價」，信用利差則是債主要求的「風險加碼」'
    );

    // Big Equation Strip
    rrect(ctx, 128, 290, 1664, 128, 14);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 38px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('公司債利率（總成本）', 392, 354);
    ctx.fillStyle = C.textMuted;
    ctx.fillText('＝', 642, 354);
    ctx.fillStyle = C.cyan;
    ctx.fillText('美國公債殖利率（地板價）', 944, 354);
    ctx.fillStyle = C.textMuted;
    ctx.fillText('＋', 1246, 354);
    ctx.fillStyle = C.amber;
    ctx.fillText('信用利差（風險加碼）', 1524, 354);

    // Visual Stacked Bar Comparison: Low-rate environment vs High-rate environment
    const liftP = swiss(seg(t, 2.0, 4.2));
    const bx = 260, by = 486, bh = 104, bwMax = 1400;

    // Bar 1: Normal / Low Baseline
    ctx.textAlign = 'left';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('過去低利率時期（借錢輕鬆）', bx, by - 22);
    rrect(ctx, bx, by, bwMax, bh, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    // Treasury segment
    rrect(ctx, bx, by, 340, bh, 12);
    ctx.fillStyle = C.cyan;
    ctx.fill();
    // Credit spread segment
    ctx.fillStyle = C.amber;
    ctx.fillRect(bx + 344, by, 180, bh);
    ctx.textAlign = 'center';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('公債基準', bx + 170, by + bh / 2);
    ctx.fillText('利差', bx + 434, by + bh / 2);
    ctx.textAlign = 'left';
    ctx.font = `600 26px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('低舉債成本', bx + 556, by + bh / 2);

    // Bar 2: High Baseline (2026 late)
    const by2 = by + 188;
    ctx.textAlign = 'left';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('2026 年底高利率環境（地板價墊高 → 總成本飆升）', bx, by2 - 22);
    rrect(ctx, bx, by2, bwMax, bh, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    const tW = lerp(340, 740, liftP);
    const sW = lerp(180, 310, liftP);
    rrect(ctx, bx, by2, tW, bh, 12);
    ctx.fillStyle = C.cyan;
    ctx.fill();
    ctx.fillStyle = C.amber;
    ctx.fillRect(bx + tW + 4, by2, sW, bh);
    ctx.textAlign = 'center';
    ctx.font = `700 23px ${FONT_ZH}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('美債殖利率逼近 5%', bx + tW / 2, by2 + bh / 2);
    ctx.fillText('風險利差擴大 ↑', bx + tW + 4 + sW / 2, by2 + bh / 2);
    ctx.textAlign = 'left';
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('舉債總成本水漲船高', bx + tW + sW + 32, by2 + bh / 2);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Two Dec 2026 Real Alert Cards
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'REAL ALERTS  ·  2026 年 12 月底真實警訊', C.amber, C.amberSoft,
      '借錢不只變貴，條件還開始變嚴！',
      '貸款機構縮短還款期限，央行也公開點名 AI 舉債融資風險'
    );

    const cardY = 304, cardH = 492, cardW = 804;
    // Case 1: FT OpenAI chip-backed loan 5y -> 3y
    rrect(ctx, 128, cardY, cardW, cardH, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, 128, cardY, cardW, cardH, 16, C.amber, 8);
    drawZhBadge(ctx, 168, cardY + 38, '案例一｜金融時報 FT 報導', C.amber, C.amberSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('OpenAI 晶片擔保貸款條件收緊', 168, cardY + 128);
    rrect(ctx, 168, cardY + 186, cardW - 80, 118, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `600 50px ${FONT_MONO}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('5 年', 344, cardY + 245);
    drawArrow(ctx, 444, cardY + 245, 558, cardY + 245, C.amber, 4.5, 13);
    ctx.fillStyle = C.amber;
    ctx.fillText('最短 3 年', 724, cardY + 245);
    ctx.textAlign = 'left';
    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    drawWrappedText(ctx, '私募資本甚至要求在「租賃合約到期前」全額還清本息，大幅壓縮還款緩衝時間。', 168, cardY + 356, cardW - 80, 34, 2);

    // Case 2: Taiwan CBC 12/21 Warning
    const rx = 988;
    rrect(ctx, rx, cardY, cardW, cardH, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, rx, cardY, cardW, cardH, 16, C.cyan, 8);
    drawZhBadge(ctx, rx + 40, cardY + 38, '案例二｜台灣央行 12/21 警告', C.cyan, C.cyanSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('AI 擴張推升發債與銀行融資', rx + 40, cardY + 128);
    ['• AI 企業與供應鏈大舉發債籌資', '• 高利率環境顯著拉高企業資金成本', '• 需留意龐大資本支出背後的償債風險'].forEach((p, i) => {
      ctx.font = `500 24px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      ctx.fillText(p, rx + 40, cardY + 224 + i * 68);
    });
    ctx.restore();
    return;
  }

  // Seg 3: Chip Depreciation vs Repayment Squeeze
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'SQUEEZE TIMELINE  ·  折舊 vs 還款夾擊', C.amber, C.amberSoft,
    '為什麼債主急著把貸款砍到 3 年？',
    'AI 晶片不像房地產能放 30 年，折舊速度極快讓債主非常擔心擔保品貶值'
  );

  const tx = 160, tw = 1600;
  // Upper bar: Chip depreciation
  rrect(ctx, tx, 336, tw, 132, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `700 26px ${FONT_ZH}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('AI 晶片快速迭代折舊（算力過時風險）', tx + 38, 378);
  rrect(ctx, tx + 38, 408, tw - 76, 30, 8);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  rrect(ctx, tx + 38, 408, (tw - 76) * 0.62, 30, 8);
  ctx.fillStyle = C.cyan;
  ctx.fill();
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.bg;
  ctx.fillText('3 — 5 YEARS EFFECTIVE CYCLE', tx + 58, 423);

  // Lower bar: Loan repayment squeezed to 3 years
  rrect(ctx, tx, 514, tw, 132, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.font = `700 26px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('貸款年限縮短 ＋ 高利率利息維持高檔', tx + 38, 556);
  rrect(ctx, tx + 38, 586, tw - 76, 30, 8);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  rrect(ctx, tx + 38, 586, (tw - 76) * 0.42, 30, 8);
  ctx.fillStyle = C.amber;
  ctx.fill();
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = C.bg;
  ctx.fillText('MIN 3 YEARS REPAYMENT', tx + 58, 601);

  // Result banner
  rrect(ctx, tx, 706, tw, 134, 14);
  ctx.fillStyle = C.amberSoft;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `900 40px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('雙向夾擊結果：企業自由現金流緊繃', W / 2, 756);
  ctx.font = `500 22px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('既怕擔保晶片貶值、又要求加速還本金，高槓桿業者容錯率大幅下降', W / 2, 804);
  ctx.restore();
}

// =========================================================================
// CH05 — 5:20–6:50: RATE HIKE DOUBLE WHAMMY / 5-YEAR $100 DISCOUNT CARD
// =========================================================================
function drawCH05(ctx, W, H, t) {
  const s0 = NARRATION.ch05[0].t1;
  const s1 = NARRATION.ch05[1].t1;

  if (t < s0) {
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'MACRO BACKDROP  ·  2026/12 下旬總經環境', C.amber, C.amberSoft,
      '升息預期升溫：AI 科技股的「雙重暴擊」',
      '美國 10 年期公債殖利率逼近 5%（約 4.99%），市場高度押注 Fed 2027/1 再升息'
    );

    const drawHit = (x, num, title, desc, col, bg) => {
      rrect(ctx, x, 316, 796, 466, 16);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      drawTopBar(ctx, x, 316, 796, 466, 16, col, 8);
      drawZhBadge(ctx, x + 44, 362, num, col, bg, 18, 38);
      ctx.textAlign = 'left';
      ctx.font = `900 44px ${FONT_ZH}`;
      ctx.fillStyle = col;
      ctx.fillText(title, x + 44, 480);
      ctx.font = `500 26px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      drawWrappedText(ctx, desc, x + 44, 568, 708, 42, 3);
    };

    drawHit(128, '暴擊一 // 分子端', '分子變小', '新發公司債與浮動利率貸款利息全面變貴，實質獲利與自由現金流直接縮水。', C.cyan, C.cyanSoft);
    drawHit(996, '暴擊二 // 分母端', '分母變大', '估值折現率拉高，未來才看得到的 AI 獲利折算回今天立刻大幅打折。', C.amber, C.amberSoft);
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Numerator + 5-Year $100 Discounting Arithmetic Card (KEYFRAME at t = 45s)
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 118,
      'VALUATION MATH  ·  白話算術一次看懂', C.amber, C.amberSoft,
      '雙重暴擊拆解：利息支出 × 五年後 100 元折現',
      '利率從 2% 飆到 5%，不用任何公式變化，未來獲利在今天的值就自動少一大塊'
    );

    // Left: Numerator Hit
    rrect(ctx, 128, 290, 624, 568, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawTopBar(ctx, 128, 290, 624, 568, 16, C.cyan, 8);
    drawZhBadge(ctx, 168, 330, '暴擊一｜分子變小', C.cyan, C.cyanSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('利息吃掉實質現金流', 168, 418);

    // Pipe narrowing diagram
    ctx.fillStyle = C.emerald;
    ctx.fillRect(168, 496, 220, 94);
    ctx.textAlign = 'center';
    ctx.font = `700 20px ${FONT_ZH}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('本業現金流', 278, 543);
    // Interest cut
    ctx.fillStyle = C.amber;
    ctx.fillRect(398, 496, 150, 44);
    ctx.fillStyle = C.bg;
    ctx.font = `700 18px ${FONT_ZH}`;
    ctx.fillText('利息支出 ↑', 473, 518);
    // Remaining thin stream
    ctx.fillStyle = C.cyan;
    ctx.fillRect(398, 548, 314, 42);
    ctx.fillStyle = C.bg;
    ctx.fillText('剩餘自由現金流 ↓', 555, 569);

    ctx.textAlign = 'left';
    ctx.font = `500 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    drawWrappedText(ctx, '每一塊錢多付出去的利息，都是直接從股東能分到的獲利與現金流裡扣掉。', 168, 668, 544, 38, 3);

    // Right: Denominator Hit — 5-year $100 Discount Card
    const rx = 788, rw = 1004;
    rrect(ctx, rx, 290, rw, 568, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawTopBar(ctx, rx, 290, rw, 568, 16, C.amber, 8);
    drawZhBadge(ctx, rx + 44, 330, '暴擊二｜分母變大（折現率）', C.amber, C.amberSoft, 17, 36);
    ctx.textAlign = 'left';
    ctx.font = `900 36px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('假設五年後才能賺到 100 元，今天值多少？', rx + 44, 418);

    // Bar 1: Rate 2% -> ~$91
    const by1 = 492;
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText('當利率只有 2%', rx + 44, by1);
    ctx.textAlign = 'right';
    ctx.font = `600 46px ${FONT_MONO}`;
    ctx.fillText('≈ 91 元', rx + rw - 44, by1);
    rrect(ctx, rx + 44, by1 + 32, rw - 88, 56, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    rrect(ctx, rx + 44, by1 + 32, (rw - 88) * 0.906, 56, 10);
    ctx.fillStyle = C.emerald;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = `700 20px ${FONT_ZH}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('100 ÷ (1.02)⁵ ＝ 90.57 元（折價有限）', rx + 68, by1 + 60);

    // Bar 2: Rate 5% -> ~$78
    const by2 = 656;
    ctx.font = `700 26px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('當利率飆到 5%', rx + 44, by2);
    ctx.textAlign = 'right';
    ctx.font = `600 46px ${FONT_MONO}`;
    ctx.fillText('≈ 78 元', rx + rw - 44, by2);
    rrect(ctx, rx + 44, by2 + 32, rw - 88, 56, 10);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    rrect(ctx, rx + 44, by2 + 32, (rw - 88) * 0.784, 56, 10);
    ctx.fillStyle = C.amber;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = `700 20px ${FONT_ZH}`;
    ctx.fillStyle = C.bg;
    ctx.fillText('100 ÷ (1.05)⁵ ＝ 78.35 元（縮水剩不到 79 元！）', rx + 68, by2 + 60);

    // Difference note
    ctx.textAlign = 'center';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('公司獲利承諾完全沒變，光靠利率上升，現值就蒸發超過 12 元！', rx + rw / 2, 804);
    ctx.restore();
    return;
  }

  // Seg 3: Valuation Seesaw Summary
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'SENSITIVITY RULE  ·  利率蹺蹺板', C.amber, C.amberSoft,
    '越晚收割的夢想，對利率越敏感',
    '只要利率往上跳，市場願意給高成長 AI 股的本益比就會自動打折'
  );

  // Seesaw
  const sx = W / 2, sy = 600;
  ctx.fillStyle = C.surfaceElev;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + 60, sy + 96);
  ctx.lineTo(sx - 60, sy + 96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.textMuted;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.15);
  ctx.strokeStyle = C.text;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-540, 0);
  ctx.lineTo(540, 0);
  ctx.stroke();

  rrect(ctx, -640, -184, 380, 162, 14);
  ctx.fillStyle = C.amberSoft;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.amber;
  ctx.fillText('升息／高殖利率 ↑', -450, -104);

  rrect(ctx, 260, -184, 380, 162, 14);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.font = `900 32px ${FONT_ZH}`;
  ctx.fillStyle = C.cyan;
  ctx.fillText('高估值 AI 本益比 ↓', 450, -104);
  ctx.restore();

  rrect(ctx, 128, 764, 1664, 98, 12);
  ctx.fillStyle = C.surfaceInset;
  ctx.fill();
  ctx.strokeStyle = C.amberBorder;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `700 24px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('越是「現在先燒錢借債、未來才收割」的公司，在升息環境下承受的估值殺傷力越大', W / 2, 813);
  ctx.restore();
}

// =========================================================================
// CH06 — 6:50–8:15: H1 VS H2 TABLE / TAIWAN TRANSMISSION / RESILIENT VS VOLATILE
// =========================================================================
function drawCH06(ctx, W, H, t) {
  const s0 = NARRATION.ch06[0].t1;
  const s1 = NARRATION.ch06[1].t1;

  if (t < s0) {
    // Seg 1: H1 vs H2 Full Comparison Table (KEYFRAME at t = 15s)
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 118,
      'NARRATIVE FLIP  ·  2026 上下半年對比表', C.cyan, C.cyanSoft,
      '市場正式從「軍備競賽」進入「現金流體檢」',
      '不再只問你買了多少晶片，而是追問：你借了多少錢？ROI 何時兌現？'
    );

    const tx = 128, ty = 294, tw = 1664;
    // Column headers
    rrect(ctx, tx, ty, tw, 68, 10);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('觀察面向', tx + 40, ty + 34);
    ctx.fillStyle = C.emerald;
    ctx.fillText('2026 上半年（軍備競賽期）', tx + 440, ty + 34);
    ctx.fillStyle = C.amber;
    ctx.fillText('2026 下半年 ～ 2027（現金流體檢期）', tx + 1040, ty + 34);

    const rows = [
      ['資本支出暴增', '利多：搶到算力就能贏得未來', '檢視資金來源：是自有現金還是舉債？'],
      ['融資買晶片',   '擴張訊號：代表需求大爆發',     '警戒：擔憂債務循環與晶片快速折舊'],
      ['估值定價焦點', '只看營收成長與訂單規模',       '緊盯自由現金流（FCF）與 ROI 兌現'],
    ];

    rows.forEach(([dim, h1, h2], i) => {
      const y = ty + 84 + i * 144;
      rrect(ctx, tx, y, tw, 124, 12);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.border;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = C.cyan;
      ctx.fillRect(tx, y + 18, 7, 88);

      ctx.textAlign = 'left';
      ctx.font = `900 30px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(dim, tx + 40, y + 62);

      ctx.font = `700 24px ${FONT_ZH}`;
      ctx.fillStyle = C.emerald;
      ctx.fillText(h1, tx + 440, y + 62);

      drawArrow(ctx, tx + 960, y + 62, tx + 1018, y + 62, C.amber, 3.5, 11);

      ctx.fillStyle = C.amber;
      ctx.fillText(h2, tx + 1040, y + 62);
    });
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Transmission to Taiwan Supply Chain
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'SUPPLY CHAIN  ·  台灣供應鏈傳導圖', C.cyan, C.cyanSoft,
      '美系大廠資金緊縮 → 如何傳導至台廠？',
      'AI 算力需求不會歸零，真正改變的是「訂單遞延風險」與「客戶體質分化」'
    );

    rrect(ctx, 128, 356, 600, 320, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('UPSTREAM FINANCING PRESSURE', 428, 412);
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('美系雲端／AI 客戶', 428, 488);
    ctx.fillText('融資成本上升', 428, 538);
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('高利息 ＋ 貸款期限縮短', 428, 606);

    drawArrow(ctx, 754, 516, 1152, 516, C.amber, 5, 16);
    drawZhBadge(ctx, W / 2 - 140, 444, '體質分化與拉貨節奏', C.amber, C.bg, 17, 36);

    rrect(ctx, 1180, 356, 612, 320, 16);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('TAIWAN SUPPLY CHAIN', 1486, 412);
    ctx.font = `900 34px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('台灣 AI 伺服器・ASIC', 1486, 488);
    ctx.fillText('與關鍵零組件供應鏈', 1486, 538);
    ctx.font = `400 20px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('關注客戶財務體質與遞延風險', 1486, 606);

    rrect(ctx, 128, 744, 1664, 108, 12);
    ctx.fillStyle = C.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = C.cyanBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = `700 24px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('重點不是 AI 需求瞬間消失，而是「訂單遞延風險」與「客戶財務體質分化」', W / 2, 798);
    ctx.restore();
    return;
  }

  // Seg 3: Resilient vs High-Volatility Companies
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.65));
  ctx.save();
  ctx.globalAlpha = enter;
  drawSectionHead(
    ctx, 128, 124,
    'SELECTION LENS  ·  分辨真金白銀 vs 高息槓桿', C.emerald, C.emeraldSoft,
    '未來看 AI 供應鏈，必須分成兩類看',
    '背後的終端客戶是用自己賺的錢擴張，還是靠高利息借來的槓桿在撐？'
  );

  const cardY = 308, cardH = 492, cardW = 796;
  rrect(ctx, 128, cardY, cardW, cardH, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.emerald;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  drawTopBar(ctx, 128, cardY, cardW, cardH, 16, C.emerald, 8);
  drawZhBadge(ctx, 168, cardY + 38, '抗壓型企業', C.emerald, C.emeraldSoft, 18, 38);
  ctx.textAlign = 'left';
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('真金白銀擴張鏈', 168, cardY + 136);
  ['• 自有現金流強勁、負債比率偏低', '• 綁定一線現金充沛的超級雲端大客戶', '• 高利率下仍能維持穩定拉貨節奏'].forEach((p, i) => {
    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText(p, 168, cardY + 230 + i * 62);
  });

  const rx = 996;
  rrect(ctx, rx, cardY, cardW, cardH, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  drawTopBar(ctx, rx, cardY, cardW, cardH, 16, C.amber, 8);
  drawZhBadge(ctx, rx + 40, cardY + 38, '高波動型企業', C.amber, C.amberSoft, 18, 38);
  ctx.textAlign = 'left';
  ctx.font = `900 34px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('高息槓桿擴張鏈', rx + 40, cardY + 136);
  ['• 高度仰賴客戶舉債、私募貸款或供應商融資', '• 應收帳款週期拉長、呆帳敏感度上升', '• 融資稍一卡關即容易出現訂單遞延'].forEach((p, i) => {
    ctx.font = `500 23px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText(p, rx + 40, cardY + 230 + i * 62);
  });
  ctx.restore();
}

// =========================================================================
// CH07 — 8:15–9:20: 3 WATCH METRICS / QUOTE / DISCLAIMER
// =========================================================================
function drawCH07(ctx, W, H, t) {
  const s0 = NARRATION.ch07[0].t1;
  const s1 = NARRATION.ch07[1].t1;

  if (t < s0) {
    // Seg 1: 3-Card AI Health Dashboard (KEYFRAME at t = 20s)
    const enter = easeOut(seg(t, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    drawSectionHead(
      ctx, 128, 124,
      'INVESTOR DASHBOARD  ·  一圖總結', C.cyan, C.cyanSoft,
      '普通投資人必盯的三個「AI 體檢指標」',
      '下次再看到天價融資新聞，打開這三個指標就能冷靜判斷風險'
    );

    const cards = [
      {
        num: '01', tag: 'COST OF DEBT', col: C.amber, bg: C.amberSoft,
        title: '10Y 美債殖利率與\n公司債信用利差',
        desc: '追蹤市場借錢的地板價與風險加碼，觀察利差是否持續擴大。',
      },
      {
        num: '02', tag: 'CASH REALITY', col: C.emerald, bg: C.emeraldSoft,
        title: '科技巨頭財報\nFCF vs. Capex',
        desc: '別只看營收成長！對照「自由現金流」與「資本支出」比例是否健康。',
      },
      {
        num: '03', tag: 'CREDIT TERMS', col: C.cyan, bg: C.cyanSoft,
        title: 'AI 融資條件與\n終端付費增速',
        desc: '緊盯貸款年限是否續縮短，以及企業與訂閱付費能否跟上硬體建置。',
      },
    ];
    cards.forEach((c, i) => {
      const x = 128 + i * 568, w = 528, y = 304, h = 508;
      rrect(ctx, x, y, w, h, 16);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = c.col;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawTopBar(ctx, x, y, w, h, 16, c.col, 8);

      ctx.textAlign = 'left';
      ctx.font = `600 54px ${FONT_MONO}`;
      ctx.fillStyle = c.col;
      ctx.fillText(c.num, x + 38, y + 66);
      drawChip(ctx, x + 132, y + 50, c.tag, c.col, c.bg, 13);

      const lines = c.title.split('\n');
      ctx.font = `900 34px ${FONT_ZH}`;
      ctx.fillStyle = C.text;
      ctx.fillText(lines[0], x + 38, y + 172);
      ctx.fillText(lines[1], x + 38, y + 224);

      ctx.strokeStyle = C.gridStrong;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 38, y + 278);
      ctx.lineTo(x + w - 38, y + 278);
      ctx.stroke();

      ctx.font = `400 22px ${FONT_ZH}`;
      ctx.fillStyle = C.textMuted;
      drawWrappedText(ctx, c.desc, x + 38, y + 336, w - 76, 38, 3);
    });
    ctx.restore();
    return;
  }

  if (t < s1) {
    // Seg 2: Core Quote Card
    const lt = t - s0;
    const enter = easeOut(seg(lt, 0.0, 0.65));
    ctx.save();
    ctx.globalAlpha = enter;
    rrect(ctx, 180, 290, 1560, 420, 18);
    ctx.fillStyle = C.surfaceElev;
    ctx.fill();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = C.amber;
    ctx.fillText('CORE TAKEAWAY  ·  市場鐵律', W / 2, 368);

    ctx.font = `900 60px ${FONT_ZH}`;
    ctx.fillStyle = C.text;
    ctx.fillText('牛市看夢想，', W / 2, 476);
    ctx.fillStyle = C.amber;
    ctx.fillText('高利率時代看現金流。', W / 2, 566);

    ctx.font = `400 22px ${FONT_ZH}`;
    ctx.fillStyle = C.textMuted;
    ctx.fillText('高利率環境下，財務體質與自由現金流才是最可靠的護城河', W / 2, 650);
    ctx.restore();
    return;
  }

  // Seg 3: Disclaimer Card
  const lt = t - s1;
  const enter = easeOut(seg(lt, 0.0, 0.6));
  ctx.save();
  ctx.globalAlpha = enter;
  rrect(ctx, 220, 286, 1480, 404, 16);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.cyanBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawChip(ctx, W / 2 - 148, 344, 'DATA CUTOFF  ·  2026/12/31', C.cyan, C.cyanSoft, 15);
  ctx.textAlign = 'center';
  ctx.font = `900 36px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('資料整理截至 2026/12/31 公開外電與媒體報導', W / 2, 444);
  ctx.font = `400 24px ${FONT_ZH}`;
  ctx.fillStyle = C.textMuted;
  ctx.fillText('含未經獨立查證之傳聞說明，已於畫面中標註', W / 2, 514);
  ctx.fillText('本片僅供總經與財經科普，不構成任何投資建議。', W / 2, 560);
  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('SHAONIAN STOCK  //  DATA × LOGIC × VISUAL', W / 2, 636);
  ctx.restore();
}

// =========================================================================
// OUTRO — 紹年股神 2027 新年特別版 (15s): 2026 -> 2027 FLIP + WARM GOLD BRUSH
// =========================================================================
const SPARK_SEED = mulberry(20270101);
const SPARKS = Array.from({ length: 42 }, () => ({
  x: 120 + SPARK_SEED() * 1680,
  y: 90 + SPARK_SEED() * 820,
  r: 2.0 + SPARK_SEED() * 4.2,
  vx: (SPARK_SEED() - 0.5) * 26,
  vy: -12 - SPARK_SEED() * 24,
  phase: SPARK_SEED() * Math.PI * 2,
  gold: SPARK_SEED() > 0.35,
  diamond: SPARK_SEED() > 0.65,
}));

function drawWarmGoldBrushstroke(ctx, x, y, w, h, progress) {
  if (progress <= 0.01) return;
  ctx.save();
  // Unclipped soft warm-gold radial glow behind brush (no hard rect edges)
  ctx.globalAlpha = progress;
  const glow = ctx.createRadialGradient(x + w * 0.42, y + h * 0.5, 16, x + w * 0.42, y + h * 0.5, w * 0.62);
  glow.addColorStop(0, 'rgba(253, 230, 138, 0.22)');
  glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.08)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x + w * 0.42, y + h * 0.5, w * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 24, y - 36, (w + 48) * progress, h + 72);
  ctx.clip();

  const layers = [
    { dy: -10, lh: h * 0.72, col: 'rgba(253, 230, 138, 0.20)' },
    { dy: 0,   lh: h * 0.62, col: 'rgba(245, 158, 11, 0.42)' },
    { dy: 10,  lh: h * 0.48, col: 'rgba(245, 158, 11, 0.60)' },
  ];
  layers.forEach((L, idx) => {
    ctx.fillStyle = L.col;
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
  // Phase A (0..4.0s): Circuit traces weave into 2026 -> flip to 2027 at t=2.5s
  const lineIn = swiss(seg(t, 0.0, 2.0));
  const yearFadeOut = 1 - easeOut(seg(t, 4.9, 5.7));
  const flipP = swiss(seg(t, 2.35, 2.95));

  ctx.save();
  // Subtle Swiss New Year geometric sparks (t >= 3.8s)
  const sparkA = easeOut(seg(t, 4.9, 6.2)) * (1 - easeOut(seg(t, 15.6, 16.5)));
  if (sparkA > 0.01) {
    SPARKS.forEach((s) => {
      const dt = Math.max(0, t - 3.8);
      const px = s.x + s.vx * dt * 0.4;
      const py = (s.y + s.vy * dt * 0.4 + 1080) % 1080;
      const tw = 0.45 + 0.55 * Math.sin(t * 2.8 + s.phase);
      ctx.save();
      ctx.globalAlpha = sparkA * tw * 0.55;
      ctx.fillStyle = s.gold ? C.goldGlow : C.amber;
      ctx.translate(px, py);
      if (s.diamond) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-s.r, -s.r, s.r * 2, s.r * 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // Steel-cyan circuit lines converging into center year display
  if (yearFadeOut > 0.01) {
    const paths = [
      [[0, 320], [420, 320], [560, 440], [720, 440]],
      [[1920, 320], [1500, 320], [1360, 440], [1200, 440]],
      [[0, 760], [440, 760], [580, 640], [720, 640]],
      [[1920, 760], [1480, 760], [1340, 640], [1200, 640]],
    ];
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.50 * yearFadeOut})`;
    ctx.lineWidth = 2.5;
    paths.forEach(pts => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], lineIn), lerp(pts[i - 1][1], pts[i][1], lineIn));
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(56, 189, 248, ${0.85 * yearFadeOut})`;
      ctx.beginPath();
      ctx.arc(pts[pts.length - 1][0], pts[pts.length - 1][1], 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Precision meter flip: 2026 -> 2027
    const scaleY = 1;
    ctx.save();
    ctx.globalAlpha = yearFadeOut;
    ctx.translate(W / 2, H / 2 - 20);
    ctx.beginPath();
    ctx.rect(-360, -120, 720, 240);
    ctx.clip();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 180px ${FONT_MONO}`;
    // 2026 scrolls upward out
    ctx.fillStyle = C.cyan;
    ctx.globalAlpha = yearFadeOut * (1 - flipP);
    ctx.fillText('2026', 0, -flipP * 220);
    // 2027 scrolls upward in (amber-gold)
    ctx.fillStyle = C.amber;
    ctx.globalAlpha = yearFadeOut * flipP;
    ctx.fillText('2027', 0, (1 - flipP) * 220);
    ctx.restore();
  }

  // Phase B & C (4.0..15.0s): Warm-gold brushstroke + Avatar + New Year 2027 Brand Lockup (KEYFRAME at t = 11.5s)
  const brushP = swiss(seg(t, 5.0, 6.2));
  const brandIn = easeOut(seg(t, 5.6, 6.5));
  const slotIn = easeOut(seg(t, 7.6, 8.6));

  drawWarmGoldBrushstroke(ctx, 130, 114, 830, 156, brushP);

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
  ctx.strokeStyle = C.goldGlow;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT_ZH}`;
  ctx.fillStyle = C.text;
  ctx.fillText('紹年股神', 318, 174);

  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.fillStyle = C.goldGlow;
  ctx.fillText('HAPPY NEW YEAR 2027 ｜ DATA × LOGIC × VISUAL', 320, 232);
  ctx.restore();

  // Right 16:9 YouTube NEXT VIDEO placeholder frame + Bottom-left circular SUBSCRIBE
  ctx.save();
  ctx.globalAlpha = slotIn;
  const vx = 1040, vy = 318, vw = 720, vh = 405;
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
  ctx.fillText('感謝 2026 陪伴・我們明年見', sx + 140, sy);

  ctx.textAlign = 'center';
  ctx.font = `400 16px ${FONT_ZH}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('公開資訊整理｜僅供總經與產業科普，非投資建議', W / 2, 1018);
  ctx.restore();

  // Gentle fade-out last 0.45s
  const fadeOut = 1 - easeOut(seg(t, 16.05, 16.5));
  if (fadeOut < 0.999) {
    ctx.fillStyle = `rgba(15, 23, 42, ${1 - fadeOut})`;
    ctx.fillRect(0, 0, W, H);
  }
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
