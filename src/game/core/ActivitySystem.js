/**
 * ActivitySystem — computes activity durations, XP, outputs.
 * Shared code path used by villager AI and Character Mode.
 *
 * Key API:
 *   calcDuration(activityId, character) → ticks
 *   calcOutput(activityId, character, node) → qty
 *   awardXP(character, activityId, qty)
 *   canPerform(activityId, character, node?, storageSystem?) → { can:bool, reason:string }
 *
 * @module core/ActivitySystem
 */
import { ACTIVITY_DEFS } from '../data/activities.js';
import { resolveTool } from '../data/tools.js';

export class ActivitySystem {
  constructor() {}

  /**
   * @param {string} activityId
   * @param {object} character
   * @returns {number} ticks to complete one action
   */
  calcDuration(activityId, character) {
    const def = ACTIVITY_DEFS[activityId];
    if (!def) return 60;
    const skill = character.skills?.[def.skillId]?.level ?? 0;
    const attr  = character.attributes?.[def.primaryAttr] ?? 10;
    const attrBonus = 1 + (attr - 10) * 0.005;      // ±5% per attr point from 10
    const skillFactor = 1 / (0.5 + skill / 100);    // skill 0=÷0.5=×2, skill 100=÷1.5=×0.67
    const effFactor = 1 / Math.max(0.1, character.efficiency ?? 1.0);
    const tool = character.equipment?.mainHand;
    const toolMultiplier = tool?.toolType === def.requiredTool && tool.durability > 0
      ? 1 / Math.max(0.5, tool.quality ?? resolveTool(tool.itemId)?.quality ?? 1)
      : 1;
    return Math.max(5, Math.round(def.baseTicks * skillFactor * effFactor * toolMultiplier / attrBonus));
  }

  /**
   * @param {string} activityId
   * @param {object} character
   * @param {object|null} node  resource node
   * @returns {number} items produced per action
   */
  calcOutput(activityId, character, node = null) {
    const def = ACTIVITY_DEFS[activityId];
    if (!def) return 0;
    const quality = node?.quality ?? 1.0;
    const skill   = character.skills?.[def.skillId]?.level ?? 0;
    const luckBonus = 1 + (character.attributes?.luck ?? 7) / 100;
    const tool = character.equipment?.mainHand;
    const toolBonus = tool?.toolType === def.requiredTool && tool.durability > 0
      ? Math.max(1, tool.quality ?? resolveTool(tool.itemId)?.quality ?? 1)
      : 1;
    return Math.max(1, Math.round(def.outputPerAction * quality * luckBonus * (1 + skill / 200) * toolBonus));
  }

  /**
   * Award XP for completing an action. Respects potential cap.
   * @param {object} character
   * @param {string} activityId
   * @param {number} qty  items produced (more items = more XP)
   */
  awardXP(character, activityId, qty = 1) {
    const def = ACTIVITY_DEFS[activityId];
    if (!def?.skillId) return;
    const skillEntry = character.skills?.[def.skillId];
    if (!skillEntry) return;
    const potential = character.potential?.[def.skillId] ?? 100;
    if (skillEntry.level >= potential) return;  // already at potential cap

    skillEntry.xp += def.xpPerAction * qty * (character.learningRate ?? 1);
    // 100 XP per level, diminishing: next level needs level*10+100 XP
    const xpNeeded = skillEntry.level * 10 + 100;
    if (skillEntry.xp >= xpNeeded) {
      skillEntry.xp -= xpNeeded;
      skillEntry.level = Math.min(potential, skillEntry.level + 1);
    }
  }

  /**
   * Check if a character can perform an activity.
   * @param {string} activityId
   * @param {object} character
   * @param {object|null} node
   * @param {object|null} storageSystem
   * @returns {{ can: boolean, reason: string }}
   */
  canPerform(activityId, character, node = null, storageSystem = null) {
    const def = ACTIVITY_DEFS[activityId];
    if (!def) return { can: false, reason: `Unknown activity: ${activityId}` };
    if (node && node.depleted) return { can: false, reason: 'Resource depleted' };
    if (node && node.quantity <= 0) return { can: false, reason: 'Resource empty' };
    if (character.needs?.health < 10) return { can: false, reason: 'Too injured to work' };
    if (character.needs?.energy < 5)  return { can: false, reason: 'Too exhausted to work' };
    if (def.requiredTool) {
      const tool = character.equipment?.mainHand;
      if (!tool || tool.toolType !== def.requiredTool) {
        return { can: false, reason: `Requires an equipped ${def.requiredTool}` };
      }
      if (tool.durability <= 0) return { can: false, reason: `${def.requiredTool} is broken` };
    }
    return { can: true, reason: '' };
  }

  wearTool(character, activityId) {
    const requiredTool = ACTIVITY_DEFS[activityId]?.requiredTool;
    const tool = character.equipment?.mainHand;
    if (!requiredTool || !tool || tool.toolType !== requiredTool) return false;
    tool.durability = Math.max(0, tool.durability - 1);
    return tool.durability === 0;
  }

  repairTool(character, inventory) {
    const tool = character?.equipment?.mainHand;
    if (!tool) return { success: false, reason: 'No tool equipped' };
    if (!inventory) return { success: false, reason: 'Inventory unavailable' };
    if (tool.durability >= tool.maxDurability) {
      return { success: false, reason: 'Tool is already fully repaired' };
    }

    const itemBase = tool.itemId.replace(/_q[1-3]$/, '');
    const materialId = itemBase.startsWith('iron_') ? 'iron_ingot' : 'plank';
    const source = inventory.findStored(materialId)[0];
    if (!source || inventory.remove(source.locationId, materialId, 1, 'stored') !== 1) {
      return { success: false, reason: `Missing ${materialId}` };
    }

    tool.durability = tool.maxDurability;
    return { success: true, materialId };
  }
}
