/**
 * ProductionSystem — validates recipes, manages workplace buffers and runs chains.
 * @module core/ProductionSystem
 */
import { BUILDING_DEFS } from '../data/buildings.js';
import { getRecipeForProduct, RECIPES_BY_WORKPLACE, RECIPE_DEFS } from '../data/recipes.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { resolveTool } from '../data/tools.js';

const DEFAULT_BUFFER = 50;

export class ProductionSystem {
  constructor({ inventory, storageSystem, constructionSystem, weatherSystem, scheduleSystem, jobSystem, notifications }) {
    this.inventory = inventory;
    this.storageSystem = storageSystem;
    this.constructionSystem = constructionSystem;
    this.weatherSystem = weatherSystem;
    this.scheduleSystem = scheduleSystem;
    this.jobSystem = jobSystem;
    this.notifications = notifications;
  }

  validateRecipe(recipeId, { actor = null, building = null, checkInputs = true } = {}) {
    const recipe = RECIPE_DEFS[recipeId];
    if (!recipe) return { valid: false, reason: `Unknown recipe: ${recipeId}` };
    if (!building) return { valid: false, reason: `Requires ${BUILDING_DEFS[recipe.workstationId]?.name ?? recipe.workstationId}` };
    if (building.buildingId !== recipe.workstationId) {
      return { valid: false, reason: `Requires ${BUILDING_DEFS[recipe.workstationId]?.name ?? recipe.workstationId}` };
    }
    if (recipe.jobId && !actor) return { valid: false, reason: 'No worker assigned' };
    if (actor?.needs?.health < 10) return { valid: false, reason: 'Worker is too injured to craft' };
    if (actor?.needs?.energy < 5) return { valid: false, reason: 'Worker is too exhausted to craft' };
    if (actor?.needs?.hunger < 15) return { valid: false, reason: 'Worker is too hungry to craft' };
    if (actor && recipe.jobId && actor.job !== recipe.jobId) {
      return { valid: false, reason: `Requires ${recipe.jobId} profession` };
    }
    if (actor && recipe.skillId) {
      const skill = actor.skills?.[recipe.skillId]?.level ?? 0;
      if (skill < recipe.minSkill) {
        return { valid: false, reason: `${recipe.skillId} ${skill}/${recipe.minSkill}` };
      }
    }
    if (recipe.requiredTool) {
      const equipped = actor?.equipment?.mainHand;
      if (!equipped || equipped.toolType !== recipe.requiredTool) {
        return { valid: false, reason: `Requires ${recipe.requiredTool}` };
      }
      if (equipped.durability <= 0) return { valid: false, reason: `${recipe.requiredTool} is broken` };
    }
    if (checkInputs) {
      for (const [itemId, quantity] of Object.entries(recipe.inputs)) {
        const available = this.inventory.getAt(building.id, itemId, 'stored');
        if (available < quantity) return { valid: false, reason: `Missing ${itemId} (${available}/${quantity})` };
      }
    }
    return { valid: true, reason: '', recipe };
  }

  setRecipe(buildingId, recipeId) {
    const building = this.constructionSystem.buildings.get(buildingId);
    if (!building) return { success: false, reason: 'Workplace not found' };
    const choices = RECIPES_BY_WORKPLACE[building.buildingId] ?? [];
    if (!choices.includes(recipeId)) return { success: false, reason: 'Recipe is not available at this workplace' };
    building.recipeId = recipeId;
    building.productionProgress = 0;
    building.productionStatus = 'Waiting';
    building.productionReason = '';
    return { success: true };
  }

  setBufferTarget(buildingId, direction, itemId, target) {
    const building = this.constructionSystem.buildings.get(buildingId);
    if (!building || !['inputs', 'outputs'].includes(direction)) return false;
    const recipe = RECIPE_DEFS[building.recipeId];
    const allowed = direction === 'inputs' ? recipe?.inputs : recipe?.outputs;
    if (!allowed || !Object.hasOwn(allowed, itemId)) return false;
    const targetMap = direction === 'inputs' ? (building.inputTargets ??= {}) : (building.outputTargets ??= {});
    targetMap[itemId] = Math.max(0, Math.min(500, Math.floor(Number(target) || 0)));
    return true;
  }

