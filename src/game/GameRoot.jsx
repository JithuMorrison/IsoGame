/**
 * GameRoot — top-level game component.
 * Owns the canvas, game loop, and HUD state.
 */
import { useEffect, useRef, useState, useCallback } from 'react';

import { registry }         from './core/DataRegistry.js';
import { GameLoop }         from './core/GameLoop.js';
import { Clock }            from './core/Clock.js';
import { EventScheduler }   from './core/EventScheduler.js';
import { ScheduleSystem }   from './core/ScheduleSystem.js';
import { WeatherSystem }    from './core/WeatherSystem.js';

import { generateTerrain }   from './world/TerrainGen.js';
import { WorldMap }          from './world/WorldMap.js';
import { generateVegetation } from './world/VegetationGen.js';
import { placeStartingCamp } from './world/StartingCamp.js';

import { Pathfinder }         from './core/Pathfinder.js';
import { generateStartingVillagers } from './core/CharacterGen.js';
import { VillagerSystem }     from './core/VillagerSystem.js';
import { NotificationSystem } from './core/NotificationSystem.js';

import { Inventory }           from './core/Inventory.js';
import { StorageSystem }       from './core/StorageSystem.js';
import { ResourceNodeSystem }  from './core/ResourceNodeSystem.js';

import { ActivitySystem } from './core/ActivitySystem.js';
import { TaskEngine }     from './core/TaskEngine.js';
import { JobSystem }      from './core/JobSystem.js';
import { FarmingSystem }   from './core/FarmingSystem.js';
import { FoodSystem }      from './core/FoodSystem.js';
import { EconomySystem }   from './core/EconomySystem.js';
import { SettlementSystem } from './core/SettlementSystem.js';
import { WildlifeSystem }  from './core/WildlifeSystem.js';
import { AnimalSystem } from './core/AnimalSystem.js';
import { CombatSystem } from './core/CombatSystem.js';
import { createRNG } from './core/SeededRNG.js';
import { ConstructionSystem } from './core/ConstructionSystem.js';
import { ProductionSystem } from './core/ProductionSystem.js';
import { ProphecySystem } from './core/ProphecySystem.js';
import { CharacterModeSystem } from './core/CharacterModeSystem.js';
import { DivineSystem } from './core/DivineSystem.js';
import { DIVINE_RULES } from './data/divinePowers.js';
import { SpatialHash } from './core/SpatialHash.js';
import { SimulationLODManager } from './core/SimulationLODManager.js';

import { Camera }            from './renderer/Camera.js';
import { IsoRenderer }       from './renderer/IsoRenderer.js';

import { TILE_W, MAP_W, MAP_H, TICKS_PER_GAME_DAY } from './constants.js';
import { resolveTool, getToolName } from './data/tools.js';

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

function getDivineSaveKey(seed) {
  return `isogame_divine_v1_${seed}`;
}

function readDivineProgress(seed) {
  try {
    const raw = window.localStorage.getItem(getDivineSaveKey(seed));
    if (!raw) return { value: null, error: null };
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || !saved.divine || !Array.isArray(saved.characters)) {
      throw new Error('Divine progress has an unsupported format');
    }
    const savedAtTick = Number.isFinite(saved.savedAtTick) ? saved.savedAtTick : 0;
    const cooldowns = (saved.divine.cooldowns ?? [])
      .filter(([powerId, until]) => Object.hasOwn(DIVINE_RULES.powers, powerId) && Number.isFinite(until))
      .map(([powerId, until]) => [powerId, Math.max(0, until - savedAtTick)]);
    return {
      value: {
        divine: { ...saved.divine, lastRegenInterval: 0, cooldowns },
        characters: saved.characters,
      },
      error: null,
    };
  } catch (error) {
    console.error('[GameRoot] failed to load divine progress:', error);
    return { value: null, error };
  }
}

