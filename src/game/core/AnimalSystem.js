/**
 * AnimalSystem — capture, husbandry, feeding, and domestic products.
 * @module core/AnimalSystem
 */
import { BUILDING_DEFS } from '../data/buildings.js';
import { TICKS_PER_GAME_DAY } from '../constants.js';
import { createRNG } from './SeededRNG.js';

const PRODUCT_BY_ANIMAL = {
  chicken: { itemId: 'egg', interval: 1 },
  cow: { itemId: 'milk', interval: 1 },
  goat: { itemId: 'milk', interval: 1 },
  sheep: { itemId: 'wool', interval: 3 },
};

export class AnimalSystem {
  constructor({ seed = 42, wildlifeSystem, constructionSystem, inventory, storageSystem, villagers, pathfinder, characterMode, notifications }) {
    this.rng = createRNG(seed ^ 0xA11A1);
    this.wildlifeSystem = wildlifeSystem;
    this.constructionSystem = constructionSystem;
    this.inventory = inventory;
    this.storageSystem = storageSystem;
    this.villagers = villagers;
    this.pathfinder = pathfinder;
    this.characterMode = characterMode;
    this.notifications = notifications;
    this.animals = new Map();
    this.captures = new Map();
    this.lastDay = -1;
  }

  getSnapshot() {
    return {
      domestic: Array.from(this.animals.values()).map(animal => ({ ...animal })),
      captures: Array.from(this.captures.values()).map(capture => ({
        ...capture,
        animalType: this.wildlifeSystem.animals.get(capture.animalId)?.type ?? 'animal',
      })),
      wildlife: this.wildlifeSystem?.getAnimals?.()
        .filter(animal => animal.alive)
        .map(animal => ({ ...animal, captureProgress: this.captures.get(animal.id)?.progress ?? null })) ?? [],
      pens: this._getPens().map(({ building, definition, occupied }) => ({
        id: building.id,
        name: building.name,
        type: building.buildingId,
        capacity: definition.animalCapacity,
        occupied,
        staffed: building.workers?.some(id => this.villagers.getById(id)?.job === 'animal_handler') ?? false,
        allowedAnimals: definition.allowedAnimals,
      })),
    };
  }

  startTaming(animalId) {
    const animal = this.wildlifeSystem?.animals.get(animalId);
    if (!animal?.alive) return { success: false, reason: 'That wild animal is no longer available' };
    if (this.captures.has(animalId)) return { success: false, reason: 'That animal is already being tamed' };
    const pen = this._getAvailablePen(animal.type);
    if (!pen) return { success: false, reason: `Build and staff an available pen for ${animal.type} first` };
    const trap = this._getAvailableTrap(animal.type);
    if (!trap) return { success: false, reason: 'Build an available animal trap or cage first' };
    if (!this._consumeFeed()) return { success: false, reason: 'Taming requires one wheat or berry as bait' };

    const controlled = this.characterMode?.getControlled(this.villagers.getAll());
    const actor = controlled ?? this.villagers.getAll()
      .filter(villager => villager.needs.health > 20 && !villager._pendingArrival &&
        villager.job === 'animal_handler')
      .sort((a, b) => {
        const careA = a.skills?.animalcare?.level ?? 0;
        const careB = b.skills?.animalcare?.level ?? 0;
        const distanceA = Math.abs(a.position.x - animal.x) + Math.abs(a.position.y - animal.y);
        const distanceB = Math.abs(b.position.x - animal.x) + Math.abs(b.position.y - animal.y);
        return careB - careA || distanceA - distanceB;
      })[0];
    if (!actor) return { success: false, reason: 'Assign an Animal Handler or use Character Mode to tame animals' };

    const capture = { animalId, actorId: actor.id, penId: pen.building.id, trapId: trap.id, progress: 0, tamed: false };
    this.captures.set(animalId, capture);
    animal.fleeing = true;
    actor.task = `Taming ${animal.type}`;
    actor.taskState = 'working';
    this._approach(actor, animal);
    this.notifications?.push(`${actor.name.first} is tracking a wild ${animal.type}`, 'info', {
      dedupKey: `taming_${animalId}`,
    });
    return { success: true, actorId: actor.id };
  }

