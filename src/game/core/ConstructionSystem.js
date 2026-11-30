/**
 * ConstructionSystem — validates placement and manages building blueprints.
 * @module core/ConstructionSystem
 */
import { BUILDING_DEFS } from '../data/buildings.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { TILE_DEFS } from '../data/tiles.js';

const PLACEABLE = Object.values(BUILDING_DEFS).filter(def =>
  def.placeable !== false && def.category !== 'decoration' && def.id !== 'storage_crate'
);

export class ConstructionSystem {
  constructor({ worldMap, inventory, storageSystem, pathfinder, notifications }) {
    this.worldMap = worldMap;
    this.inventory = inventory;
    this.storageSystem = storageSystem;
    this.pathfinder = pathfinder;
    this.notifications = notifications;
    this.projects = new Map();
    this.buildings = new Map();
    this._nextId = 1;
    this._workplaces = new Map();
  }

  getOptions() {
    return [
      ...PLACEABLE.map(def => ({ ...def, buildId: def.id, kind: 'building' })),
      { id: 'road', buildId: 'road', name: 'Brick Path', category: 'path', size: { w: 1, h: 1 }, cost: { log: 1 }, kind: 'road' },
      { id: 'bridge', buildId: 'bridge', name: 'Bridge', category: 'path', size: { w: 1, h: 1 }, cost: { log: 3 }, kind: 'bridge' },
    ];
  }

