// ╔══════════════════════════════════════════════════════════╗
// ║                    CARTOGRAPHER                          ║
// ║          Hexagonal Map Editor — Main Script              ║
// ╚══════════════════════════════════════════════════════════╝

'use strict';

import { state, saveState, undo, redo, updateUndoRedoButtons, finishPath } from './state.js';
import { hexToPixel, pixelToHex, hexKey } from './hex-math.js';
import { canvas, wrap, render, loadIcons, drawHex, drawPaths, drawLabels } from './renderer.js';
import { buildColorPalette, buildIconPalette, initModeButtons, initControls } from './ui.js';

// ─── Apply color/icon ───

function applyColor(hex) {
  const key = hexKey(hex.col, hex.row);
  if (state.hexData[key]?.color === state.currentColor) return;
  saveState();
  if (!state.hexData[key]) state.hexData[key] = {};
  state.hexData[key].color = state.currentColor;
  render();
}

function applyIcon(hex) {
  const key = hexKey(hex.col, hex.row);
  saveState();
  if (!state.hexData[key]) state.hexData[key] = {};
  if (state.currentIcon === '__erase__') delete state.hexData[key].icon;
  else state.hexData[key].icon = state.currentIcon;
  render();
}

// ─── Mouse interaction ───

function getWorldFromEvent(e) {
  const rect = wrap.getBoundingClientRect();
  return { x: e.clientX - rect.left - state.panX, y: e.clientY - rect.top - state.panY };
}

function getHexFromEvent(e) {
  const { x, y } = getWorldFromEvent(e);
  return pixelToHex(x, y, state.hexSize, state.gridCols, state.gridRows);
}

function getLabelAt(mx, my) {
  const { hexSize, labels } = state;
  for (let i = labels.length - 1; i >= 0; i--) {
    const label = labels[i];
    const { x, y } = hexToPixel(label.col, label.row, hexSize);
    const lx = x + label.dx * hexSize;
    const ly = y + label.dy * hexSize;
    if (Math.hypot(mx - lx, my - ly) < Math.max(28, label.text.length * 4)) return label;
  }
  return null;
}

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 1 || (e.button === 0 && e.altKey)) {
    state.isPanning = true;
    state.panStart = { x: e.clientX - state.panX, y: e.clientY - state.panY };
    canvas.style.cursor = 'grabbing';
    e.preventDefault();
    return;
  }

  if (e.button === 2) {
    if (state.currentMode === 'label') {
      const { x: mx, y: my } = getWorldFromEvent(e);
      const hit = getLabelAt(mx, my);
      if (hit) {
        saveState();
        state.labels = state.labels.filter(l => l.id !== hit.id);
        render();
      }
    } else {
      finishPath();
      render();
    }
    return;
  }

  if (e.button !== 0) return;
  state.mouseDown = true;

  // Label drag: handle before null-hex guard so off-grid labels can be dragged
  if (state.currentMode === 'label') {
    const { x: mx, y: my } = getWorldFromEvent(e);
    const hit = getLabelAt(mx, my);
    if (hit) {
      saveState();
      state.draggingLabel = { label: hit, startDx: hit.dx, startDy: hit.dy, startMx: mx, startMy: my };
      return;
    }
  }

  const hex = getHexFromEvent(e);
  if (!hex) return;

  if (state.currentMode === 'color') {
    applyColor(hex);
  } else if (state.currentMode === 'icon') {
    applyIcon(hex);
  } else if (state.currentMode === 'route' || state.currentMode === 'river') {
    if (!state.pathInProgress) {
      state.pathInProgress = { type: state.currentMode, points: [{ col: hex.col, row: hex.row }] };
    } else {
      const last = state.pathInProgress.points[state.pathInProgress.points.length - 1];
      if (last.col !== hex.col || last.row !== hex.row) {
        state.pathInProgress.points.push({ col: hex.col, row: hex.row });
      }
    }
    render();
  } else if (state.currentMode === 'label') {
    const text = prompt('Nom de l\'étiquette :');
    if (text && text.trim()) {
      saveState();
      state.labels.push({ id: Date.now(), col: hex.col, row: hex.row, dx: 0, dy: 0.8, text: text.trim() });
      render();
    }
    state.mouseDown = false;
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (state.isPanning) {
    state.panX = e.clientX - state.panStart.x;
    state.panY = e.clientY - state.panStart.y;
    render();
    return;
  }

  if (state.draggingLabel) {
    const { x: mx, y: my } = getWorldFromEvent(e);
    const { label, startDx, startDy, startMx, startMy } = state.draggingLabel;
    label.dx = startDx + (mx - startMx) / state.hexSize;
    label.dy = startDy + (my - startMy) / state.hexSize;
    render();
    return;
  }

  const hex = getHexFromEvent(e);
  state.hoverHex = hex;
  document.getElementById('coords').textContent = hex ? `Col ${hex.col}, Lig ${hex.row}` : '--';

  if (state.mouseDown && hex && state.currentMode === 'color') {
    const key = hexKey(hex.col, hex.row);
    if (key !== state.lastPaintedKey) {
      applyColor(hex);
      state.lastPaintedKey = key;
    }
  }

  render();
});

