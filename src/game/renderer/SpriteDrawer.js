/**
 * SpriteDrawer — draws all world objects using Canvas 2D shapes.
 * Pure pixel-art style, no external images.
 * @module renderer/SpriteDrawer
 */
import { TILE_W, TILE_H } from '../constants.js';

const HW = TILE_W / 2; // 32
const HH = TILE_H / 2; // 16

// ── Helpers ───────────────────────────────────────────────────────────────

/**
 * Center of a tile's top diamond face in screen space.
 * sx/sy = top-left bounding box of that tile cell.
 */
function tileCenter(sx, sy, zoom) {
  return { cx: sx + HW * zoom, cy: sy + HH * zoom };
}

// ── Tree drawers ──────────────────────────────────────────────────────────

function drawPineTree(ctx, sx, sy, zoom, size = 'medium') {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom * (size === 'small' ? 0.65 : size === 'large' ? 1.15 : 0.9);

  // Shadow ellipse on ground
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2 * zoom, 10 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Trunk
  const trunkW = 4 * scale;
  const trunkH = 8 * scale;
  const trunkX = cx - trunkW / 2;
  const trunkY = cy - trunkH + 2 * zoom;
  ctx.fillStyle = '#6b3f1e';
  ctx.fillRect(trunkX, trunkY, trunkW, trunkH);
  // trunk outline
  ctx.strokeStyle = '#3a1f0a';
  ctx.lineWidth = Math.max(0.5, scale * 0.5);
  ctx.strokeRect(trunkX, trunkY, trunkW, trunkH);

  // Puff layers (bottom → top, slightly narrower each time)
  const puffs = [
    { yOff: -4,  rx: 14, ry: 8,  fill: '#1f4d1f', stroke: '#0d2a0d' },
    { yOff: -12, rx: 11, ry: 6,  fill: '#2e6e2e', stroke: '#163816' },
    { yOff: -19, rx: 8,  ry: 5,  fill: '#3d8c3d', stroke: '#1f4d1f' },
    { yOff: -25, rx: 5,  ry: 3,  fill: '#5cb85c', stroke: '#2e6e2e' },
  ];

  for (const puff of puffs) {
    const px = cx;
    const py = cy + puff.yOff * scale;
    const ex = puff.rx * scale;
    const ey = puff.ry * scale;

    // fill
    ctx.fillStyle = puff.fill;
    ctx.beginPath();
    ctx.ellipse(px, py, ex, ey, 0, 0, Math.PI * 2);
    ctx.fill();

    // outline
    ctx.strokeStyle = puff.stroke;
    ctx.lineWidth = Math.max(0.5, scale * 0.6);
    ctx.beginPath();
    ctx.ellipse(px, py, ex, ey, 0, 0, Math.PI * 2);
    ctx.stroke();

    // highlight dot
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.ellipse(px - ex * 0.2, py - ey * 0.3, ex * 0.3, ey * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Rock drawers ──────────────────────────────────────────────────────────

function drawRock(ctx, sx, sy, zoom, large = false) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom * (large ? 0.9 : 0.6);

  // Shadow
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(cx + 2 * scale, cy + 2 * scale, 12 * scale, 5 * scale, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main body — slightly flattened ellipse for isometric look
  ctx.fillStyle = '#8a8a8a';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3 * scale, 10 * scale, 7 * scale, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Highlight
  ctx.fillStyle = '#b4b4b4';
  ctx.beginPath();
  ctx.ellipse(cx - 3 * scale, cy - 5 * scale, 5 * scale, 3 * scale, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Shadow side
  ctx.fillStyle = '#555';
  ctx.beginPath();
  ctx.ellipse(cx + 4 * scale, cy - 1 * scale, 4 * scale, 3 * scale, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Outline
  ctx.strokeStyle = '#333';
  ctx.lineWidth = Math.max(0.5, scale * 0.6);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3 * scale, 10 * scale, 7 * scale, -0.2, 0, Math.PI * 2);
  ctx.stroke();
}

// ── Campfire drawer ──────────────────────────────────────────────────────

function drawCampfire(ctx, sx, sy, zoom, frameTime = 0) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom;

  // Glow — radial gradient
  const flicker = Math.sin(frameTime * 0.005) * 0.15;
  const glowR = (20 + flicker * 10) * scale;
  try {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    grad.addColorStop(0,   `rgba(255,160,30,${0.35 + flicker * 0.1})`);
    grad.addColorStop(0.5, `rgba(255,100,10,0.15)`);
    grad.addColorStop(1,   'rgba(255,80,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, glowR, glowR * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } catch {}

  // Log cross (two brown rectangles)
  const logH = 3 * scale, logW = 14 * scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#5c3410';
  ctx.strokeStyle = '#2a1808';
  ctx.lineWidth = Math.max(0.5, scale * 0.5);
  // log 1 — rotated ~30deg
  ctx.save();
  ctx.rotate(0.5);
  ctx.fillRect(-logW / 2, -logH / 2, logW, logH);
  ctx.strokeRect(-logW / 2, -logH / 2, logW, logH);
  ctx.restore();
  // log 2
  ctx.save();
  ctx.rotate(-0.5);
  ctx.fillRect(-logW / 2, -logH / 2, logW, logH);
  ctx.strokeRect(-logW / 2, -logH / 2, logW, logH);
  ctx.restore();
  ctx.restore();

  // Flame cluster — animated triangles
  const flameBase = cy - 2 * scale;
  const flickH = (12 + Math.sin(frameTime * 0.007) * 3) * scale;
  const flickH2 = (8  + Math.sin(frameTime * 0.009 + 1) * 2) * scale;

  // Outer flame (orange)
  ctx.fillStyle = `rgba(255,120,10,0.9)`;
  ctx.beginPath();
  ctx.moveTo(cx - 5 * scale, flameBase);
  ctx.lineTo(cx, flameBase - flickH);
  ctx.lineTo(cx + 5 * scale, flameBase);
  ctx.closePath();
  ctx.fill();

  // Middle flame (yellow)
  ctx.fillStyle = `rgba(255,210,30,0.95)`;
  ctx.beginPath();
  ctx.moveTo(cx - 3 * scale, flameBase);
  ctx.lineTo(cx + Math.sin(frameTime * 0.006) * 2 * scale, flameBase - flickH2);
  ctx.lineTo(cx + 3 * scale, flameBase);
  ctx.closePath();
  ctx.fill();

  // Core (white-yellow)
  ctx.fillStyle = `rgba(255,250,200,0.8)`;
  ctx.beginPath();
  ctx.ellipse(cx, flameBase - 3 * scale, 2 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ── Crate drawer ─────────────────────────────────────────────────────────

function drawCrate(ctx, sx, sy, zoom) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom;
  const w = 18 * scale, h = 14 * scale, depth = 7 * scale;

  // Top face
  ctx.fillStyle = '#e8d8a0';
  ctx.beginPath();
  ctx.moveTo(cx,       cy - h);
  ctx.lineTo(cx + w/2, cy - h/2);
  ctx.lineTo(cx,       cy);
  ctx.lineTo(cx - w/2, cy - h/2);
  ctx.closePath();
  ctx.fill();

  // Left face
  ctx.fillStyle = '#c0a060';
  ctx.beginPath();
  ctx.moveTo(cx - w/2, cy - h/2);
  ctx.lineTo(cx,       cy);
  ctx.lineTo(cx,       cy + depth);
  ctx.lineTo(cx - w/2, cy - h/2 + depth);
  ctx.closePath();
  ctx.fill();

  // Right face
  ctx.fillStyle = '#a07840';
  ctx.beginPath();
  ctx.moveTo(cx,       cy);
  ctx.lineTo(cx + w/2, cy - h/2);
  ctx.lineTo(cx + w/2, cy - h/2 + depth);
  ctx.lineTo(cx,       cy + depth);
  ctx.closePath();
  ctx.fill();

  // Outlines
  ctx.strokeStyle = '#5a3010';
  ctx.lineWidth = Math.max(0.5, scale * 0.7);

  // Cross on top face
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);    ctx.lineTo(cx, cy);
  ctx.moveTo(cx - w/2, cy - h/2); ctx.lineTo(cx + w/2, cy - h/2);
  ctx.stroke();

  // Box outline
  ctx.beginPath();
  ctx.moveTo(cx,       cy - h);
  ctx.lineTo(cx + w/2, cy - h/2);
  ctx.lineTo(cx,       cy);
  ctx.lineTo(cx - w/2, cy - h/2);
  ctx.closePath();
  ctx.moveTo(cx - w/2, cy - h/2); ctx.lineTo(cx - w/2, cy - h/2 + depth);
  ctx.moveTo(cx,       cy);       ctx.lineTo(cx,       cy + depth);
  ctx.moveTo(cx + w/2, cy - h/2); ctx.lineTo(cx + w/2, cy - h/2 + depth);
  ctx.moveTo(cx - w/2, cy - h/2 + depth);
  ctx.lineTo(cx, cy + depth);
  ctx.lineTo(cx + w/2, cy - h/2 + depth);
  ctx.stroke();
}

// ── Grass tuft ───────────────────────────────────────────────────────────

function drawGrassTuft(ctx, sx, sy, zoom) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom * 0.8;
  const blades = [
    { dx: -4, dy: 0,  angle: -0.4, len: 7 },
    { dx:  0, dy: -1, angle:  0.0, len: 8 },
    { dx:  4, dy: 0,  angle:  0.4, len: 7 },
    { dx: -2, dy: 1,  angle: -0.2, len: 5 },
  ];
  ctx.strokeStyle = '#3a7a2a';
  ctx.lineWidth = Math.max(0.8, scale * 0.9);
  for (const b of blades) {
    const bx = cx + b.dx * scale;
    const by = cy + b.dy * scale;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.sin(b.angle) * b.len * scale, by - b.len * scale);
    ctx.stroke();
  }
}

// ── Fence drawer ─────────────────────────────────────────────────────────

function drawFence(ctx, sx, sy, zoom) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom;

  // Two vertical posts
  for (const dx of [-8, 8]) {
    ctx.fillStyle = '#8b5e2a';
    ctx.fillRect(cx + dx * scale - 2 * scale, cy - 10 * scale, 4 * scale, 12 * scale);
    ctx.strokeStyle = '#4a2e0e';
    ctx.lineWidth = Math.max(0.5, scale * 0.5);
    ctx.strokeRect(cx + dx * scale - 2 * scale, cy - 10 * scale, 4 * scale, 12 * scale);
  }
  // Horizontal plank
  ctx.fillStyle = '#a07040';
  ctx.fillRect(cx - 10 * scale, cy - 7 * scale, 20 * scale, 3 * scale);
  ctx.strokeStyle = '#4a2e0e';
  ctx.lineWidth = Math.max(0.5, scale * 0.5);
  ctx.strokeRect(cx - 10 * scale, cy - 7 * scale, 20 * scale, 3 * scale);
}

// ── Main export ───────────────────────────────────────────────────────────

/**
 * Draw an object on the canvas.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} sx  screen x of the tile cell (top-left of bounding box)
 * @param {number} sy  screen y of the tile cell
 * @param {string} objType
 * @param {number} zoom
 * @param {number} frameTime  ms since game start
 * @param {object} [data]  object data bag
 */
export function drawSprite(ctx, sx, sy, objType, zoom, frameTime = 0, data = {}) {
  switch (objType) {
    case 'pine_small':
      return drawPineTree(ctx, sx, sy, zoom, 'small');
    case 'pine_medium':
      return drawPineTree(ctx, sx, sy, zoom, 'medium');
    case 'pine_large':
      return drawPineTree(ctx, sx, sy, zoom, 'large');
    case 'rock_small':
      return drawRock(ctx, sx, sy, zoom, false);
    case 'rock_large':
      return drawRock(ctx, sx, sy, zoom, true);
    case 'campfire':
      return drawCampfire(ctx, sx, sy, zoom, frameTime);
    case 'storage_crate':
      return drawCrate(ctx, sx, sy, zoom);
    case 'grass_tuft':
      return drawGrassTuft(ctx, sx, sy, zoom);
    case 'fence':
      return drawFence(ctx, sx, sy, zoom);
    // unknown — draw nothing
    default:
      break;
  }
}
