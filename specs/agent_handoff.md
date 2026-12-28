# Agent Handoff — Living World Isometric Game

> **Purpose:** Complete context document for any agent (or future session) continuing this project.
> Read this before touching any code. It documents every architectural decision, every file, every convention, and the exact state of implementation.
> **Last updated:** 2026-11-30 — Phase 13 complete; Phase 14 is next.

## 0. Start here — continuing in a new chat

Treat this file and `specs/living_world_implementation_plan.md` as the durable project context; do not rely on
another chat's memory or browser tabs.

1. Workspace: `C:\Users\jithu\OneDrive - SSN-Institute\College\Web Making\IsoGame`; app root: `isogame\`.
2. Latest recorded state: **Phase 13 complete**, **78/127 tasks complete**. The next planned work is **Phase 14 —
   Simulation architecture**. Confirm this against the tracker before editing.
3. Read the Phase 14 tasks in the tracker and the referenced UI/simulation spec sections. Then inspect the current
   source files and tests; this handoff is a map, not a substitute for checking the code.
4. Implement only the requested phase/scope. Add focused regression tests and preserve existing behavior.
5. From the app root, run `npm test` and `npm run build`. For UI changes, start the dev server and verify the actual
   browser flow; do not treat a successful build as runtime verification.
6. Update the tracker only for acceptance criteria actually completed. Update this handoff with changed files,
   behavior, validation results, limitations, and the next phase. Refresh the date/status at the top.
7. This workspace is **not a Git repository**. Do not expect Git status/history to be available. Do not assume a dev
   server from a previous chat is still running.

---

## 1. Project location

```
c:\Users\jithu\OneDrive - SSN-Institute\College\Web Making\IsoGame\
├── isogame/              ← the actual app (Vite + React)
│   ├── src/game/         ← all game code lives here
│   ├── src/App.jsx       ← just renders <GameRoot />
│   ├── src/App.css       ← all CSS (HUD + game)
│   ├── src/index.css     ← full reset
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── specs/
    ├── living_world_implementation_plan.md   ← master task tracker (127 tasks)
    ├── isometric_village_kingdom_game_spec.md ← original GDD
    ├── isometric_game_ui_simulation_procedural_world_spec.md ← UI/sim spec
    └── agent_handoff.md                      ← this file
```

From PowerShell:
```powershell
Set-Location 'C:\Users\jithu\OneDrive - SSN-Institute\College\Web Making\IsoGame\isogame'
npm run dev       # http://localhost:5173
npm test
npm run build
```
Install dependencies only if `node_modules` is missing or a command reports missing packages.
**Stack:** React 19 + Vite 8, plain JavaScript (JSX), Canvas 2D, no game libraries, no TypeScript.

---

## 2. Implementation plan status

The master plan is `specs/living_world_implementation_plan.md`. **127 tasks total across 11 milestones.**

| Milestone | Status |
|---|---|
| 1 — Foundation & World (Phase 1 + 2) | ✅ Complete |
| 2 — People & Interface (Phase 3) | ✅ Complete |
| 3 — Core Economy Loop (Phases 4–6) | ✅ Complete |
| 4 — Build, Craft & Weather (Phases 7–9) | ✅ Complete — Phases 7–9 implemented, including deferred Phase 7.5 buffers |
| 5 — Prophecy & God/Character Modes (Phases 10–11) | ✅ Complete |
| 6 — Economy, Population & Threats (Phases 12–13) | ✅ Phases 12–13 complete |
| 7 — Scale, LOD & Persistence (Phases 14–15) | ⬜ Not started |
| 8 — Procedural World & Settlements (Phases 16–17) | ⬜ Not started |
| 9 — Caves & Dungeons (Phases 18) | ⬜ Not started |
| 10 — Advanced / Post-launch (Phase 19) | ⬜ Not started |
| 11 — Disasters, Death & Population Dynamics (Phases 20–23) | ⬜ Not started |

**Next phase to implement: Phase 14 — Simulation architecture.**
Phase 1 (tasks 1.1–1.6) — Engine foundations — complete.
Phase 2 (tasks 2.0–2.6) — Isometric world & rendering — complete.
Phase 3 (tasks 3.1–3.9) — Characters & navigation — complete.
Phase 4 (tasks 4.1–4.4) — Inventory, storage & resources — complete.
Phase 5 (tasks 5.1–5.7) — Activities, tasks & jobs — complete.
Phase 6 (tasks 6.1–6.5) — Food chain — complete.
Phase 7 (tasks 7.1–7.6) — Construction and workplace management complete.
Phase 8 (tasks 8.1–8.3) — Time, light & weather — complete.
Phase 9 (tasks 9.1–9.9) — Recipes, production chains, tools and bottleneck overview — complete.
Phase 10 (tasks 10.1–10.6) — Prophecy Window — task-specific acceptance criteria complete.
Phase 11 (tasks 11.1–11.4) — Character Mode, manual activities, divine upgrades and powers — complete.
Phase 12 (tasks 12.1–12.6) — Treasury, food welfare, neighbours, recruitment, arrivals and caravan trade — complete.
Phase 13 (tasks 13.1–13.6) — Animal husbandry/taming, combat, military, threats and healthcare — complete.
The tracker is at **78/127 tasks**. Economy, settlement, animal and combat state is in-memory; full-world save/load remains a later-phase integration.

---

## 3. Architecture overview

### Rendering pipeline

```
GameRoot.jsx (React)
  └── <canvas> (full-screen)              ← Canvas 2D, NOT WebGL
  └── <HUD> (React, position:absolute)    ← overlay, pointer-events:none except buttons

