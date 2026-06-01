// ╔══════════════════════════════════════════════════════════╗
// ║                    CARTOGRAPHER                          ║
// ║              State — Shared Mutable State                ║
// ╚══════════════════════════════════════════════════════════╝

import { COLORS, ICONS } from './config.js';

export const state = {
  gridCols: 30,
  gridRows: 24,
  hexSize: 32,
  currentMode: 'color',
  currentColor: COLORS[0].hex,
  currentIcon: ICONS[0].id,
  hexData: {},
  routes: [],
  rivers: [],
  labels: [],
  pathInProgress: null,
  draggingLabel: null,
  undoStack: [],
  redoStack: [],
  panX: 0,
  panY: 0,
  isPanning: false,
  panStart: { x: 0, y: 0 },
  hoverHex: null,
  mouseDown: false,
  lastPaintedKey: null,
  iconImages: {},
  iconsLoaded: 0,
};

export function updateUndoRedoButtons() {
  document.getElementById('btn-undo').classList.toggle('disabled', state.undoStack.length === 0);
  document.getElementById('btn-redo').classList.toggle('disabled', state.redoStack.length === 0);
}

export function saveState() {
  state.undoStack.push(JSON.stringify({ hexData: state.hexData, routes: state.routes, rivers: state.rivers, labels: state.labels }));
  state.redoStack = [];
  if (state.undoStack.length > 200) state.undoStack.shift();
  updateUndoRedoButtons();
}

// Returns true if state was changed (caller should call render)
export function undo() {
  if (state.undoStack.length === 0) return false;
  state.redoStack.push(JSON.stringify({ hexData: state.hexData, routes: state.routes, rivers: state.rivers, labels: state.labels }));
  const s = JSON.parse(state.undoStack.pop());
  state.hexData = s.hexData;
  state.routes = s.routes;
  state.rivers = s.rivers;
  state.labels = s.labels || [];
  updateUndoRedoButtons();
  return true;
}

// Returns true if state was changed (caller should call render)
export function redo() {
  if (state.redoStack.length === 0) return false;
  state.undoStack.push(JSON.stringify({ hexData: state.hexData, routes: state.routes, rivers: state.rivers, labels: state.labels }));
  const s = JSON.parse(state.redoStack.pop());
  state.hexData = s.hexData;
  state.routes = s.routes;
  state.rivers = s.rivers;
  state.labels = s.labels || [];
  updateUndoRedoButtons();
  return true;
}

// Finish a path in progress and commit it to routes/rivers
export function finishPath() {
  if (!state.pathInProgress) return;
  if (state.pathInProgress.points.length >= 2) {
    saveState();
    if (state.pathInProgress.type === 'route') state.routes.push({ points: [...state.pathInProgress.points] });
    else state.rivers.push({ points: [...state.pathInProgress.points] });
  }
  state.pathInProgress = null;
}