  butcher(animalId) {
    const animal = this.animals.get(animalId);
    if (!animal?.alive) return { success: false, reason: 'That animal is not available' };
    animal.alive = false;
    const meat = animal.type === 'chicken' || animal.type === 'rabbit' ? 2 : 4;
    this.storageSystem.storeItems('meat', meat, 'food');
    this.storageSystem.storeItems('hide', animal.type === 'sheep' ? 1 : 2, 'misc');
    this.notifications?.push(`${animal.type} butchered for food and materials`, 'info');
    return { success: true, meat };
  }

  tick(tick) {
    for (const [animalId, capture] of this.captures) {
      const wild = this.wildlifeSystem?.animals.get(animalId);
      const actor = this.villagers.getById(capture.actorId);
      if ((!wild?.alive && !capture.tamed) || !actor) {
        this._cancelCapture(animalId, actor);
        continue;
      }
      if (capture.tamed) {
        const pen = this.constructionSystem.getBuildings().find(building => building.id === capture.penId);
        if (!pen) {
          this._cancelCapture(animalId, actor);
          continue;
        }
        if (Math.abs(actor.position.x - pen.x) + Math.abs(actor.position.y - pen.y) > 1) {
          if (!actor.path?.length) this._approachBuilding(actor, pen);
          continue;
        }
        this._finishCapture(animalId, wild, actor, capture);
        continue;
      }
      const distance = Math.abs(actor.position.x - wild.x) + Math.abs(actor.position.y - wild.y);
      if (distance > 1) {
        if (!actor.path?.length) this._approach(actor, wild);
        continue;
      }
      capture.progress += 1 + (actor.skills?.animalcare?.level ?? 0) / 50;
      actor.task = `Taming ${wild.type} (${Math.min(100, Math.floor(capture.progress))}%)`;
      if (capture.progress >= 100) this._completeTaming(animalId, wild, actor, capture);
    }

    if (tick % TICKS_PER_GAME_DAY === 0) this._tickHusbandry(Math.floor(tick / TICKS_PER_GAME_DAY));
  }

  _finishCapture(animalId, wild, actor, capture) {
    const pen = this.constructionSystem.getBuildings().find(building => building.id === capture.penId);
    const definition = BUILDING_DEFS[pen?.buildingId];
    const domesticCount = Array.from(this.animals.values())
      .filter(animal => animal.alive && animal.penId === pen?.id).length;
    if (!pen || !definition?.allowedAnimals?.includes(wild.type) ||
        domesticCount >= definition.animalCapacity) {
      this._cancelCapture(animalId, actor);
      this.notifications?.push(`No room remains for the ${wild.type}`, 'warning');
      return;
    }
    this.wildlifeSystem.capture(wild);
    actor.skills ??= {};
    actor.skills.animalcare ??= { level: 0, xp: 0 };
    const domestic = {
      id: `domestic_${animalId}`,
      type: wild.type,
      penId: pen.id,
      health: 100,
      hunger: 100,
      alive: true,
      bornDay: this.lastDay,
    };
    this.animals.set(domestic.id, domestic);
    this.captures.delete(animalId);
    actor.task = null;
    actor.taskState = 'idle';
    actor.path = [];
    actor.targetPosition = null;
    actor.skills.animalcare.level = Math.min(
      actor.potential?.animalcare ?? 100,
      (actor.skills.animalcare.level ?? 0) + 1,
    );
    this.notifications?.push(`${actor.name.first} tamed a ${wild.type}`, 'success');
  }

  _completeTaming(animalId, wild, actor, capture) {
    const care = actor.skills?.animalcare?.level ?? 0;
    const luck = actor.attributes?.luck ?? 10;
    const chance = Math.max(0.2, Math.min(0.95, 0.5 + care * 0.004 + (luck - 10) * 0.01));
    if (this.rng.next() > chance) {
      this.captures.delete(animalId);
      wild.fleeing = false;
      actor.task = null;
      actor.taskState = 'idle';
      actor.path = [];
      actor.targetPosition = null;
      this.notifications?.push(`The ${wild.type} escaped before it could be tamed`, 'warning');
      return;
    }
    this.wildlifeSystem.capture(wild);
    capture.tamed = true;
    actor.task = `Transporting ${wild.type} to pen`;
    actor.taskState = 'working';
    actor.path = [];
    this._approachBuilding(actor, this.constructionSystem.getBuildings().find(building => building.id === capture.penId));
  }