IsoRenderer.render(world, camera, frameTime)
  1. Sky gradient (colour by clock phase)
  2. Visible tile range from camera.getVisibleRange()
  3. Painter's order: for ty then tx → drawTile(ctx, sx, sy, tileId, zoom, frameTime)
  4. Collect objects + villagers into one draw queue, sort by (tx + ty) depth
  5. drawSprite(ctx, sx, sy, type, zoom, frameTime, data) for each
  6. Hover diamond highlight
  7. Seasonal and night/dusk/dawn tint, then cloud/fog/rain overlays
```

### Simulation loop

```
GameLoop (requestAnimationFrame + fixed-timestep accumulator)
  SIM_TPS = 20 ticks/second at 1× speed
  Speeds: paused (0×), 1×, 2×, 4×
  
  onTick(tickCount):
    clock.advance(1)
    weatherSystem.tick(tickCount, clock.season)
    farming.tick(weatherSystem, clock.season)
    productionSystem.tick(tickCount, villagers, clock)
    scheduler.tick(tickCount)
    villagers.tick(tickCount, clock, weatherSystem)
    taskEngine.tick(villager, clock)  ← schedule and weather-aware work
    WASD camera pan
  
  onRender(interp, fps):
    isoRenderer.render({ worldMap, clock, villagers }, camera, frameTime)
```

### Game time

- 1 real second at 1× = 20 ticks = 60 game minutes
- 1 game day = 480 ticks (24 hours × 20 ticks/hour)
- 1 season = 30 days = 14,400 ticks
- 1 year = 4 seasons = 57,600 ticks
- Day phases: dawn (5–7h), day (7–18h), dusk (18–20h), night (20–5h)
- `clock.getPhase()` returns `'dawn' | 'day' | 'dusk' | 'night'`
- `clock.getTimeString()` → `"Day 3 · Spring · 06:30 AM"`

### Coordinate system

```
Isometric 2:1 diamonds (TILE_W=64, TILE_H=32)

World tile (tx, ty) → Screen pixel (sx, sy):
  sx = ((tx - ty) * (TILE_W/2) - camera.x) * camera.zoom
  sy = ((tx + ty) * (TILE_H/2) - camera.y) * camera.zoom

Inverse (screen → tile):
  wx = sx/zoom + camera.x
  wy = sy/zoom + camera.y
  tx = floor((wx/(TILE_W/2) + wy/(TILE_H/2)) / 2)
  ty = floor((wy/(TILE_H/2) - wx/(TILE_W/2)) / 2)

