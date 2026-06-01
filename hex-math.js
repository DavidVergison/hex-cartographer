// ╔══════════════════════════════════════════════════════════╗
// ║                    CARTOGRAPHER                          ║
// ║              Hex Math — Pure Functions                   ║
// ╚══════════════════════════════════════════════════════════╝

export function hexKey(col, row) { return col + ',' + row; }

export function hexWidth(hexSize) { return hexSize * 2; }

export function hexHeight(hexSize) { return Math.sqrt(3) * hexSize; }

export function hexToPixel(col, row, hexSize) {
  const w = hexWidth(hexSize);
  const h = hexHeight(hexSize);
  const x = col * (w * 3/4);
  const y = row * h + (col % 2 === 1 ? h / 2 : 0);
  return { x: x + hexSize + 20, y: y + hexSize + 20 };
}

export function pixelToHex(px, py, hexSize, gridCols, gridRows) {
  // Approximate then refine
  px -= hexSize + 20;
  py -= hexSize + 20;
  const w = hexWidth(hexSize);
  const h = hexHeight(hexSize);

  // Estimate column
  const col = Math.round(px / (w * 3/4));
  // Estimate row based on col offset
  const rowOffset = (col % 2 === 1) ? h / 2 : 0;
  const row = Math.round((py - rowOffset) / h);

  // Check neighbors for closest
  let bestDist = Infinity, bestCol = col, bestRow = row;
  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      const c = col + dc, r = row + dr;
      if (c < 0 || c >= gridCols || r < 0 || r >= gridRows) continue;
      const p = hexToPixel(c, r, hexSize);
      const dist = (p.x - px - hexSize - 20) ** 2 + (p.y - py - hexSize - 20) ** 2;
      if (dist < bestDist) { bestDist = dist; bestCol = c; bestRow = r; }
    }
  }
  if (bestCol < 0 || bestCol >= gridCols || bestRow < 0 || bestRow >= gridRows) return null;
  return { col: bestCol, row: bestRow };
}