  validatePlacement(buildId, x, y, rotation = 0) {
    const def = this.getOptions().find(option => option.buildId === buildId);
    if (!def) return { valid: false, reason: 'Unknown build option' };
    const isBridge = def.kind === 'bridge';
    const tile = this.worldMap.getTile(x, y);
    if (tile === null) return { valid: false, reason: 'Outside the map' };
    if (isBridge) {
      if (tile !== 'water') return { valid: false, reason: 'Bridge must be placed over deep water' };
      const bank = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
        .some(([bx, by]) => this.worldMap.getTile(bx, by) !== null && TILE_DEFS[this.worldMap.getTile(bx, by)]?.walkable);
      if (!bank) return { valid: false, reason: 'Bridge must connect to a walkable shore' };
    } else if (def.kind === 'road') {
      if (!TILE_DEFS[tile]?.buildable) return { valid: false, reason: 'Roads require buildable land' };
    } else {
      const baseSize = def.size ?? { w: 1, h: 1 };
      const { w, h } = rotation % 180 ? { w: baseSize.h, h: baseSize.w } : baseSize;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const current = this.worldMap.getTile(x + dx, y + dy);
          if (current === null) return { valid: false, reason: 'Building footprint extends outside the map' };
          if (!TILE_DEFS[current]?.buildable) return { valid: false, reason: `${current} terrain is not buildable` };
          if (this.worldMap.getObjects(x + dx, y + dy).length) return { valid: false, reason: 'Building footprint is blocked' };
          if (Array.from(this.buildings.values()).some(building =>
            x + dx >= building.x && x + dx < building.x + building.size.w &&
            y + dy >= building.y && y + dy < building.y + building.size.h
          )) return { valid: false, reason: 'An existing building occupies this tile' };
          if (Array.from(this.projects.values()).some(project =>
            x + dx >= project.x && x + dx < project.x + project.size.w &&
            y + dy >= project.y && y + dy < project.y + project.size.h
          )) return { valid: false, reason: 'Another blueprint occupies this tile' };
        }
      }
    }

    for (const [itemId, required] of Object.entries(def.cost ?? {})) {
      const available = this.inventory.findStored(itemId).reduce((sum, item) => sum + item.qty, 0);
      if (available < required) return { valid: false, reason: `Missing ${required - available} ${itemId}` };
    }
    return { valid: true, reason: '', def };
  }

  place(buildId, x, y, rotation = 0) {
    const result = this.validatePlacement(buildId, x, y, rotation);
    if (!result.valid) return result;
    const def = result.def;
    if (def.kind === 'road') {
      if (!this._payCost(def.cost)) return { valid: false, reason: 'Materials changed before placement' };
      this.worldMap.setTile(x, y, 'path_brick');
      this.pathfinder?.invalidateCache();
      return { valid: true, complete: true, reason: '' };
    }
    if (def.kind === 'bridge') {
      if (!this._payCost(def.cost)) return { valid: false, reason: 'Materials changed before placement' };
      this.worldMap.setTile(x, y, 'bridge');
      this.pathfinder?.invalidateCache();
      return { valid: true, complete: true, reason: '' };
    }
    const id = `site_${this._nextId++}`;
    const baseSize = def.size ?? { w: 1, h: 1 };
    const size = rotation % 180 ? { w: baseSize.h, h: baseSize.w } : { ...baseSize };
    const reserved = [];
    for (const [itemId, qty] of Object.entries(def.cost ?? {})) {
      let remaining = qty;
      for (const source of this.inventory.findStored(itemId)) {
        const moved = Math.min(source.qty, remaining);
        if (moved && this.inventory.move(source.locationId, id, itemId, moved, 'stored', 'reserved')) {
          reserved.push({ itemId, qty: moved });
          remaining -= moved;
        }
        if (!remaining) break;
      }
      if (remaining) {
        this._refund(id, reserved);
        return { valid: false, reason: `Could not reserve ${itemId}` };
      }
    }
    const project = {
      id, buildingId: def.id, name: def.name, x, y, size: { ...size },
      progress: 0, constructionTicks: def.constructionTicks ?? 600,
      stage: 0, state: 'waiting', paused: false, priority: 3, reserved,
      rotation: rotation % 360,
    };
    this.projects.set(id, project);
    for (let dy = 0; dy < size.h; dy++) {
      for (let dx = 0; dx < size.w; dx++) {
        this.worldMap.addObject({
          type: 'construction_site', x: x + dx, y: y + dy,
          data: { blocksWalk: false, projectId: id, stage: 0 },
        });
      }
    }
    return { valid: true, complete: false, project };
  }

  getAvailableProject() {
    return Array.from(this.projects.values())
      .filter(project => !project.paused && project.state !== 'complete')
      .sort((a, b) => a.priority - b.priority || b.progress - a.progress)[0] ?? null;
  }

  work(projectId) {
    const project = this.projects.get(projectId);
    if (!project || project.paused) return { complete: false, reason: 'Project is paused or unavailable' };
    project.state = 'building';
    project.progress++;
    project.stage = Math.min(3, Math.floor(project.progress / (project.constructionTicks / 4)));
    for (const obj of this.worldMap._objMap.values()) {
      if (obj.type === 'construction_site' && obj.data?.projectId === projectId) obj.data.stage = project.stage;
    }
    if (project.progress < project.constructionTicks) return { complete: false };
    this._finish(project);
    return { complete: true };
  }

  pause(projectId, paused = true) {
    const project = this.projects.get(projectId);
    if (!project) return false;
    project.paused = paused;
    return true;
  }

  setPriority(projectId, priority) {
    const project = this.projects.get(projectId);
    if (!project) return false;
    project.priority = Math.max(1, Math.min(5, Math.floor(Number(priority) || 3)));
    return true;
  }

  relocate(projectId, x, y) {
    const project = this.projects.get(projectId);
    if (!project) return { valid: false, reason: 'Project not found' };
    const original = { x: project.x, y: project.y };
    for (const obj of [...this.worldMap._objMap.values()]) {
      if (obj.type === 'construction_site' && obj.data?.projectId === projectId) this.worldMap.removeObject(obj.id);
    }
    this.projects.delete(projectId);
    const result = this.validatePlacement(project.buildingId, x, y, project.rotation);
    this.projects.set(projectId, project);
    if (!result.valid) {
      project.x = original.x; project.y = original.y;
      this._addSiteObjects(project);
      return result;
    }
    project.x = x; project.y = y;
    this._addSiteObjects(project);
    return { valid: true, reason: '' };
  }

  cancel(projectId) {
    const project = this.projects.get(projectId);
    if (!project) return false;
    for (const obj of [...this.worldMap._objMap.values()]) {
      if (obj.type === 'construction_site' && obj.data?.projectId === projectId) this.worldMap.removeObject(obj.id);
    }
    this._refund(projectId, project.reserved);
    this.projects.delete(projectId);
    return true;
  }

  getBuildings() { return Array.from(this.buildings.values()); }
  getProjects() { return Array.from(this.projects.values()); }

  registerExisting(building) {
    const def = BUILDING_DEFS[building.buildingId];
    const workerSlots = def?.workerSlots ?? building.workerSlots ?? 0;
    this.buildings.set(building.id, {
      target: 0, priority: 3, paused: false, state: 'active',
      inputTargets: {}, outputTargets: {},
      recipeId: def?.recipes?.[0] ?? null,
      ...building,
      workers: Array.from({ length: workerSlots }, (_, slot) => building.workers?.[slot] ?? null),
    });
  }

  updateHousing(villagers) {
    const homes = Array.from(this.buildings.values()).filter(building => building.housingCapacity > 0);
    for (const home of homes) home.residents = [];
    for (const villager of villagers) {
      const currentHome = homes.find(home => home.id === villager.home);
      if (currentHome && currentHome.residents.length < currentHome.housingCapacity) {
        currentHome.residents.push(villager.id);
        continue;
      }
      villager.home = null;
      const available = homes
        .filter(home => home.residents.length < home.housingCapacity)
        .sort((a, b) =>
          Math.abs(a.x - villager.position.x) + Math.abs(a.y - villager.position.y) -
          Math.abs(b.x - villager.position.x) - Math.abs(b.y - villager.position.y)
        )[0];
      if (available) {
        villager.home = available.id;
        available.residents.push(villager.id);
      } else {
        this.notifications?.push(`${villager.name.first} is homeless`, 'warning', {
          dedupKey: `homeless_${villager.id}`,
        });
      }
    }
  }

  manageWorker(buildingId, villagerId, villagers, jobSystem, slot = 0) {
    const building = this.buildings.get(buildingId);
    if (!building) return { success: false, reason: 'Workplace not found' };
    const def = BUILDING_DEFS[building.buildingId];
    if (!def?.workerSlots || !def.workJob) return { success: false, reason: 'This building has no worker slots' };
    const previousId = building.workers[slot] ?? null;
    if (!villagerId) {
      if (previousId) {
        const villager = villagers.find(person => person.id === previousId);
        if (villager) jobSystem.unassign(villager);
        building.workers[slot] = null;
      }
      return { success: true };
    }
    if (previousId === villagerId) return { success: true };
    if (!previousId && building.workers.filter(Boolean).length >= def.workerSlots) {
      return { success: false, reason: 'All worker slots are full' };
    }
    const villager = villagers.find(person => person.id === villagerId);
    if (!villager) return { success: false, reason: 'Villager not found' };
    if (previousId) {
      const previousVillager = villagers.find(person => person.id === previousId);
      if (previousVillager) jobSystem.unassign(previousVillager);
    }
    for (const workplace of this.buildings.values()) {
      const assignedSlot = workplace.workers?.indexOf(villagerId) ?? -1;
      if (assignedSlot !== -1) workplace.workers[assignedSlot] = null;
    }
    const result = jobSystem.assign(villager, def.workJob);
    if (!result.success) return result;
    building.workers[slot] = villagerId;
    jobSystem.setPriority(villagerId, building.priority ?? 3);
    return { success: true };
  }

  setWorkplaceState(buildingId, state) {
    const building = this.buildings.get(buildingId);
    if (!building || !['active', 'paused', 'disabled'].includes(state)) return false;
    building.state = state;
    building.paused = state !== 'active';
    return true;
  }

  setWorkplaceTarget(buildingId, target) {
    const building = this.buildings.get(buildingId);
    if (!building) return false;
    building.target = Math.max(0, Math.floor(Number(target) || 0));
    return true;
  }

  setWorkplacePriority(buildingId, priority, jobSystem) {
    const building = this.buildings.get(buildingId);
    if (!building) return false;
    building.priority = Math.max(1, Math.min(5, Math.floor(Number(priority) || 3)));
    for (const villagerId of building.workers ?? []) {
      if (villagerId) jobSystem?.setPriority(villagerId, building.priority);
    }
    return true;
  }

  canWorkerWork(villagerId) {
    return !Array.from(this.buildings.values()).some(building =>
      building.workers?.includes(villagerId) && building.state !== 'active'
    );
  }

  upgradeGranary(buildingId) {
    const building = this.buildings.get(buildingId);
    const levels = ['granary', 'improved_granary', 'stone_granary', 'advanced_granary'];
    const next = levels[levels.indexOf(building?.buildingId) + 1];
    if (!building || !next) return { success: false, reason: 'No further granary upgrade available' };
    const def = BUILDING_DEFS[next];
    for (const [itemId, qty] of Object.entries(def.upgradeCost ?? {})) {
      if (this.inventory.findStored(itemId).reduce((sum, row) => sum + row.qty, 0) < qty) {
        return { success: false, reason: `Missing ${itemId}` };
      }
    }
    if (!this._payCost(def.upgradeCost)) return { success: false, reason: 'Unable to reserve upgrade materials' };
    building.buildingId = next;
    building.name = def.name;
    building.capacity = def.capacity;
    this.storageSystem.registerBuilding(building.id, {
      ...this.storageSystem.getBuilding(building.id),
      capacity: def.capacity,
      acceptedCategories: def.acceptedCategories,
      storageType: def.storageType,
      name: def.name,
    });
    return { success: true };
  }

  _finish(project) {
    for (const obj of [...this.worldMap._objMap.values()]) {
      if (obj.type === 'construction_site' && obj.data?.projectId === project.id) this.worldMap.removeObject(obj.id);
    }
    const def = BUILDING_DEFS[project.buildingId];
    const building = {
      id: `building_${project.id}`,
      buildingId: project.buildingId,
      name: project.name,
      x: project.x, y: project.y, size: project.size,
      workers: Array(def?.workerSlots ?? 0).fill(null), workerSlots: def?.workerSlots ?? 0,
      capacity: def?.capacity ?? 0, residents: [],
      housingCapacity: def?.category === 'housing' ? def.capacity : 0,
      target: 0, priority: 3, inputs: {}, outputs: {}, inputTargets: {}, outputTargets: {},
      recipeId: def?.recipes?.[0] ?? null, productionProgress: 0,
      produced: {}, productionStatus: def?.recipes ? 'Waiting' : '', productionReason: '',
      paused: false, state: 'active',
    };
    this.buildings.set(building.id, building);
    this.worldMap.addObject({
      type: project.buildingId,
      x: project.x, y: project.y,
      data: { blocksWalk: false, buildingId: building.id, stage: 4 },
    });
    for (const { itemId, qty } of project.reserved) this.inventory.remove(project.id, itemId, qty, 'reserved');
    project.state = 'complete';
    this.projects.delete(project.id);
    if (def?.storageType) {
      this.storageSystem.registerBuilding(building.id, {
        ...def, x: building.x, y: building.y, name: building.name,
      });
    }
    this.notifications?.push(`${building.name} completed`, 'success', { dedupKey: `built_${building.id}` });
  }

  _addSiteObjects(project) {
    for (let dy = 0; dy < project.size.h; dy++) {
      for (let dx = 0; dx < project.size.w; dx++) {
        this.worldMap.addObject({
          type: 'construction_site', x: project.x + dx, y: project.y + dy,
          data: { blocksWalk: false, projectId: project.id, stage: project.stage },
        });
      }
    }
  }

  _payCost(cost) {
    for (const [itemId, qty] of Object.entries(cost ?? {})) {
      const available = this.inventory.findStored(itemId).reduce((sum, item) => sum + item.qty, 0);
      if (available < qty) return false;
    }
    const moved = [];
    for (const [itemId, qty] of Object.entries(cost ?? {})) {
      for (const source of this.inventory.findStored(itemId)) {
        const remaining = qty - moved.filter(entry => entry.itemId === itemId).reduce((sum, entry) => sum + entry.qty, 0);
        const amount = Math.min(source.qty, remaining);
        if (amount <= 0) break;
        const removed = this.inventory.remove(source.locationId, itemId, amount, 'stored');
        if (removed !== amount) {
          for (const entry of moved) {
            this.storageSystem.storeItems(entry.itemId, entry.qty, this._storageCategory(entry.itemId));
          }
          return false;
        }
        moved.push({ itemId, qty: removed });
      }
    }
    return true;
  }

  _refund(locationId, entries) {
    for (const { itemId, qty } of entries) {
      this.inventory.remove(locationId, itemId, qty, 'reserved');
      this.storageSystem.storeItems(itemId, qty, this._storageCategory(itemId));
    }
  }

  _storageCategory(itemId) {
    return RESOURCE_DEFS[itemId]?.category ?? 'misc';
  }
}
