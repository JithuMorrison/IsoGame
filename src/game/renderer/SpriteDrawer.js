/**
 * SpriteDrawer — draws all world objects using Canvas 2D shapes.
 * Pure pixel-art style, no external images.
 * @module renderer/SpriteDrawer
 */
import { TILE_W, TILE_H } from '../constants.js';

const HW = TILE_W / 2; // 32
const HH = TILE_H / 2; // 16

export const ART_PALETTE = {
  grass: '#5cb85c',
  grassLight: '#78c868',
  dirt: '#c49a68',
  brick: '#c49070',
  wood: '#8b5e2a',
  woodLight: '#b9824b',
  stone: '#8a8a80',
  pine: ['#1f4d1f', '#2e6e2e', '#3d8c3d', '#65b85a'],
  roof: '#a84f32',
  roofLight: '#d0784f',
  roofDark: '#693723',
};

// ── Helpers ───────────────────────────────────────────────────────────────

/**
 * Center of a tile's top diamond face in screen space.
 * sx/sy = top-left bounding box of that tile cell.
 */
function tileCenter(sx, sy, zoom) {
  return { cx: sx + HW * zoom, cy: sy + HH * zoom };
}

// ── Tree drawers ──────────────────────────────────────────────────────────

function drawPineTree(ctx, sx, sy, zoom, size = 'medium', season = 'Spring') {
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
  const foliage = {
    Spring: ['#286236', '#398447', '#53a75b', '#80c77d'],
    Summer: ['#1f4d1f', '#2e6e2e', '#3d8c3d', '#5cb85c'],
    Autumn: ['#684522', '#93602c', '#ba7d32', '#d2a246'],
    Winter: ['#24443d', '#31594f', '#55766a', '#8ca99a'],
  }[season] ?? ['#1f4d1f', '#2e6e2e', '#3d8c3d', '#5cb85c'];
  const puffs = [
    { yOff: -4,  rx: 14, ry: 8,  fill: foliage[0], stroke: '#0d2a0d' },
    { yOff: -12, rx: 11, ry: 6,  fill: foliage[1], stroke: '#163816' },
    { yOff: -19, rx: 8,  ry: 5,  fill: foliage[2], stroke: '#1f4d1f' },
    { yOff: -25, rx: 5,  ry: 3,  fill: foliage[3], stroke: '#2e6e2e' },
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

function drawCampfire(ctx, sx, sy, zoom, frameTime = 0, isNight = false) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom;

  // Glow — radial gradient
  const flicker = Math.sin(frameTime * 0.005) * 0.15;
  const glowR = (20 + flicker * 10) * scale;
  if (isNight) {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    grad.addColorStop(0, `rgba(255,160,30,${0.35 + flicker * 0.1})`);
    grad.addColorStop(0.5, 'rgba(255,100,10,0.15)');
    grad.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, glowR, glowR * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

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

// ── Berry bush drawer ─────────────────────────────────────────────────────

function drawBerryBush(ctx, sx, sy, zoom) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom * 0.75;

  // Shadow
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2 * scale, 11 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main bush body — rounded green shrub
  ctx.fillStyle = '#2d6a2d';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 5 * scale, 11 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Highlight
  ctx.fillStyle = '#3d8c3d';
  ctx.beginPath();
  ctx.ellipse(cx - 3 * scale, cy - 7 * scale, 6 * scale, 4 * scale, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Outline
  ctx.strokeStyle = '#1a4a1a';
  ctx.lineWidth = Math.max(0.5, scale * 0.6);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 5 * scale, 11 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Berry dots (red/purple)
  const berryPositions = [
    { dx: -4, dy: -5 }, { dx: 2, dy: -7 }, { dx: 6, dy: -4 },
    { dx: -1, dy: -3 }, { dx: 4, dy: -6 }, { dx: -6, dy: -3 },
  ];
  for (const bp of berryPositions) {
    const bx = cx + bp.dx * scale;
    const by = cy + bp.dy * scale;
    // Berry
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1, 1.8 * scale), 0, Math.PI * 2);
    ctx.fill();
    // Highlight
    ctx.fillStyle = 'rgba(255,100,100,0.6)';
    ctx.beginPath();
    ctx.arc(bx - 0.5 * scale, by - 0.5 * scale, Math.max(0.5, 0.7 * scale), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Grass tuft ───────────────────────────────────────────────────────────

function drawGrassTuft(ctx, sx, sy, zoom, season = 'Spring') {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const scale = zoom * 0.8;
  const blades = [
    { dx: -4, dy: 0,  angle: -0.4, len: 7 },
    { dx:  0, dy: -1, angle:  0.0, len: 8 },
    { dx:  4, dy: 0,  angle:  0.4, len: 7 },
    { dx: -2, dy: 1,  angle: -0.2, len: 5 },
  ];
  ctx.strokeStyle = {
    Spring: '#4b9e3b',
    Summer: '#3a7a2a',
    Autumn: '#a16b2b',
    Winter: '#718c79',
  }[season] ?? '#3a7a2a';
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

// ── Villager palettes ──────────────────────────────────────────────────────

const SKIN_TONES   = ['#f5c5a3','#e8a87c','#c87941','#8b5e3c','#5c3317'];
const HAIR_COLORS  = ['#2c1810','#8b4513','#d4a017','#f5d5a0','#c0c0c0','#1a1a2e'];
const SHIRT_COLORS = ['#4a7c59','#7c4a4a','#4a5c7c','#7c7c4a','#9c6b3a','#6b3a9c','#9c3a3a','#3a9c9c'];
const PANT_COLORS  = ['#3a3a4a','#5c3a2a','#2a3a5c','#4a4a2a','#2a4a2a'];

// ── Villager drawer ───────────────────────────────────────────────────────

/**
 * Draw a chunky pixel-art isometric villager.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} sx  screen X (center of character's tile top)
 * @param {number} sy  screen Y (center of character's tile top)
 * @param {number} zoom
 * @param {object} data  villager appearance + state
 */
export function drawVillager(ctx, sx, sy, zoom, data = {}) {
  const {
    skinTone = 0, hairColor = 0, shirtColor = 0, pantColor = 0,
    facing = 'south', walkPhase = 0, selected = false,
    name = '', statusIcons = [], activityIcon = null,
  } = data;

  const skin  = SKIN_TONES  [Math.min(skinTone,  SKIN_TONES.length  - 1)];
  const hair  = HAIR_COLORS [Math.min(hairColor,  HAIR_COLORS.length - 1)];
  const shirt = SHIRT_COLORS[Math.min(shirtColor, SHIRT_COLORS.length- 1)];
  const pant  = PANT_COLORS [Math.min(pantColor,  PANT_COLORS.length - 1)];

  const s = zoom; // scale factor

  // Character center at tile top-center
  const cx = sx + HW * zoom;
  const cy = sy + HH * zoom;

  // ── Selection diamond ────────────────────────────────────────────────
  if (selected) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,220,50,0.9)';
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.beginPath();
    ctx.moveTo(cx,            cy - 2 * s);
    ctx.lineTo(cx + 14 * s,   cy + 5 * s);
    ctx.lineTo(cx,            cy + 12 * s);
    ctx.lineTo(cx - 14 * s,   cy + 5 * s);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Leg animation (sway based on walkPhase)
  const swing = Math.sin(walkPhase * Math.PI * 2) * 2.5 * s;

  // ── Legs ─────────────────────────────────────────────────────────────
  const legW = 4 * s, legH = 6 * s;
  ctx.fillStyle = pant;

  // Left leg
  ctx.fillRect(cx - 7 * s,       cy - 2 * s + swing,  legW, legH);
  // Right leg
  ctx.fillRect(cx + 3 * s,       cy - 2 * s - swing,  legW, legH);

  // ── Torso (shirt) ─────────────────────────────────────────────────────
  const torsoW = 12 * s, torsoH = 10 * s;
  const torsoX = cx - torsoW / 2;
  const torsoY = cy - 12 * s;
  ctx.fillStyle = shirt;
  _roundRect(ctx, torsoX, torsoY, torsoW, torsoH, 2 * s);
  ctx.fill();

  // ── Arms ──────────────────────────────────────────────────────────────
  const armSwing = Math.sin(walkPhase * Math.PI * 2 + Math.PI) * 2 * s;
  ctx.strokeStyle = shirt;
  ctx.lineWidth = Math.max(1, 2.5 * s);
  ctx.lineCap = 'round';

  // Left arm
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, torsoY + 2 * s);
  ctx.lineTo(cx - 9 * s, torsoY + 8 * s + armSwing);
  ctx.stroke();

  // Right arm
  ctx.beginPath();
  ctx.moveTo(cx + 6 * s, torsoY + 2 * s);
  ctx.lineTo(cx + 9 * s, torsoY + 8 * s - armSwing);
  ctx.stroke();

  // ── Head ──────────────────────────────────────────────────────────────
  const headR = 6 * s;
  const headX = cx;
  // Slight head offset by facing direction
  const facingOffX = facing === 'east' ? 1 * s : facing === 'west' ? -1 * s : 0;
  const headY = torsoY - headR - 1 * s;

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(headX + facingOffX, headY, headR, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (two tiny dots)
  ctx.fillStyle = '#1a1a1a';
  const eyeY = headY - 1 * s;
  if (facing !== 'north') {
    ctx.beginPath();
    ctx.arc(headX + facingOffX - 2 * s, eyeY, Math.max(0.8, 1 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(headX + facingOffX + 2 * s, eyeY, Math.max(0.8, 1 * s), 0, Math.PI * 2);
    ctx.fill();
    // Tiny mouth
    ctx.strokeStyle = '#3a1a1a';
    ctx.lineWidth = Math.max(0.5, 0.7 * s);
    ctx.beginPath();
    ctx.arc(headX + facingOffX, headY + 2 * s, 2 * s, 0, Math.PI);
    ctx.stroke();
  }

  // ── Hair (arc/blob on top of head) ────────────────────────────────────
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(headX + facingOffX, headY - 2 * s, headR * 0.85, Math.PI, Math.PI * 2);
  ctx.fill();

  // ── Status icons ─────────────────────────────────────────────────────
  if (zoom > 0.5 && statusIcons.length > 0) {
    ctx.font = `${Math.round(9 * s)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const iconY = headY - headR - 4 * s;
    const iconStr = statusIcons.slice(0, 3).join('');
    ctx.fillText(iconStr, cx, iconY);
  }

  // ── Name tag ──────────────────────────────────────────────────────────
  if (zoom > 0.6 && name) {
    const tagY = headY - headR - (statusIcons.length > 0 ? 16 * s : 4 * s);
    const fontSize = Math.round(9 * s);
    ctx.font = `${fontSize}px 'Courier New', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    const textW = ctx.measureText(name).width;
    const padX = 4 * s, padY = 2 * s;
    const pillX = cx - textW / 2 - padX;
    const pillY = tagY - fontSize - padY;
    const pillW = textW + padX * 2;
    const pillH = fontSize + padY * 2;

    // Pill background
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    _roundRect(ctx, pillX, pillY, pillW, pillH, 3 * s);
    ctx.fill();

    // Name text
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, cx, tagY);
  }

  // ── Activity icon (job badge above name tag) ─────────────────────────
  if (activityIcon && zoom > 0.5) {
    const nameOffset = (zoom > 0.6 && name) ? (statusIcons.length > 0 ? 16 * s : 4 * s) : 0;
    const nameSize = Math.round(9 * s);
    const nameY = headY - headR - nameOffset;
    const iconSize = Math.max(8, 11 * zoom);
    ctx.font = `${iconSize}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const iconY = (zoom > 0.6 && name)
      ? nameY - nameSize - 3 * zoom
      : headY - headR - (statusIcons.length > 0 ? 16 * s : 4 * s) - 3 * zoom;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(cx - iconSize * 0.7, iconY - iconSize, iconSize * 1.4, iconSize, 2);
    } else {
      ctx.rect(cx - iconSize * 0.7, iconY - iconSize, iconSize * 1.4, iconSize);
    }
    ctx.fill();
    ctx.fillText(activityIcon, cx, iconY);
  }
}

/** Helper: draw rounded rectangle path. */
function _roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y,     x + w, y + r,     r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x,     y + h, x,     y + h - r, r);
  ctx.lineTo(x,     y + r);
  ctx.arcTo(x,     y,     x + r, y,         r);
  ctx.closePath();
}

// ── Designation marker ─────────────────────────────────────────────────

/**
 * Draw a small designation badge above a resource node.
 * Tree = 🪓 (axe), Rock = ⛏ (pickaxe), other = ⚑.
 * Only shown when the node is designated for harvesting.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} sx  screen x of the tile cell (top-left of bounding box)
 * @param {number} sy  screen y of the tile cell
 * @param {number} zoom
 * @param {string} nodeType  'tree'|'rock'|...
 */
export function drawDesignationMarker(ctx, sx, sy, zoom, nodeType) {
  if (zoom < 0.4) return;
  const cx = sx + TILE_W / 2 * zoom;
  const cy = sy - 4 * zoom;
  const icon = nodeType === 'tree' ? '🪓' : nodeType === 'rock' ? '⛏' : '⚑';
  const size = Math.max(8, 14 * zoom);
  ctx.save();
  ctx.font = `${size}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  // small dark badge behind the icon
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(cx - size * 0.6, cy - size * 1.1, size * 1.2, size * 1.1, 3);
  } else {
    ctx.rect(cx - size * 0.6, cy - size * 1.1, size * 1.2, size * 1.1);
  }
  ctx.fill();
  ctx.fillText(icon, cx, cy);
  ctx.restore();
}

// ── Main export ───────────────────────────────────────────────────────────

function drawFarmPlot(ctx, sx, sy, zoom, stage = 0) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  ctx.fillStyle = stage > 0 ? '#80602f' : '#70502a';
  ctx.strokeStyle = '#4b351a';
  ctx.lineWidth = Math.max(1, zoom);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 7 * zoom);
  ctx.lineTo(cx + 15 * zoom, cy);
  ctx.lineTo(cx, cy + 7 * zoom);
  ctx.lineTo(cx - 15 * zoom, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6 * zoom);
  ctx.lineTo(cx + 14 * zoom, cy);
  ctx.lineTo(cx, cy + 6 * zoom);
  ctx.lineTo(cx - 14 * zoom, cy);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(58,38,18,0.55)';
  ctx.lineWidth = Math.max(0.5, zoom * 0.8);
  for (let row = -2; row <= 2; row++) {
    ctx.beginPath();
    ctx.moveTo(cx - 14 * zoom, cy + row * 2.2 * zoom);
    ctx.lineTo(cx + 14 * zoom, cy + row * 2.2 * zoom);
    ctx.stroke();
  }
  ctx.restore();
  if (stage > 0) {
    const cropColor = stage >= 4 ? '#e4c23a' : '#78ad3e';
    ctx.fillStyle = cropColor;
    ctx.strokeStyle = stage >= 4 ? '#9e8625' : '#4f7e2d';
    ctx.lineWidth = Math.max(0.5, zoom * 0.7);
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const px = cx + col * 5 * zoom;
        const py = cy + row * 2.2 * zoom - stage * 0.8 * zoom;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 1.5 * zoom, py - (4 + stage) * zoom);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 1.5 * zoom, py - (4 + stage) * zoom);
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - (5 + stage) * zoom);
        ctx.stroke();
      }
    }
  }
}

