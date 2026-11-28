/**
 * GameRoot — top-level game component.
 * Owns the canvas, game loop, and HUD state.
 */
import { useEffect, useRef, useState, useCallback } from 'react';

import { registry }         from './core/DataRegistry.js';
import { GameLoop }         from './core/GameLoop.js';
import { Clock }            from './core/Clock.js';
import { EventScheduler }   from './core/EventScheduler.js';

import { generateTerrain }   from './world/TerrainGen.js';
import { WorldMap }          from './world/WorldMap.js';
import { generateVegetation } from './world/VegetationGen.js';
import { placeStartingCamp } from './world/StartingCamp.js';

import { Pathfinder }         from './core/Pathfinder.js';
import { generateStartingVillagers } from './core/CharacterGen.js';
import { VillagerSystem }     from './core/VillagerSystem.js';
import { NotificationSystem } from './core/NotificationSystem.js';

import { Camera }            from './renderer/Camera.js';
import { IsoRenderer }       from './renderer/IsoRenderer.js';

import { TILE_W, MAP_W, MAP_H } from './constants.js';

import HUD from './hud/HUD.jsx';

/** Parse ?seed=N from URL, fallback to 42 */
function parseSeed() {
  try {
    const v = new URLSearchParams(window.location.search).get('seed');
    if (v !== null) {
      const n = parseInt(v, 10);
      if (!isNaN(n)) return n >>> 0;
    }
  } catch {}
  return 42;
}

