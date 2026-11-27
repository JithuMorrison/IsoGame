/** @module data/resources */
export const RESOURCE_DEFS = {
  log:   { id: 'log',   name: 'Log',   category: 'wood',  weight: 5,   stackSize: 20 },
  stone: { id: 'stone', name: 'Stone', category: 'stone', weight: 8,   stackSize: 20 },
  berry: { id: 'berry', name: 'Berry', category: 'food',  weight: 0.2, stackSize: 50, perishable: true },
  fish:  { id: 'fish',  name: 'Fish',  category: 'food',  weight: 1,   stackSize: 20, perishable: true },
  wheat: { id: 'wheat', name: 'Wheat', category: 'crop',  weight: 0.5, stackSize: 50 },
};
