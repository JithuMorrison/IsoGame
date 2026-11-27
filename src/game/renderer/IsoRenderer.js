/**
 * IsoRenderer — main isometric canvas renderer.
 * Depth-sorted, camera-driven, painter's algorithm.
 * @module renderer/IsoRenderer
 */
import { TILE_W, TILE_H, MAP_W, MAP_H } from '../constants.js';
import { drawTile, drawHoverHighlight } from './TileDrawer.js';
import { drawSprite } from './SpriteDrawer.js';

/** Sky colors by time of day */
const SKY_COLORS = {
  dawn:  { top: '#8a6a9a', bottom: '#e8a870' },
  day:   { top: '#3a7ab5', bottom: '#7ab8e0' },
  dusk:  { top: '#6a4a7a', bottom: '#e08050' },
  night: { top: '#0a0a24', bottom: '#1a1a3e' },
};

export class IsoRenderer {
  constructor() {
    /** @type {HTMLCanvasElement} */
    this.canvas = null;
    /** @type {CanvasRenderingContext2D} */
    this.ctx    = null;
    /** @type {number} canvas backing-store width in px (device pixels) */
    this.width  = 0;
    /** @type {number} canvas backing-store height in px (device pixels) */
    this.height = 0;
    /** Device pixel ratio (for HiDPI support) */
    this.dpr    = Math.min(window.devicePixelRatio || 1, 2);
    /** @type {number} visible tile count (for debug) */
    this.visibleTileCount = 0;
  }

  /**
   * Attach to a canvas element and set up sizing.
   * @param {HTMLCanvasElement} canvas
   */
  attach(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d', { alpha: false });
  }

  /**
   * Resize the canvas backing store. Called from ResizeObserver.
   * @param {number} cssW
   * @param {number} cssH
   */
  resize(cssW, cssH) {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width  = Math.round(cssW * this.dpr);
    this.height = Math.round(cssH * this.dpr);
    this.canvas.width  = this.width;
    this.canvas.height = this.height;
    // Canvas is styled 100%×100% via CSS, so backing store maps directly
  }

  /**
   * Main render entry point. Called once per animation frame.
   *
   * @param {object} world  { worldMap: WorldMap, clock: Clock }
   * @param {import('./Camera.js').Camera} camera
   * @param {number} frameTime  ms timestamp (performance.now())
   */
  render(world, camera, frameTime) {
    const ctx = this.ctx;
    if (!ctx) return;

    const cssW = this.width / this.dpr;
    const cssH = this.height / this.dpr;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // ── 1. Sky background (gradient based on time of day) ──────────────
    const phase = world.clock.getPhase();
    const sky   = SKY_COLORS[phase] || SKY_COLORS.day;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    skyGrad.addColorStop(0, sky.top);
    skyGrad.addColorStop(1, sky.bottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // ── 2. Visible tile range ───────────────────────────────────────────
    const range = camera.getVisibleRange(cssW, cssH);
    this.visibleTileCount = (range.maxTx - range.minTx + 1) * (range.maxTy - range.minTy + 1);

    // ── 3. Render tiles + collect objects ──────────────────────────────
    const visibleObjects = [];

    // Painter's algorithm: iterate ty then tx (top-left to bottom-right)
    for (let ty = range.minTy; ty <= range.maxTy; ty++) {
      for (let tx = range.minTx; tx <= range.maxTx; tx++) {
        const tileId = world.worldMap.getTile(tx, ty);
        if (tileId === null) continue;

        const { sx, sy } = camera.tileToScreen(tx, ty);
        drawTile(ctx, sx, sy, tileId, camera.zoom, frameTime);

        // collect objects on this tile
        const objs = world.worldMap.getObjects(tx, ty);
        for (const obj of objs) {
          visibleObjects.push({ obj, tx, ty, sx, sy });
        }
      }
    }

    // ── 4. Sort objects by depth (tx + ty) and render ──────────────────
    // NOTE: since we already iterate in painter's order and push inline,
    // sorting is technically redundant, but objects with tall sprites
    // overlapping the tile above benefit from the explicit sort.
    visibleObjects.sort((a, b) => (a.tx + a.ty) - (b.tx + b.ty));
    for (const v of visibleObjects) {
      drawSprite(ctx, v.sx, v.sy, v.obj.type, camera.zoom, frameTime, v.obj.data);
    }

    // ── 5. Hover highlight ─────────────────────────────────────────────
    if (camera.hoveredTile) {
      const { tx, ty } = camera.hoveredTile;
      if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
        const { sx, sy } = camera.tileToScreen(tx, ty);
        drawHoverHighlight(ctx, sx, sy, camera.zoom);
      }
    }

    // ── 6. Night-time darkness overlay (subtle) ─────────────────────────
    if (phase === 'night') {
      ctx.fillStyle = 'rgba(10,10,40,0.25)';
      ctx.fillRect(0, 0, cssW, cssH);
    } else if (phase === 'dusk') {
      ctx.fillStyle = 'rgba(255,120,50,0.06)';
      ctx.fillRect(0, 0, cssW, cssH);
    } else if (phase === 'dawn') {
      ctx.fillStyle = 'rgba(255,200,100,0.06)';
      ctx.fillRect(0, 0, cssW, cssH);
    }
  }
}