  tick(tickCount, villagers, clock) {
    for (const building of this.constructionSystem.getBuildings()) {
      const choices = RECIPES_BY_WORKPLACE[building.buildingId] ?? [];
      if (!choices.length) continue;
      if (!choices.includes(building.recipeId)) building.recipeId = choices[0];
      this._syncBuffers(building);

      if (building.state !== 'active') {
        this._setStatus(building, building.state === 'paused' ? 'Paused' : 'Disabled', `Workplace ${building.state}`);
        continue;
      }

      const recipe = RECIPE_DEFS[building.recipeId];
      this._deliverOutputs(building, recipe);
      const worker = this._getWorker(building, villagers, recipe);
      if (recipe.jobId && !worker) {
        this._setStatus(building, 'Waiting', 'No active, eligible worker assigned');
        continue;
      }
      if (worker && this.jobSystem?.isPaused(worker.id)) {
        this._setStatus(building, 'Waiting', 'Worker job is paused');
        continue;
      }
      if (worker && this.scheduleSystem && !this.scheduleSystem.isOnShift(worker.job, clock)) {
        this._setStatus(building, 'Waiting', 'Worker is off shift');
        continue;
      }
      const primaryOutput = Object.keys(recipe.outputs)[0];
      if (building.target > 0 && (building.produced?.[primaryOutput] ?? 0) >= building.target) {
        this._setStatus(building, 'Paused', `Production target reached: ${building.target} ${primaryOutput}`);
        continue;
      }

      this._refillInputs(building, recipe);
      const validation = this.validateRecipe(recipe.id, { actor: worker, building });
      if (!validation.valid) {
        this._setStatus(building, 'Blocked', validation.reason);
        continue;
      }
      if (recipe.weatherSensitive && this.weatherSystem?.isRaining()) {
        this._setStatus(building, 'Blocked', 'Rain delays sun-drying');
        continue;
      }
      const outputSpace = this._getOutputSpace(building, recipe);
      if (!outputSpace) {
        this._setStatus(building, 'Blocked', 'Output buffer full; storage is unavailable');
        continue;
      }

      const weatherRate = recipe.weatherSensitive
        ? this.weatherSystem?.weather === 'sunny' ? 1.5 : 1
        : 1;
      const workerRate = worker?._divineWorkMultiplier ?? 1;
      building.productionProgress = (building.productionProgress ?? 0) + weatherRate * workerRate;
      this._setStatus(building, 'Working', `${recipe.name} (${Math.floor(building.productionProgress)}/${recipe.duration})`);
      if (building.productionProgress < recipe.duration) continue;
      this._completeRecipe(building, recipe, worker, tickCount);
    }
  }

  isAssignedWorker(villagerId) {
    return this.constructionSystem.getBuildings().some(building =>
      (building.workers ?? []).includes(villagerId) &&
      (RECIPES_BY_WORKPLACE[building.buildingId]?.length ?? 0) > 0
    );
  }

  getOverview() {
    const buildings = this.constructionSystem.getBuildings();
    return buildings
      .filter(building => RECIPE_DEFS[building.recipeId])
      .map(building => {
        const recipe = RECIPE_DEFS[building.recipeId];
        const inputs = Object.entries(recipe.inputs).map(([itemId, required]) => {
          const supplierRecipe = getRecipeForProduct(itemId);
          const supplier = supplierRecipe && buildings.find(candidate =>
            candidate.buildingId === supplierRecipe.workstationId
          );
          return {
            itemId,
            required,
            buffered: building.inputs?.[itemId] ?? 0,
            supplierName: supplier?.name ?? null,
            supplierRecipeName: supplierRecipe?.name ?? null,
          };
        });
        return {
          buildingId: building.id,
          buildingName: building.name,
          recipeName: recipe.name,
          inputs,
          outputs: Object.entries(recipe.outputs).map(([itemId]) => ({
            itemId,
            buffered: building.outputs?.[itemId] ?? 0,
          })),
          status: building.productionStatus ?? 'Waiting',
          reason: building.productionReason || 'Production has not started',
        };
      });
  }

  _getWorker(building, villagers, recipe) {
    if (!recipe.jobId) return null;
    return (building.workers ?? [])
      .filter(Boolean)
      .map(id => villagers.find(villager => villager.id === id))
      .find(villager => villager && this.validateRecipe(recipe.id, {
        actor: villager, building, checkInputs: false,
      }).valid) ?? null;
  }

  _refillInputs(building, recipe) {
    building.inputTargets ??= {};
    for (const [itemId, required] of Object.entries(recipe.inputs)) {
      const target = building.inputTargets[itemId] ?? required * 10;
      const current = this.inventory.getAt(building.id, itemId, 'stored');
      let needed = Math.max(0, Math.min(target, building.bufferCapacity ?? DEFAULT_BUFFER) - current);
      for (const source of this.inventory.findStored(itemId)) {
        if (!needed) break;
        if (source.locationId === building.id) continue;
        const amount = Math.min(needed, source.qty);
        if (this.inventory.move(source.locationId, building.id, itemId, amount, 'stored', 'stored')) {
          needed -= amount;
        }
      }
    }
  }

  _deliverOutputs(building, recipe) {
    const localItems = this.inventory.getAllAt(building.id);
    for (const baseId of Object.keys(recipe.outputs)) {
      for (const [itemId, state] of Object.entries(localItems)) {
        if (itemId !== baseId && !itemId.startsWith(`${baseId}_q`)) continue;
        const stored = state.stored ?? 0;
        if (!stored) continue;
        const result = this.storageSystem.storeItems(itemId, stored, this._categoryFor(itemId));
        if (result.stored > 0) this.inventory.remove(building.id, itemId, result.stored, 'stored');
      }
    }
  }

