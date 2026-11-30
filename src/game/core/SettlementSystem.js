import { createRNG, hashString } from './SeededRNG.js';
import { generateCharacter } from './CharacterGen.js';
import { JOB_DEFS } from '../data/jobs.js';
import { ATTRIBUTE_DEFS, SKILL_DEFS } from '../data/characters.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { ECONOMY_RULES, NEIGHBOR_DEFS } from '../data/economy.js';
import { MAP_W, MAP_H, TICKS_PER_GAME_DAY } from '../constants.js';

const DIRECTIONS = ['North', 'East', 'South', 'West'];
const ARRIVAL_REASONS = [
  { type: 'nomad', reason: 'Seeking a safe place to settle' },
  { type: 'refugee', reason: 'Displaced by hardship in a nearby region' },
  { type: 'craftsman', reason: 'Travelling in search of skilled work' },
];

export class SettlementSystem {
  constructor({ seed, economy, villagers, worldMap, pathfinder, camp, inventory, storageSystem, constructionSystem, notifications }) {
    this.economy = economy;
    this.villagers = villagers;
    this.worldMap = worldMap;
    this.pathfinder = pathfinder;
    this.camp = camp;
    this.inventory = inventory;
    this.storageSystem = storageSystem;
    this.constructionSystem = constructionSystem;
    this.notifications = notifications;
    this.rng = createRNG(hashString(`settlements:${seed}`));
    this.usedNames = new Set(villagers.getAll().map(v => `${v.name.first} ${v.name.last}`));
    this.neighbors = NEIGHBOR_DEFS.map(def => ({
      ...def,
      stock: { ...def.stock },
      lastTradeDay: 0,
    }));
    for (const neighbor of this.neighbors) {
      const result = economy.registerAccount(neighbor.id, ECONOMY_RULES.startingNeighborTreasury, 'Neighbour settlement treasury opened');
      if (!result.success) throw new Error(`Could not open account for ${neighbor.name}: ${result.reason}`);
    }
    this.recruitments = [];
    this.arrivals = [];
    this.caravan = null;
    this.nextArrivalTick = TICKS_PER_GAME_DAY * 2;
    this.nextCaravanTick = TICKS_PER_GAME_DAY;
    this._nextEventId = 1;
    this._lastNeighborDay = 0;
  }

  tick(tick, clock) {
    this._resolveRecruitments(tick, clock);
    this._finishTravellers(clock);
    const day = Math.floor(tick / TICKS_PER_GAME_DAY);
    if (day > this._lastNeighborDay) {
      this._lastNeighborDay = day;
      this._tickNeighbors(day, tick, clock);
    }
    if (tick >= this.nextArrivalTick) {
      this._spawnVisitor(tick);
      this.nextArrivalTick += ECONOMY_RULES.arrivalIntervalDays * TICKS_PER_GAME_DAY;
    }
    if (tick >= this.nextCaravanTick) {
      this._spawnCaravan(tick);
      this.nextCaravanTick += ECONOMY_RULES.caravanIntervalDays * TICKS_PER_GAME_DAY;
    }
  }

  getNeighbors() {
    return this.neighbors.map(neighbor => ({
      ...neighbor,
      treasury: this.economy.getBalance(neighbor.id),
      stock: { ...neighbor.stock },
    }));
  }

  getArrivals() {
    return this.arrivals.map(arrival => ({
      id: arrival.id,
      name: `${arrival.character.name.first} ${arrival.character.name.last}`,
      kind: arrival.kind,
      source: arrival.source,
      destination: arrival.destination,
      reason: arrival.reason,
      status: arrival.status,
      travelTicks: arrival.travelTicks,
      startedAt: arrival.startedAt,
      rejectionReason: arrival.rejectionReason ?? '',
    }));
  }