Depth sort: objects at higher (tx + ty) are drawn last (in front).
```

---

## 4. Complete file map

### Entry / config

| File | Purpose |
|---|---|
| `src/main.jsx` | ReactDOM.createRoot, mounts `<App />` |
| `src/App.jsx` | Renders `<GameRoot />`, nothing else |
| `src/App.css` | ALL game CSS — HUD panels, buttons, character panel, notifications, population panel |
| `src/index.css` | Full box-sizing + overflow reset |
| `vite.config.js` | Standard Vite + React plugin |

### Core systems (`src/game/core/`)

| File | Exports | Key API |
|---|---|---|
| `constants.js` | Named constants | `TILE_W=64, TILE_H=32, MAP_W=60, MAP_H=60, SIM_TPS=20, GAME_MINS_PER_TICK=3`, season/time constants |
| `GameLoop.js` | `GameLoop` class | `new GameLoop({onTick, onRender})`, `.start()`, `.stop()`, `.pause()`, `.resume()`, `.setSpeed(0|1|2|4)`, `.fps`, `.tickCount`, `.paused`, `.speed` |
| `Clock.js` | `Clock` class | `.advance(ticks)`, `.tick`, `.hour`, `.day`, `.season`, `.year`, `.getPhase()`, `.getSkyBrightness()`, `.getTimeString()`, `.serialize()`, `.deserialize(data)` |
| `EventScheduler.js` | `EventScheduler` class | `.schedule(id, fireAtTick, callback, data)`, `.cancel(id)`, `.reschedule(id, newTick)`, `.tick(currentTick)`, `.serialize()`, `.deserialize(entries, callbackMap)` |
| `SeededRNG.js` | `createRNG`, `createNamedStreams`, `createNoise2D`, `hashString` | `createNamedStreams(worldSeed, ['terrain','trees',...])` returns `{ terrain: rng, trees: rng, ... }`. `rng.next()`, `.nextInt(min,max)`, `.nextFloat(min,max)`, `.nextBool(prob)` |
| `SaveLoad.js` | `SaveLoad` class | `.save(slotName, gameState)`, `.load(slotName)`, `.listSlots()`, `.deleteSlot(slotName)`. Slots: `'slot0','slot1','slot2','autosave'`. Uses `localStorage`, prefix `isogame_save_`. Save format version: `1`. |
| `DataRegistry.js` | `registry` singleton | `registry.init()`, `registry.get('tile'|'resource'|'building', id)`, `registry.getAll(type)`. Throws descriptive errors on bad data. |
| `Pathfinder.js` | `Pathfinder` class | `findPath(worldMap, sx, sy, ex, ey) → [{x,y}]|null`. A* with binary min-heap, 8-directional, diagonal cost=√2, path cache (20 entries). Tile costs: `path_brick=0.7, grass/dirt=1.0, sand=1.2, water/cliff=∞`. `.invalidateCache()`. `.getBlockedReason(worldMap, x, y) → string` |
| `CharacterGen.js` | `generateCharacter`, `generateStartingVillagers` | `generateCharacter(rng, usedNames) → character`. `generateStartingVillagers(worldSeed, startX, startY) → character[]` (12 villagers spread ±3 tiles from camp). |
| `VillagerSystem.js` | `VillagerSystem` class | `new VillagerSystem(worldMap, pathfinder, clock)`. `.addVillager(char)`, `.removeVillager(id)`, `.getAll()`, `.getById(id)`, `.tick(tickCount, clock)`, `.getInterpolatedPosition(char) → {wx,wy}`, `.setCampCenter(x,y)`, `.getStatusText(char)`, `.serialize()`, `.deserialize(data)` |
| `NotificationSystem.js` | `NotificationSystem` class | `.push(msg, severity, opts?)` severity: `'info'|'warning'|'danger'`. opts: `{tileX, tileY, dedupKey}`. `.dismiss(id)`, `.dismissAll()`, `.getRecent(limit=10) → Alert[]`. Ring buffer 100. Dedup: same key within 100 ticks suppressed. |
| `EconomySystem.js` | `EconomySystem` class | Owns treasury, welfare reserve, regional/neighbour/wallet/caravan accounts, validated transfers, ledger, wages, configurable food prices and capped daily free rations. `.getSnapshot()`, `.getLedger()`, `.transfer()`, `.tick()`. |
| `SettlementSystem.js` | `SettlementSystem` class | Simulates three neighbours, recruitment quotes/requests and chance resolution, edge-to-camp travellers, capacity/food-gated visitor decisions, caravan arrival and stock/demand-priced trades. |
| `AnimalSystem.js` | `AnimalSystem` class | Handles trap-and-bait taming, compatible staffed pens, animal transport, daily feed and product output, starvation, and butchering. |
| `CombatSystem.js` | `CombatSystem` class | Resolves seeded combat and injuries; handles training, guard patrols, raids/wolf threats, treatment and health recovery. |

### Data (`src/game/data/`)

| File | Exports | Contents |
|---|---|---|
| `tiles.js` | `TILE_DEFS` | 8 tile types: `grass, grass_light, dirt, sand, water, water_shore, cliff, path_brick`. Each: `{id, walkable, buildable, color}` |
| `resources.js` | `RESOURCE_DEFS` | Base resources plus animal products (`egg, milk, wool`) and equipment resources. Each: `{id, name, category, weight, stackSize, perishable?}` |
| `buildings.js` | `BUILDING_DEFS` | Includes livestock pens/coops, traps/cages, barracks, training grounds, guard posts, watchtowers and clinics alongside earlier buildings. |
| `jobs.js` | `JOB_DEFS` | Job data, including Animal Handler, Soldier, Guard and Healer. |
| `recipes.js` | `RECIPE_DEFS` | Production recipes, including leather and iron armour. |
| `tools.js` | `TOOL_DEFS` | Tool and weapon stats; quality iron swords can be equipped for combat. |
| `economy.js` | `ECONOMY_RULES, NEIGHBOR_DEFS` | Starting treasury/welfare, wages, ration allowance, food and material prices, and the three abstract neighbour templates. |
| `characters.js` | `FIRST_NAMES, LAST_NAMES, ATTRIBUTE_DEFS, SKILL_DEFS, TRAIT_POOL, OPPOSITE_TRAITS` | 45 first names, 25 last names. 8 attributes (STR/END/AGI/INT/PER/CHA/LCK/WIL). 19 skills (woodcutting→construction). 10 traits. Opposite pairs prevent contradictions. |

### World generation (`src/game/world/`)

| File | Exports | Description |
|---|---|---|
| `TerrainGen.js` | `generateTerrain(seed) → {tiles[][], elevation[][]}` | 4-octave fBm value noise. Edge falloff creates ocean border. Thresholds: `<0.22=water, <0.30=sand, <0.72=grass(light/dark by secondary noise), else=cliff`. Third pass detects shore tiles. |
| `WorldMap.js` | `WorldMap` class | 2D tile array + object layer + walkability cache. `MAP_W×MAP_H = 60×60`. `getTile(x,y)`, `setTile(x,y,id)`, `isWalkable(x,y)`, `getObjects(x,y)`, `addObject({type,x,y,data})→obj`, `removeObject(id)`, `loadTerrain(tiles[][])`, `markFishing(x,y)`, `serialize()`, `deserialize(data)`. Objects: `{id, type, x, y, data:{blocksWalk?}}` |
| `VegetationGen.js` | `generateVegetation(worldMap, seed, campCenter)` | Density noise placement. Types: `pine_small/medium/large, rock_small/large, grass_tuft`. 7-tile clear radius around camp center. Skips water/cliff. Dense (>0.6) = pine every ~2 tiles. |
| `StartingCamp.js` | `placeStartingCamp(worldMap) → {startX, startY}` | Clears 7-tile radius at map center. Places: `campfire`, 2× `storage_crate` at (−2,+1), brick path cross (3 tiles each direction), fence ring. Returns the start tile coords. |

### Renderer (`src/game/renderer/`)

| File | Exports | Description |
|---|---|---|
| `Camera.js` | `Camera` class | `tileToScreen(tx,ty)→{sx,sy}`, `screenToTile(sx,sy)→{tx,ty}`, `pan(dx,dy)` (+=), `zoomTo(factor,sx,sy)`, `centerOn(tx,ty,canvasW,canvasH)`, `clamp(canvasW,canvasH)`, `getHoveredTile(mx,my)`, `getVisibleRange(w,h)→{minTx,maxTx,minTy,maxTy}`. State: `x,y` (world pixel offset), `zoom` (0.4–2.5), `hoveredTile:{tx,ty}|null` |
| `IsoRenderer.js` | `IsoRenderer` class | `.attach(canvas)`, `.resize(cssW,cssH)`, `.render({worldMap,clock,villagers},camera,frameTime)`. HiDPI aware (dpr≤2). `visibleTileCount` exposed for debug. |
| `TileDrawer.js` | `drawTile(ctx,sx,sy,tileId,zoom,frameTime)`, `drawHoverHighlight(ctx,sx,sy,zoom)` | Pixel-art 3-face isometric diamonds. Animated water (sine ripple). Brick pattern on path tiles. Grid lines on grass. |
| `SpriteDrawer.js` | `drawSprite(ctx,sx,sy,objType,zoom,frameTime,data)` | Draws terrain objects, villagers, wildlife, traps and Phase 13 buildings. Villager data includes appearance, facing, walk phase, selection, name and status icons. |

### HUD components (`src/game/hud/`)

| File | Props | Description |
|---|---|---|
| `HUD.jsx` | `{hudState, showDebug, onSetSpeed, onTogglePause, onLocate, onDismissAlert, onClosePanel, onTogglePopulation}` | Orchestrator — mounts economy/settlement and Animals & Defence management panels. |
| `TopBar.jsx` | `{timeStr, speed, paused, seed, onSetSpeed, onTogglePause}` | Heart pill ❤5, day/time/season, always-visible treasury coin button with brief transaction delta, speed buttons, seed display |
| `DebugOverlay.jsx` | `{hudState}` | Toggle with backtick. FPS, tick, visible tiles, camera x/y/zoom, hovered tile |
| `LeftPanel.jsx` | `{onTogglePopulation, showPopulationPanel}` | Collapsible icon panel: Build 🏗, Population 👥, Resources 📦, World & Economy 🗺, Animals & Defence 🐾 |
| `RightPanel.jsx` | `{collapsed}` | Empty collapsible container for future panels |
| `BottomBar.jsx` | `{hoveredTile, hoveredTileInfo, selectedEntity, villagers, onDeselect}` | Context bar: empty/selected/inspecting states. Shows tile type + coords on hover. |
| `CharacterPanel.jsx` | `{character, onClose}` | Ctrl+Click panel. Portrait canvas, needs bars (green/yellow/red), attribute grid, skill bars with potential, trait badges. Position: `top:60px right:8px width:268px` |
| `NotificationFeed.jsx` | `{alerts, onDismiss, onLocate}` | Slide-in pills top-right. `info=blue, warning=yellow, danger=red`. Max 5 visible. |
| `PopulationPanel.jsx` | `{villagers, onFocus, onClose}` | Sortable table (name/job/hunger/morale). Idle filter. Focus button. Position: `left:60px top:60px width:540px` |
| `EconomyPanel.jsx` | `{economy, neighbors, recruitments, arrivals, caravan, inventory}` | Treasury and transaction ledger, adjustable food/wage/welfare policy, neighbour details/recruitment, visitor decisions and buy/sell caravan UI. |
| `AnimalDefensePanel.jsx` | animal, combat, military and healthcare snapshots/actions | Manage wild-animal taming, domestic animals, soldiers/guards, threat reports and patient treatment. |

### GameRoot.jsx

The top-level component. Key `gameRef.current` shape:
```js
{
  loop:          GameLoop,
  clock:         Clock,
  scheduler:     EventScheduler,
  worldMap:      WorldMap,
  camera:        Camera,
  renderer:      IsoRenderer,
  pathfinder:    Pathfinder,
  villagers:     VillagerSystem,
  notifications: NotificationSystem,
  economySystem: EconomySystem,
  settlementSystem: SettlementSystem,
  animalSystem: AnimalSystem,
  combatSystem: CombatSystem,
  seed:          number,          // from ?seed=N URL param or 42
  startPos:      {startX, startY},
  frameTime:     number,          // performance.now() of last frame
  keys:          Set<string>,     // currently pressed key codes
  drag:          {startX,startY,lastX,lastY}|null,
}
```

HUD state shape:
```js
{
  timeStr, day, season, year,
  speed, paused, fps, tickCount, seed,
  hoveredTile: {tx,ty}|null,
  hoveredTileInfo: {tileType, objects:[]}|null,
  visibleTiles, cameraX, cameraY, cameraZoom,
  selectedEntity: {type:'villager', id:string}|null,
  inspectTarget: string|null,       // villager id
  villagerCount: number,
  alerts: Alert[],
  showPopulationPanel: boolean,
  showEconomyPanel: boolean,
  economy: treasury/welfare balances, policy and recent ledger entries,
  neighbors: settlement snapshots[],
  recruitments: pending/resolved recruitment summaries[],
  arrivals: travelling/arrived visitor summaries[],
  caravan: current caravan stock, demand, cash and quotes|null,
  animals: wildlife and domestic-animal snapshots,
  defence: soldiers/guards, threat reports and healthcare state,
}
```

Input bindings:
- **WASD / Arrow keys**: camera pan
- **Mouse drag**: pan (world follows cursor: `pan(-dx,-dy)`)
- **Scroll wheel**: zoom toward cursor
- **Click**: select villager / deselect on empty tile
- **Ctrl+Click**: inspect villager (opens CharacterPanel)
- **Right-click**: pathfind selected villager to tile
- **Space**: toggle pause
- **Backtick (\`)**: toggle debug overlay
- **+/= or Numpad+**: zoom in
- **- or Numpad-**: zoom out
- **ESC**: deselect all, close all panels
- **Coin pill / World & Economy button**: open treasury, neighbours, recruitment, arrivals and trade

---

## 5. Character object shape

```js
{
  id: 'v_a3f2c1b4',          // 'v_' + 8 hex chars
  name: { first: 'Aldric', last: 'Ashford' },
  age: 24,
  gender: 'male'|'female'|'nonbinary',
  attributes: {
    strength:12, endurance:10, agility:8,
    intelligence:14, perception:11, charisma:9,
    luck:7, willpower:13
  },                          // 1–20 each, biased toward 8–14
  skills: {
    woodcutting: { level:8, xp:0 },
    mining: { level:0, xp:0 },
    // ... 19 skills total
  },
  potential: {
    woodcutting: 42,          // potential >= level, max 100
    // ...
  },
  traits: ['hardworking'],    // 1–3, no opposites
  job: null,                  // string job id, or null
  task: null,                 // current task description string, or null
  taskReason: null,           // why task is blocked, or null
  needs: { hunger:100, energy:100, health:100, morale:80 }, // 0–100
  position: { x:30, y:30 },  // current world tile (integer)
  targetPosition: null,       // {x,y} destination tile, or null
  path: [{x,y}, ...],        // remaining A* path tiles (excludes current position)
  pathProgress: 0,            // 0–1, interpolation toward path[0]
  facing: 'south',            // 'north'|'south'|'east'|'west'
  selected: false,
  appearance: {
    skinTone: 2,              // 0–4 index
    hairColor: 1,             // 0–5 index
    shirtColor: 4,            // 0–7 index
    pantColor: 0,             // 0–4 index
  },
  home: null,                 // building id, or null
  workplace: null,            // building id, or null
  inventory: [],              // [{itemId, qty}] — empty until Phase 4
  efficiency: 1.0,            // 0–1, derived from needs
  statusIcons: [],            // ['🍖','💤',...] from needs thresholds
}
```

---

## 6. Conventions — MUST follow these

### Never break these rules

1. **No npm packages beyond the existing ones** (`react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `oxlint`). Pure Canvas 2D + vanilla JS only.
2. **VillagerSystem and all simulation systems NEVER call React setState.** They mutate objects directly. HUD syncs every 200ms via `setInterval`.
3. **All game content is data-driven.** Adding a new tile/resource/building = editing a data file only, not code.
4. **Camera `pan(dx, dy)` does `this.x += dx`** (positive dx moves camera right). Mouse drag inverts: `pan(-mouseDeltaX, -mouseDeltaY)` so world follows cursor. WASD passes positive/negative directly.
5. **Depth sort** all rendered objects (including villagers) by `tx + ty` — higher values render on top.
6. **Fixed timestep:** simulation logic uses tick counts and `clock.tick`, never `Date.now()` or `performance.now()` for game-time decisions.
7. **Save format version is `1`.** Incrementing it requires a migration path.
8. **Build must pass `npm run build` with 0 errors before considering a phase done.**

