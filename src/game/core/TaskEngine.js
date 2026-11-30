/**
 * TaskEngine — drives a character through a looping task.
 *
 * Task state machine per character:
 *   IDLE → FIND_TARGET → TRAVEL → PERFORM → DELIVER → IDLE (loop)
 *
 * Interruptions:
 *   hunger < 15  → SEEK_FOOD state (find food, eat, resume)
 *   energy < 5   → SLEEP state (rest in place, resume)
 *   danger       → FLEE (future phase)
 *
 * Every blocked/waiting state stores a human-readable reason on char.taskReason.
 *
 * @module core/TaskEngine
 */
import { ACTIVITY_DEFS, ACTIVITY_ICONS } from '../data/activities.js';

export const TASK_STATES = {
  IDLE:        'idle',
  FIND_TARGET: 'find_target',
  TRAVEL:      'travel',
  PERFORM:     'perform',
  DELIVER:     'deliver',
  SEEK_FOOD:   'seek_food',
  SLEEPING:    'sleeping',
  BLOCKED:     'blocked',
};

export class TaskEngine {
  /**
   * @param {object} systems — { worldMap, pathfinder, inventory, storageSystem, resourceNodes, activitySystem, notifications }
   */
  constructor(systems) {
    this._s = systems;
  }

  _isProphecyBuildPlaced(order) {
    return this._s.constructionSystem?.getBuildings().some(building =>
      building.buildingId === order.buildingId &&
      building.x === order.targetX &&
      building.y === order.targetY
    ) ?? false;
  }

  /**
   * Advance a character's current job task by one tick.
   * This is the central per-character per-tick function.
   * @param {object} char
   * @param {import('./Clock.js').Clock} clock
   */
  tick(char, clock) {
    const scheduleSystem = this._s.scheduleSystem;
    if (char._prophecyOrder?.manualControl &&
        char.needs.health >= 10 && char.needs.energy >= 5 && char.needs.hunger >= 15) return;
    if (scheduleSystem) {
      if (!scheduleSystem.isOnShift(char.job, clock)) {
        this._enterScheduledRest(char);
        if ((char._carryQty ?? 0) > 0 || (char._haulQty ?? 0) > 0) {
          if (char.taskState !== TASK_STATES.DELIVER) this._startDeliver(char);
          else if (char.path.length === 0) this._tickDeliver(char);
          return;
        }
        this._tickScheduledRest(char);
        return;
      }
      if (char._scheduledRest) this._startScheduledWork(char);
    }

    if (!char.job) return;

    // Interruptions take priority
    if (char.needs.energy < 5 && char.taskState !== TASK_STATES.SLEEPING) {
      this._startSleep(char);
      return;
    }
    if (char.needs.hunger < 15 && char.taskState !== TASK_STATES.SEEK_FOOD) {
      this._startSeekFood(char, clock);
      return;
    }

    if (char._characterControlled && !char._prophecyOrder) return;
    if (char._prophecyOrder?.manualControl) return;
    switch (char.taskState) {
      case TASK_STATES.IDLE:
      case null:
      case undefined:
        this._transitionToFind(char);
        break;
      case TASK_STATES.FIND_TARGET:
        this._tickFind(char, clock);
        break;
      case TASK_STATES.TRAVEL:
        // Movement handled by VillagerSystem; here we detect arrival
        if (char.path.length === 0) {
          char.targetPosition = null;
          char.taskState = TASK_STATES.PERFORM;
          char.taskProgress = 0;
          char.taskReason = null;
        }
        break;
      case TASK_STATES.PERFORM:
        this._tickPerform(char, clock);
        break;
      case TASK_STATES.DELIVER:
        if (char.path.length === 0) this._tickDeliver(char);
        break;
      case TASK_STATES.SEEK_FOOD:
        this._tickSeekFood(char, clock);
        break;
      case TASK_STATES.SLEEPING:
        this._tickSleep(char, clock);
        break;
      case TASK_STATES.BLOCKED:
        // Retry every 60 ticks
        char._blockedTicks = (char._blockedTicks ?? 0) + 1;
        if (char._blockedTicks >= 60) {
          char._blockedTicks = 0;
          if ((char._carryQty ?? 0) > 0 || (char._haulQty ?? 0) > 0) {
            this._startDeliver(char);
          } else {
            char.taskState = TASK_STATES.IDLE;
          }
        }
        break;
    }
  }