  getRecruitments(tick = 0) {
    return this.recruitments.slice(-10).reverse().map(item => ({
      id: item.id,
      name: `${item.candidate.name.first} ${item.candidate.name.last}`,
      settlement: item.neighbor.name,
      fee: item.fee,
      chance: item.chance,
      status: item.status,
      remainingTicks: Math.max(0, item.resolveAt - tick),
      jobId: item.requirements.jobId ?? null,
    }));
  }

  getCaravan() {
    if (!this.caravan) return null;
    return {
      id: this.caravan.id,
      name: this.caravan.name,
      source: this.caravan.source,
      destination: 'Settlement Market',
      arrivedAt: this.caravan.arrivedAt,
      stock: { ...this.caravan.stock },
      demand: { ...this.caravan.demand },
      treasury: this.economy.getBalance(this.caravan.accountId),
      prices: Object.fromEntries(Object.keys(this.caravan.stock).map(itemId => [itemId, this.getTradeQuote(itemId)])),
    };
  }

  getTradeQuote(itemId) {
    if (!this.caravan || !this.caravan.stock[itemId] && !this.economy.rules.basePrices[itemId]) return null;
    const basePrice = this.economy.rules.basePrices[itemId] ?? 2;
    const stock = this.caravan.stock[itemId] ?? 0;
    const demand = this.caravan.demand[itemId] ?? 10;
    const buyFactor = Math.max(0.65, Math.min(1.8, 1 + demand / 160 - stock / 200));
    const sellFactor = Math.max(0.25, Math.min(1.25, 0.55 + demand / 120 - stock / 250));
    return {
      buy: Math.max(1, Math.round(basePrice * buyFactor)),
      sell: Math.max(1, Math.round(basePrice * sellFactor)),
    };
  }

  getRecruitmentQuote(settlementId, requirements = {}, budget = 100) {
    const neighbor = this.neighbors.find(item => item.id === settlementId);
    if (!neighbor) return { canRequest: false, reason: 'Choose a neighbouring settlement' };
    const validation = this._validateRequirements(requirements, budget);
    if (validation) return { canRequest: false, reason: validation };
    const difficulty = this._requirementDifficulty(requirements);
    const fee = 35 + difficulty * 5 + (requirements.jobId ? 15 : 0);
    const waitTicks = 240 + difficulty * 24 + DIRECTIONS.indexOf(neighbor.direction) * 40;
    const chance = this._chance(neighbor, difficulty, 10);
    const housing = this.getAvailableHousing();
    const reason = housing <= 0
      ? 'Build housing before recruiting another resident'
      : budget < fee
        ? `Budget is below the ${fee}-coin recruitment fee`
        : this.economy.getBalance('treasury') < fee
          ? 'Settlement treasury cannot cover the recruitment fee'
          : '';
    return {
      canRequest: !reason,
      reason,
      fee,
      waitTicks,
      chance,
      likelihood: chance >= 0.7 ? 'Likely' : chance >= 0.4 ? 'Possible' : 'Unlikely',
      housingAvailable: housing,
    };
  }

  requestRecruitment(settlementId, requirements = {}, budget = 100, tick, clock) {
    const quote = this.getRecruitmentQuote(settlementId, requirements, budget);
    if (!quote.canRequest) return { success: false, reason: quote.reason };
    const neighbor = this.neighbors.find(item => item.id === settlementId);
    const candidate = this._findCandidate(requirements);
    if (!candidate) return { success: false, reason: 'No available candidate meets those requirements' };
    const payment = this.economy.transfer('treasury', neighbor.id, quote.fee, `Recruitment request from ${neighbor.name}`, tick, clock.getTimeString(), candidate.id);
    if (!payment.success) return payment;
    const chance = this._chance(neighbor, this._requirementDifficulty(requirements), candidate.attributes.luck);
    this.recruitments.push({
      id: `recruitment_${this._nextEventId++}`,
      neighbor,
      candidate,
      requirements: { ...requirements },
      fee: quote.fee,
      chance,
      resolveAt: tick + quote.waitTicks,
      startedAt: tick,
      status: 'pending',
    });
    return { success: true, fee: quote.fee, waitTicks: quote.waitTicks, chance };
  }