  _tickHusbandry(day) {
    if (day === this.lastDay) return;
    this.lastDay = day;
    for (const animal of this.animals.values()) {
      if (!animal.alive) continue;
      const staffed = this.constructionSystem.getBuildings().find(building => building.id === animal.penId)
        ?.workers?.some(id => this.villagers.getById(id)?.job === 'animal_handler');
      if (staffed && this._consumeFeed()) {
        animal.hunger = Math.min(100, animal.hunger + 40);
        animal.health = Math.min(100, animal.health + 2);
      } else {
        animal.hunger = Math.max(0, animal.hunger - 35);
        animal.health = Math.max(0, animal.health - 20);
        this.notifications?.push(`${animal.type} is hungry; store wheat or berries`, 'warning', {
          dedupKey: `animal_hungry_${animal.id}`,
        });
      }
      if (animal.health === 0) {
        animal.alive = false;
        this.notifications?.push(`A ${animal.type} died from neglect`, 'danger');
        continue;
      }
      const product = PRODUCT_BY_ANIMAL[animal.type];
      if (product && animal.hunger >= 50 && day % product.interval === 0) {
        this.storageSystem.storeItems(product.itemId, 1, product.itemId === 'egg' || product.itemId === 'milk' ? 'food' : 'misc');
      }
    }
  }

  _consumeFeed() {
    for (const itemId of ['wheat', 'berry']) {
      for (const source of this.inventory.findStored(itemId)) {
        if (this.inventory.remove(source.locationId, itemId, 1, 'stored') === 1) return true;
      }
    }
    return false;
  }

  _getPens() {
    return this.constructionSystem.getBuildings().flatMap(building => {
      const definition = BUILDING_DEFS[building.buildingId];
      if (!definition?.animalCapacity) return [];
      return [{ building, definition, occupied: this._animalsInPen(building.id) }];
    });
  }

  _animalsInPen(penId) {
    return Array.from(this.animals.values()).filter(animal => animal.alive && animal.penId === penId).length +
      Array.from(this.captures.values()).filter(capture => capture.penId === penId).length;
  }

  _getAvailablePen(animalType) {
    return this._getPens().find(({ building, definition, occupied }) =>
      definition.allowedAnimals.includes(animalType) && occupied < definition.animalCapacity &&
      building.workers?.some(id => this.villagers.getById(id)?.job === 'animal_handler')
    ) ?? null;
  }

  _getAvailableTrap(animalType) {
    return this.constructionSystem.getBuildings()
      .filter(building => BUILDING_DEFS[building.buildingId]?.trapCapacity &&
        BUILDING_DEFS[building.buildingId].allowedAnimals.includes(animalType))
      .find(building => Array.from(this.captures.values()).filter(capture => capture.trapId === building.id).length <
        BUILDING_DEFS[building.buildingId].trapCapacity) ?? null;
  }

  _approach(actor, animal) {
    const targets = [[animal.x - 1, animal.y], [animal.x + 1, animal.y], [animal.x, animal.y - 1], [animal.x, animal.y + 1]]
      .filter(([x, y]) => this.wildlifeSystem.worldMap.isWalkable(x, y));
    const paths = targets.map(([x, y]) => this.pathfinder.findPath(
      this.wildlifeSystem.worldMap, actor.position.x, actor.position.y, x, y,
    )).filter(Boolean).sort((a, b) => a.length - b.length);
    if (!paths.length) return;
    actor.path = paths[0];
    actor.pathProgress = 0;
    actor.targetPosition = paths[0].length ? { ...paths[0][paths[0].length - 1] } : null;
  }

  _approachBuilding(actor, building) {
    if (!building) return;
    const targets = [[building.x, building.y], [building.x + 1, building.y], [building.x, building.y + 1]]
      .filter(([x, y]) => this.wildlifeSystem.worldMap.isWalkable(x, y));
    const paths = targets.map(([x, y]) => this.pathfinder.findPath(
      this.wildlifeSystem.worldMap, actor.position.x, actor.position.y, x, y,
    )).filter(Boolean).sort((a, b) => a.length - b.length);
    if (!paths.length) return;
    actor.path = paths[0];
    actor.pathProgress = 0;
    actor.targetPosition = paths[0].length ? { ...paths[0][paths[0].length - 1] } : null;
  }

  _cancelCapture(animalId, actor) {
    this.captures.delete(animalId);
    if (actor?.task?.startsWith('Taming ')) {
      actor.task = null;
      actor.taskState = 'idle';
      actor.path = [];
      actor.targetPosition = null;
    }
  }
}
