/**
 * CombatSystem — combat resolution, training, raids, patrols, and care.
 * @module core/CombatSystem
 */
import { createRNG } from './SeededRNG.js';
import { TICKS_PER_GAME_DAY } from '../constants.js';

const WEAPON_POWER = { iron_sword: 8, bow: 6, spear: 6, wooden_spear: 4 };
const ARMOUR = { leather_armor: 2, iron_armor: 4 };

export class CombatSystem {
  constructor({ seed = 42, villagers, constructionSystem, wildlifeSystem, inventory, storageSystem, pathfinder, worldMap, notifications }) {
    this.rng = createRNG(seed ^ 0xC0B47);
    this.villagers = villagers;
    this.constructionSystem = constructionSystem;
    this.wildlifeSystem = wildlifeSystem;
    this.inventory = inventory;
    this.storageSystem = storageSystem;
    this.pathfinder = pathfinder;
    this.worldMap = worldMap;
    this.notifications = notifications;
    this.raid = null;
    this.history = [];
    this.lastDay = -1;
    this.lastRaidCycle = -1;
    this.lastWolfCycle = -1;
  }

  combatPower(character) {
    const skills = character?.skills ?? {};
    const weapon = this._baseItem(character?.equipment?.mainHand?.itemId);
    const armour = character?.equipment?.armour;
    const fatigue = Math.max(0.4, Math.min(1, (character?.needs?.energy ?? 100) / 100));
    return (
      5 +
      (character?.attributes?.strength ?? 10) * 0.45 +
      (character?.attributes?.agility ?? 10) * 0.25 +
      (skills.combat?.level ?? 0) * 0.12 +
      (skills.archery?.level ?? 0) * 0.08 +
      (WEAPON_POWER[weapon] ?? 0) +
      (armour?.protection ?? ARMOUR[this._baseItem(armour?.itemId)] ?? 0)
    ) * fatigue;
  }

  attack(attacker, defender) {
    if (!attacker || !defender || (defender.needs?.health ?? defender.health ?? 0) <= 0) {
      return { success: false, reason: 'Combatant is unavailable' };
    }
    const attackSkill = attacker.skills?.combat?.level ?? 0;
    const accuracy = Math.max(0.2, Math.min(0.95,
      0.68 + ((attacker.attributes?.agility ?? 10) - 10) * 0.012 + attackSkill * 0.002,
    ));
    if (this.rng.next() > accuracy) return { success: true, hit: false, damage: 0 };

    const weapon = this._baseItem(attacker.equipment?.mainHand?.itemId);
    const strength = attacker.attributes?.strength ?? 10;
    const fatigue = Math.max(0.4, Math.min(1, (attacker.needs?.energy ?? 100) / 100));
    const rawDamage = (3 + strength * 0.35 + attackSkill * 0.06 + (WEAPON_POWER[weapon] ?? 0)) * fatigue;
    const armour = defender.equipment?.armour;
    const protection = armour?.protection ?? ARMOUR[this._baseItem(armour?.itemId)] ?? 0;
    const dodge = Math.max(0, Math.min(0.4,
      ((defender.attributes?.agility ?? 10) - 8) * 0.012 + (defender.skills?.combat?.level ?? 0) * 0.001,
    ));
    if (this.rng.next() < dodge) return { success: true, hit: false, damage: 0, dodged: true };

    const damage = Math.max(1, Math.round(rawDamage * (0.8 + this.rng.next() * 0.4) - protection));
    if (defender.needs) {
      defender.needs.health = Math.max(0, defender.needs.health - damage);
      defender.needs.energy = Math.max(0, defender.needs.energy - 3);
      if (damage >= 5) this.addInjury(defender, 'combat wound', Math.min(3, Math.ceil(damage / 5)));
    } else {
      defender.health = Math.max(0, defender.health - damage);
    }
    if (attacker.needs) attacker.needs.energy = Math.max(0, attacker.needs.energy - 2);
    return { success: true, hit: true, damage, defeated: (defender.needs?.health ?? defender.health) <= 0 };
  }

