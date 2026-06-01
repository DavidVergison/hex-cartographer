// ╔══════════════════════════════════════════════════════════╗
// ║                    CARTOGRAPHER                          ║
// ║              Renderer — Canvas Drawing                   ║
// ╚══════════════════════════════════════════════════════════╝

import { ICONS } from './config.js';
import { state } from './state.js';
import { hexToPixel, hexKey } from './hex-math.js';

export const canvas = document.getElementById('map-canvas');
export const wrap = document.getElementById('canvas-wrap');
const ctx = canvas.getContext('2d');

// ─── Primitives ───

export function drawHex(context, cx, cy, size) {
  context.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 180 * (60 * i);
    const x = cx + size * Math.cos(angle);
    const y = cy + size * Math.sin(angle);
    if (i === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

export function drawSmoothPath(context, pts) {
  if (pts.length < 2) return;
  context.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    context.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const cpx = (pts[i].x + pts[i+1].x) / 2;
    const cpy = (pts[i].y + pts[i+1].y) / 2;
    context.quadraticCurveTo(pts[i].x, pts[i].y, cpx, cpy);
  }
  context.lineTo(pts[pts.length-1].x, pts[pts.length-1].y);
}

// pixelFn: (point {col, row}) → {x, y}  — allows reuse with offset for PNG export
export function drawPaths(context, paths, color, width, dash, smooth, pixelFn) {
  paths.forEach(path => {
    if (path.points.length < 2) return;
    const pts = path.points.map(pixelFn);
    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = width;
    context.setLineDash(dash);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    if (smooth) drawSmoothPath(context, pts);
    else {
      context.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) context.lineTo(pts[i].x, pts[i].y);
    }
    context.stroke();
    context.setLineDash([]);
  });
}

// ─── Main render ───

export function render() {
  const dpr = window.devicePixelRatio || 1;
  const cw = wrap.clientWidth;
  const ch = wrap.clientHeight;
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(state.panX, state.panY);

  ctx.clearRect(-state.panX, -state.panY, cw, ch);

  const { hexSize, gridCols, gridRows, hexData, routes, rivers, pathInProgress, hoverHex } = state;
  const toPixel = p => hexToPixel(p.col, p.row, hexSize);

  // Draw hexes
  for (let col = 0; col < gridCols; col++) {
    for (let row = 0; row < gridRows; row++) {
      const { x, y } = hexToPixel(col, row, hexSize);
      const data = hexData[hexKey(col, row)];

      drawHex(ctx, x, y, hexSize);
      ctx.fillStyle = data?.color || '#f4e8c1';
      ctx.fill();

      drawHex(ctx, x, y, hexSize);
      ctx.strokeStyle = 'rgba(90,70,50,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (data?.icon && state.iconImages[data.icon]) {
        const iconSz = hexSize * 1.1;
        ctx.drawImage(state.iconImages[data.icon], x - iconSz/2, y - iconSz/2, iconSz, iconSz);
      }
    }
  }

  drawPaths(ctx, routes, '#6d4c2a', 3, [8, 6], true, toPixel);
  drawPaths(ctx, rivers, '#2196f3', 3, [],     true, toPixel);
  drawLabels(ctx, state.labels, hexSize);

  // Draw path in progress
  if (pathInProgress && pathInProgress.points.length > 0) {
    const isRiver = pathInProgress.type === 'river';
    const pts = pathInProgress.points.map(toPixel);
    ctx.beginPath();
    ctx.strokeStyle = isRiver ? '#2196f3' : '#6d4c2a';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5;
    if (!isRiver) ctx.setLineDash([8, 6]);
    else ctx.setLineDash([]);
    if (pts.length === 1) {
      ctx.arc(pts[0].x, pts[0].y, 4, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    } else {
      drawSmoothPath(ctx, pts);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }

  // Hover highlight
  if (hoverHex) {
    const { x, y } = hexToPixel(hoverHex.col, hoverHex.row, hexSize);
    drawHex(ctx, x, y, hexSize);
    ctx.strokeStyle = 'rgba(196,149,42,0.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

// ─── Labels ───

export function drawLabels(ctx, labels, hexSize, offsetX = 0, offsetY = 0) {
  if (!labels || labels.length === 0) return;
  const fontSize = Math.max(9, Math.min(16, hexSize * 0.42));
  ctx.save();
  ctx.font = `600 ${fontSize}px 'Cinzel', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const label of labels) {
    const { x, y } = hexToPixel(label.col, label.row, hexSize);
    const lx = x + offsetX + label.dx * hexSize;
    const ly = y + offsetY + label.dy * hexSize;
    const tw = ctx.measureText(label.text).width;
    const pad = 4;
    const bh = fontSize + 6;

    ctx.fillStyle = 'rgba(244, 232, 193, 0.9)';
    ctx.fillRect(lx - tw / 2 - pad, ly - bh / 2, tw + pad * 2, bh);
    ctx.strokeStyle = 'rgba(109, 76, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx - tw / 2 - pad, ly - bh / 2, tw + pad * 2, bh);

    ctx.fillStyle = '#3a2a10';
    ctx.fillText(label.text, lx, ly);
  }
  ctx.restore();
}

// ─── Icon loading ───

export function loadIcons() {
  ICONS.forEach(icon => {
    const img = new Image();
    img.onload = () => { state.iconsLoaded++; if (state.iconsLoaded === ICONS.length) render(); };
    img.onerror = () => { state.iconsLoaded++; };
    img.src = icon.file;
    state.iconImages[icon.id] = img;
  });
}