### Code style

- Plain JS (no TypeScript), JSDoc comments for types
- ES modules throughout (`import`/`export`)
- Class-based for systems (GameLoop, Camera, etc.), function-based for pure utilities
- File names: PascalCase for classes/components, camelCase for utility modules
- No default exports from non-component files
- CSS is all in `src/App.css` — no CSS modules, no styled-components

### Extending the renderer

To add a new drawable object type:
1. Add a draw function in `SpriteDrawer.js`
2. Add a `case 'your_type':` in the `drawSprite` switch
3. Add the object via `worldMap.addObject({type:'your_type', x, y, data:{...}})`
4. It will auto-appear in the render pipeline

To add a new tile type:
1. Add to `src/game/data/tiles.js`
2. Add a draw function in `TileDrawer.js`
3. Add a `case 'your_tile':` in `drawTile` switch
4. Update `Pathfinder.js` TILE_COSTS if it has non-default movement cost

---

## 7. What each next phase must do

### Phase 4 — Inventory, storage & resources (tasks 4.1–4.4)

New files needed:
- `src/game/core/Inventory.js` — item ledger, states: stored/carried/reserved/in-transit/consumed
- `src/game/core/StorageSystem.js` — building storage slots, capacity, categories, overflow routing
- `src/game/hud/ResourceBar.jsx` — pinned resources in top bar
- `src/game/hud/ResourcePanel.jsx` — full resource panel with categories
- `src/game/data/resources.js` — extend with more resource types

