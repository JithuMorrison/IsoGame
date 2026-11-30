/**
 * TileDrawer — draws each tile type as an isometric pixel-art diamond.
 * Each tile has a top face + left side + right side.
 * @module renderer/TileDrawer
 */
import { TILE_W, TILE_H } from '../constants.js';

const HW = TILE_W / 2; // 32
const HH = TILE_H / 2; // 16

// Precomputed diamond points (relative to top-left of tile bounding box)
// top, right, bottom, left
const DIAMOND = [
  [HW, 0],
  [TILE_W, HH],
  [HW, TILE_H],
  [0, HH],
];

/** Darken a hex color by `factor` (0–1 darkens, >1 lightens) */
function shadeColor(hex, factor) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)},${clamp(g * factor)},${clamp(b * factor)})`;
}

/** Lerp between two hex colors */
function lerpColor(hex1, hex2, t) {
  const r1 = parseInt(hex1.slice(1,3),16), g1 = parseInt(hex1.slice(3,5),16), b1 = parseInt(hex1.slice(5,7),16);
  const r2 = parseInt(hex2.slice(1,3),16), g2 = parseInt(hex2.slice(3,5),16), b2 = parseInt(hex2.slice(5,7),16);
  const c = v => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${c(r1 + (r2-r1)*t)},${c(g1 + (g2-g1)*t)},${c(b1 + (b2-b1)*t)})`;
}

/**
 * Draw the top diamond face.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} sx  screen x of tile top-left bounding box
 * @param {number} sy  screen y of tile top-left bounding box
 * @param {string} fillColor
 * @param {number} zoom
 */
function drawTopFace(ctx, sx, sy, fillColor, zoom) {
  ctx.beginPath();
  ctx.moveTo(sx + HW * zoom,     sy);
  ctx.lineTo(sx + TILE_W * zoom, sy + HH * zoom);
  ctx.lineTo(sx + HW * zoom,     sy + TILE_H * zoom);
  ctx.lineTo(sx,                 sy + HH * zoom);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
}

/**
 * Draw left side face (south-west).
 */
function drawLeftFace(ctx, sx, sy, color, zoom, sideH = 6) {
  const sh = sideH * zoom;
  ctx.beginPath();
  ctx.moveTo(sx,                 sy + HH * zoom);
  ctx.lineTo(sx + HW * zoom,     sy + TILE_H * zoom);
  ctx.lineTo(sx + HW * zoom,     sy + TILE_H * zoom + sh);
  ctx.lineTo(sx,                 sy + HH * zoom + sh);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Draw right side face (south-east).
 */
function drawRightFace(ctx, sx, sy, color, zoom, sideH = 6) {
  const sh = sideH * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + HW * zoom,     sy + TILE_H * zoom);
  ctx.lineTo(sx + TILE_W * zoom, sy + HH * zoom);
  ctx.lineTo(sx + TILE_W * zoom, sy + HH * zoom + sh);
  ctx.lineTo(sx + HW * zoom,     sy + TILE_H * zoom + sh);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Draw the outline of the top diamond.
 */
function drawOutline(ctx, sx, sy, zoom, color = 'rgba(0,0,0,0.35)') {
  ctx.beginPath();
  ctx.moveTo(sx + HW * zoom,     sy);
  ctx.lineTo(sx + TILE_W * zoom, sy + HH * zoom);
  ctx.lineTo(sx + HW * zoom,     sy + TILE_H * zoom);
  ctx.lineTo(sx,                 sy + HH * zoom);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.5, zoom * 0.75);
  ctx.stroke();
}

// ── Tile-specific drawers ─────────────────────────────────────────────────

