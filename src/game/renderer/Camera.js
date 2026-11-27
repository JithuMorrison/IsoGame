/**
 * Isometric camera — pan, zoom, screen↔tile coordinate conversion.
 * @module renderer/Camera
 */
import { TILE_W, TILE_H, MAP_W, MAP_H, MIN_ZOOM, MAX_ZOOM } from '../constants.js';

export class Camera {
  constructor() {
    /** Camera offset in world pixels (top-left of canvas = this world pixel) */
    this.x = 0;
    this.y = 0;
    /** Current render zoom */
    this.zoom = 1;
    /** @type {{ tx: number, ty: number } | null} */
    this.hoveredTile = null;
  }

  // ── Coordinate conversion ─────────────────────────────────────────────

  /**
   * World tile (tx,ty) → screen pixel (sx, sy) top-left of that tile.
   * Isometric 2:1 formula.
   * @param {number} tx
   * @param {number} ty
   * @returns {{ sx: number, sy: number }}
   */
  tileToScreen(tx, ty) {
    const sx = ((tx - ty) * (TILE_W / 2) - this.x) * this.zoom;
    const sy = ((tx + ty) * (TILE_H / 2) - this.y) * this.zoom;
    return { sx, sy };
  }

  /**
   * Screen pixel (sx, sy) → nearest tile coordinates.
   * @param {number} sx
   * @param {number} sy
   * @returns {{ tx: number, ty: number }}
   */
  screenToTile(sx, sy) {
    // un-zoom
    const wx = sx / this.zoom + this.x;
    const wy = sy / this.zoom + this.y;
    // inverse isometric
    const tx = Math.floor((wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2);
    const ty = Math.floor((wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2);
    return { tx, ty };
  }

  // ── Controls ──────────────────────────────────────────────────────────

  /**
   * Pan by screen-space delta (divided by zoom for consistent feel).
   * Positive dx → move camera right (world shifts left).
   * @param {number} dx
   * @param {number} dy
   */
  pan(dx, dy) {
    this.x += dx / this.zoom;
    this.y += dy / this.zoom;
  }

  /**
   * Zoom toward a screen-space point.
   * @param {number} factor  e.g. 1.1 to zoom in, 0.9 to zoom out
   * @param {number} screenX
   * @param {number} screenY
   */
  zoomTo(factor, screenX, screenY) {
    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
    if (newZoom === this.zoom) return;

    // keep the world point under the cursor fixed
    const wx = screenX / this.zoom + this.x;
    const wy = screenY / this.zoom + this.y;
    this.zoom = newZoom;
    this.x = wx - screenX / this.zoom;
    this.y = wy - screenY / this.zoom;
  }

  /**
   * Centre camera on a world tile.
   * @param {number} tx
   * @param {number} ty
   * @param {number} canvasW
   * @param {number} canvasH
   */
  centerOn(tx, ty, canvasW, canvasH) {
    const isoX = (tx - ty) * (TILE_W / 2);
    const isoY = (tx + ty) * (TILE_H / 2);
    this.x = isoX - (canvasW / 2) / this.zoom;
    this.y = isoY - (canvasH / 2) / this.zoom;
  }

  /**
   * Clamp camera to roughly the world bounds.
   * @param {number} canvasW
   * @param {number} canvasH
   */
  clamp(canvasW, canvasH) {
    // The isometric map spans from tile (0,0) at the top to (MAP_W-1, MAP_H-1) at the bottom.
    // Top-most screen point is tile (0,0): isoX=0, isoY=0
    // Right-most: tile (MAP_W-1, 0): isoX = (MAP_W-1)*(TILE_W/2)
    // Left-most:  tile (0, MAP_H-1): isoX = -(MAP_H-1)*(TILE_W/2)
    // Bottom-most: tile (MAP_W-1, MAP_H-1): isoY = (MAP_W+MAP_H-2)*(TILE_H/2)
    const margin = TILE_W * 6; // generous margin so world feels open
    const viewW = canvasW / this.zoom;
    const viewH = canvasH / this.zoom;

    // X world range: leftmost iso X to rightmost iso X
    const isoLeft  = -(MAP_H - 1) * (TILE_W / 2);
    const isoRight =  (MAP_W - 1) * (TILE_W / 2);
    const isoTop   = 0;
    const isoBot   = (MAP_W + MAP_H - 2) * (TILE_H / 2);

    this.x = Math.max(isoLeft  - margin, Math.min(isoRight - viewW  + margin, this.x));
    this.y = Math.max(isoTop   - margin, Math.min(isoBot   - viewH  + margin, this.y));
  }

  /**
   * Update hovered tile from mouse position.
   * @param {number} mouseX
   * @param {number} mouseY
   */
  getHoveredTile(mouseX, mouseY) {
    const { tx, ty } = this.screenToTile(mouseX, mouseY);
    if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
      this.hoveredTile = { tx, ty };
    } else {
      this.hoveredTile = null;
    }
    return this.hoveredTile;
  }

  /**
   * Visible tile range from camera — returns min/max tx/ty that could be on screen.
   * @param {number} canvasW
   * @param {number} canvasH
   * @returns {{ minTx: number, maxTx: number, minTy: number, maxTy: number }}
   */
  getVisibleRange(canvasW, canvasH) {
    // Sample the four screen corners + center for safety
    const corners = [
      this.screenToTile(0, 0),
      this.screenToTile(canvasW, 0),
      this.screenToTile(0, canvasH),
      this.screenToTile(canvasW, canvasH),
    ];
    let minTx = Infinity, maxTx = -Infinity, minTy = Infinity, maxTy = -Infinity;
    for (const { tx, ty } of corners) {
      minTx = Math.min(minTx, tx); maxTx = Math.max(maxTx, tx);
      minTy = Math.min(minTy, ty); maxTy = Math.max(maxTy, ty);
    }
    const pad = 3;
    return {
      minTx: Math.max(0,         minTx - pad),
      maxTx: Math.min(MAP_W - 1, maxTx + pad),
      minTy: Math.max(0,         minTy - pad),
      maxTy: Math.min(MAP_H - 1, maxTy + pad),
    };
  }
}