canvas.addEventListener('mouseup', () => {
  if (state.isPanning) {
    state.isPanning = false;
    canvas.style.cursor = 'crosshair';
    return;
  }
  state.mouseDown = false;
  state.lastPaintedKey = null;
  state.draggingLabel = null;
});

canvas.addEventListener('mouseleave', () => {
  state.hoverHex = null;
  state.mouseDown = false;
  state.lastPaintedKey = null;
  state.draggingLabel = null;
  render();
});

canvas.addEventListener('dblclick', (e) => {
  if (state.currentMode !== 'label') return;
  const { x: mx, y: my } = getWorldFromEvent(e);
  const hit = getLabelAt(mx, my);
  if (!hit) return;
  const newText = prompt('Modifier l\'étiquette :', hit.text);
  if (newText !== null) {
    const trimmed = newText.trim();
    if (trimmed) {
      saveState();
      hit.text = trimmed;
      render();
    }
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY > 0 ? -2 : 2;
  const newSize = Math.max(16, Math.min(60, state.hexSize + delta));
  if (newSize !== state.hexSize) {
    const rect = wrap.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const scale = newSize / state.hexSize;
    state.panX = mx - (mx - state.panX) * scale;
    state.panY = my - (my - state.panY) * scale;
    state.hexSize = newSize;
    document.getElementById('hex-size-slider').value = state.hexSize;
    document.getElementById('hex-size-val').textContent = state.hexSize;
    render();
  }
}, { passive: false });

// ─── Keyboard shortcuts ───

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'z') { e.preventDefault(); if (undo()) render(); }
  if (e.ctrlKey && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) { e.preventDefault(); if (redo()) render(); }
  if (e.ctrlKey && e.key === 's') { e.preventDefault(); saveMap(); }
  if (e.key === 'Escape' && state.pathInProgress) { finishPath(); render(); }
});

// ─── Save / Load ───