  attackWildlife(attacker, animalId) {
    if (!attacker) return { success: false, reason: 'Choose a villager to hunt with first' };
    const animal = this.wildlifeSystem?.animals.get(animalId);
    if (!animal?.alive) return { success: false, reason: 'That animal is not available' };
    const distance = Math.abs(attacker.position.x - animal.x) + Math.abs(attacker.position.y - animal.y);
    if (distance > 1) return { success: false, reason: 'Move next to the animal before attacking' };
    const result = this.attack(attacker, animal);
    if (result.defeated) {
      this.wildlifeSystem.kill(animal);
      const meat = animal.type === 'rabbit' ? 1 : 3;
      const hide = animal.type === 'boar' ? 2 : 1;
      this.storageSystem.storeItems('meat', meat, 'food');
      this.storageSystem.storeItems('hide', hide, 'misc');
      this.history.unshift({ type: 'hunt', message: `${animal.type} hunted for ${meat} meat and ${hide} hide` });
    }
    return result;
  }

  addInjury(character, name = 'wound', severity = 1) {
    character.injuries ??= [];
    const injury = character.injuries.find(item => item.name === name && item.severity < 3);
    if (injury) injury.severity = Math.min(3, injury.severity + severity);
    else character.injuries.push({ name, severity: Math.max(1, Math.min(3, severity)), daysUntreated: 0 });
  }

  addIllness(character, name = 'fever', severity = 1) {
    character.illnesses ??= [];
    if (!character.illnesses.some(illness => illness.name === name)) {
      character.illnesses.push({ name, severity: Math.max(1, Math.min(3, severity)), daysUntreated: 0 });
    }
  }

  equip(villager, slot, itemId) {
    if (!villager || !['mainHand', 'armour'].includes(slot)) return { success: false, reason: 'Invalid equipment slot' };
    const equipmentSlot = slot === 'armour' ? 'armour' : 'mainHand';
    const source = itemId ? this.inventory.findStored(itemId)[0] : null;
    if (itemId && (!source || this.inventory.remove(source.locationId, itemId, 1, 'stored') !== 1)) {
      return { success: false, reason: `${itemId} is not available in storage` };
    }
    const previous = villager.equipment?.[equipmentSlot];
    if (previous?.itemId) this.storageSystem.storeItems(previous.itemId, 1, 'misc');
    villager.equipment ??= {};
    villager.equipment[equipmentSlot] = itemId
      ? slot === 'armour'
        ? { itemId, protection: ARMOUR[this._baseItem(itemId)] ?? 0 }
        : { itemId }
      : null;
    return { success: true };
  }

  tick(tick, clock) {
    this._tickPatrols(clock);
    if (tick % TICKS_PER_GAME_DAY !== 0) return;
    const day = Math.floor(tick / TICKS_PER_GAME_DAY) + 1;
    if (day === this.lastDay) return;
    this.lastDay = day;
    this._trainSoldiers();
    this._treatPatients();
    this._progressRaid(day);
  }

  triggerRaid(day = Math.floor(this.lastDay + 1), warningDays = 1, type = 'bandit') {
    if (this.raid?.status === 'warning' || this.raid?.status === 'in-progress') {
      return { success: false, reason: 'A raid is already underway' };
    }
    this.raid = {
      id: `raid_${day}`,
      type,
      status: 'warning',
      warningDay: day,
      arrivalDay: day + warningDays,
      raiders: type === 'wolf_pack' ? 3 : 2 + Math.floor(this.villagers.getAll().length / 12),
      losses: 0,
      injuries: 0,
      result: null,
    };
    this.notifications?.push(
      type === 'wolf_pack' ? 'A hostile wolf pack is approaching the settlement' : 'Scouts report a bandit raid approaching; prepare the settlement',
      'danger',
      {
      dedupKey: `raid_warning_${this.raid.id}`,
    });
    return { success: true, raid: { ...this.raid } };
  }

