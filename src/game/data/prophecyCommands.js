import { RECIPE_DEFS } from './recipes.js';

export const WORK_COMMANDS = [
  { text: 'Chop wood', action: 'work', jobId: 'woodcutter', quantity: 5 },
  { text: 'Gather berries', action: 'work', jobId: 'gatherer', nodeType: 'berry_bush', resourceId: 'berry', quantity: 5 },
  { text: 'Gather herbs', action: 'work', jobId: 'gatherer', nodeType: 'herb', resourceId: 'herb', quantity: 5 },
  { text: 'Gather clay', action: 'work', jobId: 'gatherer', nodeType: 'clay_deposit', resourceId: 'clay', quantity: 5 },
  { text: 'Gather water', action: 'work', jobId: 'gatherer', nodeType: 'water_source', resourceId: 'water', quantity: 5 },
  { text: 'Gather fibre', action: 'work', jobId: 'gatherer', nodeType: 'fibre', resourceId: 'fibre', quantity: 5 },
  { text: 'Mine stone', action: 'work', jobId: 'miner', nodeType: 'rock', resourceId: 'stone', quantity: 5 },
  { text: 'Mine iron ore', action: 'work', jobId: 'miner', nodeType: 'ore_vein', resourceId: 'iron_ore', quantity: 5 },
  { text: 'Fish', action: 'work', jobId: 'fisherman', nodeType: 'fishing_spot', resourceId: 'fish', quantity: 5 },
  { text: 'Hunt wildlife', action: 'work', jobId: 'hunter', quantity: 1 },
  { text: 'Farm wheat', action: 'work', jobId: 'farmer', quantity: 1 },
  { text: 'Repair tool', action: 'repair', quantity: 1 },
  { text: 'Guard this location', action: 'guard', locationField: 'location' },
  { text: 'Patrol this area', action: 'patrol', locationFields: ['patrolStart', 'patrolEnd'] },
  { text: 'Explore this location', action: 'explore', locationField: 'location' },
  { text: 'Follow a villager', action: 'follow', targetField: 'followTargetId' },
  { text: 'Return home', action: 'return_home' },
  { text: 'Stop', action: 'stop' },
];

const TRANSPORT_ITEMS = [
  { itemId: 'log', label: 'logs' },
  { itemId: 'plank', label: 'planks' },
  { itemId: 'stone', label: 'stone' },
  { itemId: 'wheat', label: 'wheat' },
  { itemId: 'fish', label: 'fish' },
  { itemId: 'iron_ore', label: 'iron ore' },
  { itemId: 'clay', label: 'clay' },
];

export function getProphecyCommandCatalog(constructionSystem) {
  const buildings = constructionSystem?.getOptions()
    .filter(option => ['building', 'road', 'bridge'].includes(option.kind)) ?? [];
  const buildCommands = buildings.map(building => ({
    text: `Build ${building.name}`,
    action: 'build',
    buildingId: building.buildId,
    jobId: building.kind === 'building' ? 'builder' : null,
    locationField: 'buildLocation',
  }));
  const craftCommands = Object.values(RECIPE_DEFS).filter(recipe => recipe.jobId).map(recipe => ({
    text: `Craft ${recipe.name}`,
    action: 'craft',
    recipeId: recipe.id,
    jobId: recipe.jobId,
    workstationId: recipe.workstationId,
    quantity: Object.values(recipe.outputs).reduce((sum, amount) => sum + amount, 0),
    workstationField: 'workstationId',
  }));
  const transportCommands = TRANSPORT_ITEMS.flatMap(item =>
    [1, 5, 10, 20].map(quantity => ({
      text: `Transport ${quantity} ${item.label}`,
      action: 'transport',
      itemId: item.itemId,
      quantity,
      sourceField: 'sourceId',
      destinationField: 'destinationId',
    }))
  );
  return [...buildCommands, ...WORK_COMMANDS, ...craftCommands, ...transportCommands];
}