Extend:
- `DataRegistry.js` — add `'item'` and `'job'` schemas
- `buildings.js` — add proper storage buildings (stockpile, granary)
- `WorldMap.js` — buildings layer (separate from objects), building footprints

### Phase 5 — Activities, tasks & jobs (tasks 5.1–5.7)

**Status:** Complete — travel arrival, hunger/rest interruptions, blocked retries, designation-based work,
skill XP caps, job priority/pause UI, hauling, and gatherable resource variants are implemented.

**Latest validation (2026-11-28):**
- `npm test`: 8 passed, 0 failed.
- `npm run build`: passed with 0 errors.
- `npm run lint`: completed with warnings only (unused variables/parameters and existing React ref warnings).

New files needed:
- `src/game/core/ActivitySystem.js` — shared activity definitions (chop/mine/gather/fish/haul)
- `src/game/core/TaskEngine.js` — state machine: find→check→travel→perform→deliver→repeat
- `src/game/core/JobSystem.js` — job definitions, assignment, eligibility checks
- `src/game/data/activities.js` — activity definitions (time formula, XP, outputs)
- `src/game/data/jobs.js` — job definitions
- `src/game/hud/JobPanel.jsx` — assign/remove jobs per villager

### Phase 6 — Food chain (tasks 6.1–6.5)

**Status:** Complete — wheat farm plots grow and harvest; granary eating and empty-ration alerts are active;
fishing spots, ore deposits, wildlife, hunters and rare ore finds are implemented.

New files needed:
- `src/game/core/FarmingSystem.js` — farm plot state machine (plant→grow→harvest)
- `src/game/core/FoodSystem.js` — eating logic, granary policy
- `src/game/renderer/` — extend SpriteDrawer for farm plots, dock, wildlife

### Phase 7 — Construction (tasks 7.1–7.6)

**Status:** Complete — construction, housing, roads/bridges, granary upgrades, workplace assignment and
priority controls, production targets, state controls, input/output buffer configuration, and blocker
reasons are implemented.

**Latest validation (2026-11-30):**
- `npm test`: 19 passed, 0 failed.
- `npm run build`: passed with 0 errors.
- `npm run lint`: completed with existing warnings only.

New files:
- `src/game/core/ConstructionSystem.js` — placement, projects, housing/workplaces, storage upgrades
- `src/game/hud/BuildPanel.jsx` — build menu and management panels

### Phase 8 — Time, light & weather (tasks 8.1–8.3)