  getSnapshot() {
    return {
      raid: this.raid ? { ...this.raid } : null,
      history: this.history.slice(0, 8),
      patients: this.villagers.getAll()
        .filter(villager => villager.injuries?.length || villager.illnesses?.length)
        .map(villager => ({
          id: villager.id,
          name: `${villager.name.first} ${villager.name.last}`,
          health: villager.needs.health,
          injuries: (villager.injuries ?? []).map(injury => ({ ...injury })),
          illnesses: (villager.illnesses ?? []).map(illness => ({ ...illness })),
        })),
      military: this.villagers.getAll().filter(villager => ['soldier', 'guard'].includes(villager.job))
        .map(villager => ({ id: villager.id, name: villager.name.first, job: villager.job, power: Math.round(this.combatPower(villager)) })),
      healerAvailable: this._getHealer() !== null,
    };
  }

  _baseItem(itemId) {
    return itemId?.replace(/_q[1-3]$/, '') ?? '';
  }

  _progressRaid(day) {
    if (this.raid?.status === 'warning' && day >= this.raid.arrivalDay) {
      this.raid.status = 'in-progress';
      this._resolveRaid();
    }
    const cycle = Math.floor((day - 1) / 12);
    if (!this.raid || ['repelled', 'raided'].includes(this.raid.status)) {
      const watchtower = this.constructionSystem.getBuildings()
        .some(building => building.buildingId === 'watchtower' && building.state === 'active');
      if (watchtower && day % 12 === 8 && cycle !== this.lastWolfCycle) {
        this.lastWolfCycle = cycle;
        this.triggerRaid(day, 2, 'wolf_pack');
      } else if (day % 12 === 9 && cycle !== this.lastWolfCycle) {
        this.lastWolfCycle = cycle;
        this.triggerRaid(day, 1, 'wolf_pack');
      } else if (watchtower && day % 12 === 3 && cycle !== this.lastRaidCycle) {
        this.lastRaidCycle = cycle;
        this.triggerRaid(day, 2);
      } else if (day % 12 === 4 && cycle !== this.lastRaidCycle) {
        this.lastRaidCycle = cycle;
        this.triggerRaid(day, 1);
      }
    }
  }

  _resolveRaid() {
    const soldiers = this.villagers.getAll()
      .filter(villager => ['soldier', 'guard'].includes(villager.job) && villager.needs.health > 20)
      .sort((a, b) => this.combatPower(b) - this.combatPower(a));
    const raiders = Array.from({ length: this.raid.raiders }, (_, index) => ({
      id: `${this.raid.id}_bandit_${index + 1}`,
      type: this.raid.type === 'wolf_pack' ? 'wolf' : 'bandit',
      attributes: { strength: this.raid.type === 'wolf_pack' ? 12 : 10, agility: 9 },
      skills: { combat: { level: this.raid.type === 'wolf_pack' ? 5 : 8 }, archery: { level: 0 } },
      needs: { health: this.raid.type === 'wolf_pack' ? 34 : 42, energy: 70 },
      equipment: { mainHand: this.raid.type === 'wolf_pack' ? null : { itemId: index % 2 ? 'wooden_spear' : 'iron_sword' } },
    }));
    let defenderIndex = 0;
    for (const raider of raiders) {
      const defender = soldiers[defenderIndex++];
      if (!defender) break;
      for (let round = 0; round < 4 && raider.needs.health > 0 && defender.needs.health > 0; round++) {
        this.attack(defender, raider);
        if (raider.needs.health > 0) this.attack(raider, defender);
      }
      if (raider.needs.health <= 0) this.raid.losses++;
      else if (defender.needs.health <= 0) {
        defender.needs.health = 1;
        this.addInjury(defender, 'raid wound', 2);
        this.raid.injuries++;
      }
    }
    const repelled = this.raid.losses === this.raid.raiders;
    this.raid.status = repelled ? 'repelled' : 'raided';
    const threatName = this.raid.type === 'wolf_pack' ? 'Wolf pack' : 'Raid';
    this.raid.result = repelled ? `${threatName} repelled` : `${threatName} breached the settlement`;
    if (!repelled) this._stealFood();
    const message = `${this.raid.result}: ${this.raid.losses} attackers defeated, ${this.raid.injuries} defenders injured`;
    this.history.unshift({ type: 'raid', message });
    this.history.length = Math.min(this.history.length, 32);
    this.notifications?.push(message, repelled ? 'success' : 'danger', { dedupKey: `raid_result_${this.raid.id}` });
  }

