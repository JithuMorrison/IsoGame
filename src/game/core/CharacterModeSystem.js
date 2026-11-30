export class CharacterModeSystem {
  constructor({ worldMap, pathfinder }) {
    this.worldMap = worldMap;
    this.pathfinder = pathfinder;
    this.controlledVillagerId = null;
  }

  takeControl(villager) {
    if (!villager) return { success: false, reason: 'Choose a villager to control' };
    if (this.controlledVillagerId && this.controlledVillagerId !== villager.id) {
      return { success: false, reason: 'Return to God Mode before controlling another villager' };
    }
    this.controlledVillagerId = villager.id;
    villager._characterControlled = true;
    villager.selected = true;
    return { success: true };
  }

  returnToGodMode(villagers) {
    const villager = villagers.find(person => person.id === this.controlledVillagerId);
    if (!villager) {
      this.controlledVillagerId = null;
      return null;
    }
    villager._characterControlled = false;
    villager.selected = false;
    if (!villager._prophecyOrder) {
      villager.path = [];
      villager.pathProgress = 0;
      villager.targetPosition = null;
      villager.taskState = 'idle';
      villager.task = null;
      villager.taskReason = null;
    }
    this.controlledVillagerId = null;
    return villager;
  }

  getControlled(villagers) {
    return villagers.find(person => person.id === this.controlledVillagerId) ?? null;
  }

  moveBy(villager, dx, dy) {
    if (!villager || villager.id !== this.controlledVillagerId) {
      return { success: false, reason: 'No character is under direct control' };
    }
    if (villager.path?.length) return { success: true, moving: true };
    return this.moveTo(villager, villager.position.x + dx, villager.position.y + dy);
  }

  moveTo(villager, x, y) {
    if (!villager || villager.id !== this.controlledVillagerId) {
      return { success: false, reason: 'No character is under direct control' };
    }
    if (!Number.isInteger(x) || !Number.isInteger(y) ||
        !this.worldMap.isWalkable(x, y)) {
      return { success: false, reason: 'Choose a walkable tile' };
    }
    const path = this.pathfinder.findPath(
      this.worldMap,
      villager.position.x,
      villager.position.y,
      x,
      y,
    );
    if (!path) return { success: false, reason: `Can't reach tile (${x}, ${y})` };
    villager.path = path;
    villager.pathProgress = 0;
    villager.targetPosition = path.length ? { x, y } : null;
    return { success: true, moving: path.length > 0 };
  }
}