export default function GameRoot() {
  // ── Refs (mutable game objects — no re-render on change) ─────────────
  const canvasRef    = useRef(null);
  const gameRef      = useRef({
    loop:      null,
    clock:     null,
    scheduler: null,
    scheduleSystem: null,
    weatherSystem: null,
    worldMap:  null,
    camera:    null,
    renderer:  null,
    pathfinder: null,
    villagers: null,
    notifications: null,
    inventory:    null,
    storageSystem: null,
    resourceNodes: null,
    activitySystem: null,
    taskEngine:     null,
    jobSystem:      null,
    farmingSystem:  null,
    foodSystem:     null,
    economySystem:  null,
    settlementSystem: null,
    wildlifeSystem: null,
    animalSystem: null,
    combatSystem: null,
    constructionSystem: null,
    productionSystem: null,
    prophecySystem: null,
    characterMode: null,
    divineSystem: null,
    spatialHash: null,
    simulationLOD: null,
    lodStats: { 1: 0, 2: 0, 3: 0 },
    seed:      parseSeed(),
    startPos:  null,
    frameTime: 0,
    // input state
    keys:      new Set(),
    drag:      null,  // { startX, startY, lastX, lastY }
    _prophecyPickMode: null,
    _prophecyPickCommand: null,
    _prophecyParameters: {},
  });
  const persistDivineProgress = useCallback(() => {
    const g = gameRef.current;
    if (!g.divineSystem || !g.villagers) return;
    try {
      const state = g.divineSystem.serialize(g.villagers.getAll());
      window.localStorage.setItem(getDivineSaveKey(g.seed), JSON.stringify({
        version: 1,
        savedAtTick: g.loop?.tickCount ?? 0,
        divine: {
          energy: state.energy,
          cooldowns: state.cooldowns,
        },
        characters: state.characters,
      }));
    } catch (error) {
      console.error('[GameRoot] failed to save divine progress:', error);
      g.notifications?.push('Could not save divine upgrades to this browser', 'warning', {
        dedupKey: 'divine-save-error',
      });
    }
  }, []);

  // ── HUD state (triggers re-renders, capped to ~200ms) ────────────────
  const [hudState, setHudState] = useState({
    timeStr: 'Day 1 · Spring · 06:00 AM',
    weather: 'Sunny',
    availableTools: [],
    day: 1, season: 'Spring', year: 1,
    speed: 1, paused: false, fps: 0,
    tickCount: 0, seed: 42,
    hoveredTile: null, hoveredTileInfo: null,
    visibleTiles: 0,
    cameraX: 0, cameraY: 0, cameraZoom: 1,
    lodStats: { 1: 0, 2: 0, 3: 0 },
    // villager state
    selectedEntity: null,
    inspectTarget: null,
    selectedCharacter: null,
    inspectCharacter: null,
    villagerCount: 0,
    alerts: [],
    showPopulationPanel: false,
    resources: {},
    storageBuildings: [],
    showResourcePanel: false,
    showEconomyPanel: false,
    showAnimalDefensePanel: false,
    animals: { domestic: [], wildlife: [], pens: [], captures: [] },
    combat: { raid: null, history: [], patients: [], military: [], healerAvailable: false },
    economy: null,
    neighbors: [],
    recruitments: [],
    arrivals: [],
    caravan: null,
    showBuildPanel: false,
    buildSelection: null,
    buildRotation: 0,
    buildPreview: null,
    constructionProjects: [],
    constructedBuildings: [],
    prophecyRecipients: [],
    prophecyOrders: [],
    prophecyParameters: {},
    prophecyPickMode: null,
    characterMode: false,
    controlledVillagerId: null,
    divineEnergy: DIVINE_RULES.energy.initial,
    divinePowers: [],
  });
  const [showDebug, setShowDebug] = useState(false);

  const handleToggleBuild = useCallback(() => {
    setHudState(h => {
      const showBuildPanel = !h.showBuildPanel;
      if (!showBuildPanel) gameRef.current._buildSelection = null;
      return { ...h, showBuildPanel, buildSelection: showBuildPanel ? h.buildSelection : null };
    });
  }, []);

  const handleSelectBuild = useCallback((buildId) => {
    gameRef.current._buildSelection = buildId;
    setHudState(h => ({ ...h, showBuildPanel: true, buildSelection: buildId, buildRotation: gameRef.current._buildRotation ?? 0 }));
  }, []);

  const handleRotateBuild = useCallback(() => {
    const rotation = ((gameRef.current._buildRotation ?? 0) + 90) % 360;
    gameRef.current._buildRotation = rotation;
    setHudState(h => ({ ...h, buildRotation: rotation }));
  }, []);

  const handleRefreshConstruction = useCallback(() => {
    const construction = gameRef.current.constructionSystem;
    if (!construction) return;
    setHudState(h => ({
      ...h,
      constructionProjects: construction.getProjects().map(project => ({ ...project })),
      constructedBuildings: construction.getBuildings().map(building => ({ ...building })),
    }));
  }, []);

  const handleManageWorker = useCallback((buildingId, villagerId, slot) => {
    const g = gameRef.current;
    const result = g.constructionSystem?.manageWorker(
      buildingId, villagerId, g.villagers?.getAll() ?? [], g.jobSystem, slot,
    );
    if (result && !result.success) {
      g.notifications?.push(result.reason, 'warning', { dedupKey: `workplace_${buildingId}` });
    }
    handleRefreshConstruction();
  }, [handleRefreshConstruction]);

  const handleSetWorkplacePriority = useCallback((buildingId, priority) => {
    const g = gameRef.current;
    g.constructionSystem?.setWorkplacePriority(buildingId, priority, g.jobSystem);
    handleRefreshConstruction();
  }, [handleRefreshConstruction]);

  const handleEquipTool = useCallback((villager, itemId) => {
    const g = gameRef.current;
    if (!villager || !g.inventory || !g.storageSystem) return;
    const oldTool = villager.equipment?.mainHand;
    if (itemId === (oldTool?.itemId ?? '')) return;
    if (itemId) {
      const source = g.inventory.findStored(itemId)[0];
      if (!source || g.inventory.remove(source.locationId, itemId, 1, 'stored') !== 1) {
        g.notifications?.push(`Tool unavailable: ${getToolName(itemId)}`, 'warning');
        return;
      }
    }
    if (oldTool) g.storageSystem.storeItems(oldTool.itemId, 1, 'misc');
    villager.equipment ??= {};
    villager.equipment.mainHand = itemId ? {
      ...resolveTool(itemId),
      durability: resolveTool(itemId).maxDurability,
    } : null;
    setHudState(h => ({
      ...h,
      availableTools: Object.keys(g.inventory.getTotals()).filter(id => resolveTool(id)),
    }));
  }, []);

  const handleRepairTool = useCallback((villager) => {
    const g = gameRef.current;
    const result = g.activitySystem?.repairTool(villager, g.inventory);
    if (!result?.success) {
      g.notifications?.push(`Can't repair tool: ${result?.reason ?? 'inventory unavailable'}`, 'warning', {
        dedupKey: `tool_repair_${villager.id}`,
      });
      return;
    }
    g.notifications?.push(`${villager.name.first}'s ${villager.equipment.mainHand.toolType} repaired`, 'success', {
      dedupKey: `tool_repaired_${villager.id}_${g.loop?.tickCount ?? 0}`,
    });
  }, []);

  const handleTakeControl = useCallback((villager) => {
    const g = gameRef.current;
    const result = g.characterMode?.takeControl(villager);
    if (!result?.success) {
      g.notifications?.push(result?.reason ?? 'Character mode is unavailable', 'warning');
      return;
    }
    g.villagers?.getAll().forEach(person => { person.selected = person.id === villager.id; });
    g._inspectTarget = villager.id;
    if (g.loop?.paused) g.loop.resume();
    setHudState(h => ({
      ...h,
      paused: false,
      inspectTarget: villager.id,
      characterMode: true,
      controlledVillagerId: villager.id,
    }));
  }, []);

  const handleReturnToGodMode = useCallback(() => {
    const g = gameRef.current;
    const villager = g.characterMode?.returnToGodMode(g.villagers?.getAll() ?? []);
    g.keys.clear();
    setHudState(h => ({
      ...h,
      characterMode: false,
      controlledVillagerId: null,
      selectedCharacter: villager ?? h.selectedCharacter,
    }));
  }, []);

  const handleDivineUpgrade = useCallback((villager, kind, key) => {
    const g = gameRef.current;
    const result = g.divineSystem?.upgradeCharacter(villager, kind, key);
    if (!result?.success) {
      g.notifications?.push(result?.reason ?? 'Divine upgrade is unavailable', 'warning');
      return;
    }
    g.notifications?.push(`${villager.name.first} improved ${key} for ${result.cost} divine energy`, 'success');
    setHudState(h => ({ ...h, divineEnergy: g.divineSystem.energy }));
  }, []);

  const handleDivinePower = useCallback((powerId, targetId) => {
    const g = gameRef.current;
    const result = g.divineSystem?.applyPower(
      powerId,
      targetId,
      g.loop?.tickCount ?? 0,
      g.villagers?.getAll() ?? [],
    );
    if (!result?.success) {
      g.notifications?.push(result?.reason ?? 'Divine power is unavailable', 'warning');
      return;
    }
    g.notifications?.push(
      `${result.definition.name} used${result.target ? ` on ${result.target.name.first}` : ''}`,
      'success',
    );
    setHudState(h => ({ ...h, divineEnergy: g.divineSystem.energy }));
  }, []);

  const handleManualActivity = useCallback((villager, command) => {
    const g = gameRef.current;
    if (!villager || !command || !g.prophecySystem) return;
    const parameters = {};
    if (command.action === 'craft') {
      const workplaces = g.constructionSystem?.getBuildings().filter(building =>
        building.buildingId === command.workstationId,
      ) ?? [];
      const workstation = workplaces.sort((a, b) =>
        Math.hypot(a.x - villager.position.x, a.y - villager.position.y) -
        Math.hypot(b.x - villager.position.x, b.y - villager.position.y),
      )[0];
      if (!workstation) {
        g.notifications?.push(`No ${command.workstationId.replaceAll('_', ' ')} is available`, 'warning');
        return;
      }
      parameters.workstationId = workstation.id;
    }
    if (command.action === 'transport') {
      const buildings = g.storageSystem?.getBuildings() ?? [];
      const source = buildings.filter(building =>
        g.inventory.getAt(building.id, command.itemId, 'stored') >= command.quantity,
      ).sort((a, b) =>
        Math.hypot(a.x - villager.position.x, a.y - villager.position.y) -
        Math.hypot(b.x - villager.position.x, b.y - villager.position.y),
      )[0];
      const destination = buildings.find(building =>
        building.id !== source?.id &&
        g.storageSystem.getAvailableSpace(building.id) >= command.quantity,
      );
      if (!source || !destination) {
        g.notifications?.push(`No valid storage route for ${command.itemId}`, 'warning');
        return;
      }
      parameters.sourceId = source.id;
      parameters.destinationId = destination.id;
    }
    const result = g.prophecySystem.submit(
      command.text,
      parameters,
      g.loop?.tickCount ?? 0,
      g.clock,
      'eligible',
      null,
      [villager.id],
    );
    if (!result.success) {
      g.notifications?.push(`Can't start activity: ${result.reason}`, 'warning');
      return;
    }
    g.notifications?.push(`${command.text} started for ${villager.name.first}`, 'info');
  }, []);

  const handleRemoveProphecyRecipient = useCallback((villagerId) => {
    gameRef.current.prophecySystem?.removeRecipient(villagerId);
  }, []);

  const handleProphecyParameterChange = useCallback((field, value) => {
    const g = gameRef.current;
    g._prophecyParameters = { ...g._prophecyParameters, [field]: value };
    setHudState(h => ({ ...h, prophecyParameters: g._prophecyParameters }));
  }, []);

  const handleProphecyDraftChange = useCallback((_text, parameters = {}) => {
    const g = gameRef.current;
    g._prophecyParameters = { ...parameters };
    g._prophecyPickMode = null;
    g._prophecyPickCommand = null;
    setHudState(h => ({
      ...h,
      prophecyParameters: g._prophecyParameters,
      prophecyPickMode: null,
    }));
  }, []);

  const handleStartProphecyMapPick = useCallback((field, command) => {
    const g = gameRef.current;
    g._buildSelection = null;
    g._prophecyPickMode = field;
    g._prophecyPickCommand = command ?? null;
    setHudState(h => ({
      ...h,
      buildSelection: null,
      prophecyPickMode: field,
    }));
  }, []);

  const handleSendProphecy = useCallback((text, sendMode, replace) => {
    const g = gameRef.current;
    if (!g.prophecySystem) return { success: false, reason: 'Command system is not ready' };
    const result = g.prophecySystem.submit(
      text,
      g._prophecyParameters,
      g.loop?.tickCount ?? 0,
      g.clock,
      sendMode,
      replace,
    );
    if (!result.success) {
      g.notifications?.push(`Can't send order: ${result.reason}`, 'warning');
      return result;
    }
    g._prophecyPickMode = null;
    g._prophecyPickCommand = null;
    g.notifications?.push(`Prophecy sent: ${result.order.commandText}`, 'success');
    return result;
  }, []);

  const handleProphecyOrderAction = useCallback((orderId, villagerId, action, value) => {
    const g = gameRef.current;
    const result = g.prophecySystem?.performOrderAction(
      orderId,
      villagerId,
      action,
      value,
      g.loop?.tickCount ?? 0,
      g.clock,
    );
    if (!result) {
      g.notifications?.push(`Couldn't ${action} this order`, 'warning');
    }
  }, []);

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
    if (g.characterMode?.controlledVillagerId) {
      if (g.loop.paused) g.loop.resume();
      setHudState(h => ({ ...h, paused: false }));
      return;
    }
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

  const handleLocateProphecyOrder = useCallback((order, recipientState) => {
    const g = gameRef.current;
    const villager = g.villagers?.getAll().find(person => person.id === recipientState.villagerId);
    const project = order.sharedProjectId
      ? g.constructionSystem?.projects.get(order.sharedProjectId)
      : null;
    const building = order.parameters.workstationId
      ? g.constructionSystem?.buildings.get(order.parameters.workstationId)
      : null;
    const source = order.parameters.sourceId
      ? g.storageSystem?.getBuilding(order.parameters.sourceId)
      : null;
    const point = project ?? order.parameters.buildLocation ?? order.parameters.location ??
      order.parameters.patrolStart ?? source ?? building ?? villager?.position;
    if (point) handleLocate(point.x, point.y);
  }, [handleLocate]);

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

  const handleToggleResources = useCallback(() => {
    setHudState(h => ({ ...h, showResourcePanel: !h.showResourcePanel }));
  }, []);

  const handleToggleEconomy = useCallback(() => {
    setHudState(h => ({ ...h, showEconomyPanel: !h.showEconomyPanel }));
  }, []);

  const handleToggleAnimals = useCallback(() => {
    setHudState(h => ({ ...h, showAnimalDefensePanel: !h.showAnimalDefensePanel }));
  }, []);

  const handleAnimalAction = useCallback((action, ...args) => {
    const g = gameRef.current;
    let result;
    if (action === 'tame') result = g.animalSystem?.startTaming(args[0]);
    else if (action === 'butcher') result = g.animalSystem?.butcher(args[0]);
    else if (action === 'attack') {
      const controlled = g.characterMode?.getControlled(g.villagers?.getAll() ?? []);
      result = controlled
        ? g.combatSystem?.attackWildlife(controlled, args[0])
        : { success: false, reason: 'Take direct control of a villager to attack wildlife' };
    } else if (action === 'equip') {
      const villager = g.villagers?.getById(args[0]);
      result = g.combatSystem?.equip(villager, args[1], args[2]);
    }

    if (result?.success === false) {
      g.notifications?.push(result.reason, 'warning');
    } else if (action === 'equip' && result?.success) {
      g.notifications?.push('Equipment updated', 'success');
    }
    setHudState(h => ({
      ...h,
      animals: g.animalSystem?.getSnapshot() ?? h.animals,
      combat: g.combatSystem?.getSnapshot() ?? h.combat,
      resources: g.inventory?.getTotals() ?? h.resources,
    }));
  }, []);

  const handleEconomyAction = useCallback((action, ...args) => {
    const g = gameRef.current;
    let result;
    if (action === 'wage') result = g.economySystem?.setWage(args[0]);
    else if (action === 'foodPrice') result = g.economySystem?.setFoodPrice(args[0], args[1]);
    else if (action === 'rations') result = g.economySystem?.setWelfarePolicy(args[0]);
    else if (action === 'recruit') result = g.settlementSystem?.requestRecruitment(
      args[0], args[1], args[2], g.loop?.tickCount ?? 0, g.clock,
    );
    else if (action === 'arrival') result = args[1] === 'accept'
      ? g.settlementSystem?.acceptArrival(args[0], g.loop?.tickCount ?? 0, g.clock)
      : g.settlementSystem?.rejectArrival(args[0]);
    else if (action === 'trade') result = g.settlementSystem?.trade(
      args[0], args[1], args[2], g.loop?.tickCount ?? 0, g.clock,
    );
    if (result && !result.success) {
      g.notifications?.push(result.reason, 'warning');
    } else if (action === 'recruit' && result?.success) {
      g.notifications?.push(`Recruitment requested for ${result.fee} coins`, 'success');
    } else if (action === 'trade' && result?.success) {
      g.notifications?.push(`${args[0] === 'buy' ? 'Bought' : 'Sold'} ${args[2]} ${args[1]} for ${result.total} coins`, 'success');
    }
    if (result) {
      setHudState(h => ({
        ...h,
        economy: g.economySystem?.getSnapshot() ?? h.economy,
        neighbors: g.settlementSystem?.getNeighbors() ?? h.neighbors,
        recruitments: g.settlementSystem?.getRecruitments(g.loop?.tickCount ?? 0) ?? h.recruitments,
        arrivals: g.settlementSystem?.getArrivals().map(arrival => {
          const canAccept = g.settlementSystem.canAcceptArrival(arrival.id);
          return { ...arrival, canAccept: canAccept.canAccept, acceptReason: canAccept.reason };
        }) ?? h.arrivals,
        caravan: g.settlementSystem?.getCaravan() ?? h.caravan,
        resources: g.inventory?.getTotals() ?? h.resources,
      }));
    }
  }, []);

  const handleGetRecruitmentQuote = useCallback((settlementId, requirements, budget) => (
    gameRef.current.settlementSystem?.getRecruitmentQuote(settlementId, requirements, budget) ?? null
  ), []);

  /** Locate the storage building that holds most of an item */
  const handleLocateResource = useCallback((itemId) => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    if (!canvas || !g.camera || !g.inventory) return;
    const stored = g.inventory.findStored(itemId);
    if (stored.length === 0) return;
    const b = g.storageSystem?.getBuilding(stored[0].locationId);
    if (!b) return;
    const r = canvas.getBoundingClientRect();
    g.camera.centerOn(b.x, b.y, r.width, r.height);
  }, []);

  const handleFocusVillager = useCallback((v) => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    if (!canvas || !g.camera || !v) return;
    const r = canvas.getBoundingClientRect();
    g.camera.centerOn(v.position.x, v.position.y, r.width, r.height);
  }, []);

  const handleAssignJob = useCallback((villager, jobId) => {
    const g = gameRef.current;
    if (!g.jobSystem || !villager) return;
    const result = g.jobSystem.assign(villager, jobId);
    if (!result.success) {
      g.notifications?.push(`Can't assign job: ${result.reason}`, 'warning', {
        dedupKey: `jobfail_${villager.id}`,
      });
    } else {
      g.notifications?.push(`${villager.name.first} is now a ${jobId}`, 'info', {
        dedupKey: `jobset_${villager.id}`,
      });
    }
  }, []);

  const handleUnassignJob = useCallback((villager) => {
    const g = gameRef.current;
    if (!g.jobSystem || !villager) return;
    g.jobSystem.unassign(villager);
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
    g.scheduleSystem = new ScheduleSystem();

    // 3. World generation
    const seed = g.seed;
    g.weatherSystem = new WeatherSystem(seed);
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
    g.characterMode = new CharacterModeSystem({ worldMap: g.worldMap, pathfinder: g.pathfinder });
    g.notifications = new NotificationSystem();
    const savedDivineProgress = readDivineProgress(g.seed);
    g.divineSystem = new DivineSystem({
      weatherSystem: g.weatherSystem,
      savedState: savedDivineProgress.value?.divine,
      onStateChange: persistDivineProgress,
    });
    if (savedDivineProgress.error) {
      g.notifications.push('Divine progress could not be loaded; starting with defaults', 'warning');
    }
    const startVillagers = generateStartingVillagers(g.seed, startPos.startX, startPos.startY);
    g.divineSystem.restoreCharacters(startVillagers, savedDivineProgress.value?.characters);
    g.villagers = new VillagerSystem(g.worldMap, g.pathfinder, g.clock);
    g.villagers.setCampCenter(startPos.startX, startPos.startY);
    startVillagers.forEach(v => g.villagers.addVillager(v));
    g.spatialHash = new SpatialHash(8);
    g.simulationLOD = new SimulationLODManager();
    g.economySystem = new EconomySystem();
    startVillagers.forEach(v => g.economySystem.ensureVillagerAccount(v));
    console.log('[GameRoot] spawned', startVillagers.length, 'villagers');

    // 5c. Inventory & storage (Phase 4)
    g.inventory = new Inventory();
    g.storageSystem = new StorageSystem(g.inventory);

    // Register starting crates as storage
    const crateObjects = [];
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        for (const obj of g.worldMap.getObjects(x, y)) {
          if (obj.type === 'storage_crate') crateObjects.push(obj);
        }
      }
    }
    crateObjects.forEach((obj, i) => {
      g.storageSystem.registerBuilding(`crate_${obj.id}`, {
        capacity: 50,
        acceptedCategories: ['wood', 'stone', 'food', 'crop', 'misc'],
        storageType: 'general_storage',
        priority: 3,
        x: obj.x, y: obj.y,
        name: `Storage Crate ${i + 1}`,
      });
    });
    console.log('[GameRoot] registered', crateObjects.length, 'storage crates');

    // Seed some starting resources in the crates
    if (crateObjects.length > 0) {
      g.inventory.add(`crate_${crateObjects[0].id}`, 'log', 10, 'stored');
      g.inventory.add(`crate_${crateObjects[0].id}`, 'stone', 5, 'stored');
      if (crateObjects[1]) g.inventory.add(`crate_${crateObjects[1].id}`, 'berry', 15, 'stored');
      g.inventory.add(`crate_${crateObjects[0].id}`, 'wooden_axe_q2', 1, 'stored');
      g.inventory.add(`crate_${crateObjects[0].id}`, 'wooden_pickaxe_q2', 1, 'stored');
      g.inventory.add(`crate_${crateObjects[0].id}`, 'fishing_rod_q2', 1, 'stored');
      g.inventory.add(`crate_${crateObjects[0].id}`, 'bow_q2', 1, 'stored');
      g.inventory.add(`crate_${crateObjects[0].id}`, 'water', 20, 'stored');
    }

    // 5d. Resource nodes (Phase 4) — scan worldMap objects
    g.resourceNodes = new ResourceNodeSystem(g.worldMap, g.inventory, g.notifications);
    let nodeCount = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        // skip camp clear area (7-tile radius from start)
        const dx = x - startPos.startX, dy = y - startPos.startY;
        if (dx * dx + dy * dy <= 7 * 7) continue;

        const objs = g.worldMap.getObjects(x, y);
        for (const obj of objs) {
          if (obj.type === 'pine_small' || obj.type === 'pine_medium' || obj.type === 'pine_large') {
            const qty = obj.type === 'pine_large' ? 8 : obj.type === 'pine_medium' ? 5 : 3;
            g.resourceNodes.registerNode({
              id: `tree_${obj.id}`, type: 'tree', x, y,
              resourceId: 'log', quantity: qty, maxQuantity: qty,
              quality: 0.8 + Math.random() * 0.4,
              regenerates: true, regenRate: 1,
              objectId: obj.id,  // link back to WorldMap object
            });
            nodeCount++;
          }
          if (obj.type === 'rock_small' || obj.type === 'rock_large') {
            const qty = obj.type === 'rock_large' ? 10 : 5;
            g.resourceNodes.registerNode({
              id: `rock_${obj.id}`, type: 'rock', x, y,
              resourceId: 'stone', quantity: qty, maxQuantity: qty,
              quality: 1.0,
              regenerates: false, regenRate: 0,
              objectId: obj.id,
            });
            nodeCount++;
          }
          if (obj.type === 'berry_bush') {
            g.resourceNodes.registerNode({
              id: `bush_${obj.id}`, type: 'berry_bush', x, y,
              resourceId: 'berry', quantity: 6, maxQuantity: 6,
              quality: 1.0, regenerates: true, regenRate: 2,
              objectId: obj.id,
            });
            nodeCount++;
          }
        }
      }
    }
    console.log('[GameRoot] registered', nodeCount, 'resource nodes');

    g.constructionSystem = new ConstructionSystem({
      worldMap: g.worldMap,
      inventory: g.inventory,
      storageSystem: g.storageSystem,
      pathfinder: g.pathfinder,
      notifications: g.notifications,
    });

    // Add a basic granary to the camp storage network.
    const granaryX = Math.max(0, startPos.startX - 3);
    const granaryY = Math.max(0, startPos.startY - 1);
    g.worldMap.addObject({
      type: 'granary',
      x: granaryX,
      y: granaryY,
      data: { blocksWalk: false, storageBuilding: true },
    });
    g.storageSystem.registerBuilding('granary_camp', {
      capacity: 300,
      acceptedCategories: ['food', 'crop'],
      storageType: 'granary',
      priority: 1,
      x: granaryX,
      y: granaryY,
      name: 'Basic Granary',
    });
    g.constructionSystem.registerExisting({
      id: 'granary_camp',
      buildingId: 'granary',
      name: 'Basic Granary',
      x: granaryX,
      y: granaryY,
      size: { w: 2, h: 2 },
      capacity: 300,
    });

    // Phase 6 — seeded fishing spots, ore deposits and wildlife.
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (g.worldMap.getTile(x, y) !== 'water_shore') continue;
        const neighborsWater = [
          g.worldMap.getTile(x - 1, y), g.worldMap.getTile(x + 1, y),
          g.worldMap.getTile(x, y - 1), g.worldMap.getTile(x, y + 1),
        ].includes('water');
        if (!neighborsWater) continue;
        g.resourceNodes.registerNode({
          id: `fish_${x}_${y}`, type: 'fishing_spot', x, y,
          resourceId: 'fish', quantity: 100, maxQuantity: 100,
          quality: 1, regenerates: true, regenRate: 5,
        });
        g.worldMap.markFishing(x, y);
      }
    }

    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (g.worldMap.getTile(x, y) === 'water_shore' && (x + y) % 3 === 0) {
          g.resourceNodes.registerNode({
            id: `water_${x}_${y}`, type: 'water_source', x, y,
            resourceId: 'water', quantity: 30, maxQuantity: 30,
            quality: 1, regenerates: true, regenRate: 10,
          });
        }
        if (g.worldMap.getTile(x, y) === 'dirt' && (x * 11 + y * 7) % 89 === 0) {
          g.resourceNodes.registerNode({
            id: `clay_${x}_${y}`, type: 'clay_deposit', x, y,
            resourceId: 'clay', quantity: 10, maxQuantity: 10,
            quality: 1, regenerates: false, regenRate: 0,
          });
        }
      }
    }

    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (g.worldMap.getTile(x, y) !== 'dirt') continue;
        if ((x * 17 + y * 31) % 97 !== 0) continue;
        g.resourceNodes.registerNode({
          id: `ore_${x}_${y}`, type: 'ore_vein', x, y,
          resourceId: 'iron_ore', quantity: 12, maxQuantity: 12,
          quality: 1, regenerates: false, regenRate: 0,
        });
      }
    }

    // 5e. Activity system, task engine, job system (Phase 5)
    g.activitySystem = new ActivitySystem();
    g.foodSystem = new FoodSystem(g.inventory, g.storageSystem, g.notifications, g.economySystem);
    g.taskEngine = new TaskEngine({
      worldMap:      g.worldMap,
      pathfinder:    g.pathfinder,
      inventory:     g.inventory,
      storageSystem: g.storageSystem,
      resourceNodes: g.resourceNodes,
      activitySystem: g.activitySystem,
      scheduleSystem: g.scheduleSystem,
      weatherSystem: g.weatherSystem,
      notifications: g.notifications,
      farmingSystem: null,
      wildlifeSystem: null,
      constructionSystem: g.constructionSystem,
      foodSystem: g.foodSystem,
    });
    g.jobSystem = new JobSystem();
    g.farmingSystem = new FarmingSystem(g.worldMap, g.inventory, g.notifications);
    g.wildlifeSystem = new WildlifeSystem(g.worldMap, createRNG(g.seed ^ 0xA11A1));
    g.productionSystem = new ProductionSystem({
      inventory: g.inventory,
      storageSystem: g.storageSystem,
      constructionSystem: g.constructionSystem,
      weatherSystem: g.weatherSystem,
      scheduleSystem: g.scheduleSystem,
      jobSystem: g.jobSystem,
      notifications: g.notifications,
    });
    g.taskEngine._s.productionSystem = g.productionSystem;

    const farmX = startPos.startX + 5;
    const farmY = startPos.startY;
    if (g.worldMap.isWalkable(farmX, farmY)) {
      g.farmingSystem.createPlot('farm_camp', farmX, farmY, 3);
    }

    const wildlifeSpawns = [
      ['deer', startPos.startX - 8, startPos.startY - 6],
      ['rabbit', startPos.startX + 8, startPos.startY + 5],
      ['boar', startPos.startX - 7, startPos.startY + 7],
      ['chicken', startPos.startX + 7, startPos.startY - 5],
      ['cow', startPos.startX - 5, startPos.startY + 8],
      ['sheep', startPos.startX + 8, startPos.startY - 8],
      ['goat', startPos.startX - 9, startPos.startY + 3],
      ['wolf', startPos.startX + 9, startPos.startY + 8],
    ];
    for (const [type, x, y] of wildlifeSpawns) {
      if (g.worldMap.isWalkable(x, y)) g.wildlifeSystem.spawn(type, x, y);
    }

    g.taskEngine._s.farmingSystem = g.farmingSystem;
    g.taskEngine._s.wildlifeSystem = g.wildlifeSystem;
    g.settlementSystem = new SettlementSystem({
      seed: g.seed,
      economy: g.economySystem,
      villagers: g.villagers,
      worldMap: g.worldMap,
      pathfinder: g.pathfinder,
      camp: { x: startPos.startX, y: startPos.startY },
      inventory: g.inventory,
      storageSystem: g.storageSystem,
      constructionSystem: g.constructionSystem,
      notifications: g.notifications,
    });
    g.animalSystem = new AnimalSystem({
      seed: g.seed,
      wildlifeSystem: g.wildlifeSystem,
      constructionSystem: g.constructionSystem,
      inventory: g.inventory,
      storageSystem: g.storageSystem,
      villagers: g.villagers,
      pathfinder: g.pathfinder,
      characterMode: g.characterMode,
      notifications: g.notifications,
    });
    g.combatSystem = new CombatSystem({
      seed: g.seed,
      villagers: g.villagers,
      constructionSystem: g.constructionSystem,
      wildlifeSystem: g.wildlifeSystem,
      inventory: g.inventory,
      storageSystem: g.storageSystem,
      pathfinder: g.pathfinder,
      worldMap: g.worldMap,
      notifications: g.notifications,
    });
    g.taskEngine._s.combatSystem = g.combatSystem;
    g.prophecySystem = new ProphecySystem({
      jobSystem: g.jobSystem,
      constructionSystem: g.constructionSystem,
      storageSystem: g.storageSystem,
      inventory: g.inventory,
      resourceNodes: g.resourceNodes,
      wildlifeSystem: g.wildlifeSystem,
      farmingSystem: g.farmingSystem,
      productionSystem: g.productionSystem,
      activitySystem: g.activitySystem,
      taskEngine: g.taskEngine,
      pathfinder: g.pathfinder,
      worldMap: g.worldMap,
    });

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
        if (g.villagers && g.spatialHash && g.simulationLOD) {
          const entries = g.villagers.getAll().map(villager => ({
            id: villager.id,
            x: villager.position?.x ?? g.startPos.startX,
            y: villager.position?.y ?? g.startPos.startY,
            value: villager,
          }));
          g.spatialHash.rebuild(entries);
          g.lodStats = g.simulationLOD.update(entries, g.startPos, tick);
          for (const entry of entries) {
            entry.value.simulationLOD = entry.level;
          }
        }
        g.economySystem?.tick(tick, g.villagers?.getAll() ?? [], g.clock);
        g.settlementSystem?.tick(tick, g.clock);
        g.weatherSystem?.tick(tick, g.clock.season);
        g.divineSystem?.tick(tick, g.villagers?.getAll() ?? []);
        g.scheduler.tick(tick);
        g.notifications.setTick(tick);

        if (g.farmingSystem) g.farmingSystem.tick(g.weatherSystem, g.clock.season);
        if (g.wildlifeSystem && tick % 20 === 0) g.wildlifeSystem.tick();
        g.animalSystem?.tick(tick);
        g.combatSystem?.tick(tick, g.clock);
        g.productionSystem?.tick(tick, g.villagers?.getAll() ?? [], g.clock);

        // Resource node regen (once per game-day)
        if (g.resourceNodes && tick % TICKS_PER_GAME_DAY === 0) {
          g.resourceNodes.tickRegen(tick, g.clock);
        }

        // Villager simulation
        if (g.villagers) {
          g.villagers.tick(tick, g.clock, g.weatherSystem);

          // Task engine — drive each employed villager's task
          if (g.taskEngine && g.jobSystem) {
            for (const v of g.villagers.getAll()) {
              if (v._pendingArrival) continue;
              if (v._characterControlled) continue;
              if (['animal_handler', 'soldier', 'guard', 'healer'].includes(v.job)) continue;
              const onShift = g.scheduleSystem.isOnShift(v.job, g.clock);
              if (onShift && (g.jobSystem.isPaused(v.id) || !g.constructionSystem.canWorkerWork(v.id))) continue;
              if (onShift && g.productionSystem?.isAssignedWorker(v.id) &&
                v.needs.health >= 10 && v.needs.energy >= 5 && v.needs.hunger >= 15) continue;
              g.taskEngine.tick(v, g.clock);
            }
          }
          g.prophecySystem?.tick(tick, g.villagers.getAll(), g.clock);

          // Hunger / health alerts (checked every 20 ticks)
          if (tick % 20 === 0) {
              g.constructionSystem?.updateHousing(g.villagers.getAll().filter(v => !v._pendingArrival));
            g.foodSystem?.tick(g.villagers.getAll().filter(v => !v._pendingArrival), g.clock);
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

        // WASD / arrows control the active villager, or pan the camera in God Mode.
        const { keys, camera } = g;
        const controlled = g.characterMode?.getControlled(g.villagers?.getAll() ?? []);
        if (controlled) {
          const dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
            Number(keys.has('KeyA') || keys.has('ArrowLeft'));
          const dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) -
            Number(keys.has('KeyW') || keys.has('ArrowUp'));
          if (dx || dy) g.characterMode.moveBy(controlled, dx, dy);
          const rect = canvas.getBoundingClientRect();
          camera.centerOn(controlled.position.x, controlled.position.y, rect.width, rect.height);
        } else {
          const panSpeed = 14;
          if (keys.has('KeyW') || keys.has('ArrowUp'))    camera.pan(0,         -panSpeed * camera.zoom);
          if (keys.has('KeyS') || keys.has('ArrowDown'))  camera.pan(0,          panSpeed * camera.zoom);
          if (keys.has('KeyA') || keys.has('ArrowLeft'))  camera.pan(-panSpeed * camera.zoom, 0);
          if (keys.has('KeyD') || keys.has('ArrowRight')) camera.pan( panSpeed * camera.zoom, 0);
        }
        if (!controlled && (keys.has('KeyW') || keys.has('KeyS') ||
            keys.has('KeyA') || keys.has('KeyD') ||
            keys.has('ArrowUp') || keys.has('ArrowDown') ||
            keys.has('ArrowLeft') || keys.has('ArrowRight'))) {
          camera.clamp(canvas.getBoundingClientRect().width, canvas.getBoundingClientRect().height);
        }
      },
      onRender(_interp, fps) {
        g.frameTime = performance.now();
        if (g.renderer && g.worldMap && g.clock) {
          g.renderer.render(
            {
              worldMap: g.worldMap,
              clock: g.clock,
              villagers: g.villagers,
              resourceNodes: g.resourceNodes,
              weatherSystem: g.weatherSystem,
              constructionSystem: g.constructionSystem,
              buildSelection: g._buildSelection,
              buildRotation: g._buildRotation ?? 0,
            },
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
      const buildSelection = g._buildSelection ?? null;
      const buildPreview = buildSelection && hovered
        ? g.constructionSystem?.validatePlacement(buildSelection, hovered.tx, hovered.ty, g._buildRotation ?? 0) ?? null
        : null;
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

      // Skill level-up detection
      if (g.villagers) {
        for (const v of allV) {
          if (!g._prevSkills) g._prevSkills = {};
          const prev = g._prevSkills[v.id] ?? {};
          for (const [skillId, sk] of Object.entries(v.skills ?? {})) {
            const prevLevel = prev[skillId] ?? sk.level;
            if (sk.level > prevLevel) {
              g.notifications?.push(
                `${v.name.first}'s ${skillId} improved to level ${sk.level}!`,
                'info',
                { dedupKey: `skill_${v.id}_${skillId}_${sk.level}` }
              );
            }
          }
          g._prevSkills[v.id] = Object.fromEntries(
            Object.entries(v.skills ?? {}).map(([k, s]) => [k, s.level])
          );
        }
      }

      setHudState(h => ({
        ...h,
        timeStr: clock.getTimeString(),
        weather: g.weatherSystem?.weather ?? 'sunny',
        availableTools: Object.keys(g.inventory?.getTotals() ?? {}).filter(id => resolveTool(id)),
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
        lodStats: g.lodStats,
        villagerCount: allV.length,
        alerts: g.notifications?.getRecent(5) ?? [],
        selectedEntity: selectedChar ? { type: 'villager', id: selectedChar.id } : null,
        selectedCharacter: selectedChar,
        inspectCharacter: inspectChar,
        resources: g.inventory?.getTotals() ?? {},
        storageBuildings: (() => {
          if (!g.storageSystem) return [];
          return g.storageSystem.getBuildings().map(b => ({
            ...b,
            _availableSpace: g.storageSystem.getAvailableSpace(b.id),
          }));
        })(),
        showResourcePanel: h.showResourcePanel,  // carry forward
        showEconomyPanel: h.showEconomyPanel,
        showAnimalDefensePanel: h.showAnimalDefensePanel,
        animals: g.animalSystem?.getSnapshot() ?? { domestic: [], wildlife: [], pens: [], captures: [] },
        combat: g.combatSystem?.getSnapshot() ?? { raid: null, history: [], patients: [], military: [], healerAvailable: false },
        economy: g.economySystem?.getSnapshot() ?? null,
        neighbors: g.settlementSystem?.getNeighbors() ?? [],
        recruitments: g.settlementSystem?.getRecruitments(loop.tickCount) ?? [],
        arrivals: g.settlementSystem?.getArrivals().map(arrival => {
          const canAccept = g.settlementSystem.canAcceptArrival(arrival.id);
          return { ...arrival, canAccept: canAccept.canAccept, acceptReason: canAccept.reason };
        }) ?? [],
        caravan: g.settlementSystem?.getCaravan() ?? null,
        showBuildPanel: h.showBuildPanel,
        buildSelection,
        buildPreview,
        constructionProjects: g.constructionSystem?.getProjects().map(project => ({ ...project })) ?? [],
        constructedBuildings: g.constructionSystem?.getBuildings().map(building => ({ ...building })) ?? [],
        buildRotation: g._buildRotation ?? 0,
        prophecyRecipients: g.prophecySystem?.getRecipients(allV) ?? [],
        prophecyOrders: g.prophecySystem?.getOrders() ?? [],
        prophecyParameters: { ...g._prophecyParameters },
        prophecyPickMode: g._prophecyPickMode,
        characterMode: Boolean(g.characterMode?.controlledVillagerId),
        controlledVillagerId: g.characterMode?.controlledVillagerId ?? null,
        divineEnergy: g.divineSystem?.energy ?? DIVINE_RULES.energy.initial,
        divinePowers: Object.keys(DIVINE_RULES.powers).map(powerId => ({
          id: powerId,
          ...g.divineSystem?.getPowerState(
            powerId,
            loop.tickCount,
            g.characterMode?.controlledVillagerId ?? selectedChar?.id ?? inspectChar?.id,
            allV,
          ),
        })),
      }));
    }, 200);

    // Ref for reading latest hudState inside interval (avoids stale closure)
    // g._inspectTarget is updated whenever inspect target changes

    // 10. Keyboard handlers
    function onKeyDown(e) {
      if (e.target instanceof HTMLElement &&
          e.target.matches('input, select, textarea, button, [contenteditable="true"]')) return;
      g.keys.add(e.code);
      if (g.characterMode?.controlledVillagerId &&
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      // Space → pause/resume
      if (e.code === 'Space') {
        e.preventDefault();
        if (g.characterMode?.controlledVillagerId) {
          if (g.loop.paused) { g.loop.resume(); setHudState(h => ({ ...h, paused: false })); }
        } else if (g.loop.paused) { g.loop.resume(); setHudState(h => ({...h, paused:false})); }
        else               { g.loop.pause();  setHudState(h => ({...h, paused:true})); }
      }
      // ESC → close panels / deselect
      if (e.code === 'Escape') {
        if (g.characterMode?.controlledVillagerId) {
          handleReturnToGodMode();
          g.keys.clear();
          return;
        }
        g._buildSelection = null;
        g.villagers?.getAll().forEach(v => { v.selected = false; });
        g._inspectTarget = null;
        setHudState(h => ({ ...h, selectedEntity: null, inspectTarget: null, showPopulationPanel: false, showResourcePanel: false, showEconomyPanel: false, showAnimalDefensePanel: false, showBuildPanel: false, buildSelection: null }));
      }
      // Backtick → debug overlay
      if (e.code === 'Backquote') setShowDebug(v => !v);
      if (e.code === 'KeyR' && g._buildSelection) {
        g._buildRotation = ((g._buildRotation ?? 0) + 90) % 360;
        setHudState(h => ({ ...h, buildRotation: g._buildRotation }));
      }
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
          if (g._buildSelection) {
            const rect = canvas.getBoundingClientRect();
            const { tx, ty } = g.camera.screenToTile(e.clientX - rect.left, e.clientY - rect.top);
            const result = g.constructionSystem.place(g._buildSelection, tx, ty, g._buildRotation ?? 0);
            if (!result.valid) {
              g.notifications.push(`Can't build here: ${result.reason}`, 'warning', { dedupKey: 'buildfail' });
            } else if (result.complete) {
              g.notifications.push(`${g.constructionSystem.getOptions().find(option => option.buildId === g._buildSelection)?.name} placed`, 'info');
            } else {
              g.notifications.push(`${result.project.name} blueprint placed — assign a builder to begin`, 'info');
            }
            g.drag = null;
            handleRefreshConstruction();
            return;
          }
          if (g._prophecyPickMode) {
            const rect = canvas.getBoundingClientRect();
            const { tx, ty } = g.camera.screenToTile(e.clientX - rect.left, e.clientY - rect.top);
            if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) {
              g.notifications.push('Choose a location inside the map', 'warning');
              g.drag = null;
              return;
            }
            const field = g._prophecyPickMode;
            let value;
            if (field === 'targetNode') {
              const node = g.resourceNodes?.getNodeAt(tx, ty);
              const expected = g._prophecyPickCommand;
              if (!node ||
                  node.depleted || node.quantity <= 0 ||
                  (expected?.nodeType && node.type !== expected.nodeType) ||
                  (expected?.resourceId && node.resourceId !== expected.resourceId)) {
                g.notifications.push('Choose a matching resource node', 'warning');
                g.drag = null;
                return;
              }
              value = { targetNodeId: node.id };
            } else if (field === 'sourceId' || field === 'destinationId') {
              const storage = g.storageSystem?.getBuildings().find(building => {
                const placed = g.constructionSystem?.buildings.get(building.id);
                const size = placed?.size ?? { w: 1, h: 1 };
                return tx >= building.x && tx < building.x + size.w &&
                  ty >= building.y && ty < building.y + size.h;
              });
              if (!storage) {
                g.notifications.push('Choose a storage building', 'warning');
                g.drag = null;
                return;
              }
              value = { [field]: storage.id };
            } else {
              value = { [field]: { x: tx, y: ty } };
            }
            g._prophecyParameters = { ...g._prophecyParameters, ...value };
            g._prophecyPickMode = null;
            g._prophecyPickCommand = null;
            setHudState(h => ({
              ...h,
              prophecyParameters: g._prophecyParameters,
              prophecyPickMode: null,
            }));
            g.notifications.push('Command parameter selected', 'info');
            g.drag = null;
            return;
          }
          // ── Click: villager selection / inspection ────────────────────
          const rect = canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const hitVillager = getVillagerAtScreen(sx, sy);

          const controlled = g.characterMode?.getControlled(g.villagers?.getAll() ?? []);
          if (controlled) {
            if (!hitVillager) {
              const { tx, ty } = g.camera.screenToTile(sx, sy);
              const result = g.characterMode.moveTo(controlled, tx, ty);
              if (!result.success) g.notifications.push(result.reason, 'warning');
            }
            g.drag = null;
            return;
          }

          if (hitVillager) {
            if (e.ctrlKey || e.metaKey) {
              g.villagers.getAll().forEach(v => { v.selected = false; });
              // inspect
              g._inspectTarget = hitVillager.id;
              setHudState(h => ({
                ...h,
                inspectTarget: hitVillager.id,
                selectedEntity: { type: 'villager', id: hitVillager.id },
                showPopulationPanel: h.showPopulationPanel,
              }));
            } else if (e.shiftKey) {
              if (g.prophecySystem?.addRecipient(hitVillager.id)) {
                g.notifications.push(`${hitVillager.name.first} added to prophecy recipients`, 'info');
              }
            } else {
              g.villagers.getAll().forEach(v => { v.selected = false; });
              // select
              hitVillager.selected = true;
              setHudState(h => ({
                ...h,
                selectedEntity: { type: 'villager', id: hitVillager.id },
                inspectTarget: null,
              }));
            }
          } else {
            // deselect; also check for resource node click
            g.villagers?.getAll().forEach(v => { v.selected = false; });
            g._inspectTarget = null;

            // Check if the clicked tile has a resource node
            const rect2 = canvas.getBoundingClientRect();
            const sx2 = e.clientX - rect2.left;
            const sy2 = e.clientY - rect2.top;
            const { tx, ty } = g.camera.screenToTile(sx2, sy2);
            if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
              const node = g.resourceNodes?.getNodeAt(tx, ty);
              if (node) {
                if (g.resourceNodes.isDesignated(node.id)) {
                  g.resourceNodes.undesignate(node.id);
                  g.notifications.push(`Removed designation from ${node.type}`, 'info', {
                    dedupKey: `desg_${node.id}`,
                  });
                } else {
                  g.resourceNodes.designate(node.id);
                  g.notifications.push(`Designated ${node.type} for harvesting`, 'info', {
                    dedupKey: `desg_${node.id}`,
                  });
                }
              } else {
                setHudState(h => ({ ...h, selectedEntity: null, inspectTarget: null }));
              }
            } else {
              setHudState(h => ({ ...h, selectedEntity: null, inspectTarget: null }));
            }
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
      if (selected._characterControlled) {
        const result = g.characterMode.moveTo(selected, tx, ty);
        if (!result.success) g.notifications.push(result.reason, 'warning');
        return;
      }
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
        onLocateResource={handleLocateResource}
        onDismissAlert={handleDismissAlert}
        onClosePanel={handleClosePanel}
        onDeselect={handleDeselect}
        onTogglePopulation={handleTogglePopulation}
        onToggleResources={handleToggleResources}
        onToggleEconomy={handleToggleEconomy}
        onEconomyAction={handleEconomyAction}
        onToggleAnimals={handleToggleAnimals}
        onAnimalAction={handleAnimalAction}
        onGetRecruitmentQuote={handleGetRecruitmentQuote}
        onFocusVillager={handleFocusVillager}
        allVillagers={allVillagers}
        onAssignJob={handleAssignJob}
        onUnassignJob={handleUnassignJob}
        jobSystem={gameRef.current.jobSystem}
        onTakeControl={handleTakeControl}
        onReturnToGodMode={handleReturnToGodMode}
        onDivineUpgrade={handleDivineUpgrade}
        onDivinePower={handleDivinePower}
        onManualActivity={handleManualActivity}
        divineSystem={gameRef.current.divineSystem}
        divineCommands={gameRef.current.prophecySystem?.getCommandCatalog().filter(command =>
          ['work', 'craft', 'transport'].includes(command.action),
        ) ?? []}
        construction={gameRef.current.constructionSystem}
        onToggleBuild={handleToggleBuild}
        onSelectBuild={handleSelectBuild}
        onRotateBuild={handleRotateBuild}
        onRefreshConstruction={handleRefreshConstruction}
        onManageWorker={handleManageWorker}
        onSetWorkplacePriority={handleSetWorkplacePriority}
        productionSystem={gameRef.current.productionSystem}
        availableTools={hudState.availableTools}
        onEquipTool={handleEquipTool}
        onRepairTool={handleRepairTool}
        prophecySystem={gameRef.current.prophecySystem}
        onRemoveProphecyRecipient={handleRemoveProphecyRecipient}
        onProphecyParameterChange={handleProphecyParameterChange}
        onProphecyDraftChange={handleProphecyDraftChange}
        onStartProphecyMapPick={handleStartProphecyMapPick}
        onSendProphecy={handleSendProphecy}
        onProphecyOrderAction={handleProphecyOrderAction}
        onLocateProphecyOrder={handleLocateProphecyOrder}
      />
    </div>
  );
}