  _getOutputSpace(building, recipe) {
    building.outputTargets ??= {};
    const localItems = this.inventory.getAllAt(building.id);
    return Object.entries(recipe.outputs).every(([itemId, quantity]) => {
      const target = building.outputTargets[itemId] ?? DEFAULT_BUFFER;
      const current = Object.entries(localItems)
        .filter(([localId]) => localId === itemId || localId.startsWith(`${itemId}_q`))
        .reduce((sum, [, states]) => sum + (states.stored ?? 0), 0);
      return target >= current + quantity;
    });
  }

  _completeRecipe(building, recipe, worker, tickCount) {
    for (const [itemId, quantity] of Object.entries(recipe.inputs)) {
      const consumed = this.inventory.remove(building.id, itemId, quantity, 'stored');
      if (consumed !== quantity) {
        this._setStatus(building, 'Blocked', `Missing ${itemId} (${consumed}/${quantity})`);
        building.productionProgress = 0;
        return;
      }
    }
    const quality = recipe.qualityProduct ? this._qualityTier(worker, building, tickCount, recipe) : null;
    building.lastQuality = quality;
    for (const [itemId, quantity] of Object.entries(recipe.outputs)) {
      const outputId = quality ? `${itemId}_q${quality}` : itemId;
      this.inventory.add(building.id, outputId, quantity, 'stored');
    }
    building.produced ??= {};
    for (const [itemId, quantity] of Object.entries(recipe.outputs)) {
      building.produced[itemId] = (building.produced[itemId] ?? 0) + quantity;
    }
    if (worker && recipe.skillId) this._awardProductionXP(worker, recipe.skillId, Math.max(1, Object.values(recipe.outputs).reduce((a, b) => a + b, 0)));
    building.productionProgress = 0;
    this._syncBuffers(building);
    this._setStatus(building, 'Working', quality ? `${recipe.name} complete · quality ${quality}/3` : `${recipe.name} complete`);
    this.notifications?.push(`${building.name}: ${recipe.name} complete`, 'info', {
      dedupKey: `production_${building.id}_${building.recipeId}_${tickCount}`,
    });
  }

  _qualityTier(worker, building, tickCount, recipe) {
    const skill = worker?.skills?.[recipe.skillId]?.level ?? 0;
    const intelligence = worker?.attributes?.intelligence ?? 10;
    const luck = worker?.attributes?.luck ?? 7;
    const workstation = building.quality ?? 1;
    const equipped = worker?.equipment?.mainHand;
    const toolQuality = equipped?.durability > 0
      ? equipped.quality ?? resolveTool(equipped.itemId)?.quality ?? 1
      : 1;
    const deterministicVariation = ((tickCount + luck) % 7) / 100;
    const score = skill / 100 * 0.65 + intelligence / 20 * 0.2 + luck / 20 * 0.1 +
      Math.min(1.05, workstation) * 0.05 +
      Math.max(0, (recipe.materialTier ?? 1) - 1) * 0.15 +
      Math.max(0, toolQuality - 1) * 0.3 + deterministicVariation;
    return Math.max(1, Math.min(3, Math.floor(score * 3) + 1));
  }

  _awardProductionXP(worker, skillId, qty) {
    const skill = worker.skills?.[skillId];
    if (!skill || skill.level >= (worker.potential?.[skillId] ?? 100)) return;
    skill.xp += 2 * qty;
    const needed = skill.level * 10 + 100;
    if (skill.xp >= needed) {
      skill.xp -= needed;
      skill.level = Math.min(worker.potential?.[skillId] ?? 100, skill.level + 1);
    }
  }

  _categoryFor(itemId) {
    const baseId = itemId.replace(/_q[1-3]$/, '');
    return RESOURCE_DEFS[baseId]?.category ?? 'misc';
  }

  _syncBuffers(building) {
    const inventory = this.inventory.getAllAt(building.id);
    const recipe = RECIPE_DEFS[building.recipeId];
    building.inputs = Object.fromEntries(Object.keys(recipe?.inputs ?? {}).map(itemId => [
      itemId, inventory[itemId]?.stored ?? 0,
    ]));
    building.outputs = Object.fromEntries(Object.keys(recipe?.outputs ?? {}).map(itemId => [
      itemId,
      Object.entries(inventory)
        .filter(([localId]) => localId === itemId || localId.startsWith(`${itemId}_q`))
        .reduce((sum, [, states]) => sum + (states.stored ?? 0), 0),
    ]));
  }

  _setStatus(building, status, reason) {
    building.productionStatus = status;
    building.productionReason = reason;
  }
}

export { resolveTool };