export default function GameRoot() {
  // ── Refs (mutable game objects — no re-render on change) ─────────────
  const canvasRef    = useRef(null);
  const gameRef      = useRef({
    loop:      null,
    clock:     null,
    scheduler: null,
    worldMap:  null,
    camera:    null,
    renderer:  null,
    pathfinder: null,
    villagers: null,
    notifications: null,
    seed:      parseSeed(),
    startPos:  null,
    frameTime: 0,
    // input state
    keys:      new Set(),
    drag:      null,  // { startX, startY, lastX, lastY }
  });

  // ── HUD state (triggers re-renders, capped to ~200ms) ────────────────
  const [hudState, setHudState] = useState({
    timeStr: 'Day 1 · Spring · 06:00 AM',
    day: 1, season: 'Spring', year: 1,
    speed: 1, paused: false, fps: 0,
    tickCount: 0, seed: 42,
    hoveredTile: null, hoveredTileInfo: null,
    visibleTiles: 0,
    cameraX: 0, cameraY: 0, cameraZoom: 1,
    // villager state
    selectedEntity: null,
    inspectTarget: null,
    selectedCharacter: null,
    inspectCharacter: null,
    villagerCount: 0,
    alerts: [],
    showPopulationPanel: false,
  });
  const [showDebug, setShowDebug] = useState(false);

  // ── HUD callbacks ─────────────────────────────────────────────────────
  const handleSetSpeed = useCallback((s) => {
    const g = gameRef.current;
    if (!g.loop) return;
    g.loop.setSpeed(s);
    setHudState(h => ({ ...h, speed: s, paused: false }));
  }, []);

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    if (!g.loop) return;
    if (g.loop.paused) {
      g.loop.resume();
      setHudState(h => ({ ...h, paused: false }));
    } else {
      g.loop.pause();
      setHudState(h => ({ ...h, paused: true }));
    }
  }, []);

  const handleLocate = useCallback((tx, ty) => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    if (!canvas || !g.camera) return;
    const r = canvas.getBoundingClientRect();
    g.camera.centerOn(tx, ty, r.width, r.height);
  }, []);

  const handleDismissAlert = useCallback((id) => {
    gameRef.current.notifications?.dismiss(id);
  }, []);

  const handleClosePanel = useCallback(() => {
    gameRef.current._inspectTarget = null;
    setHudState(h => ({ ...h, inspectTarget: null }));
  }, []);

  const handleDeselect = useCallback(() => {
    const g = gameRef.current;
    g.villagers?.getAll().forEach(v => { v.selected = false; });
    setHudState(h => ({ ...h, selectedEntity: null, selectedCharacter: null }));
  }, []);

  const handleTogglePopulation = useCallback(() => {
    setHudState(h => ({ ...h, showPopulationPanel: !h.showPopulationPanel }));
  }, []);

  const handleFocusVillager = useCallback((v) => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    if (!canvas || !g.camera || !v) return;
    const r = canvas.getBoundingClientRect();
    g.camera.centerOn(v.position.x, v.position.y, r.width, r.height);
  }, []);

  // ── Main init effect ──────────────────────────────────────────────────
  useEffect(() => {
    const canvas  = canvasRef.current;
    if (!canvas) return;

    const g = gameRef.current;

    // 1. Registry
    try { registry.init(); } catch(e) { console.error('[GameRoot] registry init error', e); }

    // 2. Core systems
    g.clock     = new Clock();
    g.scheduler = new EventScheduler();

    // 3. World generation
    const seed = g.seed;
    console.log('[GameRoot] generating world with seed:', seed);
    const { tiles } = generateTerrain(seed);

    g.worldMap = new WorldMap();
    g.worldMap.loadTerrain(tiles);

    // 4. Vegetation
    const tempCenter = { x: Math.floor(g.worldMap.width / 2), y: Math.floor(g.worldMap.height / 2) };
    generateVegetation(g.worldMap, seed, tempCenter);

    // 5. Starting camp
    const startPos = placeStartingCamp(g.worldMap);
    g.startPos = startPos;
    console.log('[GameRoot] camp at:', startPos);

    // 5b. Pathfinder, villagers, notifications
    g.pathfinder = new Pathfinder();
    g.notifications = new NotificationSystem();
    const startVillagers = generateStartingVillagers(g.seed, startPos.startX, startPos.startY);
    g.villagers = new VillagerSystem(g.worldMap, g.pathfinder, g.clock);
    g.villagers.setCampCenter(startPos.startX, startPos.startY);
    startVillagers.forEach(v => g.villagers.addVillager(v));
    console.log('[GameRoot] spawned', startVillagers.length, 'villagers');

    // 6. Camera
    g.camera   = new Camera();
    g.renderer = new IsoRenderer();
    g.renderer.attach(canvas);

    // initial size
    const rect = canvas.getBoundingClientRect();
    g.renderer.resize(rect.width, rect.height);
    g.camera.centerOn(startPos.startX, startPos.startY, rect.width, rect.height);

    // 7. ResizeObserver
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      g.renderer.resize(width, height);
    });
    ro.observe(canvas);

    // ── Villager-at-screen hit detection ─────────────────────────────────
    function getVillagerAtScreen(screenX, screenY) {
      if (!g.villagers) return null;
      for (const v of g.villagers.getAll()) {
        const { wx, wy } = g.villagers.getInterpolatedPosition(v);
        const { sx, sy } = g.camera.tileToScreen(wx, wy);
        const vsx = sx + TILE_W / 2 * g.camera.zoom;
        const vsy = sy - 8 * g.camera.zoom;
        const dist = Math.hypot(screenX - vsx, screenY - vsy);
        if (dist < 16 * g.camera.zoom) return v;
      }
      return null;
    }

    // 8. Game loop
    g.loop = new GameLoop({
      onTick(tick) {
        g.clock.advance(1);
        g.scheduler.tick(tick);
        g.notifications.setTick(tick);

        // Villager simulation
        if (g.villagers) {
          g.villagers.tick(tick, g.clock);

          // Hunger / health alerts (checked every 20 ticks)
          if (tick % 20 === 0) {
            for (const v of g.villagers.getAll()) {
              if (v.needs.hunger < 20) {
                g.notifications.push(`${v.name.first} is starving!`, 'warning', {
                  dedupKey: `hungry_${v.id}`,
                  tileX: v.position.x, tileY: v.position.y,
                });
              }
              if (v.needs.health < 30) {
                g.notifications.push(`${v.name.first} is in poor health!`, 'danger', {
                  dedupKey: `health_${v.id}`,
                  tileX: v.position.x, tileY: v.position.y,
                });
              }
            }
          }
        }

        // WASD / Arrow camera pan (each tick)
        const { keys, camera } = g;
        const panSpeed = 14;   // pixels per tick in world space
        if (keys.has('KeyW') || keys.has('ArrowUp'))    camera.pan(0,         -panSpeed * camera.zoom);
        if (keys.has('KeyS') || keys.has('ArrowDown'))  camera.pan(0,          panSpeed * camera.zoom);
        if (keys.has('KeyA') || keys.has('ArrowLeft'))  camera.pan(-panSpeed * camera.zoom, 0);
        if (keys.has('KeyD') || keys.has('ArrowRight')) camera.pan( panSpeed * camera.zoom, 0);
        if (keys.has('KeyW') || keys.has('KeyS') ||
            keys.has('KeyA') || keys.has('KeyD') ||
            keys.has('ArrowUp') || keys.has('ArrowDown') ||
            keys.has('ArrowLeft') || keys.has('ArrowRight')) {
          camera.clamp(canvas.getBoundingClientRect().width, canvas.getBoundingClientRect().height);
        }
      },
      onRender(_interp, fps) {
        g.frameTime = performance.now();
        if (g.renderer && g.worldMap && g.clock) {
          g.renderer.render(
            { worldMap: g.worldMap, clock: g.clock, villagers: g.villagers },
            g.camera,
            g.frameTime,
          );
        }
      },
    });
    g.loop.start();

    // 9. HUD sync interval (~200ms)
    const hudInterval = setInterval(() => {
      const { clock, loop, camera, renderer } = g;
      if (!clock || !loop || !camera) return;
      const hovered  = camera.hoveredTile;
      let hoveredInfo = null;
      let hoveredVillagerName = null;
      if (hovered && g.worldMap) {
        const tileType = g.worldMap.getTile(hovered.tx, hovered.ty);
        const objects  = g.worldMap.getObjects(hovered.tx, hovered.ty);
        hoveredInfo    = { tileType, objects };
      }
      // Villager standing on hovered tile?
      if (hovered && g.villagers) {
        const v = g.villagers.getAll().find(c =>
          c.position.x === hovered.tx && c.position.y === hovered.ty
        );
        if (v) hoveredVillagerName = `${v.name.first} ${v.name.last}`;
      }
      if (hoveredInfo) hoveredInfo.villagerName = hoveredVillagerName;

      const allV = g.villagers?.getAll() ?? [];
      const selectedChar = allV.find(v => v.selected) ?? null;
      const inspectChar = g._inspectTarget
        ? allV.find(v => v.id === g._inspectTarget) ?? null
        : null;

      setHudState(h => ({
        ...h,
        timeStr: clock.getTimeString(),
        day:     clock.day,
        season:  clock.season,
        year:    clock.year,
        speed:   loop.speed,
        paused:  loop.paused,
        fps:     loop.fps,
        tickCount: loop.tickCount,
        seed,
        hoveredTile: hovered,
        hoveredTileInfo: hoveredInfo,
        visibleTiles: renderer?.visibleTileCount ?? 0,
        cameraX:  camera.x,
        cameraY:  camera.y,
        cameraZoom: camera.zoom,
        villagerCount: allV.length,
        alerts: g.notifications?.getRecent(5) ?? [],
        selectedEntity: selectedChar ? { type: 'villager', id: selectedChar.id } : null,
        selectedCharacter: selectedChar,
        inspectCharacter: inspectChar,
      }));
    }, 200);

    // Ref for reading latest hudState inside interval (avoids stale closure)
    // g._inspectTarget is updated whenever inspect target changes

    // 10. Keyboard handlers
    function onKeyDown(e) {
      g.keys.add(e.code);

      // Space → pause/resume
      if (e.code === 'Space') {
        e.preventDefault();
        if (g.loop.paused) { g.loop.resume(); setHudState(h => ({...h, paused:false})); }
        else               { g.loop.pause();  setHudState(h => ({...h, paused:true})); }
      }
      // ESC → close panels / deselect
      if (e.code === 'Escape') {
        g.villagers?.getAll().forEach(v => { v.selected = false; });
        g._inspectTarget = null;
        setHudState(h => ({ ...h, selectedEntity: null, inspectTarget: null, showPopulationPanel: false }));
      }
      // Backtick → debug overlay
      if (e.code === 'Backquote') setShowDebug(v => !v);
      // +/-  zoom
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        const r = canvas.getBoundingClientRect();
        g.camera.zoomTo(1.1, r.width/2, r.height/2);
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        const r = canvas.getBoundingClientRect();
        g.camera.zoomTo(0.9, r.width/2, r.height/2);
      }
    }
    function onKeyUp(e) { g.keys.delete(e.code); }

    // 11. Mouse handlers
    function onMouseDown(e) {
      g.drag = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY };
    }
    function onMouseMove(e) {
      if (g.drag) {
        const dx = e.clientX - g.drag.lastX;
        const dy = e.clientY - g.drag.lastY;
        g.drag.lastX = e.clientX;
        g.drag.lastY = e.clientY;
        // drag: world follows cursor, so camera offset moves opposite to mouse delta
        g.camera.pan(-dx, -dy);
        const r = canvas.getBoundingClientRect();
        g.camera.clamp(r.width, r.height);
      }
      // Always update hover
      const rect = canvas.getBoundingClientRect();
      g.camera.getHoveredTile(e.clientX - rect.left, e.clientY - rect.top);
    }
    function onMouseUp(e) {
      if (g.drag) {
        const movedX = Math.abs(e.clientX - g.drag.startX);
        const movedY = Math.abs(e.clientY - g.drag.startY);
        if (movedX < 5 && movedY < 5 && e.button === 0) {
          // ── Click: villager selection / inspection ────────────────────
          const rect = canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const hitVillager = getVillagerAtScreen(sx, sy);

          if (hitVillager) {
            g.villagers.getAll().forEach(v => { v.selected = false; });
            if (e.ctrlKey || e.metaKey) {
              // inspect
              g._inspectTarget = hitVillager.id;
              setHudState(h => ({
                ...h,
                inspectTarget: hitVillager.id,
                selectedEntity: { type: 'villager', id: hitVillager.id },
                showPopulationPanel: h.showPopulationPanel,
              }));
            } else {
              // select
              hitVillager.selected = true;
              setHudState(h => ({
                ...h,
                selectedEntity: { type: 'villager', id: hitVillager.id },
                inspectTarget: null,
              }));
            }
          } else {
            // deselect
            g.villagers?.getAll().forEach(v => { v.selected = false; });
            g._inspectTarget = null;
            setHudState(h => ({ ...h, selectedEntity: null, inspectTarget: null }));
          }
        }
        g.drag = null;
      }
    }
    // ── Right-click: move selected villager to tile ──────────────────────
    function onContextMenu(e) {
      e.preventDefault();
      if (!g.villagers || !g.pathfinder || !g.worldMap) return;
      const selected = g.villagers.getAll().find(v => v.selected);
      if (!selected) return;
      const rect = canvas.getBoundingClientRect();
      const { tx, ty } = g.camera.screenToTile(e.clientX - rect.left, e.clientY - rect.top);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;
      const path = g.pathfinder.findPath(
        g.worldMap, selected.position.x, selected.position.y, tx, ty
      );
      if (path && path.length > 0) {
        selected.path = path;
        selected.pathProgress = 0;
        selected.targetPosition = { x: tx, y: ty };
        selected.task = 'moving';
      } else {
        const reason = g.pathfinder.getBlockedReason(g.worldMap, tx, ty);
        g.notifications.push(`Can't reach that tile: ${reason}`, 'warning', { dedupKey: 'pathfail' });
      }
    }
    function onWheel(e) {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.12 : 0.88;
      g.camera.zoomTo(factor, e.clientX - rect.left, e.clientY - rect.top);
      g.camera.clamp(rect.width, rect.height);
    }
    function onMouseLeave() {
      g.drag = null;
      if (g.camera) g.camera.hoveredTile = null;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup',   onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup',   onMouseUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel',     onWheel, { passive: false });
    canvas.addEventListener('mouseleave', onMouseLeave);

    // ── Cleanup ───────────────────────────────────────────────────────
    return () => {
      g.loop?.stop();
      ro.disconnect();
      clearInterval(hudInterval);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup',   onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseup',   onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel',     onWheel);
      canvas.removeEventListener('mouseleave', onMouseLeave);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // runs once on mount

  // allVillagers (mutated in place — HUD re-renders on hudState changes)
  const allVillagers = gameRef.current.villagers?.getAll() ?? [];

  return (
    <div className="game-root">
      <canvas ref={canvasRef} className="game-canvas" />
      <HUD
        hudState={hudState}
        showDebug={showDebug}
        onSetSpeed={handleSetSpeed}
        onTogglePause={handleTogglePause}
        onLocate={handleLocate}
        onDismissAlert={handleDismissAlert}
        onClosePanel={handleClosePanel}
        onDeselect={handleDeselect}
        onTogglePopulation={handleTogglePopulation}
        onFocusVillager={handleFocusVillager}
        allVillagers={allVillagers}
      />
    </div>
  );
}