  _stealFood() {
    let remaining = 5;
    for (const { locationId, qty } of this.inventory.findStored('berry')) {
      const stolen = this.inventory.remove(locationId, 'berry', Math.min(qty, remaining), 'stored');
      remaining -= stolen;
      if (!remaining) return;
    }
    for (const { locationId, qty } of this.inventory.findStored('meat')) {
      const stolen = this.inventory.remove(locationId, 'meat', Math.min(qty, remaining), 'stored');
      remaining -= stolen;
      if (!remaining) return;
    }
  }

  _trainSoldiers() {
    const buildings = this.constructionSystem.getBuildings();
    const trainingBuildings = buildings.filter(building =>
      ['barracks', 'training_ground'].includes(building.buildingId) &&
      !building.paused && building.state === 'active',
    );
    for (const building of trainingBuildings) {
      for (const id of building.workers ?? []) {
        const soldier = this.villagers.getById(id);
        if (!soldier || soldier.job !== 'soldier') continue;
        soldier.skills.combat.level = Math.min(soldier.potential?.combat ?? 100, soldier.skills.combat.level + 1);
        soldier.skills.archery.level = Math.min(soldier.potential?.archery ?? 100, soldier.skills.archery.level + 0.5);
      }
    }
  }

  _treatPatients() {
    const healer = this._getHealer();
    for (const villager of this.villagers.getAll()) {
      villager.injuries ??= [];
      villager.illnesses ??= [];
      if (healer && villager.injuries.length) {
        const injury = villager.injuries[0];
        injury.severity -= 1;
        villager.needs.health = Math.min(100, villager.needs.health + 8 + (healer.skills.medicine?.level ?? 0) * 0.1);
        if (injury.severity <= 0) villager.injuries.shift();
        continue;
      }
      if (healer && villager.illnesses.length) {
        const illness = villager.illnesses[0];
        illness.severity -= 1;
        villager.needs.health = Math.min(100, villager.needs.health + 5);
        if (illness.severity <= 0) villager.illnesses.shift();
        continue;
      }
      for (const injury of villager.injuries) {
        injury.daysUntreated = (injury.daysUntreated ?? 0) + 1;
        injury.severity = Math.min(3, injury.severity + 1);
        villager.needs.health = Math.max(1, villager.needs.health - injury.severity);
        if (injury.daysUntreated >= 3 && !villager.illnesses.some(illness => illness.name === 'wound infection')) {
          this.addIllness(villager, 'wound infection', 1);
        }
      }
      for (const illness of villager.illnesses) {
        illness.daysUntreated = (illness.daysUntreated ?? 0) + 1;
        illness.severity = Math.min(3, illness.severity + 1);
        villager.needs.health = Math.max(1, villager.needs.health - illness.severity * 2);
      }
    }
  }

  _getHealer() {
    const clinic = this.constructionSystem.getBuildings().find(building =>
      building.buildingId === 'clinic' && building.state === 'active' && !building.paused,
    );
    return clinic?.workers?.map(id => this.villagers.getById(id))
      .find(villager => villager?.job === 'healer') ?? null;
  }

  _tickPatrols(clock) {
    if (clock.getPhase() !== 'night') return;
    const posts = this.constructionSystem.getBuildings().filter(building =>
      ['guard_post', 'watchtower'].includes(building.buildingId) &&
      building.state === 'active' && !building.paused,
    );
    for (const post of posts) {
      for (const id of post.workers ?? []) {
        const guard = this.villagers.getById(id);
        if (!guard || guard.job !== 'guard' || guard.path?.length) continue;
        guard._patrolIndex = ((guard._patrolIndex ?? 0) + 1) % 4;
        const points = [[post.x, post.y], [post.x + 2, post.y], [post.x + 2, post.y + 2], [post.x, post.y + 2]];
        const [x, y] = points[guard._patrolIndex];
        const path = this.pathfinder.findPath(this.worldMap, guard.position.x, guard.position.y, x, y);
        if (path) {
          guard.path = path;
          guard.pathProgress = 0;
          guard.targetPosition = path.length ? { ...path[path.length - 1] } : null;
          guard.task = 'Night patrol';
        }
      }
    }
  }
}
