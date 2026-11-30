/** @module data/tools */
export const TOOL_TYPES = {
  wooden_axe: { toolType: 'axe', tier: 1, quality: 1 },
  iron_axe: { toolType: 'axe', tier: 2, quality: 1.15 },
  wooden_pickaxe: { toolType: 'pickaxe', tier: 1, quality: 1 },
  iron_pickaxe: { toolType: 'pickaxe', tier: 2, quality: 1.15 },
  fishing_rod: { toolType: 'fishing_rod', tier: 1, quality: 1 },
  bow: { toolType: 'bow', tier: 1, quality: 1 },
  iron_sword: { toolType: 'sword', tier: 2, quality: 1.2 },
};

export function resolveTool(itemId) {
  const match = itemId?.match(/^(wooden_axe|iron_axe|wooden_pickaxe|iron_pickaxe|fishing_rod|bow|iron_sword)_q([1-3])$/);
  if (!match) return null;
  const base = TOOL_TYPES[match[1]];
  const qualityLevel = Number(match[2]);
  return {
    itemId,
    toolType: base.toolType,
    tier: base.tier,
    qualityLevel,
    quality: base.quality * (0.8 + qualityLevel * 0.1),
    maxDurability: 80 + base.tier * 40 + qualityLevel * 10,
  };
}

export function getToolName(itemId) {
  const resolved = resolveTool(itemId);
  if (!resolved) return itemId;
  const quality = `Q${resolved.qualityLevel}`;
  const itemName = itemId.replace(/_q[1-3]$/, '').replaceAll('_', ' ');
  return `${itemName} ${quality}`;
}
