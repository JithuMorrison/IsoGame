/** @module data/tiles */
export const TILE_DEFS = {
  grass:       { id: 'grass',       walkable: true,  buildable: true,  color: '#5a9e3a' },
  grass_light: { id: 'grass_light', walkable: true,  buildable: true,  color: '#6db84a' },
  dirt:        { id: 'dirt',        walkable: true,  buildable: true,  color: '#a0784a' },
  sand:        { id: 'sand',        walkable: true,  buildable: false, color: '#d4b86a' },
  water:       { id: 'water',       walkable: false, buildable: false, color: '#3a9abf', animated: true },
  water_shore: { id: 'water_shore', walkable: false, buildable: false, color: '#5ab8d8' },
  cliff:       { id: 'cliff',       walkable: false, buildable: false, color: '#7a6a5a' },
  path_brick:  { id: 'path_brick',  walkable: true,  buildable: false, color: '#b87850', speedMult: 1.3 },
  bridge:      { id: 'bridge',      walkable: true,  buildable: false, color: '#9a7045', speedMult: 1.1 },
};
