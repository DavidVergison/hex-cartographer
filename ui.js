// ╔══════════════════════════════════════════════════════════╗
// ║                    CARTOGRAPHER                          ║
// ║              UI — Palettes & Controls                    ║
// ╚══════════════════════════════════════════════════════════╝

import { COLORS, ICONS } from './config.js';
import { state, saveState } from './state.js';
import { render } from './renderer.js';

// Mode → panel id mapping (data-driven, no hardcoded conditionals)
const MODE_PANELS = {
  color:  'panel-colors',
  icon:   'panel-icons',
  route:  'panel-route-hint',
  river:  'panel-river-hint',
  label:  'panel-label-hint',
};

// ─── Generic palette builder ───
// createElement(item) → DOM element
// onSelect(item)      → update state
// isActive(item)      → boolean

function buildPalette(gridId, items, createElement, onSelect, isActive) {
  const grid = document.getElementById(gridId);
  grid.innerHTML = '';
  const elements = items.map(item => {
    const el = createElement(item);
    el.classList.toggle('active', isActive(item));
    el.addEventListener('click', () => {
      onSelect(item);
      elements.forEach(e => e.classList.remove('active'));
      el.classList.add('active');
    });
    grid.appendChild(el);
    return el;
  });
}

// ─── Palettes ───

export function buildColorPalette() {
  buildPalette(
    'color-grid',
    COLORS,
    (c) => {
      const el = document.createElement('div');
      el.className = 'color-swatch';
      el.style.background = c.hex;
      el.title = c.name;
      el.innerHTML = `<span class="swatch-label">${c.name}</span>`;
      return el;
    },
    (c) => { state.currentColor = c.hex; },
    (c) => c.hex === state.currentColor
  );
}

export function buildIconPalette() {
  const iconsWithErase = [...ICONS, { id: '__erase__', name: 'Effacer icone', file: null }];
  buildPalette(
    'icon-grid',
    iconsWithErase,
    (icon) => {
      const el = document.createElement('button');
      el.className = 'icon-btn' + (icon.id === '__erase__' ? ' erase-icon-btn' : '');
      el.title = icon.name;
      if (icon.id === '__erase__') {
        el.textContent = icon.name;
      } else {
        el.innerHTML = `<img src="${icon.file}" alt="${icon.name}">`;
      }
      return el;
    },
    (icon) => { state.currentIcon = icon.id; },
    (icon) => icon.id === state.currentIcon
  );
}

// ─── Mode buttons ───
// finishPath: callback to commit any path in progress before switching mode

export function initModeButtons(finishPath) {
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      finishPath();
      state.currentMode = btn.dataset.mode;
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      Object.entries(MODE_PANELS).forEach(([mode, panelId]) => {
        document.getElementById(panelId).style.display = mode === state.currentMode ? '' : 'none';
      });
      render();
    });
  });
}

// ─── Sidebar controls ───

export function initControls() {
  document.getElementById('custom-color-input').addEventListener('input', (e) => {
    state.currentColor = e.target.value;
    document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
  });

  document.getElementById('hex-size-slider').addEventListener('input', (e) => {
    state.hexSize = parseInt(e.target.value);
    document.getElementById('hex-size-val').textContent = state.hexSize;
    render();
  });

  document.getElementById('btn-resize').addEventListener('click', () => {
    const newCols = parseInt(document.getElementById('grid-cols').value) || 30;
    const newRows = parseInt(document.getElementById('grid-rows').value) || 24;
    if (newCols !== state.gridCols || newRows !== state.gridRows) {
      saveState();
      state.gridCols = Math.max(5, Math.min(200, newCols));
      state.gridRows = Math.max(5, Math.min(200, newRows));
      document.getElementById('grid-cols').value = state.gridCols;
      document.getElementById('grid-rows').value = state.gridRows;
      render();
    }
  });
}