  // ── State transitions ─────────────────────────────────────────────

  _transitionToFind(char) {
    char.taskState = TASK_STATES.FIND_TARGET;
    char.taskProgress = 0;
    char.taskReason = 'Looking for work...';
    char.activityIcon = null;
  }

  _tickFind(char, clock) {
    switch (char.job) {
      case 'woodcutter': return this._findTree(char);
      case 'miner':      return this._findRock(char);
      case 'gatherer':   return this._findBerries(char);
      case 'hauler':     return this._findHaulJob(char);
      case 'farmer':     return this._findFarm(char);
      case 'fisherman':  return this._findFishingSpot(char);
      case 'hunter':     return this._findWildlife(char);
      case 'builder':    return this._findConstruction(char);
      default:
        char.taskState = TASK_STATES.BLOCKED;
        char.taskReason = `No task logic for job: ${char.job}`;
    }
  }

  _findTree(char) {
    const order = char._prophecyOrder;
    const nodes = (order ? this._s.resourceNodes?.getAll() : this._s.resourceNodes?.getDesignated('tree')) ?? [];
    const matching = nodes.filter(node =>
      node.type === 'tree' &&
      (!order?.nodeId || node.id === order.nodeId) &&
      !node.depleted && node.quantity > 0
    );
    const node = this._nearestNode(matching, char);
    if (!node) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No designated trees — designate trees to chop';
      return;
    }
    this._travelToNode(char, node, 'chop');
  }

  _findRock(char) {
    const order = char._prophecyOrder;
    const nodes = ((order ? this._s.resourceNodes?.getAll() : this._s.resourceNodes?.getDesignated()) ?? [])
      .filter(node =>
        ['rock', 'ore_vein'].includes(node.type) &&
        (!order?.nodeType || node.type === order.nodeType) &&
        (!order?.resourceId || node.resourceId === order.resourceId) &&
        (!order?.nodeId || node.id === order.nodeId) &&
        !node.depleted && node.quantity > 0
      );
    const node = this._nearestNode(nodes, char);
    if (!node) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No designated rocks — designate rocks to mine';
      return;
    }
    this._travelToNode(char, node, 'mine_stone');
  }

  _findBerries(char) {
    const gatheringTypes = ['berry_bush', 'herb', 'clay_deposit', 'fibre', 'rock', 'water_source'];
    const order = char._prophecyOrder;
    const nodes = ((order ? this._s.resourceNodes?.getAll() : this._s.resourceNodes?.getDesignated()) ?? []).filter(node =>
      gatheringTypes.includes(node.type) &&
      node.quantity > 0 &&
      (!order?.nodeType || node.type === order.nodeType) &&
      (!order?.resourceId || node.resourceId === order.resourceId) &&
      (!order?.nodeId || node.id === order.nodeId)
    );
    const node = this._nearestNode(nodes, char);
    if (!node) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No designated gathering nodes';
      return;
    }
    const activityByType = {
      berry_bush: 'gather_berries',
      herb: 'gather_herbs',
      clay_deposit: 'gather_clay',
      fibre: 'gather_fibre',
      water_source: 'gather_water',
      rock: 'mine_stone',
    };
    this._travelToNode(char, node, activityByType[node.type] ?? 'gather_berries');
  }

  _findHaulJob(char) {
    // Find items in 'world' location that need moving to storage
    const worldItems = this._s.inventory?.getAllAt('world') ?? {};
    const hasWork = Object.values(worldItems).some(t => (t.stored ?? 0) > 0);
    if (!hasWork) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'Nothing to haul';
      return;
    }
    // Pick the first item type with loose world items
    const entry = Object.entries(worldItems).find(([, t]) => (t.stored ?? 0) > 0);
    if (!entry) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'Nothing to haul';
      return;
    }
    const [itemId] = entry;
    // Carry capacity from strength (base 5 + STR bonus)
    const str = char.attributes?.strength ?? 10;
    const capacity = Math.floor(5 + str * 0.5);
    char._haulItem = itemId;
    char._haulQty  = Math.min(capacity, this._s.inventory.getAt('world', itemId, 'stored'));
    // Find nearest storage building
    const dest = this._nearestStorageFor(char, this._getItemCategory(itemId));
    if (!dest) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No storage available';
      return;
    }
    char._haulDest = dest.id;
    char.taskState = TASK_STATES.DELIVER;  // items are at 'world', skip to deliver
    char.taskReason = `Hauling ${char._haulQty}× ${itemId}`;
    char.task = char.taskReason;
    char.activityIcon = ACTIVITY_ICONS.haul;
    this._setDestinationTile(char, dest.x, dest.y);
  }

  _travelToNode(char, node, activityId) {
    // Find an adjacent walkable tile to the node
    const target = this._adjacentWalkable(node.x, node.y, char);
    if (!target) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = `Can't reach ${node.type} at (${node.x},${node.y})`;
      return;
    }
    char._targetNode = node;
    char._currentActivity = activityId;
    char.taskState = TASK_STATES.TRAVEL;
    char.task = `Travelling to ${node.type}`;
    char.taskReason = null;
    char.activityIcon = null;
    this._setDestinationTile(char, target.x, target.y);
  }

  _tickPerform(char, _clock) {
    if (char._currentActivity === 'build' && char._constructionProject) {
      this._tickConstruction(char);
      return;
    }
    if (char._currentActivity === 'farm' && char._farmPlot) {
      this._tickFarm(char);
      return;
    }
    if (char._currentActivity === 'harvest_farm' && char._farmPlot) {
      this._tickHarvestFarm(char);
      return;
    }
    if (char._currentActivity === 'hunt' && char._targetAnimal) {
      this._tickHunt(char);
      return;
    }
    const def = ACTIVITY_DEFS[char._currentActivity];
    if (!def) { char.taskState = TASK_STATES.IDLE; return; }
    const node = char._targetNode
      ? this._s.resourceNodes?.getNode(char._targetNode.id)
      : null;

    // Check can still perform
    const { can, reason } = this._s.activitySystem.canPerform(char._currentActivity, char, node);
    if (!can) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = reason;
      char.activityIcon = null;
      return;
    }

    // Set activity icon while working
    char.activityIcon = ACTIVITY_ICONS[char._currentActivity] ?? null;

    // Accumulate progress
    char.taskProgress = (char.taskProgress ?? 0) + this._getOutdoorWorkRate(char);
    const duration = this._s.activitySystem.calcDuration(char._currentActivity, char);
    char.task = `${def.verb} (${char.taskProgress}/${duration})`;

    if (char.taskProgress >= duration) {
      // Action complete — produce output
      let qty = this._s.activitySystem.calcOutput(char._currentActivity, char, node);
      const prophecyOrder = char._prophecyOrder;
      if (prophecyOrder?.mode === 'job' && Number.isFinite(prophecyOrder.remainingQty)) {
        qty = Math.min(qty, prophecyOrder.remainingQty);
      }

      if (node && qty > 0) {
        const harvested = this._s.resourceNodes.harvest(node.id, qty, char.skills?.[def.skillId]?.level ?? 0);
        if (harvested > 0) {
          const resourceId = node.resourceId ?? def.resourceId;
          // Add to character's carried inventory
          this._s.inventory?.add(char.id, resourceId, harvested, 'carried');
          char._carryItem = resourceId;
          char._carryQty  = (char._carryQty ?? 0) + harvested;
          if (prophecyOrder?.mode === 'job') {
            prophecyOrder.remainingQty = Math.max(0, prophecyOrder.remainingQty - harvested);
          }
          this._s.activitySystem.awardXP(char, char._currentActivity, harvested);
          const toolBroke = this._s.activitySystem.wearTool?.(char, char._currentActivity) ?? false;
          if (toolBroke) {
            this._s.notifications?.push(`${char.name.first}'s tool broke during work`, 'warning', {
              dedupKey: `tool_broken_${char.id}_${this._s.inventory?.getAt(char.id, resourceId, 'carried') ?? 0}`,
            });
          }
          if (node.type === 'ore_vein') {
            const luck = char.attributes?.luck ?? 7;
            if (((char._rareRollSeed ?? 0) + luck) % 19 === 0) {
              this._s.inventory?.add(char.id, 'coal', 1, 'carried');
              char._carryQty = (char._carryQty ?? 0) + 1;
              char._rareRollSeed = (char._rareRollSeed ?? 0) + 1;
              this._s.notifications?.push(`${char.name.first} found rare coal!`, 'info', {
                dedupKey: `rare_coal_${char.id}_${char.taskProgress}`,
              });
            } else {
              char._rareRollSeed = (char._rareRollSeed ?? 0) + luck;
            }
          }
        }
      }

      char.taskProgress = 0;

      // Carry capacity check — if full, go deliver
      const carryCapacity = Math.floor(5 + (char.attributes?.strength ?? 10) * 0.5);
      if ((char._carryQty ?? 0) >= carryCapacity ||
          prophecyOrder?.remainingQty <= 0 ||
          !node || node.depleted || node.quantity <= 0) {
        this._startDeliver(char);
      }
      // Otherwise stay and do another action on the same node
    }
  }

  _startDeliver(char) {
    if (!(char._carryQty > 0) && !(char._haulQty > 0)) {
      char.taskState = TASK_STATES.IDLE;
      char.activityIcon = null;
      return;
    }
    const itemId = char._carryItem ?? char._haulItem;
    // Find nearest storage that accepts the item
    const category = this._getItemCategory(itemId);
    const dest = this._nearestStorageFor(char, category);
    if (!dest) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = `No storage for ${itemId} (${category})`;
      return;
    }
    char._deliverDest = dest.id;
    char.taskState = TASK_STATES.DELIVER;
    char.task = `Delivering ${char._carryQty ?? char._haulQty}× ${itemId} to ${dest.name}`;
    char.taskReason = null;
    char.activityIcon = ACTIVITY_ICONS.haul;
    this._setDestinationTile(char, dest.x, dest.y);
  }

  _tickDeliver(char) {
    // Arrived at destination — deposit items
    const itemId = char._carryItem ?? char._haulItem;
    const qty    = char._carryQty  ?? char._haulQty ?? 0;
    const destId = char._deliverDest ?? char._haulDest;

    if (qty > 0 && itemId && destId) {
      if (char._carryItem) {
        // Move from character's carried to storage's stored
        const moved = this._s.inventory?.move(char.id, destId, itemId, qty, 'carried', 'stored');
        if (!moved) {
          char.taskState = TASK_STATES.BLOCKED;
          char.taskReason = `Could not deliver ${itemId} to storage`;
          return;
        }
        if (moved && char._prophecyOrder?.mode === 'job') {
          char._prophecyOrder.deliveredQty = (char._prophecyOrder.deliveredQty ?? 0) + qty;
          if (char._prophecyOrder.deliveredQty >= (char._prophecyOrder.quantity ?? 1)) {
            char._prophecyOrder.completed = true;
          }
        }
      } else {
        // Hauler: move from 'world' to dest
        const moved = this._s.inventory?.move('world', destId, itemId, qty, 'stored', 'stored');
        if (!moved) {
          char.taskState = TASK_STATES.BLOCKED;
          char.taskReason = `Could not haul ${itemId} to storage`;
          return;
        }
      }
    }

    // Reset carry state
    char._carryItem = null; char._carryQty = 0;
    char._haulItem = null;  char._haulQty = 0;
    char._deliverDest = null; char._haulDest = null;

    // Loop back
    char.taskState = TASK_STATES.IDLE;
    char.task = null;
    char.taskReason = null;
    char.activityIcon = null;
  }

  // ── Interruptions ─────────────────────────────────────────────────────

  _startSeekFood(char, _clock) {
    char._resumeState = char.taskState;
    char.taskState = TASK_STATES.SEEK_FOOD;
    char.task = 'Looking for food';
    char.taskReason = 'Hungry';
    char.activityIcon = '🍖';
    char.path = [];
    char.pathProgress = 0;
    char.targetPosition = null;
  }

  _tickSeekFood(char, clock) {
    if (this._s.foodSystem) {
      const result = this._s.foodSystem.feed(char, clock);
      if (!result.fed) {
        char.taskState = TASK_STATES.BLOCKED;
        char.taskReason = result.reason;
        char.activityIcon = null;
        return;
      }
      char.task = `Ate ${result.itemId}`;
      char.taskState = char._resumeState ?? TASK_STATES.IDLE;
      char._resumeState = null;
      char.activityIcon = null;
      return;
    }
    // Find food in nearest storage
    const totals = this._s.inventory?.getTotals() ?? {};
    const foodIds = ['prepared_meal', 'bread', 'fish', 'meat', 'berry', 'herb', 'wheat'];
    const hasFoodStored = foodIds.some(id => (totals[id]?.stored ?? 0) > 0);
    if (!hasFoodStored) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No food available anywhere';
      char.activityIcon = null;
      return;
    }
    // Find storage with food
    const foodId = foodIds.find(id => (totals[id]?.stored ?? 0) > 0);
    const sources = this._s.inventory?.findStored(foodId) ?? [];
    if (!sources.length) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'Could not locate food';
      char.activityIcon = null;
      return;
    }
    // Eat — consume 1 unit, restore hunger
    const src = sources[0];
    this._s.inventory.remove(src.locationId, foodId, 1, 'stored');
    const foodValues = { prepared_meal: 60, bread: 45, fish: 34, meat: 34, berry: 28, herb: 18, wheat: 14 };
    char.needs.hunger = Math.min(100, char.needs.hunger + (foodValues[foodId] ?? 20));
    char.task = `Ate ${foodId}`;
    // Resume previous task
    char.taskState = char._resumeState ?? TASK_STATES.IDLE;
    char._resumeState = null;
    char.activityIcon = null;
  }

  _startSleep(char) {
    char._resumeState = char.taskState;
    char.taskState = TASK_STATES.SLEEPING;
    const home = this._s.constructionSystem?.buildings.get(char.home);
    if (home && (char.position.x !== home.x || char.position.y !== home.y)) {
      const path = this._s.pathfinder?.findPath(
        this._s.worldMap, char.position.x, char.position.y, home.x, home.y,
      );
      if (path) {
        char.path = path;
        char.pathProgress = 0;
        char.targetPosition = { x: home.x, y: home.y };
        char.task = 'Walking home to sleep';
        char.taskReason = null;
      } else {
        char.task = 'Resting';
        char.taskReason = 'Home is unreachable; resting here';
      }
    } else {
      char.task = 'Sleeping';
      char.taskReason = home ? 'Resting at home' : 'No home assigned; resting here';
    }
    char.activityIcon = '💤';
  }

  _tickSleep(char, clock) {
    const home = this._s.constructionSystem?.buildings.get(char.home);
    if (home && (char.position.x !== home.x || char.position.y !== home.y)) {
      if (!char.path.length) {
        const path = this._s.pathfinder?.findPath(
          this._s.worldMap, char.position.x, char.position.y, home.x, home.y,
        );
        if (path) {
          char.path = path;
          char.pathProgress = 0;
          char.targetPosition = { x: home.x, y: home.y };
          if (path.length > 0) return;
        } else {
          char.taskReason = 'Home is unreachable; resting here';
        }
      } else {
        char.task = 'Walking home to sleep';
        return;
      }
    }
    const atHome = home && char.position.x === home.x && char.position.y === home.y;
    char.needs.energy = Math.min(100, char.needs.energy + (atHome ? 0.75 : 0.5));
    if (char.needs.energy >= 60 || clock.getPhase() !== 'night') {
      char.taskState = char._resumeState ?? TASK_STATES.IDLE;
      char._resumeState = null;
      char.taskReason = null;
      char.activityIcon = null;
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────

  _tickFarm(char) {
    char.taskProgress = (char.taskProgress ?? 0) + this._getOutdoorWorkRate(char);
    char.task = `Planting wheat (${char.taskProgress}/30)`;
    char.activityIcon = ACTIVITY_ICONS.farm;
    if (char.taskProgress >= 30) {
      this._s.farmingSystem.plant(char._farmPlot.id);
      if (char._prophecyOrder?.action === 'work') char._prophecyOrder.completed = true;
      char.taskProgress = 0;
      char.taskState = TASK_STATES.IDLE;
      char._farmPlot = null;
      char._currentActivity = null;
      char.activityIcon = null;
    }
  }

  _tickHarvestFarm(char) {
    char.taskProgress = (char.taskProgress ?? 0) + this._getOutdoorWorkRate(char);
    char.task = `Harvesting wheat (${char.taskProgress}/40)`;
    char.activityIcon = ACTIVITY_ICONS.farm;
    if (char.taskProgress >= 40) {
      const qty = this._s.farmingSystem.harvest(char._farmPlot.id);
      if (qty > 0) {
        this._s.inventory.add(char.id, 'wheat', qty, 'carried');
        char._carryItem = 'wheat';
        char._carryQty = qty;
        this._s.activitySystem.awardXP(char, 'farm', qty);
      }
      char.taskProgress = 0;
      char._farmPlot = null;
      char._currentActivity = null;
      this._startDeliver(char);
    }
  }

  _tickHunt(char) {
    char.taskProgress = (char.taskProgress ?? 0) + this._getOutdoorWorkRate(char);
    char.task = `Hunting (${char.taskProgress}/50)`;
    char.activityIcon = ACTIVITY_ICONS.hunt;
    if (char.taskProgress >= 50) {
      let drops;
      if (this._s.combatSystem) {
        const target = char._targetAnimal;
        const strike = this._s.combatSystem.attack(char, target);
        if (strike.defeated) {
          drops = this._s.wildlifeSystem.hunt(target);
        } else {
          if (['boar', 'wolf'].includes(target.type)) this._s.combatSystem.attack(target, char);
          char.taskProgress = 0;
          char.task = `Fighting ${target.type}`;
          return;
        }
      } else {
        drops = this._s.wildlifeSystem.hunt(char._targetAnimal);
      }
      if (drops) {
        this._s.inventory.add(char.id, 'meat', drops.meat, 'carried');
        this._s.inventory.add(char.id, 'hide', drops.hide, 'carried');
        char._carryItem = 'meat';
        char._carryQty = drops.meat;
        this._s.activitySystem.awardXP(char, 'hunt', drops.meat);
        this._s.notifications.push(`Hunter caught ${char._targetAnimal.type}`, 'info', { dedupKey: `hunt_${char._targetAnimal.id}` });
      }
      char.taskProgress = 0;
      char._targetAnimal = null;
      char._currentActivity = null;
      this._startDeliver(char);
    }
  }

  _findConstruction(char) {
    const prophecyOrder = char._prophecyOrder;
    const projectId = prophecyOrder?.projectId;
    const project = projectId
      ? this._s.constructionSystem?.projects.get(projectId)
      : this._s.constructionSystem?.getAvailableProject();
    if (!project) {
      if (prophecyOrder?.action === 'build' && this._isProphecyBuildPlaced(prophecyOrder)) {
        prophecyOrder.completed = true;
        char.taskState = TASK_STATES.IDLE;
        return;
      }
      if (prophecyOrder?.action === 'build') {
        prophecyOrder.failed = 'Construction project is no longer available';
      }
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No active construction projects';
      return;
    }
    char._constructionProject = project;
    this._travelToTile(char, project.x, project.y, 'build');
  }

  _tickConstruction(char) {
    const project = this._s.constructionSystem?.projects.get(char._constructionProject.id);
    if (!project) {
      if (char._prophecyOrder?.action === 'build') {
        if (this._isProphecyBuildPlaced(char._prophecyOrder)) {
          char._prophecyOrder.completed = true;
        } else {
          char._prophecyOrder.failed = 'Construction project is no longer available';
        }
      }
      char.taskState = TASK_STATES.IDLE;
      char._constructionProject = null;
      char._currentActivity = null;
      return;
    }
    char._weatherWorkProgress = (char._weatherWorkProgress ?? 0) + this._getOutdoorWorkRate(char);
    if (char._weatherWorkProgress < 1) return;
    char._weatherWorkProgress -= 1;
    const result = this._s.constructionSystem.work(project.id);
    char.taskProgress = project.progress;
    char.task = `Building ${project.name} (${project.progress}/${project.constructionTicks})`;
    char.activityIcon = '🔨';
    if (result.complete) {
      this._s.activitySystem.awardXP(char, 'craft', 1);
      if (char._prophecyOrder?.action === 'build') char._prophecyOrder.completed = true;
      char.taskState = TASK_STATES.IDLE;
      char.taskProgress = 0;
      char._constructionProject = null;
      char._currentActivity = null;
      char._weatherWorkProgress = 0;
      char.activityIcon = null;
    }
  }

  _enterScheduledRest(char) {
    if (char._scheduledRest) return;
    char._scheduledRest = true;
    char._resumeState = null;
    if ((char._carryQty ?? 0) > 0 || (char._haulQty ?? 0) > 0) return;
    char.path = [];
    char.pathProgress = 0;
    char.targetPosition = null;
    char.taskState = TASK_STATES.SLEEPING;
    char.taskProgress = 0;
    char._currentActivity = null;
    char._targetNode = null;
    char._farmPlot = null;
    char._constructionProject = null;
  }

  _tickScheduledRest(char) {
    const home = this._s.constructionSystem?.buildings.get(char.home);
    if (home && (char.position.x !== home.x || char.position.y !== home.y)) {
      const alreadyGoingHome = char.targetPosition?.x === home.x &&
        char.targetPosition?.y === home.y && char.path.length > 0;
      if (!alreadyGoingHome) {
        const path = this._s.pathfinder?.findPath(
          this._s.worldMap, char.position.x, char.position.y, home.x, home.y,
        );
        if (path?.length) {
          char.path = path;
          char.pathProgress = 0;
          char.targetPosition = { x: home.x, y: home.y };
          char.task = 'Walking home to sleep';
          char.taskReason = null;
          char.activityIcon = '💤';
          return;
        }
        char.taskReason = 'Home is unreachable; resting here';
      }
      if (char.path.length > 0) return;
    }
    char.needs.energy = Math.min(100, char.needs.energy + (home ? 0.75 : 0.5));
    char.taskState = TASK_STATES.SLEEPING;
    char.task = home ? 'Sleeping at home' : 'Resting';
    char.taskReason = home ? null : 'No home assigned; resting here';
    char.activityIcon = '💤';
  }

  _startScheduledWork(char) {
    char._scheduledRest = false;
    char.path = [];
    char.pathProgress = 0;
    char.targetPosition = null;
    char.taskState = TASK_STATES.IDLE;
    char.task = null;
    char.taskReason = null;
    char.activityIcon = null;
  }

  _getOutdoorWorkRate(char) {
    return (this._s.weatherSystem?.getWorkMultiplier?.() ?? 1) *
      (char?._divineWorkMultiplier ?? 1);
  }

  _findFarm(char) {
    const farming = this._s.farmingSystem;
    if (!farming) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No farming system available';
      return;
    }
    const ready = farming.getReady();
    if (ready) {
      char._farmPlot = ready;
      this._travelToTile(char, ready.x, ready.y, 'harvest_farm');
      return;
    }
    const empty = Array.from(farming.plots.values()).find(plot => plot.state === 'empty');
    if (!empty) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No empty or ready farm plots';
      return;
    }
    char._farmPlot = empty;
    this._travelToTile(char, empty.x, empty.y, 'farm');
  }

  _findFishingSpot(char) {
    const order = char._prophecyOrder;
    const nodes = (order ? this._s.resourceNodes?.getAll() : this._s.resourceNodes?.getDesignated('fishing_spot')) ?? [];
    const matching = nodes.filter(node =>
      node.type === 'fishing_spot' &&
      (!order?.nodeId || node.id === order.nodeId) &&
      !node.depleted && node.quantity > 0
    );
    const node = this._nearestNode(matching, char);
    if (!node) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No designated fishing spot';
      return;
    }
    this._travelToNode(char, node, 'fish');
  }

  _findWildlife(char) {
    const animal = this._s.wildlifeSystem?.nearest(null, char);
    if (!animal) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = 'No wildlife available';
      return;
    }
    char._targetAnimal = animal;
    this._travelToTile(char, animal.x, animal.y, 'hunt');
  }

  _travelToTile(char, tx, ty, activityId) {
    const target = this._adjacentWalkable(tx, ty, char);
    if (!target) {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = `Can't reach work at (${tx},${ty})`;
      return;
    }
    char._currentActivity = activityId;
    char.taskState = TASK_STATES.TRAVEL;
    char.task = `Travelling to ${activityId === 'hunt' ? 'wildlife' : 'farm plot'}`;
    char.taskReason = null;
    this._setDestinationTile(char, target.x, target.y);
  }

  _nearestNode(nodes, char) {
    if (!nodes.length) return null;
    let best = null, bestDist = Infinity;
    for (const n of nodes) {
      if (n.depleted || n.quantity <= 0) continue;
      const d = Math.abs(n.x - char.position.x) + Math.abs(n.y - char.position.y);
      if (d < bestDist) { bestDist = d; best = n; }
    }
    return best;
  }

  _adjacentWalkable(nx, ny, char) {
    const dirs = [
      { x: nx - 1, y: ny }, { x: nx + 1, y: ny },
      { x: nx, y: ny - 1 }, { x: nx, y: ny + 1 },
      { x: nx - 1, y: ny - 1 }, { x: nx + 1, y: ny + 1 },
      { x: nx - 1, y: ny + 1 }, { x: nx + 1, y: ny - 1 },
    ];
    for (const d of dirs) {
      if (this._s.worldMap?.isWalkable(d.x, d.y)) {
        const path = this._s.pathfinder?.findPath(
          this._s.worldMap, char.position.x, char.position.y, d.x, d.y
        );
        if (path !== null) return d;
      }
    }
    return null;
  }

  _nearestStorageFor(char, category) {
    const buildings = this._s.storageSystem?.getBuildings() ?? [];
    const accepts = buildings.filter(b =>
      b.acceptedCategories?.includes(category) ||
      b.acceptedCategories?.includes('all') ||
      b.acceptedCategories?.includes('misc')
    );
    if (!accepts.length) return null;
    let best = null, bestDist = Infinity;
    for (const b of accepts) {
      const space = this._s.storageSystem.getAvailableSpace(b.id);
      if (space <= 0) continue;
      const d = Math.abs((b.x ?? 0) - char.position.x) + Math.abs((b.y ?? 0) - char.position.y);
      if (d < bestDist) { bestDist = d; best = b; }
    }
    return best;
  }

  _setDestinationTile(char, tx, ty) {
    const path = this._s.pathfinder?.findPath(
      this._s.worldMap, char.position.x, char.position.y, tx, ty
    );
    if (path && path.length > 0) {
      char.path = path;
      char.pathProgress = 0;
      char.targetPosition = { x: tx, y: ty };
    } else {
      char.taskState = TASK_STATES.BLOCKED;
      char.taskReason = `Can't reach destination (${tx},${ty})`;
    }
  }

  _getItemCategory(itemId) {
    const cats = {
      log: 'wood', stone: 'stone', berry: 'food', fish: 'food',
      wheat: 'crop', iron_ore: 'stone', clay: 'stone',
    };
    return cats[itemId] ?? 'misc';
  }
}
