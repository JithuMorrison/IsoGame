export const DIVINE_RULES = {
  energy: {
    initial: 100,
    maximum: 100,
    regenerationIntervalTicks: 100,
  },
  upgrades: {
    attribute: { baseCost: 8, costPerLevel: 3, maximum: 20 },
    skill: { baseCost: 5, costPerTenLevels: 5, maximum: 100 },
    learningRate: { baseCost: 20, costPerTenth: 8, increment: 0.1, maximum: 1.5 },
  },
  powers: {
    blessing: { name: 'Blessing', cost: 20, cooldownTicks: 300, durationTicks: 300 },
    healing: { name: 'Healing', cost: 25, cooldownTicks: 600, healthRestored: 35 },
    rain: { name: 'Rain', cost: 20, cooldownTicks: 900, durationTicks: 240 },
    sunshine: { name: 'Sunshine', cost: 20, cooldownTicks: 900, durationTicks: 240 },
  },
};