function saveMap() {
  const { gridCols, gridRows, hexSize, hexData, routes, rivers, labels } = state;
  const blob = new Blob([JSON.stringify({ version: 1, gridCols, gridRows, hexSize, hexData, routes, rivers, labels }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = (document.getElementById('filename-input').value.trim() || 'ma-carte') + '.carte.json';
  a.click();
  URL.revokeObjectURL(url);
}

function loadMap() {
  document.getElementById('file-input').click();
}

document.getElementById('file-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      saveState();
      state.gridCols = data.gridCols || 30;
      state.gridRows = data.gridRows || 24;
      state.hexSize  = data.hexSize  || 32;
      state.hexData  = data.hexData  || {};
      state.routes   = data.routes   || [];
      state.rivers   = data.rivers   || [];
      state.labels   = data.labels   || [];
      document.getElementById('grid-cols').value = state.gridCols;
      document.getElementById('grid-rows').value = state.gridRows;
      document.getElementById('hex-size-slider').value = state.hexSize;
      document.getElementById('hex-size-val').textContent = state.hexSize;
      let loadedName = file.name;
      if (loadedName.endsWith('.carte.json')) loadedName = loadedName.slice(0, -11);
      else if (loadedName.endsWith('.carto.json')) loadedName = loadedName.slice(0, -11);
      else if (loadedName.endsWith('.json')) loadedName = loadedName.slice(0, -5);
      document.getElementById('filename-input').value = loadedName;
      state.panX = 0;
      state.panY = 0;
      render();
    } catch (err) {
      alert('Erreur de chargement: ' + err.message);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// ─── Export PNG ───

function exportPNG() {
  const { hexSize, gridCols, gridRows, hexData, routes, rivers } = state;
  const padding = 10;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let col = 0; col < gridCols; col++) {
    for (let row = 0; row < gridRows; row++) {
      const { x, y } = hexToPixel(col, row, hexSize);
      minX = Math.min(minX, x - hexSize);
      minY = Math.min(minY, y - hexSize);
      maxX = Math.max(maxX, x + hexSize);
      maxY = Math.max(maxY, y + hexSize);
    }
  }

  const w = maxX - minX + padding * 2;
  const h = maxY - minY + padding * 2;
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width  = w * 2;
  exportCanvas.height = h * 2;
  const ectx = exportCanvas.getContext('2d');
  ectx.scale(2, 2);
  ectx.fillStyle = '#f4e8c1';
  ectx.fillRect(0, 0, w, h);

  for (let col = 0; col < gridCols; col++) {
    for (let row = 0; row < gridRows; row++) {
      const { x, y } = hexToPixel(col, row, hexSize);
      const px = x + offsetX;
      const py = y + offsetY;
      const data = hexData[hexKey(col, row)];

      drawHex(ectx, px, py, hexSize);
      ectx.fillStyle = data?.color || '#f4e8c1';
      ectx.fill();
      drawHex(ectx, px, py, hexSize);
      ectx.strokeStyle = 'rgba(90,70,50,0.25)';
      ectx.lineWidth = 1;
      ectx.stroke();

      if (data?.icon && state.iconImages[data.icon]) {
        const iconSz = hexSize * 1.1;
        ectx.drawImage(state.iconImages[data.icon], px - iconSz/2, py - iconSz/2, iconSz, iconSz);
      }
    }
  }

  // Reuse drawPaths/drawLabels with an offset pixel function — no duplication
  const toPixelExport = p => { const { x, y } = hexToPixel(p.col, p.row, hexSize); return { x: x + offsetX, y: y + offsetY }; };
  drawPaths(ectx, routes, '#6d4c2a', 3, [8, 6], true, toPixelExport);
  drawPaths(ectx, rivers, '#2196f3', 3, [],     true, toPixelExport);
  drawLabels(ectx, state.labels, hexSize, offsetX, offsetY);

  const link = document.createElement('a');
  link.download = (document.getElementById('filename-input').value.trim() || 'ma-carte') + '.png';
  link.href = exportCanvas.toDataURL('image/png');
  link.click();
}

// ─── Toolbar buttons ───

document.getElementById('btn-undo').addEventListener('click', () => { if (undo()) render(); });
document.getElementById('btn-redo').addEventListener('click', () => { if (redo()) render(); });
document.getElementById('btn-save').addEventListener('click', saveMap);
document.getElementById('btn-load').addEventListener('click', loadMap);
document.getElementById('btn-export').addEventListener('click', exportPNG);

// ─── Init ───

buildColorPalette();
buildIconPalette();
initModeButtons(finishPath);
initControls();
loadIcons();
updateUndoRedoButtons();
render();
window.addEventListener('resize', render);