function drawGranary(ctx, sx, sy, zoom) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  ctx.fillStyle = '#b98a45';
  ctx.strokeStyle = '#5e3d20';
  ctx.lineWidth = Math.max(1, zoom);
  ctx.fillRect(cx - 14 * zoom, cy - 20 * zoom, 28 * zoom, 18 * zoom);
  ctx.strokeRect(cx - 14 * zoom, cy - 20 * zoom, 28 * zoom, 18 * zoom);
  ctx.fillStyle = '#d3ae67';
  ctx.beginPath();
  ctx.moveTo(cx - 18 * zoom, cy - 20 * zoom);
  ctx.lineTo(cx, cy - 31 * zoom);
  ctx.lineTo(cx + 18 * zoom, cy - 20 * zoom);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawWildlife(ctx, sx, sy, zoom, type) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const colors = {
    deer: '#9a6b43', rabbit: '#d6d0c0', boar: '#55483f',
    chicken: '#e7c56a', cow: '#6f6154', sheep: '#ddd6c2', goat: '#b7a178', wolf: '#686d76',
  };
  ctx.fillStyle = colors[type] ?? '#8a6b50';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 5 * zoom, 9 * zoom, 4 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b332b';
  ctx.stroke();
  ctx.fillRect(cx + 6 * zoom, cy - 10 * zoom, 4 * zoom, 7 * zoom);
}