**Status:** Complete — villagers follow per-job shifts, return home and rest off-shift; the renderer
shows night lighting, seasonal foliage/tints, and weather; rain/storm affect movement, outdoor work,
and crop moisture. Guard shifts are defined as a night-work hook. Crop season flags are exposed but
do not restrict growth until the later crop-rules phase.

**Latest validation (2026-11-30):**
- `npm test`: 19 passed, 0 failed.
- `npm run build`: passed with 0 errors.
- `npm run lint`: completed with warnings only.
- Local Vite entry page responded HTTP 200; browser automation was unavailable because Chromium is not installed.

New files:
- `src/game/core/ScheduleSystem.js` — per-job shift windows, including the night-guard hook
- `src/game/core/WeatherSystem.js` — seeded, season-weighted weather transitions and effects
- `test/phase8.test.js` — schedule, weather, crop, work and movement tests

### Phase 9 — Recipes & production chains (tasks 9.1–9.9)

**Status:** Complete — data-driven recipes and validation, automatic workplace input/output routing,
production buffers and targets, all planned material/food chains, quality-crafted tools, equipment wear
and repair, and a production-chain/bottleneck overview are implemented. Phase 7.5 buffer configuration
is also complete.

**Latest validation (2026-11-30):**
- `npm test`: 27 passed, 0 failed.
- `npm run build`: passed.
- `npm run lint`: completed with existing warnings only.
- Browser automation was unavailable because Chromium is not installed.

New files:
- `src/game/data/recipes.js` — data-driven processing, crafting and food recipes
- `src/game/data/tools.js` — tool tiers, quality variants, durability and display names
- `src/game/core/ProductionSystem.js` — validation, workplace buffers, chain execution and bottlenecks
- `test/phase9.test.js` — recipe, buffer, weather, quality, tool and repair regression tests

Key modified files:
- `src/game/core/ActivitySystem.js`, `TaskEngine.js`, `FoodSystem.js` — tool requirements/wear, production jobs and food values
- `src/game/core/ConstructionSystem.js` — resource-aware return of reserved construction materials
- `src/game/data/buildings.js`, `jobs.js`, `resources.js` — production workplaces, jobs and chain resources
- `src/game/GameRoot.jsx`, `hud/BuildPanel.jsx`, `hud/CharacterPanel.jsx`, `hud/HUD.jsx` — runtime integration and controls

### Phase 10 — Prophecy Window (tasks 10.1–10.6)

**Status:** Task-specific acceptance criteria complete. The Prophecy Window supports recipient tags,
structured commands and autocomplete, strict validation, recipient-specific eligibility, parameter/map
pickers, group quantity allocation, order dispatch, and history with pause/resume, cancel, priority,
replace, and locate actions. Invalid replacements now leave the current order intact. Notification toasts
were moved so they no longer cover the command panel.

**Latest validation:**
- `npm test`: 32 passed, 0 failed.
- `npm run build`: passed.
- `npm run lint`: exited 0 with existing warnings only.
- Integrated browser smoke check: panel rendered; `Build br` suggestions appeared; Tab inserted a suggestion
  without sending; invalid text was marked and Send remained disabled. The standalone appmod browser runner
  could not launch because its Chromium binary is missing.

New files:
- `src/game/data/prophecyCommands.js` — structured build, work, craft and transport command catalog
- `src/game/core/ProphecySystem.js` — validation, recipients, dispatch, movement/transport and order management
- `src/game/hud/ProphecyPanel.jsx` — recipient UI, autocomplete, parameters, validation and order history
- `test/phase10.test.js` — focused Prophecy behavior and regression tests

Key modified files:
- `src/game/GameRoot.jsx`, `src/game/core/TaskEngine.js`, `src/game/hud/HUD.jsx`,
  `src/game/hud/RightPanel.jsx`, `src/App.css` — runtime integration, task dispatch and panel styling

Known Phase 10 limits:
- Prophecy recipients and order history are in-memory only. The project has no integrated save/load flow;
  cross-cutting persistence is still outstanding.
- Tame, Trade and Train commands are not offered because their domain systems are not implemented in this phase.
- The standalone appmod browser automation runner still needs Chromium, although the integrated browser smoke check passed.

### Phase 11 — God Mode powers & Character Mode

**Status:** Tasks 11.1–11.4 are implemented. Divine energy and villager upgrades persist in browser
storage per world seed. The unrelated full-world save/load flow is still not integrated.

Implemented behavior:
- Ctrl-click a villager to inspect, then choose **Take direct control**. WASD/arrows move, clicking or
  right-clicking a walkable tile sets a path, and the camera follows. The sim remains unpaused; Space
  cannot pause in Character Mode. Return through the top-bar button or Escape; the villager's job is
  retained and autonomous work resumes.
- The controlled villager can start work, craft and transport commands from the Character Panel. These
  use ProphecySystem's normal recipient, skill, resource-node, recipe, workstation and storage checks.
- Divine energy regenerates by game ticks. Attributes, skills and learning speed can be upgraded with
  visible costs and potential caps. DivineSystem exposes serialize/deserialize; GameRoot persists and
  restores divine energy, cooldowns and villager upgrades from seed-specific browser storage.
- Blessing temporarily increases work rate and morale; Healing restores health; Rain and Sunshine force
  weather for a configured duration. Powers have energy costs and game-tick cooldowns. Weather state,
  including forced-weather expiry, is serializable.

New files:
- `src/game/data/divinePowers.js` — energy, upgrade and power defaults
- `src/game/core/CharacterModeSystem.js` — direct movement and mode transitions
- `src/game/core/DivineSystem.js` — energy, upgrades, cooldowns and powers
- `src/game/hud/DivinePanel.jsx` — energy and power controls
- `test/phase11.test.js` — mode, validation, upgrade, power and XP tests