  canAcceptArrival(arrivalId) {
    const arrival = this.arrivals.find(item => item.id === arrivalId);
    if (!arrival || arrival.status !== 'arrived') return { canAccept: false, reason: 'Visitor has not arrived' };
    if (this.getAvailableHousing() <= 0) return { canAccept: false, reason: 'No free housing capacity' };
    if (!this.hasFoodAvailable()) return { canAccept: false, reason: 'Store food before accepting a visitor' };
    return { canAccept: true, reason: '' };
  }

  acceptArrival(arrivalId, tick, _clock) {
    const result = this.canAcceptArrival(arrivalId);
    if (!result.canAccept) return { success: false, reason: result.reason };
    const arrival = this.arrivals.find(item => item.id === arrivalId);
    arrival.status = 'accepted';
    arrival.character._pendingArrival = false;
    arrival.character._arrivalId = null;
    arrival.character.task = 'Settling in';
    this.constructionSystem.updateHousing(this.villagers.getAll().filter(v => !v._pendingArrival));
    this.notifications?.push(`${arrival.character.name.first} joined the settlement`, 'success', {
      dedupKey: `arrival_accepted_${arrivalId}_${tick}`,
    });
    return { success: true };
  }

  rejectArrival(arrivalId) {
    const arrival = this.arrivals.find(item => item.id === arrivalId);
    if (!arrival || !['arrived', 'travelling'].includes(arrival.status)) return { success: false, reason: 'Visitor is no longer available' };
    arrival.status = 'rejected';
    this.villagers.removeVillager(arrival.character.id);
    return { success: true };
  }

  trade(action, itemId, quantity, tick, clock) {
    if (!this.caravan) return { success: false, reason: 'No merchant caravan is in the settlement' };
    if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 99) return { success: false, reason: 'Quantity must be between 1 and 99' };
    const quote = this.getTradeQuote(itemId);
    if (!quote) return { success: false, reason: 'This item is not available for trade' };
    const def = RESOURCE_DEFS[itemId];
    if (!def) return { success: false, reason: 'Unknown resource' };

    if (action === 'buy') {
      if ((this.caravan.stock[itemId] ?? 0) < quantity) return { success: false, reason: 'The caravan does not have enough stock' };
      const total = quote.buy * quantity;
      const storage = this.storageSystem.canStore(itemId, quantity, def.category);
      if (!storage.canStore) return { success: false, reason: storage.reason };
      const payment = this.economy.transfer('treasury', this.caravan.accountId, total, `Bought ${quantity} ${def.name} from ${this.caravan.name}`, tick, clock.getTimeString(), this.caravan.id);
      if (!payment.success) return payment;
      const stored = this.storageSystem.storeItems(itemId, quantity, def.category);
      if (stored.overflow) throw new Error(`Storage capacity changed during trade for ${itemId}`);
      this.caravan.stock[itemId] -= quantity;
      return { success: true, total, unitPrice: quote.buy };
    }

    if (action === 'sell') {
      const sources = this.inventory.findStored(itemId);
      const available = sources.reduce((sum, source) => sum + source.qty, 0);
      if (available < quantity) return { success: false, reason: `Only ${available} ${def.name} available in storage` };
      const total = quote.sell * quantity;
      if (this.economy.getBalance(this.caravan.accountId) < total) return { success: false, reason: 'The caravan cannot afford this sale' };
      let remaining = quantity;
      for (const source of sources) {
        const removed = this.inventory.remove(source.locationId, itemId, Math.min(remaining, source.qty), 'stored');
        remaining -= removed;
        if (remaining === 0) break;
      }
      if (remaining > 0) throw new Error(`Inventory changed during trade for ${itemId}`);
      const payment = this.economy.transfer(this.caravan.accountId, 'treasury', total, `Sold ${quantity} ${def.name} to ${this.caravan.name}`, tick, clock.getTimeString(), this.caravan.id);
      if (!payment.success) throw new Error(`Caravan trade payment failed after removing ${itemId}: ${payment.reason}`);
      this.caravan.stock[itemId] = (this.caravan.stock[itemId] ?? 0) + quantity;
      return { success: true, total, unitPrice: quote.sell };
    }

