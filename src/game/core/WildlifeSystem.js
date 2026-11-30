/**
 * WildlifeSystem — simple roaming deer/rabbit/boar population.
 * @module core/WildlifeSystem
 */
export class WildlifeSystem {
  constructor(worldMap, rng = null) {
    this.worldMap = worldMap;
    this.rng = rng;
    this.animals = new Map();
  }

  spawn(type, x, y) {
    const id = `animal_${type}_${this.animals.size + 1}`;
    const animal = { id, type, x, y, health: 100, hunger: 100, fleeing: false, alive: true };
    this.animals.set(id, animal);
    this.worldMap.addObject({ type: `wild_${type}`, x, y, data: { blocksWalk: false, animalId: id } });
    return animal;
  }

  getAnimals() {
    return Array.from(this.animals.values());
  }

  capture(animal) {
    if (!animal?.alive) return false;
    animal.alive = false;
    animal.captured = true;
    this._removeWorldObject(animal);
    return true;
  }

  kill(animal) {
    if (!animal?.alive) return false;
    animal.health = 0;
    animal.alive = false;
    animal.fleeing = false;
    this._removeWorldObject(animal);
    return true;
  }

  tick() {
    for (const animal of this.animals.values()) {
      if (!animal.alive) continue;
      const roll = this.rng ? this.rng.next() : Math.random();
      if (roll > 0.97) {
        const dx = roll > 0.98 ? 1 : -1;
        const nx = animal.x + dx;
        if (this.worldMap.isWalkable(nx, animal.y)) {
          for (const obj of [...this.worldMap.getObjects(animal.x, animal.y)]) {
            if (obj.data?.animalId === animal.id) this.worldMap.removeObject(obj.id);
          }
          animal.x = nx;
          this.worldMap.addObject({
            type: `wild_${animal.type}`,
            x: animal.x,
            y: animal.y,
            data: { blocksWalk: false, animalId: animal.id },
          });
        }
      }
      animal.fleeing = false;
    }
  }

  nearest(type, char) {
    let nearest = null;
    let best = Infinity;
    for (const animal of this.animals.values()) {
      if (!animal.alive || (type && animal.type !== type)) continue;
      const distance = Math.abs(animal.x - char.position.x) + Math.abs(animal.y - char.position.y);
      if (distance < best) { best = distance; nearest = animal; }
    }
    return nearest;
  }

  hunt(animal) {
    if (!animal?.alive) return null;
    this.kill(animal);
    animal.fleeing = true;
    const hides = animal.type === 'boar' ? 2 : 1;
    return { meat: 3, hide: hides };
  }

  _removeWorldObject(animal) {
    for (const obj of [...this.worldMap.getObjects(animal.x, animal.y)]) {
      if (obj.data?.animalId === animal.id) this.worldMap.removeObject(obj.id);
    }
  }

  serialize() {
    return { animals: Array.from(this.animals.values()) };
  }

  deserialize(data) {
    this.animals = new Map((data?.animals ?? []).map(animal => [animal.id, animal]));
  }
}