Key modified files:
- `src/game/GameRoot.jsx`, `src/game/core/TaskEngine.js`, `src/game/core/VillagerSystem.js`,
  `src/game/core/ActivitySystem.js`, `src/game/core/ProductionSystem.js`,
  `src/game/core/WeatherSystem.js`, `src/game/core/ProphecySystem.js`,
  `src/game/core/CharacterGen.js`, `src/game/hud/CharacterPanel.jsx`,
  `src/game/hud/HUD.jsx`, `src/game/hud/TopBar.jsx`, `src/App.css`

Validation:
- `npm test`: 38 passed, 0 failed.
- `npm run build`: passed.
- `npm run lint`: exit 0; existing unused-variable/React-ref warnings remain.
- Integrated browser smoke check: game rendered; Rain changed the HUD weather, spent 20 energy and
  entered cooldown. A reload check confirmed divine energy and cooldown state restore from storage.
  The standalone appmod browser runner could not launch because its Chromium binary is missing.

Phase 11 follow-up: full-game state, including Prophecy orders, still needs the broader save/load
integration planned for later phases. Divine progress itself is already persisted.

### Phase 12 — Economy & population

**Status:** Tasks 12.1–12.6 complete and verified.

Implemented behavior:
- Every money transfer is validated against registered accounts and records amount, source, destination,
  reason, game tick/time and related entity. The top bar shows treasury coins and a brief signed change;
  the panel shows welfare reserve, recent income/expenses and the transaction ledger.
- Data-driven daily wages, per-food prices and free-ration limits are configurable in the economy panel.
  Both FoodSystem's scheduled feed and TaskEngine's hunger interruption use the same wallet/purchase/welfare
  path. The default welfare reserve and ration policy protect broke villagers when stored food is available.
- Three neighbouring settlements expose population, specialty, relationship, stock and treasury. Stock
  and treasury are updated once per game day, with money movements included in the ledger.
- Recruitment supports minimum attributes/skills/profession, budget, fee, wait estimate and likelihood band.
  Requirements increase cost/time and reduce odds; candidate Luck affects the result. A successful recruit
  enters by a walkable map-edge route and joins only after reaching camp.
- Nomad/refugee/craftsman visitors walk from the reachable map edge, show source/destination/travel reason,
  and cannot be accepted until both housing capacity and stored food are available.
- A merchant caravan arrives on Day 2, then returns periodically. Buy/sell checks stock, purse, inventory and
  storage capacity; supply and demand affect quotes, and each trade updates both balances, stock and ledger.

Starting defaults: 600 treasury coins, 300 welfare coins, one coin per worker/day, one free ration per
villager/day, three neighbours, first caravan Day 2, first visitor event Day 3. See `src/game/data/economy.js`.

New files:
- `src/game/data/economy.js` — data-driven economy rules and neighbour templates
- `src/game/core/EconomySystem.js` — accounts, validated transfers, ledger, wages, food purchases and welfare
- `src/game/core/SettlementSystem.js` — neighbours, recruitment, travellers, arrivals, caravan and trade
- `src/game/hud/EconomyPanel.jsx` — economy, neighbour, arrival and trade tabs
- `test/phase12.test.js` — ledger, wage/ration, shared food paths, recruitment, arrivals and trade tests

Key modified files:
- `src/game/GameRoot.jsx`, `src/game/core/FoodSystem.js`, `src/game/core/TaskEngine.js`,
  `src/game/core/VillagerSystem.js`, `src/game/hud/HUD.jsx`, `src/game/hud/TopBar.jsx`,
  `src/game/hud/LeftPanel.jsx`, `src/App.css`

**Latest validation (2026-11-30):**
- `npm test`: 45 passed, 0 failed.
- `npm run build`: passed.
- `npm run lint`: exit 0; existing unused-variable/React-ref warnings remain.
- Integrated browser check: coin panel, neighbour data, arriving visitor and capacity restriction rendered;
  buying one log reduced treasury by 3, increased stored logs by 1, and displayed the `−3` coin indicator.
- Standalone appmod browser runner could not launch because its Chromium binary is missing.

Known Phase 12 limits:
- Economy, neighbour, caravan, recruitment and visitor state are in-memory only. Full-world persistence is
  still planned for the save/load phase.
- The starting camp has no housing, so recruitment is disabled and visitors wait until housing is built.
- Welfare rations require stored food; an empty settlement store can still cause starvation.

### Phase 13 — Animals, combat & defence

**Status:** Tasks 13.1–13.6 complete and verified.

Implemented behavior:
- Wildlife can be tamed with bait using a trap/cage and compatible staffed pen. Animal Handler skill and Luck
  affect taming; captured animals are transported to the pen.
- Staffed pens consume stored wheat or berries daily. Chickens, cows/goats and sheep produce eggs, milk and
  wool; neglected animals lose health and can die.
- Combat uses deterministic seeded rolls for attributes, combat skill, weapon, armour, fatigue, accuracy and
  dodge. Character Mode attacks and NPC hunting/raids use the combat engine.
- Barracks/training grounds improve soldier skills. Guards patrol assigned posts/watchtowers at night;
  bandit raids and wolf-pack events generate warnings, resolve against defenders and record losses/injuries.
- Clinics staffed by healers improve health and treat injury/illness; untreated injuries can worsen and infect.
- Animals & Defence HUD tabs expose animal handling, military threat reports and healthcare states.

New files:
- `src/game/core/AnimalSystem.js` — capture, husbandry, feeding, products, starvation and transport
- `src/game/core/CombatSystem.js` — combat, training, patrols, threats and treatment
- `src/game/hud/AnimalDefensePanel.jsx` — animal, military and healthcare management
- `test/phase13.test.js` — focused taming, husbandry, combat, healthcare and raid tests

