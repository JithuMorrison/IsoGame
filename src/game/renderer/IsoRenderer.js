/**
 * IsoRenderer — main isometric canvas renderer.
 * Depth-sorted, camera-driven, painter's algorithm.
 * @module renderer/IsoRenderer
 */
import { TILE_W, TILE_H, MAP_W, MAP_H } from '../constants.js';
import { drawTile, drawHoverHighlight } from './TileDrawer.js';
import { drawSprite, drawDesignationMarker } from './SpriteDrawer.js';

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
   * @param {object} world  { worldMap: WorldMap, clock: Clock, villagers?: VillagerSystem }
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
    /** @type {Array<{depth:number, draw:Function}>} */
    const drawQueue = [];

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
          const depth = tx + ty;
          const _sx = sx, _sy = sy;
          drawQueue.push({
            depth,
            draw() {
              drawSprite(ctx, _sx, _sy, obj.type, camera.zoom, frameTime, {
                ...obj.data,
                isNight: phase === 'night',
                season: world.clock.season,
              });
            }
          });
        }
      }
    }

    // ── 4. Collect visible villagers into draw queue ───────────────────
    if (world.villagers) {
      for (const char of world.villagers.getAll()) {
        const { wx, wy } = world.villagers.getInterpolatedPosition(char);
        // Cull: only render if near-visible
        const tileDepth = wx + wy;
        const { sx, sy } = camera.tileToScreen(wx, wy);
        const screenX = sx + (TILE_W / 2) * camera.zoom;
        const screenY = sy + (TILE_H / 2) * camera.zoom;

        // Basic frustum cull
        if (screenX < -80 * camera.zoom || screenX > cssW + 80 * camera.zoom) continue;
        if (screenY < -80 * camera.zoom || screenY > cssH + 80 * camera.zoom) continue;

        const _char = char;
        const _sx = sx, _sy = sy;
        drawQueue.push({
          depth: tileDepth + 0.5, // slightly in front of same-depth tiles
          draw() {
            drawSprite(ctx, _sx, _sy, 'villager', camera.zoom, frameTime, {
              ..._char.appearance,
              facing:       _char.facing,
              walkPhase:    _char.pathProgress,
              selected:     _char.selected,
              name:         _char.name.first,
              statusIcons:  _char.statusIcons ?? [],
              activityIcon: _char.activityIcon ?? null,
            });
          }
        });
      }
    }

    // ── 5. Sort draw queue by depth and render ─────────────────────────
    drawQueue.sort((a, b) => a.depth - b.depth);
    for (const item of drawQueue) item.draw();

    if (world.constructionSystem && world.buildSelection && camera.hoveredTile) {
      const { tx, ty } = camera.hoveredTile;
      const rotation = world.buildRotation ?? 0;
      const result = world.constructionSystem.validatePlacement(world.buildSelection, tx, ty, rotation);
      const option = world.constructionSystem.getOptions().find(item => item.buildId === world.buildSelection);
      const baseSize = option?.size ?? { w: 1, h: 1 };
      const size = rotation % 180 ? { w: baseSize.h, h: baseSize.w } : baseSize;
      ctx.save();
      ctx.fillStyle = result.valid ? 'rgba(80,230,110,0.3)' : 'rgba(255,70,60,0.3)';
      ctx.strokeStyle = result.valid ? '#70ee8a' : '#ff766b';
      ctx.lineWidth = Math.max(1, camera.zoom);
      for (let dy = 0; dy < size.h; dy++) {
        for (let dx = 0; dx < size.w; dx++) {
          const { sx, sy } = camera.tileToScreen(tx + dx, ty + dy);
          ctx.beginPath();
          ctx.moveTo(sx + TILE_W / 2 * camera.zoom, sy);
          ctx.lineTo(sx + TILE_W * camera.zoom, sy + TILE_H / 2 * camera.zoom);
          ctx.lineTo(sx + TILE_W / 2 * camera.zoom, sy + TILE_H * camera.zoom);
          ctx.lineTo(sx, sy + TILE_H / 2 * camera.zoom);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.45;
      const { sx, sy } = camera.tileToScreen(tx, ty);
      if (option?.kind === 'road') drawTile(ctx, sx, sy, 'path_brick', camera.zoom, frameTime);
      else if (option?.kind === 'bridge') drawTile(ctx, sx, sy, 'bridge', camera.zoom, frameTime);
      else drawSprite(ctx, sx, sy, world.buildSelection, camera.zoom);
      ctx.restore();
    }

    // ── 5b. Designation markers (on top of all objects) ────────────────
    if (world.resourceNodes) {
      for (const node of world.resourceNodes.getAll()) {
        if (!world.resourceNodes.isDesignated(node.id)) continue;
        if (node.x < range.minTx || node.x > range.maxTx) continue;
        if (node.y < range.minTy || node.y > range.maxTy) continue;
        const { sx, sy } = camera.tileToScreen(node.x, node.y);
        drawDesignationMarker(ctx, sx, sy, camera.zoom, node.type);
      }
    }

    // ── 6. Hover highlight ─────────────────────────────────────────────
    if (camera.hoveredTile) {
      const { tx, ty } = camera.hoveredTile;
      if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
        const { sx, sy } = camera.tileToScreen(tx, ty);
        drawHoverHighlight(ctx, sx, sy, camera.zoom);
      }
    }

    const seasonTint = {
      Spring: 'rgba(90,180,75,0.055)',
      Summer: 'rgba(255,215,100,0.035)',
      Autumn: 'rgba(210,115,45,0.09)',
      Winter: 'rgba(145,190,235,0.1)',
    }[world.clock.season];
    if (seasonTint) {
      ctx.fillStyle = seasonTint;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // ── 7. Night-time darkness overlay (subtle) ─────────────────────────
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

    this._drawWeather(ctx, world.weatherSystem?.weather, cssW, cssH, frameTime);
  }

  _drawWeather(ctx, weather, width, height, frameTime) {
    if (weather === 'cloudy') {
      ctx.fillStyle = 'rgba(40,50,65,0.06)';
      ctx.fillRect(0, 0, width, height);
    } else if (weather === 'fog') {
      ctx.fillStyle = 'rgba(205,215,220,0.17)';
      ctx.fillRect(0, 0, width, height);
    } else if (weather === 'rain' || weather === 'storm') {
      const storm = weather === 'storm';
      const count = Math.min(280, Math.max(50, Math.floor(width * height / 4200)));
      const fall = (frameTime * (storm ? 0.65 : 0.4)) % (height + 40);
      ctx.save();
      ctx.strokeStyle = storm ? 'rgba(190,210,230,0.58)' : 'rgba(200,225,245,0.42)';
      ctx.lineWidth = storm ? 1.5 : 1;
      for (let i = 0; i < count; i++) {
        const x = (i * 97 + frameTime * (storm ? 0.08 : 0.04)) % (width + 20) - 10;
        const y = (i * 131 + fall) % (height + 40) - 20;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - (storm ? 5 : 3), y + (storm ? 16 : 11));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