function drawGrass(ctx, sx, sy, zoom, light = false, frameTime = 0) {
  const base  = light ? '#6ed46e' : '#5cb85c';
  const dark  = light ? '#4aaa4a' : '#3d9e3d';
  const right = light ? '#58c658' : '#4ab44a';

  drawTopFace(ctx, sx, sy, base, zoom);
  drawLeftFace(ctx, sx, sy, dark, zoom, 5);
  drawRightFace(ctx, sx, sy, right, zoom, 5);

  // subtle grid lines on top face
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  // diagonal stripes
  ctx.moveTo(sx + HW * zoom, sy);
  ctx.lineTo(sx + TILE_W * zoom, sy + HH * zoom);
  ctx.moveTo(sx, sy + HH * zoom);
  ctx.lineTo(sx + HW * zoom, sy + TILE_H * zoom);
  ctx.stroke();

  drawOutline(ctx, sx, sy, zoom);
}

function drawDirt(ctx, sx, sy, zoom) {
  const top   = '#c49a68';
  const left  = '#7a5a38';
  const right = '#9a7248';
  drawTopFace(ctx, sx, sy, top, zoom);
  drawLeftFace(ctx, sx, sy, left, zoom, 5);
  drawRightFace(ctx, sx, sy, right, zoom, 5);
  drawOutline(ctx, sx, sy, zoom);
}

function drawSand(ctx, sx, sy, zoom) {
  const top   = '#e8d090';
  const left  = '#b89050';
  const right = '#d4a860';
  drawTopFace(ctx, sx, sy, top, zoom);
  drawLeftFace(ctx, sx, sy, left, zoom, 5);
  drawRightFace(ctx, sx, sy, right, zoom, 5);
  drawOutline(ctx, sx, sy, zoom);
}

function drawWater(ctx, sx, sy, zoom, frameTime = 0, shore = false) {
  const t     = (Math.sin(frameTime * 0.002) + 1) / 2; // 0–1 oscillation
  const deep  = shore ? '#4aaabb' : '#2a7aaa';
  const light = shore ? '#7adae8' : '#3aaae0';
  const top   = lerpColor(deep, light, t * 0.6);
  const left  = shadeColor(deep, 0.65);
  const right = shadeColor(deep, 0.80);

  drawTopFace(ctx, sx, sy, top, zoom);
  drawLeftFace(ctx, sx, sy, left, zoom, 5);
  drawRightFace(ctx, sx, sy, right, zoom, 5);

  // animated ripple stripes
  const rippleAlpha = 0.15 + 0.1 * Math.sin(frameTime * 0.003);
  ctx.strokeStyle = `rgba(255,255,255,${rippleAlpha})`;
  ctx.lineWidth = Math.max(0.5, zoom * 0.8);
  for (let i = 1; i <= 2; i++) {
    const ry = sy + (HH * zoom * i) / 3;
    // clip to diamond roughly
    const halfW = (HW * zoom * (1 - Math.abs(i / 3 - 0.5) * 0.6));
    ctx.beginPath();
    ctx.moveTo(sx + HW * zoom - halfW, ry);
    ctx.lineTo(sx + HW * zoom + halfW, ry);
    ctx.stroke();
  }

  drawOutline(ctx, sx, sy, zoom, 'rgba(0,0,0,0.25)');
}

function drawCliff(ctx, sx, sy, zoom) {
  const top   = '#9a8a7a';
  const left  = '#5a4a3a';
  const right = '#7a6a5a';
  drawTopFace(ctx, sx, sy, top, zoom);
  drawLeftFace(ctx, sx, sy, left, zoom, 8);
  drawRightFace(ctx, sx, sy, right, zoom, 8);
  drawOutline(ctx, sx, sy, zoom);
}