function drawConstructionSite(ctx, sx, sy, zoom, stage = 0) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  ctx.fillStyle = 'rgba(190,145,70,0.35)';
  ctx.strokeStyle = '#d4a84e';
  ctx.lineWidth = Math.max(1, zoom);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 5 * zoom);
  ctx.lineTo(cx + 18 * zoom, cy + 2 * zoom);
  ctx.lineTo(cx, cy + 9 * zoom);
  ctx.lineTo(cx - 18 * zoom, cy + 2 * zoom);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (stage > 0) {
    ctx.fillStyle = '#9b6b38';
    ctx.fillRect(cx - 7 * zoom, cy - stage * 3 * zoom, 14 * zoom, stage * 3 * zoom);
  }
}

function drawHouse(ctx, sx, sy, zoom, isNight = false) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  ctx.fillStyle = '#9b683c';
  ctx.strokeStyle = '#4d3020';
  ctx.lineWidth = Math.max(1, zoom);
  ctx.fillRect(cx - 13 * zoom, cy - 19 * zoom, 26 * zoom, 18 * zoom);
  ctx.strokeRect(cx - 13 * zoom, cy - 19 * zoom, 26 * zoom, 18 * zoom);
  ctx.fillStyle = '#b9824b';
  ctx.beginPath();
  ctx.moveTo(cx - 17 * zoom, cy - 19 * zoom);
  ctx.lineTo(cx, cy - 31 * zoom);
  ctx.lineTo(cx + 17 * zoom, cy - 19 * zoom);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isNight ? '#ffd06a' : '#557083';
  ctx.fillRect(cx - 10 * zoom, cy - 15 * zoom, 4 * zoom, 4 * zoom);
  ctx.fillRect(cx + 6 * zoom, cy - 15 * zoom, 4 * zoom, 4 * zoom);
  ctx.fillStyle = '#412b1e';
  ctx.fillRect(cx - 3 * zoom, cy - 10 * zoom, 6 * zoom, 9 * zoom);
}