Key modified files include `src/game/GameRoot.jsx`, `src/game/core/WildlifeSystem.js`,
`src/game/core/TaskEngine.js`, `src/game/core/VillagerSystem.js`, `src/game/core/ScheduleSystem.js`,
`src/game/data/buildings.js`, `src/game/data/jobs.js`, `src/game/data/recipes.js`,
`src/game/data/resources.js`, `src/game/data/tools.js`, `src/game/renderer/SpriteDrawer.js`,
`src/game/hud/HUD.jsx`, `src/game/hud/LeftPanel.jsx` and `src/App.css`.

**Latest validation (2026-11-30):**
- `npm test`: 50 passed, 0 failed.
- `npm run build`: passed; Vite reports a 501.96 kB JS chunk-size advisory.
- Browser smoke check: app serves successfully; Animals & Defence panel and Animals/Military/Healthcare tabs render.

Known Phase 13 limits:
- Animal, combat, raid and healthcare state is in-memory only; full-world save/load is deferred to later
  persistence work.
- Raids are represented by warnings and abstract reports rather than visible raider entities.
- Hunters need multiple combat cycles when CombatSystem is wired; legacy fallback behavior remains for
  TaskEngine tests without a combat system.

### Phase 14 — Simulation architecture (next)

**Read first:** tasks 14.1–14.6 in `specs/living_world_implementation_plan.md`, plus UI spec sections on spatial
partitioning, simulation LOD, time-based catch-up, reconciliation and regions/chunks. Review `WorldMap`,
`IsoRenderer`, `Camera`, and game tick wiring in `GameRoot.jsx`; design around deterministic simulation and
measure the visible-entity/catch-up requirements rather than assuming performance.

Planned tasks, in order:
1. **14.1 Spatial partitioning** — uniform grid/spatial hash; query visible entities plus a viewport buffer;
   benchmark that work scales with visible entities.
2. **14.2 Simulation LOD** — three distance/visibility levels with gradual promotion/demotion and debug overlay.
3. **14.3 Abstract time-based progression** — off-screen work and needs progress from elapsed game time.
4. **14.4 Level-change reconciliation** — prevent double-processing, teleporting and unexplained arrivals.
5. **14.5 Regions, chunks & streaming** — load/unload persistent, versioned world chunks.
6. **14.6 Return-to-region catch-up** — apply elapsed production, construction, needs and wildlife changes
   before rendering after a region is revisited.

Use the tracker’s **Done when** lines as acceptance criteria. Phase 13 animal/combat/health state is currently
in-memory only; coordinate any persistence work with the plan’s later persistence tasks and do not silently
claim that state is saved.

---

## 8. Known quirks & gotchas

| Issue | Detail |
|---|---|
| `Math.random()` in VillagerSystem | `_pickWanderTarget` uses `Math.random()` not the seeded RNG — this is intentional (wander is cosmetic, not simulation-critical). Replace with seeded RNG if determinism of villager movement matters. |
| Water tiles unwalkable | `water` and `water_shore` both have `walkable:false`. Shore tiles are visual only — fishing tiles will need a separate flag (`markFishing`), not a walkability change. |
| Camera clamp negative X | Isometric left edge is at `-(MAP_H-1)*(TILE_W/2) = -1888px`. The clamp correctly handles this. Don't use the old formula (`0 - margin`). |
| DPR scaling | The canvas backing store is `cssSize × dpr`. All `ctx` drawing uses CSS pixels (after `setTransform(dpr,0,0,dpr,0,0)`). Screen coordinates from mouse events are CSS pixels — do NOT multiply by dpr before passing to Camera. |
| Object depth in renderer | Objects collected during tile loop are already in painter's order, but re-sorted explicitly for correctness with tall sprites. Villagers are injected into the same sort queue using `wx + wy` as their depth key. |
| Path cache invalidation | `Pathfinder._cache` is NOT auto-invalidated when terrain changes. Call `pathfinder.invalidateCache()` after any `worldMap.setTile()` or `worldMap.addObject()` that changes walkability. |
| EventScheduler callbacks | Callbacks are not serialized. On load, every system that uses the scheduler must re-register its callbacks after `deserialize()`. |
| NotificationSystem dedup | Dedup checks `dedupKey` within last 100 ticks only. Same key after 100 ticks will fire again — this is intentional for recurring warnings. |

---

## 9. Visual reference

The target aesthetic is the reference image `specs/iso1.jpg` — a bright pixel-art isometric village with:
- Saturated green grass tiles, subtle grid lines
- Chunky pine tree clusters (dark→light green puffs)
- Warm brick paths (reddish-brown)
- Animated campfire with orange/yellow glow
- Blue/teal water with shore transitions
- Dark semi-transparent HUD panels with monospace font
- Heart pill ❤ 5 in the top bar (matches exactly)
- White diamond outline on hovered/selected tiles

**Color palette reference:**
```
Grass top:    #5cb85c / #6ed46e (light variant)
Grass side L: #3d9e3d
Grass side R: #4ab44a
Water deep:   #2a7aaa
Water light:  #3aaae0
Shore:        #4aaabb
Path brick:   #c49070
Cliff:        #9a8a7a
HUD bg:       rgba(10,10,20,0.85)
HUD border:   rgba(255,255,255,0.1)
Text primary: #e8d5a3
Text dim:     #aaa / #666
Accent gold:  #ffc832
```

---

## 10. How to continue

For a new chat, follow the checklist in **Section 0**. Before coding, verify that the requested phase matches the
tracker, read its full task criteria and spec references, then inspect the implementation and tests. After coding,
run the full test suite and build; test browser flows for UI/runtime changes. Record the results and any incomplete
acceptance criteria in both the tracker and this handoff before moving to another phase.

**Do NOT skip the read step.** The codebase has specific conventions (pan direction, depth sort, data registry schema) that will cause silent bugs if ignored.

**Do NOT introduce new npm packages.** The entire game is pure Canvas 2D + React. Any algorithm needed (noise, pathfinding, data structures) is implemented from scratch in `/src/game/core/` or `/src/game/renderer/`.