function drawPathBrick(ctx, sx, sy, zoom) {
  const top   = '#c49070';
  const left  = '#8a5030';
  const right = '#a86848';
  drawTopFace(ctx, sx, sy, top, zoom);
  drawLeftFace(ctx, sx, sy, left, zoom, 5);
  drawRightFace(ctx, sx, sy, right, zoom, 5);

  // brick pattern on top — 2×2 brick grid
  if (zoom >= 0.6) {
    ctx.save();
    // clip to diamond
    ctx.beginPath();
    ctx.moveTo(sx + HW * zoom, sy + 1);
    ctx.lineTo(sx + TILE_W * zoom - 1, sy + HH * zoom);
    ctx.lineTo(sx + HW * zoom, sy + TILE_H * zoom - 1);
    ctx.lineTo(sx + 1, sy + HH * zoom);
    ctx.closePath();
    ctx.clip();

    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(0.5, zoom * 0.8);
    // horizontal mortar lines
    for (let row = 1; row < 3; row++) {
      const my = sy + (TILE_H * zoom / 3) * row;
      ctx.beginPath();
      ctx.moveTo(sx, my);
      ctx.lineTo(sx + TILE_W * zoom, my);
      ctx.stroke();
    }
    // vertical mortar lines (offset per row)
    for (let row = 0; row < 3; row++) {
      const offset = row % 2 === 0 ? 0 : TILE_W * zoom / 4;
      const lineY1 = sy + (TILE_H * zoom / 3) * row;
      const lineY2 = sy + (TILE_H * zoom / 3) * (row + 1);
      for (let col = 0; col < 3; col++) {
        const mx = sx + offset + (TILE_W * zoom / 2) * col;
        ctx.beginPath();
        ctx.moveTo(mx, lineY1);
        ctx.lineTo(mx, lineY2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawOutline(ctx, sx, sy, zoom);
}

// ── Main export ───────────────────────────────────────────────────────────

/**
 * Draw a single tile at the given screen position.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} sx
 * @param {number} sy
 * @param {string} tileId
 * @param {number} zoom
 * @param {number} frameTime  ms, used for animations
 */
export function drawTile(ctx, sx, sy, tileId, zoom, frameTime = 0) {
  switch (tileId) {
    case 'bridge':
      drawWater(ctx, sx, sy, zoom, frameTime, false);
      ctx.save();
      ctx.translate(sx + HW * zoom, sy + HH * zoom);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#9a7045';
      ctx.strokeStyle = '#5c3a20';
      ctx.lineWidth = Math.max(0.7, zoom);
      ctx.fillRect(-18 * zoom, -7 * zoom, 36 * zoom, 14 * zoom);
      ctx.strokeRect(-18 * zoom, -7 * zoom, 36 * zoom, 14 * zoom);
      for (let plank = -12; plank <= 12; plank += 6) {
        ctx.beginPath();
        ctx.moveTo(plank * zoom, -7 * zoom);
        ctx.lineTo(plank * zoom, 7 * zoom);
        ctx.stroke();
      }
      ctx.restore();
      return;
    case 'grass':
      return drawGrass(ctx, sx, sy, zoom, false, frameTime);
    case 'grass_light':
      return drawGrass(ctx, sx, sy, zoom, true, frameTime);
    case 'dirt':
      return drawDirt(ctx, sx, sy, zoom);
    case 'sand':
      return drawSand(ctx, sx, sy, zoom);
    case 'water':
      return drawWater(ctx, sx, sy, zoom, frameTime, false);
    case 'water_shore':
      return drawWater(ctx, sx, sy, zoom, frameTime, true);
    case 'cliff':
      return drawCliff(ctx, sx, sy, zoom);
    case 'path_brick':
      return drawPathBrick(ctx, sx, sy, zoom);
    default:
      return drawGrass(ctx, sx, sy, zoom, false, frameTime);
  }
}

/**
 * Draw a hover-highlight diamond outline over a tile.
 */
export function drawHoverHighlight(ctx, sx, sy, zoom) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1, zoom * 1.5);
  ctx.shadowColor = 'rgba(255,255,255,0.5)';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.moveTo(sx + HW * zoom, sy);
  ctx.lineTo(sx + TILE_W * zoom, sy + HH * zoom);
  ctx.lineTo(sx + HW * zoom, sy + TILE_H * zoom);
  ctx.lineTo(sx, sy + HH * zoom);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}