    return { success: false, reason: 'Choose buy or sell' };
  }

  getAvailableHousing() {
    const total = this.constructionSystem.getBuildings().reduce((sum, building) => sum + (building.housingCapacity ?? 0), 0);
    const housed = this.villagers.getAll().filter(v => !v._pendingArrival).length;
    const reservations = this.recruitments.filter(item => ['pending', 'travelling'].includes(item.status)).length;
    return Math.max(0, total - housed - reservations);
  }

  hasFoodAvailable() {
    return ['prepared_meal', 'bread', 'fish', 'meat', 'berry', 'herb', 'wheat']
      .some(itemId => this.inventory.getTotals()[itemId]?.stored > 0);
  }

  _tickNeighbors(day, tick, clock) {
    for (const neighbor of this.neighbors) {
      const specialty = neighbor.specialty === 'timber' ? 'log' : neighbor.specialty === 'stonework' ? 'stone' : 'wheat';
      neighbor.stock[specialty] = (neighbor.stock[specialty] ?? 0) + this.rng.nextInt(2, 5);
      const consumed = Object.keys(neighbor.stock).find(itemId => itemId !== specialty && neighbor.stock[itemId] > 0);
      if (consumed) neighbor.stock[consumed] = Math.max(0, neighbor.stock[consumed] - 1);
      const income = this.rng.nextInt(2, 5);
      const expense = Math.min(this.economy.getBalance(neighbor.id), this.rng.nextInt(1, 3));
      const marketAccount = 'regional_market';
      if (this.economy.accounts.has(marketAccount)) {
        const earnings = this.economy.transfer(marketAccount, neighbor.id, income, `Regional trade income: ${neighbor.name}`, tick, clock.getTimeString(), neighbor.id);
        if (!earnings.success) {
          this.notifications?.push(`Could not record regional income for ${neighbor.name}: ${earnings.reason}`, 'warning', {
            dedupKey: `neighbor_income_${neighbor.id}`,
          });
        }
        if (expense) {
          const upkeep = this.economy.transfer(neighbor.id, marketAccount, expense, `Regional upkeep: ${neighbor.name}`, tick, clock.getTimeString(), neighbor.id);
          if (!upkeep.success) {
            this.notifications?.push(`Could not record regional upkeep for ${neighbor.name}: ${upkeep.reason}`, 'warning', {
              dedupKey: `neighbor_upkeep_${neighbor.id}`,
            });
          }
        }
      }
      neighbor.lastTradeDay = day;
    }
  }

  _resolveRecruitments(tick, _clock) {
    for (const recruitment of this.recruitments) {
      if (recruitment.status !== 'pending' || tick < recruitment.resolveAt) continue;
      recruitment.status = 'resolved';
      if (!this.rng.nextBool(recruitment.chance)) {
        recruitment.status = 'failed';
        this.notifications?.push(`Recruitment from ${recruitment.neighbor.name} failed; the fee was retained`, 'warning', {
          dedupKey: `recruitment_failed_${recruitment.id}`,
        });
        continue;
      }
      if (this.getAvailableHousing() <= 0) {
        recruitment.status = 'failed';
        this.notifications?.push('Recruitment succeeded, but housing filled before the candidate could arrive', 'warning');
        continue;
      }
      const started = this._startTraveller(recruitment.candidate, recruitment.neighbor.name, 'recruit', 'Accepted a recruitment offer', tick);
      recruitment.status = started.success ? 'travelling' : 'failed';
      if (!started.success) this.notifications?.push(started.reason, 'warning');
    }
  }

  _finishTravellers(clock) {
    for (const arrival of this.arrivals) {
      if (arrival.status !== 'travelling') continue;
      const character = arrival.character;
      if (character.path.length || character.position.x !== this.camp.x || character.position.y !== this.camp.y) continue;
      if (arrival.kind === 'recruit') {
        arrival.status = 'accepted';
        const recruitment = this.recruitments.find(item => item.candidate.id === character.id);
        if (recruitment) recruitment.status = 'joined';
        character._pendingArrival = false;
        character._arrivalId = null;
        character.task = 'Settling in';
        this.constructionSystem.updateHousing(this.villagers.getAll().filter(v => !v._pendingArrival));
        this.notifications?.push(`${character.name.first} arrived from ${arrival.source} as a new recruit`, 'success');
      } else {
        arrival.status = 'arrived';
        character.task = 'Waiting for settlement decision';
        this.notifications?.push(`${character.name.first} arrived: ${arrival.reason}`, 'info', {
          dedupKey: `visitor_arrived_${arrival.id}`,
          tileX: character.position.x,
          tileY: character.position.y,
        });
      }
    }
    for (const arrival of this.arrivals) {
      if (arrival.status === 'accepted' || arrival.status === 'rejected') arrival.completedAt ??= clock.tick;
    }
  }

  _spawnVisitor(tick) {
    if (this.arrivals.some(arrival => arrival.kind !== 'recruit' && ['travelling', 'arrived'].includes(arrival.status))) return;
    const description = ARRIVAL_REASONS[this.rng.nextInt(0, ARRIVAL_REASONS.length - 1)];
    const character = generateCharacter(this.rng, this.usedNames);
    const result = this._startTraveller(character, this.neighbors[this.rng.nextInt(0, this.neighbors.length - 1)].name, description.type, description.reason, tick);
    if (!result.success) this.notifications?.push(result.reason, 'warning');
  }

  _spawnCaravan(tick) {
    const id = `caravan_${this._nextEventId++}`;
    const stock = { log: 18, stone: 18, berry: 22, wheat: 16, iron_ore: 8, bread: 12, plank: 10 };
    const demand = Object.fromEntries(Object.keys(stock).map(itemId => [itemId, this.rng.nextInt(10, 40)]));
    const accountId = id;
    const accountResult = this.economy.registerAccount(accountId, ECONOMY_RULES.startingCaravanTreasury, 'Merchant caravan arrived');
    if (!accountResult.success) {
      this.notifications?.push(`Could not open a caravan account: ${accountResult.reason}`, 'warning');
      return;
    }
    this.caravan = {
      id,
      accountId,
      name: 'Wayfarer Caravan',
      source: this.neighbors[this.rng.nextInt(0, this.neighbors.length - 1)].name,
      stock,
      demand,
      arrivedAt: tick,
    };
    this.notifications?.push('A merchant caravan has arrived with goods to trade', 'info', {
      dedupKey: `caravan_arrived_${id}`,
    });
  }

  _startTraveller(character, source, kind, reason, tick) {
    const point = this._findEdgeRoute();
    if (!point) return { success: false, reason: 'No reachable map-edge route for traveller' };
    const path = this.pathfinder.findPath(this.worldMap, point.x, point.y, this.camp.x, this.camp.y);
    if (!path) return { success: false, reason: 'Could not find a path from the map edge to the settlement' };
    character.position = { x: point.x, y: point.y };
    character.path = path;
    character.pathProgress = 0;
    character.targetPosition = { x: this.camp.x, y: this.camp.y };
    character.task = `Travelling from ${source}`;
    character._pendingArrival = true;
    character._arrivalId = `arrival_${this._nextEventId}`;
    this.economy.ensureVillagerAccount(character);
    this.villagers.addVillager(character);
    const arrival = {
      id: `arrival_${this._nextEventId++}`,
      character,
      kind,
      source,
      destination: 'Settlement Camp',
      reason,
      status: 'travelling',
      startedAt: tick,
      travelTicks: path.length * 10,
    };
    character._arrivalId = arrival.id;
    this.arrivals.push(arrival);
    return { success: true, arrival };
  }

  _findEdgeRoute() {
    const maxDepth = Math.floor(Math.min(MAP_W, MAP_H) / 2);
    for (let depth = 1; depth < maxDepth; depth++) {
      const candidates = [];
      for (let i = depth; i < MAP_W - depth; i++) {
        candidates.push({ x: i, y: depth, direction: 'North' });
        candidates.push({ x: i, y: MAP_H - 1 - depth, direction: 'South' });
      }
      for (let i = depth + 1; i < MAP_H - 1 - depth; i++) {
        candidates.push({ x: MAP_W - 1 - depth, y: i, direction: 'East' });
        candidates.push({ x: depth, y: i, direction: 'West' });
      }
      const rotation = this.rng.nextInt(0, candidates.length - 1);
      for (let i = 0; i < candidates.length; i++) {
        const point = candidates[(rotation + i) % candidates.length];
        if (!this.worldMap.isWalkable(point.x, point.y)) continue;
        if (this.pathfinder.findPath(this.worldMap, point.x, point.y, this.camp.x, this.camp.y)) return point;
      }
    }
    return null;
  }

  _findCandidate(requirements) {
    for (let i = 0; i < 30; i++) {
      const candidate = generateCharacter(this.rng, this.usedNames);
      if (requirements.jobId && !JOB_DEFS[requirements.jobId]) continue;
      const job = JOB_DEFS[requirements.jobId];
      if (job?.primarySkill && (candidate.skills[job.primarySkill]?.level ?? 0) < (job.minSkill ?? 0)) continue;
      if (requirements.minAttributes && Object.entries(requirements.minAttributes).some(([key, min]) => (candidate.attributes[key] ?? 0) < min)) continue;
      if (requirements.skillId && (candidate.skills[requirements.skillId]?.level ?? 0) < (requirements.minSkill ?? 0)) continue;
      candidate.job = requirements.jobId ?? null;
      return candidate;
    }
    return null;
  }

  _requirementDifficulty(requirements) {
    const attributeDifficulty = Object.values(requirements.minAttributes ?? {}).reduce((sum, value) => sum + Math.max(0, value - 8), 0);
    const skillDifficulty = Math.max(0, requirements.minSkill ?? 0) / 5;
    const professionSkillDifficulty = requirements.jobId
      ? (JOB_DEFS[requirements.jobId].minSkill ?? 0) / 5
      : 0;
    return Math.ceil(attributeDifficulty / 2 + skillDifficulty + professionSkillDifficulty + (requirements.jobId ? 2 : 0));
  }

  _validateRequirements(requirements, budget) {
    if (!requirements || typeof requirements !== 'object') return 'Recruitment requirements are invalid';
    if (!Number.isSafeInteger(budget) || budget < 0) return 'Budget must be a non-negative whole number';
    if (requirements.jobId && !JOB_DEFS[requirements.jobId]) return 'Choose a valid profession';
    if (!Number.isSafeInteger(requirements.minSkill ?? 0) || (requirements.minSkill ?? 0) < 0 || (requirements.minSkill ?? 0) > 100) {
      return 'Minimum skill must be a whole number between 0 and 100';
    }
    if (requirements.skillId && !SKILL_DEFS[requirements.skillId]) return 'Choose a valid skill';
    if ((requirements.minSkill ?? 0) > 0 && !requirements.skillId) return 'Choose a skill for the minimum skill requirement';
    for (const [key, value] of Object.entries(requirements.minAttributes ?? {})) {
      if (!ATTRIBUTE_DEFS[key] || !Number.isSafeInteger(value) || value < 1 || value > 20) {
        return 'Attribute requirements must use valid attributes from 1 to 20';
      }
    }
    return '';
  }

  _chance(neighbor, difficulty, luck) {
    const chance = 0.78 - difficulty * 0.018 + neighbor.relationship / 1000 + (luck - 10) * 0.012;
    return Math.max(0.05, Math.min(0.95, chance));
  }
}
