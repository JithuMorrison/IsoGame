import { RECIPE_DEFS } from '../data/recipes.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { getProphecyCommandCatalog } from '../data/prophecyCommands.js';

const TERMINAL_STATUSES = new Set(['Completed', 'Failed', 'Cancelled', 'Skipped']);
const RESOURCE_CATEGORIES = {
  log: 'wood',
  plank: 'wood',
  timber: 'wood',
  stone: 'stone',
  iron_ore: 'stone',
  clay: 'stone',
  coal: 'stone',
  fish: 'food',
  meat: 'food',
  berry: 'food',
  wheat: 'crop',
};
const REQUIRED_TOOLS_BY_JOB = {
  woodcutter: 'axe',
  miner: 'pickaxe',
  fisherman: 'fishing_rod',
  hunter: 'bow',
};

function normalize(text) {
  return String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export class ProphecySystem {
  constructor({
    jobSystem,
    constructionSystem,
    storageSystem,
    inventory,
    resourceNodes,
    wildlifeSystem,
    farmingSystem,
    productionSystem,
    activitySystem,
    taskEngine,
    pathfinder,
    worldMap,
  }) {
    this.jobSystem = jobSystem;
    this.constructionSystem = constructionSystem;
    this.storageSystem = storageSystem;
    this.inventory = inventory;
    this.resourceNodes = resourceNodes;
    this.wildlifeSystem = wildlifeSystem;
    this.farmingSystem = farmingSystem;
    this.productionSystem = productionSystem;
    this.activitySystem = activitySystem;
    this.taskEngine = taskEngine;
    this.pathfinder = pathfinder;
    this.worldMap = worldMap;
    this.recipients = new Set();
    this.orders = [];
    this._nextOrderId = 1;
    this._villagers = [];
    this.pendingRestores = new Map();
  }

  addRecipient(villagerId) {
    if (!villagerId || this.recipients.has(villagerId)) return false;
    this.recipients.add(villagerId);
    return true;
  }

  removeRecipient(villagerId) {
    return this.recipients.delete(villagerId);
  }

  getRecipientIds() {
    return Array.from(this.recipients);
  }

  getRecipients(villagers = this._villagers) {
    return this.getRecipientIds()
      .map(id => villagers.find(villager => villager.id === id))
      .filter(Boolean);
  }

  getCommandCatalog() {
    return getProphecyCommandCatalog(this.constructionSystem);
  }

  getSuggestions(query = '') {
    const needle = normalize(query);
    const catalog = this.getCommandCatalog();
    if (!needle) {
      return [
        ...catalog.filter(command => command.action === 'work'),
        ...catalog.filter(command => command.action === 'build'),
      ].slice(0, 8);
    }
    return catalog.filter(command => normalize(command.text).startsWith(needle)).slice(0, 8);
  }

  getCommand(text) {
    const value = normalize(text);
    return this.getCommandCatalog().find(command => normalize(command.text) === value) ?? null;
  }

  validate(text, recipientIds = this.getRecipientIds(), parameters = {}, villagers = this._villagers, sendMode = 'eligible') {
    const definition = this.getCommand(text);
    if (!definition) {
      return {
        validCommand: false,
        parametersComplete: false,
        reason: 'Choose a command from the suggestions.',
        command: null,
        recipients: [],
        canSend: false,
      };
    }
    const command = { ...definition };
    if (command.action === 'work' && parameters.quantity !== undefined) {
      command.quantity = Number(parameters.quantity);
    }

    const parameterCheck = this._validateParameters(command, parameters, villagers);
    const recipientResults = recipientIds.map((id, index) => {
      const villager = villagers.find(person => person.id === id);
      if (!villager) return { villagerId: id, status: 'Invalid', reason: 'Villager is no longer available' };
      const quantity = this._allocatedQuantity(command, recipientIds.length, index);
      const recipientCommand = quantity === null ? command : { ...command, quantity };
      return {
        villagerId: id,
        quantity,
        ...this._validateRecipient(recipientCommand, villager, parameters),
      };
    });
    const quantityCommand = ['work', 'transport'].includes(command.action);
    const provisionallyEligible = recipientResults.filter(result => result.status !== 'Invalid');
    if (quantityCommand && provisionallyEligible.length > 0) {
      provisionallyEligible.forEach((result, index) => {
        const quantity = this._allocatedQuantity(command, provisionallyEligible.length, index);
        result.quantity = quantity;
        if (quantity === 0) {
          result.status = 'Valid but waiting';
          result.reason = 'Shared target assigned to other recipients';
          return;
        }
        const villager = villagers.find(person => person.id === result.villagerId);
        Object.assign(result, this._validateRecipient({ ...command, quantity }, villager, parameters));
      });
    }
    if (command.action === 'transport') {
      const source = this.storageSystem.getBuilding(parameters.sourceId);
      const destination = this.storageSystem.getBuilding(parameters.destinationId);
      if (source && this.inventory.getAt(source.id, command.itemId, 'stored') < command.quantity) {
        recipientResults.filter(result => result.status !== 'Invalid')
          .forEach(result => { result.status = 'Valid but waiting'; result.reason = `Waiting for ${command.itemId}`; });
      } else if (destination && this.storageSystem.getAvailableSpace(destination.id) < command.quantity) {
        recipientResults.filter(result => result.status !== 'Invalid')
          .forEach(result => { result.status = 'Valid but waiting'; result.reason = 'Destination storage is full'; });
      }
    }
    const eligible = recipientResults.filter(result => result.status !== 'Invalid');
    const invalidExists = recipientResults.some(result => result.status === 'Invalid');
    const canSend = parameterCheck.complete &&
      recipientResults.length > 0 &&
      eligible.length > 0 &&
      !(sendMode === 'cancel' && invalidExists);
    return {
      validCommand: true,
      parametersComplete: parameterCheck.complete,
      reason: sendMode === 'cancel' && invalidExists
        ? 'One or more recipients are invalid'
        : parameterCheck.reason,
      command,
      recipients: recipientResults,
      canSend,
    };
  }

  submit(text, parameters = {}, tick = 0, clock = null, sendMode = 'eligible', replace = null, recipientIdsOverride = null) {
    const recipientIds = replace
      ? [replace.villagerId]
      : recipientIdsOverride ?? this.getRecipientIds();
    const validation = this.validate(text, recipientIds, parameters, this._villagers, sendMode);
    if (!validation.canSend) {
      return { success: false, reason: validation.reason || 'No eligible recipients', validation };
    }
    if (replace) this.performOrderAction(replace.orderId, replace.villagerId, 'cancel', null, tick, clock);

    const command = { ...validation.command };
    if (command.action === 'work' && parameters.quantity !== undefined) {
      command.quantity = Number(parameters.quantity);
    }
    const order = {
      id: `prophecy_${this._nextOrderId++}`,
      commandText: command.action === 'work' && parameters.quantity !== undefined
        ? `${command.text} (${command.quantity})`
        : command.text,
      command: { ...command },
      issuedTick: tick,
      issuedAt: clock?.getTimeString?.() ?? `Tick ${tick}`,
      parameters: { ...parameters },
      recipients: [],
      status: 'Queued',
    };
    for (const result of validation.recipients) {
      if (result.status === 'Invalid') continue;
      const state = {
        villagerId: result.villagerId,
        status: result.quantity === 0
          ? 'Skipped'
          : result.status === 'Valid but waiting' ? 'Waiting' : 'Queued',
        reason: result.quantity === 0
          ? 'Shared target assigned to other recipients'
          : result.reason,
        quantity: result.quantity,
        progress: 0,
        priority: 3,
        paused: false,
        originalJob: null,
        originalPaused: false,
        originalWorkplaceId: null,
        originalWorkplaceSlot: -1,
        originalJobCaptured: false,
        dispatched: false,
        completedAt: null,
      };
      if (state.status === 'Skipped') state.completedAt = order.issuedAt;
      order.recipients.push(state);
    }
    this.orders.unshift(order);
    for (const state of order.recipients) {
      if (command.action === 'stop') {
        this._cancelOtherOrders(state.villagerId, order.id);
        state.status = 'Completed';
        state.completedAt = clock?.getTimeString?.() ?? `Tick ${tick}`;
        continue;
      }
      if (state.status === 'Skipped') continue;
      this._dispatch(order, state, this._villagers);
    }
    order.status = this._getOrderStatus(order);
    return { success: true, order, validation };
  }

  tick(tick, villagers, clock) {
    this._villagers = villagers;
    for (const [villagerId, state] of this.pendingRestores) {
      const villager = villagers.find(person => person.id === villagerId);
      if (!villager) {
        this.pendingRestores.delete(villagerId);
      } else if (!(villager._carryQty > 0) && !(villager._haulQty > 0)) {
        this._restoreJob(state, villager);
        this.pendingRestores.delete(villagerId);
      }
    }
    for (const order of this.orders) {
      for (const state of order.recipients) {
        if (TERMINAL_STATUSES.has(state.status)) continue;
        const villager = villagers.find(person => person.id === state.villagerId);
        if (!villager) {
          state.status = 'Failed';
          state.reason = 'Recipient no longer exists';
          continue;
        }
        if (state.paused) {
          state.status = 'Paused';
          continue;
        }
        if (!state.dispatched) {
          this._dispatch(order, state, villagers);
          if (!state.dispatched) continue;
        }
        if (villager.needs?.health < 10 || villager.needs?.energy < 5 || villager.needs?.hunger < 15) {
          state.status = 'Waiting';
          state.reason = 'Needs recovery before continuing';
          continue;
        }
        if (villager._prophecyOrder?.failed) {
          state.reason = villager._prophecyOrder.failed;
          this._finish(order, state, villager, 'Failed', tick, clock);
          continue;
        }
        if (villager._prophecyOrder?.completed) {
          this._finish(order, state, villager, 'Completed', tick, clock);
          continue;
        }
        if (order.command.action === 'repair') {
          this._tickRepair(order, state, villager, tick, clock);
        } else if (order.command.action === 'transport') {
          this._tickTransport(order, state, villager, tick, clock);
        } else if (['guard', 'patrol', 'explore', 'follow', 'return_home'].includes(order.command.action)) {
          this._tickMovement(order, state, villager, tick, clock);
        } else if (order.command.action === 'craft') {
          this._tickCraft(order, state, villager, tick, clock);
        } else {
          this._updateWorkStatus(state, villager, clock);
        }
      }
      order.status = this._getOrderStatus(order);
    }
  }

  performOrderAction(orderId, villagerId, action, value = null, tick = 0, clock = null) {
    const order = this.orders.find(entry => entry.id === orderId);
    const state = order?.recipients.find(entry => entry.villagerId === villagerId);
    const villager = this._villagers.find(person => person.id === villagerId);
    if (!order || !state || !villager || TERMINAL_STATUSES.has(state.status)) return false;
    if (action === 'cancel') {
      this._finish(order, state, villager, 'Cancelled', tick, clock);
    } else if (action === 'pause' || action === 'resume') {
      state.paused = action === 'pause';
      if (state.dispatched && order.command.jobId) {
        if (state.paused) this.jobSystem.pause(villager.id);
        else this.jobSystem.resume(villager.id);
      }
      if (state.paused) {
        villager.path = [];
        villager.targetPosition = null;
        villager.taskState = 'idle';
      }
      state.status = state.paused ? 'Paused' : 'Queued';
      state.reason = state.paused ? 'Order paused' : '';
    } else if (action === 'priority') {
      state.priority = Math.max(1, Math.min(5, Math.floor(Number(value) || 3)));
      this.jobSystem.setPriority(villager.id, state.priority);
    } else {
      return false;
    }
    order.status = this._getOrderStatus(order);
    return true;
  }

  getOrders() {
    return this.orders.map(order => ({
      ...order,
      command: { ...order.command },
      parameters: { ...order.parameters },
      recipients: order.recipients.map(state => ({ ...state })),
    }));
  }

  getOrder(orderId) {
    return this.getOrders().find(order => order.id === orderId) ?? null;
  }

  _allocatedQuantity(command, recipientCount, index) {
    if (!['work', 'transport'].includes(command.action) || !Number.isInteger(command.quantity)) return null;
    const workerCount = Math.min(recipientCount, command.quantity);
    if (index >= workerCount) return 0;
    const base = Math.floor(command.quantity / workerCount);
    const remainder = command.quantity % workerCount;
    return base + (index < remainder ? 1 : 0);
  }

  _validateParameters(command, parameters, villagers) {
    if (command.action === 'work' && parameters.quantity !== undefined &&
        (!Number.isInteger(Number(parameters.quantity)) || Number(parameters.quantity) < 1 || Number(parameters.quantity) > 100)) {
      return { complete: false, reason: 'Amount must be a whole number from 1 to 100' };
    }
    const fields = [];
    if (command.action === 'build') fields.push(['buildLocation', 'Pick a build location on the map']);
    if (command.action === 'transport') {
      fields.push(['sourceId', 'Pick a transport source on the map']);
      fields.push(['destinationId', 'Pick a transport destination on the map']);
    }
    if (command.action === 'craft') fields.push(['workstationId', 'Choose a matching workstation']);
    if (command.action === 'follow') fields.push(['followTargetId', 'Choose a villager to follow']);
    if (command.action === 'guard' || command.action === 'explore') {
      fields.push(['location', 'Pick a location on the map']);
    }
    if (command.action === 'patrol') {
      fields.push(['patrolStart', 'Pick the first patrol point']);
      fields.push(['patrolEnd', 'Pick the second patrol point']);
    }
    for (const [field, reason] of fields) {
      if (!parameters[field]) return { complete: false, reason };
    }
    if (command.action === 'follow' && !villagers.some(v => v.id === parameters.followTargetId)) {
      return { complete: false, reason: 'Choose an available villager to follow' };
    }
    if (command.action === 'transport') {
      if (!this.storageSystem.getBuilding(parameters.sourceId)) {
        return { complete: false, reason: 'Transport source must be a storage building' };
      }
      if (!this.storageSystem.getBuilding(parameters.destinationId)) {
        return { complete: false, reason: 'Transport destination must be a storage building' };
      }
      if (parameters.sourceId === parameters.destinationId) {
        return { complete: false, reason: 'Choose different source and destination buildings' };
      }
    }
    if (command.action === 'craft') {
      const workstation = this.constructionSystem.buildings.get(parameters.workstationId);
      if (!workstation || workstation.buildingId !== command.workstationId) {
        return { complete: false, reason: `Choose a ${command.workstationId.replaceAll('_', ' ')}` };
      }
    }
    if (command.action === 'build') {
      const location = parameters.buildLocation;
      const placement = this.constructionSystem.validatePlacement(command.buildingId, location.x, location.y);
      if (!placement.valid) return { complete: false, reason: placement.reason };
    }
    const pickedPoints = [
      parameters.location,
      parameters.patrolStart,
      parameters.patrolEnd,
    ].filter(Boolean);
    if (pickedPoints.some(point => !this.worldMap.isWalkable(point.x, point.y))) {
      return { complete: false, reason: 'Choose a walkable map tile' };
    }
    return { complete: true, reason: '' };
  }

  _validateRecipient(command, villager, parameters) {
    if (villager.needs?.health < 10 || villager.needs?.energy < 5 || villager.needs?.hunger < 15) {
      return { status: 'Valid but waiting', reason: 'Needs recovery before starting' };
    }
    if ((villager._carryQty ?? 0) > 0 || (villager._haulQty ?? 0) > 0) {
      return { status: 'Valid but waiting', reason: 'Deliver current load before starting' };
    }
    if (command.jobId) {
      const eligibility = this.jobSystem.checkEligibility(villager, command.jobId);
      if (!eligibility.eligible) return { status: 'Invalid', reason: eligibility.reason };
    }
    if (command.action === 'build') {
      const location = parameters.buildLocation;
      if (!location) return { status: 'Valid but waiting', reason: 'Choose a build location' };
      const result = this.constructionSystem.validatePlacement(command.buildingId, location.x, location.y);
      if (!result.valid) return { status: 'Invalid', reason: result.reason };
      if (!this._canReachAdjacent(location.x, location.y, villager)) {
        return { status: 'Invalid', reason: 'Build location is unreachable' };
      }
    }
    if (command.action === 'work') {
      const nodes = this.resourceNodes.getAll();
      const available = nodes.filter(node => !node.depleted && node.quantity > 0 &&
        (!command.nodeType || node.type === command.nodeType) &&
        (!parameters.targetNodeId || node.id === parameters.targetNodeId));
      if (command.nodeType && !available.length) {
        return { status: 'Valid but waiting', reason: `Waiting for ${RESOURCE_DEFS[command.resourceId]?.name?.toLowerCase() ?? 'a resource node'}` };
      }
      if (command.nodeType && !available.some(node => this._canReachAdjacent(node.x, node.y, villager))) {
        return { status: 'Invalid', reason: 'Resource target is unreachable' };
      }
      if (command.jobId === 'farmer' && !this.farmingSystem?.plots.size) {
        return { status: 'Valid but waiting', reason: 'No farm plots are available' };
      }
      if (command.jobId === 'hunter' && !this.wildlifeSystem?.nearest(null, villager)) {
        return { status: 'Valid but waiting', reason: 'No wildlife is available' };
      }
    }
    if (command.action === 'craft') {
      const recipe = RECIPE_DEFS[command.recipeId];
      const workstation = this.constructionSystem.buildings.get(parameters.workstationId);
      const actor = { ...villager, job: recipe.jobId ?? villager.job };
      const checked = this.productionSystem.validateRecipe(command.recipeId, {
        actor: recipe.jobId ? actor : null, building: workstation, checkInputs: false,
      });
      if (!checked.valid) {
        if (/No worker assigned/.test(checked.reason)) return { status: 'Valid but waiting', reason: checked.reason };
        return { status: 'Invalid', reason: checked.reason };
      }
      if (!this._canReachAdjacent(workstation.x, workstation.y, villager)) {
        return { status: 'Invalid', reason: 'Workstation is unreachable' };
      }
      const totals = this.inventory.getTotals();
      const missing = Object.entries(recipe.inputs).find(([itemId, qty]) =>
        (totals[itemId]?.stored ?? 0) < qty
      );
      if (missing) return { status: 'Valid but waiting', reason: `Waiting for ${missing[0]}` };
    }
    if (command.action === 'repair') {
      const tool = villager.equipment?.mainHand;
      if (!tool) return { status: 'Invalid', reason: 'No tool is equipped' };
      if (tool.durability >= tool.maxDurability) return { status: 'Invalid', reason: 'Tool is already repaired' };
      const materialId = tool.itemId.startsWith('iron_') ? 'iron_ingot' : 'plank';
      if (!(this.inventory.getTotals()[materialId]?.stored > 0)) {
        return { status: 'Valid but waiting', reason: `Waiting for ${materialId}` };
      }
    }
    if (command.action === 'transport') {
      const source = this.storageSystem.getBuilding(parameters.sourceId);
      const destination = this.storageSystem.getBuilding(parameters.destinationId);
      const category = RESOURCE_CATEGORIES[command.itemId] ?? 'misc';
      if (!source.acceptedCategories.includes(category) && !source.acceptedCategories.includes('all')) {
        return { status: 'Invalid', reason: 'Source storage does not accept this resource' };
      }
      if (!destination.acceptedCategories.includes(category) && !destination.acceptedCategories.includes('all')) {
        return { status: 'Invalid', reason: 'Destination storage does not accept this resource' };
      }
      if (!this._canReachAdjacent(source.x, source.y, villager) ||
          !this._canReachAdjacent(destination.x, destination.y, villager)) {
        return { status: 'Invalid', reason: 'Transport route is unreachable' };
      }
      if (this.inventory.getAt(source.id, command.itemId, 'stored') < command.quantity) {
        return { status: 'Valid but waiting', reason: `Waiting for ${command.itemId}` };
      }
      if (this.storageSystem.getAvailableSpace(destination.id) < command.quantity) {
        return { status: 'Valid but waiting', reason: 'Destination storage is full' };
      }
      const capacity = Math.floor(5 + (villager.attributes?.strength ?? 10) * 0.5);
      if (command.quantity > capacity) {
        return { status: 'Invalid', reason: `Load exceeds carrying capacity (${capacity})` };
      }
    }
    if (command.action === 'follow' && parameters.followTargetId === villager.id) {
      return { status: 'Invalid', reason: 'A villager cannot follow itself' };
    }
    if (command.action === 'follow') {
      const target = this._villagers.find(person => person.id === parameters.followTargetId);
      if (target && !this._adjacentTarget(target.position.x, target.position.y, villager)) {
        return { status: 'Valid but waiting', reason: 'Follow target is unreachable' };
      }
    }
    if (command.action === 'return_home' && !villager.home) {
      return { status: 'Invalid', reason: 'No home is assigned' };
    }
    if (command.action === 'return_home') {
      const home = this.constructionSystem.buildings.get(villager.home);
      if (home && !this._canReachAdjacent(home.x, home.y, villager)) {
        return { status: 'Invalid', reason: 'Home is unreachable' };
      }
    }
    if (command.action === 'guard' || command.action === 'explore') {
      const target = parameters.location;
      if (target && this.pathfinder.findPath(
        this.worldMap, villager.position.x, villager.position.y, target.x, target.y,
      ) === null) return { status: 'Invalid', reason: 'Location is unreachable' };
    }
    if (command.action === 'patrol') {
      const points = [parameters.patrolStart, parameters.patrolEnd];
      if (points.some(point => this.pathfinder.findPath(
        this.worldMap, villager.position.x, villager.position.y, point.x, point.y,
      ) === null)) return { status: 'Invalid', reason: 'Patrol route is unreachable' };
    }
    const requiredTool = REQUIRED_TOOLS_BY_JOB[command.jobId];
    if (requiredTool) {
      const tool = villager.equipment?.mainHand;
      if (!tool || tool.toolType !== requiredTool || tool.durability <= 0) {
        return { status: 'Valid but waiting', reason: `Waiting for a working ${requiredTool}` };
      }
    }
    return { status: 'Valid', reason: 'Ready to receive this order' };
  }

  _dispatch(order, state, villagers) {
    const villager = villagers.find(person => person.id === state.villagerId);
    if (!villager || state.paused || TERMINAL_STATUSES.has(state.status)) return;
    const { command, parameters } = order;
    if (villager.needs?.health < 10 || villager.needs?.energy < 5 || villager.needs?.hunger < 15) {
      state.status = 'Waiting';
      state.reason = 'Needs recovery before starting';
      return;
    }
    if ((villager._carryQty ?? 0) > 0 || (villager._haulQty ?? 0) > 0) {
      state.status = 'Waiting';
      state.reason = 'Deliver current load before starting';
      return;
    }
    if (command.action === 'transport') {
      const source = this.storageSystem.getBuilding(parameters.sourceId);
      const destination = this.storageSystem.getBuilding(parameters.destinationId);
      if (this.inventory.getAt(source.id, command.itemId, 'stored') < command.quantity ||
          this.storageSystem.getAvailableSpace(destination.id) < command.quantity) {
        state.status = 'Waiting';
        state.reason = `Waiting for ${command.itemId} or destination storage`;
        return;
      }
    }
    if (!state.originalJobCaptured) {
      state.originalJob = villager.job;
      state.originalPaused = this.jobSystem.isPaused(villager.id);
      const workplace = this._workerAssignment(villager.id);
      state.originalWorkplaceId = workplace?.building.id ?? null;
      state.originalWorkplaceSlot = workplace?.slot ?? -1;
      state.originalJobCaptured = true;
      if (workplace) workplace.building.workers[workplace.slot] = null;
    }
    this.jobSystem.resume(villager.id);
    villager.path = [];
    villager.pathProgress = 0;
    villager.targetPosition = null;
    villager.taskReason = null;

    if (command.action === 'build') {
      let projectId = order.sharedProjectId;
      if (!projectId) {
        const location = parameters.buildLocation;
        const result = this.constructionSystem.place(command.buildingId, location.x, location.y);
        if (!result.valid) {
          state.status = 'Failed';
          state.reason = result.reason;
          this._restoreJob(state, villager);
          return;
        }
        if (result.complete) {
          state.status = 'Completed';
          state.completedAt = order.issuedAt;
          this._restoreJob(state, villager);
          return;
        }
        projectId = result.project.id;
        order.sharedProjectId = projectId;
      }
      const project = this.constructionSystem.projects.get(projectId);
      this._assignJob(command.jobId, state, villager, order, {
        projectId,
        buildingId: command.buildingId,
        targetX: project?.x ?? parameters.buildLocation.x,
        targetY: project?.y ?? parameters.buildLocation.y,
        mode: 'job',
      });
      return;
    }

    if (command.action === 'craft') {
      const site = this.constructionSystem.buildings.get(parameters.workstationId);
      const currentWorkerSlot = site.workers?.indexOf(villager.id) ?? -1;
      const slot = currentWorkerSlot >= 0 ? currentWorkerSlot : site.workers?.findIndex(id => !id) ?? -1;
      if (slot < 0) {
        state.status = 'Waiting';
        state.reason = 'No workstation worker slot is available';
        state.dispatched = false;
        this._restoreJob(state, villager);
        return;
      }
      const recipeResult = this.productionSystem.setRecipe(site.id, command.recipeId);
      if (!recipeResult.success) {
        state.status = 'Failed';
        state.reason = recipeResult.reason;
        this._restoreJob(state, villager);
        return;
      }
      const assigned = this.constructionSystem.manageWorker(
        site.id, villager.id, villagers, this.jobSystem, slot,
      );
      if (!assigned.success) {
        state.status = 'Waiting';
        state.reason = assigned.reason;
        state.dispatched = false;
        this._restoreJob(state, villager);
        return;
      }
      state.workplaceId = site.id;
      state.workplaceSlot = slot;
      state.initialOutput = site.produced?.[Object.keys(RECIPE_DEFS[command.recipeId].outputs)[0]] ?? 0;
      state.dispatched = true;
      state.status = 'Waiting';
      state.reason = 'Waiting for production to start';
      villager._prophecyOrder = {
        orderId: order.id, action: command.action, manualControl: true,
      };
      villager.taskState = 'perform';
      villager.task = `Preparing ${RECIPE_DEFS[command.recipeId].name}`;
      return;
    }

    if (command.action === 'repair') {
      state.dispatched = true;
      state.status = 'Waiting';
      state.reason = 'Waiting for repair material';
      villager._prophecyOrder = { orderId: order.id, action: command.action, manualControl: true };
      return;
    }

    if (command.action === 'transport') {
      const assigned = this.jobSystem.assign(villager, 'hauler');
      if (!assigned.success) {
        state.status = 'Failed';
        state.reason = assigned.reason;
        this._restoreJob(state, villager);
        return;
      }
      state.dispatched = true;
      state.status = 'Waiting';
      state.reason = 'Waiting to begin transport';
      villager._prophecyOrder = {
        orderId: order.id, action: command.action, manualControl: true, phase: 'source',
      };
      return;
    }

    if (['guard', 'patrol', 'explore', 'follow', 'return_home'].includes(command.action)) {
      state.dispatched = true;
      state.status = 'Queued';
      state.reason = '';
      villager._prophecyOrder = {
        orderId: order.id, action: command.action, manualControl: true, step: 0,
      };
      villager.taskState = 'idle';
      return;
    }

    if (command.action === 'work') {
      this._assignJob(command.jobId, state, villager, order, {
        mode: 'job',
        resourceId: command.resourceId,
        nodeType: command.nodeType,
        nodeId: parameters.targetNodeId ?? null,
        quantity: state.quantity ?? command.quantity ?? 1,
      });
      return;
    }
  }

  _assignJob(jobId, state, villager, order, orderData) {
    if (!jobId) {
      state.status = 'Failed';
      state.reason = 'This order has no worker job';
      this._restoreJob(state, villager);
      return;
    }
    const result = this.jobSystem.assign(villager, jobId);
    if (!result.success) {
      state.status = 'Failed';
      state.reason = result.reason;
      this._restoreJob(state, villager);
      return;
    }
    state.dispatched = true;
    state.status = 'Queued';
    state.reason = '';
    villager._prophecyOrder = {
      orderId: order.id,
      action: order.command.action,
      manualControl: false,
      remainingQty: orderData.quantity,
      deliveredQty: 0,
      ...orderData,
    };
    villager.taskState = 'idle';
    villager.task = null;
    villager.taskReason = null;
    villager.path = [];
    villager.targetPosition = null;
  }

  _tickRepair(order, state, villager, tick, clock) {
    const result = this.activitySystem.repairTool(villager, this.inventory);
    if (result.success) this._finish(order, state, villager, 'Completed', tick, clock);
    else {
      state.status = 'Waiting';
      state.reason = result.reason;
    }
  }

  _tickCraft(order, state, villager, tick, clock) {
    const site = this.constructionSystem.buildings.get(state.workplaceId);
    const recipe = RECIPE_DEFS[order.command.recipeId];
    const output = Object.keys(recipe.outputs)[0];
    if ((site?.produced?.[output] ?? 0) > state.initialOutput) {
      villager._prophecyOrder.completed = true;
      this._finish(order, state, villager, 'Completed', tick, clock);
      return;
    }
    state.progress = Math.min(99, Math.floor((site?.productionProgress ?? 0) / recipe.duration * 100));
    state.status = site?.productionStatus === 'Working' ? 'Working' : 'Waiting';
    state.reason = site?.productionReason || site?.productionStatus || 'Waiting for production';
  }

  _tickTransport(order, state, villager, tick, clock) {
    const task = villager._prophecyOrder;
    const quantity = state.quantity ?? order.command.quantity;
    const source = this.storageSystem.getBuilding(order.parameters.sourceId);
    const destination = this.storageSystem.getBuilding(order.parameters.destinationId);
    if (!source || !destination) {
      state.status = 'Waiting';
      state.reason = 'Transport source or destination is unavailable';
      return;
    }
    const target = task.phase === 'source' ? source : destination;
    const targetTile = this._adjacentTarget(target.x, target.y, villager);
    if (!targetTile) {
      state.status = 'Waiting';
      state.reason = `No reachable tile beside ${target.name}`;
      return;
    }
    if (!this._moveTo(villager, targetTile.x, targetTile.y)) {
      state.status = villager.taskReason ? 'Waiting' : 'Travelling';
      state.reason = `Travelling to ${target.name}`;
      return;
    }
    if (task.phase === 'source') {
      const moved = this.inventory.move(
        source.id, villager.id, order.command.itemId, quantity, 'stored', 'carried',
      );
      if (!moved) {
        state.status = 'Waiting';
        state.reason = `Waiting for ${order.command.itemId}`;
        return;
      }
      task.phase = 'destination';
      state.progress = 50;
      villager._carryItem = order.command.itemId;
      villager._carryQty = quantity;
      const destinationTile = this._adjacentTarget(destination.x, destination.y, villager);
      if (destinationTile) this._moveTo(villager, destinationTile.x, destinationTile.y);
      state.status = 'Travelling';
      state.reason = `Transporting ${quantity} ${order.command.itemId}`;
      return;
    }
    const category = RESOURCE_CATEGORIES[order.command.itemId] ?? 'misc';
    const accepted = destination.acceptedCategories.includes(category) ||
      destination.acceptedCategories.includes('all');
    if (!accepted || this.storageSystem.getAvailableSpace(destination.id) < quantity) {
      state.status = 'Waiting';
      state.reason = 'Destination storage cannot accept this delivery';
      return;
    }
    const moved = this.inventory.move(
      villager.id, destination.id, order.command.itemId, quantity, 'carried', 'stored',
    );
    if (moved) {
      state.progress = 100;
      villager._carryItem = null;
      villager._carryQty = 0;
      this._finish(order, state, villager, 'Completed', tick, clock);
    } else {
      state.status = 'Waiting';
      state.reason = 'Could not deliver the carried load';
    }
  }

  _tickMovement(order, state, villager, tick, clock) {
    const command = order.command;
    let destination;
    if (command.action === 'follow') {
      const target = this._villagers.find(person => person.id === order.parameters.followTargetId);
      if (!target) {
        state.status = 'Failed';
        state.reason = 'Follow target no longer exists';
        this._finish(order, state, villager, 'Failed', tick, clock);
        return;
      }
      destination = this._adjacentTarget(target.position.x, target.position.y, villager);
      if (!destination) {
        state.status = 'Waiting';
        state.reason = `Can't reach ${target.name.first}`;
        return;
      }
      state.reason = `Following ${target.name.first}`;
    } else if (command.action === 'return_home') {
      const home = this.constructionSystem.buildings.get(villager.home);
      if (!home) {
        state.status = 'Failed';
        state.reason = 'No home is assigned';
        this._finish(order, state, villager, 'Failed', tick, clock);
        return;
      }
      destination = { x: home.x, y: home.y };
      state.reason = `Returning to ${home.name}`;
    } else if (command.action === 'patrol') {
      const points = [order.parameters.patrolStart, order.parameters.patrolEnd];
      destination = points[villager._prophecyOrder.step % points.length];
    } else {
      destination = order.parameters.location;
      state.reason = command.action === 'guard' ? 'Guarding assigned location' : 'Exploring assigned location';
    }
    if (!destination) return;
    const arrived = this._moveTo(villager, destination.x, destination.y);
    if (!arrived) {
      state.status = villager.taskReason ? 'Waiting' : 'Travelling';
      if (villager.taskReason) state.reason = villager.taskReason;
      else if (command.action === 'patrol') state.reason = 'Travelling between patrol points';
      return;
    }
    villager.task = state.reason;
    villager.taskState = 'idle';
    if (command.action === 'explore' || command.action === 'return_home') {
      state.progress = 100;
      this._finish(order, state, villager, 'Completed', tick, clock);
    } else {
      state.status = 'Working';
      state.progress = 100;
      if (command.action === 'patrol') villager._prophecyOrder.step++;
    }
  }

  _moveTo(villager, x, y) {
    if (villager.position.x === x && villager.position.y === y && villager.path.length === 0) return true;
    if (villager.targetPosition?.x === x && villager.targetPosition?.y === y && villager.path.length) return false;
    const path = this.pathfinder.findPath(this.worldMap, villager.position.x, villager.position.y, x, y);
    if (!path) {
      villager.taskReason = `Can't reach location (${x},${y})`;
      return false;
    }
    villager.taskReason = null;
    if (path.length === 0) return true;
    villager.path = path;
    villager.pathProgress = 0;
    villager.targetPosition = { x, y };
    villager.taskState = 'travel';
    villager.task = `Travelling to (${x},${y})`;
    return false;
  }

  _canReachAdjacent(x, y, villager) {
    const spots = [
      [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      [x - 1, y - 1], [x + 1, y + 1], [x - 1, y + 1], [x + 1, y - 1],
    ];
    return spots.some(([tx, ty]) =>
      this.worldMap.isWalkable(tx, ty) &&
      this.pathfinder.findPath(this.worldMap, villager.position.x, villager.position.y, tx, ty) !== null
    );
  }

  _adjacentTarget(x, y, villager) {
    const spots = [
      [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      [x - 1, y - 1], [x + 1, y + 1], [x - 1, y + 1], [x + 1, y - 1],
    ];
    return spots
      .filter(([tx, ty]) => this.worldMap.isWalkable(tx, ty) &&
        this.pathfinder.findPath(this.worldMap, villager.position.x, villager.position.y, tx, ty) !== null)
      .sort((a, b) => Math.abs(a[0] - villager.position.x) + Math.abs(a[1] - villager.position.y) -
        Math.abs(b[0] - villager.position.x) - Math.abs(b[1] - villager.position.y))
      .map(([tx, ty]) => ({ x: tx, y: ty }))[0] ?? null;
  }

  _updateWorkStatus(state, villager, clock) {
    const order = this.orders.find(item => item.recipients.includes(state));
    const activeOrder = villager._prophecyOrder;
    if (activeOrder?.mode === 'job' && activeOrder.quantity > 0) {
      const progress = (activeOrder.quantity -
        (activeOrder.remainingQty ?? activeOrder.quantity)) / activeOrder.quantity * 100;
      state.progress = Math.max(0, Math.min(100, Math.floor(progress)));
    }
    if (activeOrder?.action === 'build' && activeOrder.projectId) {
      const project = this.constructionSystem.projects.get(activeOrder.projectId);
      if (project) state.progress = Math.floor(project.progress / project.constructionTicks * 100);
    }
    if (this.jobSystem.isPaused(villager.id)) {
      state.status = 'Paused';
      state.reason = 'Villager job is paused';
    } else if (villager.taskState === 'travel') {
      state.status = 'Travelling';
      state.reason = villager.task ?? 'Travelling to task';
    } else if (villager.taskState === 'blocked') {
      state.status = 'Waiting';
      state.reason = villager.taskReason ?? 'Waiting for a task to become available';
    } else if (villager.taskState === 'perform' || villager.taskState === 'deliver') {
      state.status = 'Working';
      state.reason = villager.task ?? '';
    } else if (order && clock && !this._isOnShift(villager, clock)) {
      state.status = 'Waiting';
      state.reason = 'Waiting for work shift';
    } else {
      state.status = 'Queued';
      state.reason = villager.taskReason ?? 'Order queued';
    }
  }

  _isOnShift(villager, clock) {
    return !this.productionSystem.scheduleSystem ||
      this.productionSystem.scheduleSystem.isOnShift(villager.job, clock);
  }

  _finish(order, state, villager, status, tick, clock) {
    if (state.workplaceId) {
      const site = this.constructionSystem.buildings.get(state.workplaceId);
      const slot = site?.workers?.indexOf(villager.id) ?? -1;
      if (slot >= 0) this.constructionSystem.manageWorker(
        site.id, '', this._villagers, this.jobSystem, slot,
      );
    }
    if (villager._prophecyOrder?.orderId === order.id) {
      villager._prophecyOrder = null;
      villager.path = [];
      villager.pathProgress = 0;
      villager.targetPosition = null;
    }
    const carrying = (villager._carryQty ?? 0) > 0 || (villager._haulQty ?? 0) > 0;
    if (status !== 'Completed' && carrying && this.taskEngine) {
      this.taskEngine._startDeliver(villager);
      this.pendingRestores.set(villager.id, state);
    } else {
      this._restoreJob(state, villager);
    }
    state.status = status;
    if (status === 'Completed') state.reason = 'Order completed';
    else if (!state.reason) state.reason = status;
    state.completedAt = clock?.getTimeString?.() ?? `Tick ${tick}`;
    state.dispatched = false;
    if (status === 'Cancelled' && order.sharedProjectId &&
        order.recipients.every(entry => entry === state || TERMINAL_STATUSES.has(entry.status))) {
      this.constructionSystem.cancel(order.sharedProjectId);
    }
  }

  _restoreJob(state, villager, restore = true) {
    if (!restore) return;
    if (state.originalWorkplaceId && state.originalWorkplaceSlot >= 0) {
      const building = this.constructionSystem.buildings.get(state.originalWorkplaceId);
      const oldSlot = building?.workers?.[state.originalWorkplaceSlot];
      const availableSlot = oldSlot ? building.workers.findIndex(id => !id) : state.originalWorkplaceSlot;
      if (availableSlot >= 0) {
        this.constructionSystem.manageWorker(
          state.originalWorkplaceId, villager.id, this._villagers, this.jobSystem, availableSlot,
        );
      } else if (state.originalJob) {
        this.jobSystem.assign(villager, state.originalJob);
      } else {
        this.jobSystem.unassign(villager);
      }
    } else if (state.originalJob) {
      this.jobSystem.assign(villager, state.originalJob);
    } else {
      this.jobSystem.unassign(villager);
    }
    if (state.originalPaused) this.jobSystem.pause(villager.id);
    state.originalJobCaptured = false;
    state.originalJob = null;
    state.originalPaused = false;
    state.originalWorkplaceId = null;
    state.originalWorkplaceSlot = -1;
  }

  _workerAssignment(villagerId) {
    for (const building of this.constructionSystem.getBuildings()) {
      const slot = building.workers?.indexOf(villagerId) ?? -1;
      if (slot >= 0) return { building, slot };
    }
    return null;
  }

  _cancelOtherOrders(villagerId, exceptOrderId) {
    for (const order of this.orders) {
      if (order.id === exceptOrderId) continue;
      const state = order.recipients.find(entry => entry.villagerId === villagerId);
      if (state && !TERMINAL_STATUSES.has(state.status)) {
        this.performOrderAction(order.id, villagerId, 'cancel');
      }
    }
  }

  _getOrderStatus(order) {
    const statuses = order.recipients.map(entry => entry.status);
    if (statuses.every(status => TERMINAL_STATUSES.has(status))) {
      if (statuses.every(status => status === 'Completed')) return 'Completed';
      if (statuses.every(status => status === 'Cancelled')) return 'Cancelled';
      if (statuses.every(status => status === 'Failed')) return 'Failed';
      return 'Completed';
    }
    if (statuses.some(status => status === 'Working' || status === 'Travelling')) return 'Working';
    if (statuses.some(status => status === 'Paused')) return 'Paused';
    if (statuses.some(status => status === 'Waiting')) return 'Waiting';
    return 'Queued';
  }
}
