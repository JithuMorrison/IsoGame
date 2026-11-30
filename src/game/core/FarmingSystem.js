/**
 * FarmingSystem — plant, grow and harvest wheat farm plots.
 * @module core/FarmingSystem
 */
const CROP_SEASONS = {
  wheat: ['Spring', 'Summer', 'Autumn'],
};

export class FarmingSystem {
  constructor(worldMap, inventory, notifications) {
    this.worldMap = worldMap;
    this.inventory = inventory;
    this.notifications = notifications;
    this.plots = new Map();
  }

  createPlot(id, x, y, size = 3) {
    const plot = {
      id, x, y, size, state: 'empty', growth: 0, growthTicks: 2400, quantity: 0,
      cropId: 'wheat', moisture: 0, season: null, inSeason: true,
    };
    this.plots.set(id, plot);
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        this.worldMap.addObject({
          type: 'farm_plot',
          x: x + dx,
          y: y + dy,
          data: { blocksWalk: false, plotId: id, stage: 0 },
        });
      }
    }
    return plot;
  }

  plant(id) {
    const plot = this.plots.get(id);
    if (!plot || plot.state !== 'empty') return false;
    plot.state = 'growing';
    plot.growth = 0;
    this._setStage(plot, 1);
    return true;
  }

  tick(weatherSystem = null, season = null) {
    for (const plot of this.plots.values()) {
      if (season) {
        plot.season = season;
        plot.inSeason = CROP_SEASONS[plot.cropId]?.includes(season) ?? false;
      }
      if (weatherSystem?.isRaining()) {
        plot.moisture = Math.min(100, plot.moisture + 1);
      } else {
        plot.moisture = Math.max(0, plot.moisture - 0.1);
      }
      if (plot.state !== 'growing') continue;
      plot.growth += plot.moisture > 0 ? 1.05 : 1;
      const stage = Math.min(3, Math.floor(plot.growth / (plot.growthTicks / 3)) + 1);
      this._setStage(plot, stage);
      if (plot.growth >= plot.growthTicks) {
        plot.state = 'ready';
        plot.quantity = plot.size * plot.size;
        this._setStage(plot, 4);
      }
    }
  }

  harvest(id) {
    const plot = this.plots.get(id);
    if (!plot || plot.state !== 'ready') return 0;
    const qty = plot.quantity;
    plot.state = 'empty';
    plot.growth = 0;
    plot.quantity = 0;
    this._setStage(plot, 0);
    return qty;
  }

  getPlot(id) { return this.plots.get(id) ?? null; }

  getReady() {
    return Array.from(this.plots.values()).find(p => p.state === 'ready') ?? null;
  }

  _setStage(plot, stage) {
    for (let dy = 0; dy < plot.size; dy++) {
      for (let dx = 0; dx < plot.size; dx++) {
        const objects = this.worldMap.getObjects(plot.x + dx, plot.y + dy);
        for (const obj of objects) {
          if (obj.type === 'farm_plot' && obj.data?.plotId === plot.id) obj.data.stage = stage;
        }
      }
    }
  }

  serialize() {
    return { plots: Array.from(this.plots.entries()) };
  }

  deserialize(data) {
    this.plots = new Map(data?.plots ?? []);
  }
}