function drawWindmill(ctx, sx, sy, zoom, frameTime = 0) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const s = zoom;

  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(cx + 2 * s, cy + 3 * s, 17 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#8a6848';
  ctx.strokeStyle = '#3f2c20';
  ctx.lineWidth = Math.max(1, s);
  ctx.beginPath();
  ctx.moveTo(cx - 10 * s, cy - 4 * s);
  ctx.lineTo(cx - 7 * s, cy - 34 * s);
  ctx.lineTo(cx + 7 * s, cy - 34 * s);
  ctx.lineTo(cx + 10 * s, cy - 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ART_PALETTE.roof;
  ctx.beginPath();
  ctx.moveTo(cx - 13 * s, cy - 33 * s);
  ctx.lineTo(cx, cy - 43 * s);
  ctx.lineTo(cx + 13 * s, cy - 33 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#a8703f';
  ctx.fillRect(cx - 4 * s, cy - 13 * s, 8 * s, 9 * s);
  ctx.strokeRect(cx - 4 * s, cy - 13 * s, 8 * s, 9 * s);

  const hubX = cx + 6 * s;
  const hubY = cy - 34 * s;
  ctx.save();
  ctx.translate(hubX, hubY);
  ctx.rotate(frameTime * 0.00018);
  ctx.strokeStyle = '#5a3a24';
  ctx.fillStyle = '#d0c1a2';
  ctx.lineWidth = Math.max(1, s);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(3 * s, -3 * s);
    ctx.lineTo(11 * s, -8 * s);
    ctx.lineTo(12 * s, -2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#4a3324';
  ctx.beginPath();
  ctx.arc(hubX, hubY, 2.5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawDock(ctx, sx, sy, zoom) {
  const { cx, cy } = tileCenter(sx, sy, zoom);
  const s = zoom;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#9a7045';
  ctx.strokeStyle = '#4f351f';
  ctx.lineWidth = Math.max(0.8, s);
  ctx.fillRect(-18 * s, -7 * s, 36 * s, 14 * s);
  ctx.strokeRect(-18 * s, -7 * s, 36 * s, 14 * s);
  ctx.beginPath();
  ctx.strokeStyle = '#654326';
  for (let x = -12; x <= 12; x += 6) {
    ctx.moveTo(x * s, -7 * s);
    ctx.lineTo(x * s, 7 * s);
  }
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#6a4828';
  for (const px of [-15, 15]) {
    ctx.fillRect(cx + px * s - 1.5 * s, cy - 10 * s, 3 * s, 12 * s);
  }
}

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
      return drawPineTree(ctx, sx, sy, zoom, 'small', data.season);
    case 'pine_medium':
      return drawPineTree(ctx, sx, sy, zoom, 'medium', data.season);
    case 'pine_large':
      return drawPineTree(ctx, sx, sy, zoom, 'large', data.season);
    case 'rock_small':
      return drawRock(ctx, sx, sy, zoom, false);
    case 'rock_large':
      return drawRock(ctx, sx, sy, zoom, true);
    case 'campfire':
      return drawCampfire(ctx, sx, sy, zoom, frameTime, data.isNight);
    case 'storage_crate':
      return drawCrate(ctx, sx, sy, zoom);
    case 'grass_tuft':
      return drawGrassTuft(ctx, sx, sy, zoom, data.season);
    case 'berry_bush':
      return drawBerryBush(ctx, sx, sy, zoom);
    case 'fence':
      return drawFence(ctx, sx, sy, zoom);
    case 'animal_trap':
      return drawFence(ctx, sx, sy, zoom);
    case 'farm_plot':
      return drawFarmPlot(ctx, sx, sy, zoom, data.stage ?? 0);
    case 'granary':
      return drawGranary(ctx, sx, sy, zoom);
    case 'wild_deer':
      return drawWildlife(ctx, sx, sy, zoom, 'deer');
    case 'wild_rabbit':
      return drawWildlife(ctx, sx, sy, zoom, 'rabbit');
    case 'wild_boar':
      return drawWildlife(ctx, sx, sy, zoom, 'boar');
    case 'wild_chicken':
      return drawWildlife(ctx, sx, sy, zoom, 'chicken');
    case 'wild_cow':
      return drawWildlife(ctx, sx, sy, zoom, 'cow');
    case 'wild_sheep':
      return drawWildlife(ctx, sx, sy, zoom, 'sheep');
    case 'wild_goat':
      return drawWildlife(ctx, sx, sy, zoom, 'goat');
    case 'wild_wolf':
      return drawWildlife(ctx, sx, sy, zoom, 'wolf');
    case 'construction_site':
      return drawConstructionSite(ctx, sx, sy, zoom, data.stage ?? 0);
    case 'house':
    case 'builder_hut':
    case 'stockpile':
    case 'woodyard':
    case 'improved_granary':
    case 'stone_granary':
    case 'advanced_granary':
    case 'sawmill':
    case 'carpenter_workshop':
    case 'brickworks':
    case 'brick_drying_rack':
    case 'stonecutter':
    case 'charcoal_kiln':
    case 'smeltery':
    case 'blacksmith_forge':
    case 'bakery':
    case 'kitchen':
    case 'chicken_coop':
    case 'animal_pen':
    case 'barracks':
    case 'training_ground':
    case 'guard_post':
    case 'watchtower':
    case 'clinic':
      return drawHouse(ctx, sx, sy, zoom, data.isNight);
    case 'windmill':
      return drawWindmill(ctx, sx, sy, zoom, frameTime);
    case 'dock':
      return drawDock(ctx, sx, sy, zoom);
    case 'villager':
      return drawVillager(ctx, sx, sy, zoom, data);
    // unknown — draw nothing
    default:
      break;
  }
}
