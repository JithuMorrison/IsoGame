import { ATTRIBUTE_DEFS, SKILL_DEFS } from '../data/characters.js';
import { DIVINE_RULES } from '../data/divinePowers.js';

const WEATHER_POWERS = {
  rain: 'rain',
  sunshine: 'sunny',
};

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export class DivineSystem {
  constructor({ weatherSystem, savedState = null, rules = DIVINE_RULES, onStateChange = () => {} }) {
    this.weatherSystem = weatherSystem;
    this.rules = rules;
    this.onStateChange = onStateChange;
    this.energy = clamp(
      Number.isFinite(savedState?.energy) ? savedState.energy : rules.energy.initial,
      0,
      rules.energy.maximum,
    );
    this.lastRegenInterval = Math.max(0, Math.floor(savedState?.lastRegenInterval ?? 0));
    this.cooldowns = new Map(savedState?.cooldowns ?? []);
  }

  tick(tickCount, villagers = []) {
    const previousEnergy = this.energy;
    const interval = Math.floor(tickCount / this.rules.energy.regenerationIntervalTicks);
    if (interval > this.lastRegenInterval) {
      this.energy = Math.min(
        this.rules.energy.maximum,
        this.energy + interval - this.lastRegenInterval,
      );
      this.lastRegenInterval = interval;
    }
    for (const villager of villagers) {
      if (villager._divineBlessingUntil > 0 && tickCount >= villager._divineBlessingUntil) {
        delete villager._divineBlessingUntil;
        delete villager._divineWorkMultiplier;
      }
    }
    if (this.energy !== previousEnergy) this.onStateChange();
  }

  getUpgradeQuote(kind, key, character) {
    if (!character) return { cost: 0, canUpgrade: false, reason: 'Choose a villager' };
    const rule = this.rules.upgrades[kind];
    if (!rule) return { cost: 0, canUpgrade: false, reason: 'Unknown upgrade' };

    if (kind === 'attribute') {
      if (!Object.hasOwn(ATTRIBUTE_DEFS, key)) {
        return { cost: 0, canUpgrade: false, reason: 'Unknown attribute' };
      }
      const current = character.attributes?.[key] ?? 0;
      const maximum = character.attributePotential?.[key] ?? rule.maximum;
      return {
        cost: rule.baseCost + Math.max(0, current - 1) * rule.costPerLevel,
        current,
        maximum,
        canUpgrade: current < maximum,
        reason: current >= maximum ? 'Attribute potential reached' : '',
      };
    }
    if (kind === 'skill') {
      if (!Object.hasOwn(SKILL_DEFS, key) || !character.skills?.[key]) {
        return { cost: 0, canUpgrade: false, reason: 'Unknown skill' };
      }
      const current = character.skills[key].level;
      const maximum = character.potential?.[key] ?? rule.maximum;
      return {
        cost: rule.baseCost + Math.floor(current / 10) * rule.costPerTenLevels,
        current,
        maximum,
        canUpgrade: current < maximum,
        reason: current >= maximum ? 'Skill potential reached' : '',
      };
    }
    if (kind === 'learningRate') {
      const current = character.learningRate ?? 1;
      const maximum = rule.maximum;
      return {
        cost: rule.baseCost + Math.round((current - 1) * 10) * rule.costPerTenth,
        current,
        maximum,
        canUpgrade: current < maximum,
        reason: current >= maximum ? 'Learning speed cap reached' : '',
      };
    }
    return { cost: 0, canUpgrade: false, reason: 'Unknown upgrade' };
  }

  upgradeCharacter(character, kind, key) {
    const quote = this.getUpgradeQuote(kind, key, character);
    if (!quote.canUpgrade) return { success: false, reason: quote.reason, quote };
    if (this.energy < quote.cost) {
      return { success: false, reason: `Requires ${quote.cost} divine energy`, quote };
    }
    this.energy -= quote.cost;
    if (kind === 'attribute') character.attributes[key] += 1;
    else if (kind === 'skill') character.skills[key].level += 1;
    else character.learningRate = Math.min(quote.maximum, (character.learningRate ?? 1) + this.rules.upgrades.learningRate.increment);
    this.onStateChange();
    return { success: true, cost: quote.cost, quote };
  }

  getPowerState(powerId, tick, targetId = null, villagers = []) {
    const definition = this.rules.powers[powerId];
    if (!definition) return { available: false, reason: 'Unknown power' };
    const remainingTicks = Math.max(0, (this.cooldowns.get(powerId) ?? 0) - tick);
    const target = targetId ? villagers.find(person => person.id === targetId) : null;
    let reason = '';
    if (remainingTicks > 0) reason = `Cooldown: ${remainingTicks} ticks`;
    else if (this.energy < definition.cost) reason = `Requires ${definition.cost} divine energy`;
    else if (['blessing', 'healing'].includes(powerId) && !target) reason = 'Choose a villager';
    else if (powerId === 'healing' && target.needs.health >= 100) reason = 'Villager is already healthy';
    return {
      available: !reason,
      reason,
      cost: definition.cost,
      remainingTicks,
      durationTicks: definition.durationTicks ?? 0,
      target,
    };
  }

  applyPower(powerId, targetId, tick, villagers = []) {
    const state = this.getPowerState(powerId, tick, targetId, villagers);
    if (!state.available) return { success: false, reason: state.reason };
    const definition = this.rules.powers[powerId];
    const target = state.target;
    if (powerId === 'blessing') {
      target._divineBlessingUntil = tick + definition.durationTicks;
      target._divineWorkMultiplier = 1.25;
      target.needs.morale = Math.min(100, target.needs.morale + 15);
    } else if (powerId === 'healing') {
      target.needs.health = Math.min(100, target.needs.health + definition.healthRestored);
    } else {
      const weather = WEATHER_POWERS[powerId];
      if (!weather || !this.weatherSystem?.forceWeather(
        weather,
        tick,
        definition.durationTicks,
      )) return { success: false, reason: 'Weather power is unavailable' };
    }
    this.energy -= definition.cost;
    this.cooldowns.set(powerId, tick + definition.cooldownTicks);
    this.onStateChange();
    return { success: true, cost: definition.cost, target, definition };
  }

  restoreCharacters(villagers, savedCharacters = []) {
    if (!Array.isArray(savedCharacters)) return 0;
    let restored = 0;
    for (const saved of savedCharacters) {
      if (!saved || typeof saved.id !== 'string') continue;
      const character = villagers.find(person => person.id === saved.id);
      if (!character) continue;

      for (const [key, value] of Object.entries(saved.attributes ?? {})) {
        if (Object.hasOwn(character.attributes, key) && Number.isFinite(value)) {
          const potential = character.attributePotential?.[key] ?? this.rules.upgrades.attribute.maximum;
          character.attributes[key] = clamp(value, 1, potential);
        }
      }
      for (const [key, skill] of Object.entries(saved.skills ?? {})) {
        if (!Object.hasOwn(character.skills, key) || !skill || typeof skill !== 'object') continue;
        const potential = character.potential?.[key] ?? this.rules.upgrades.skill.maximum;
        if (Number.isInteger(skill.level)) character.skills[key].level = clamp(skill.level, 0, potential);
        if (Number.isFinite(skill.xp)) character.skills[key].xp = Math.max(0, skill.xp);
      }
      if (Number.isFinite(saved.learningRate)) {
        character.learningRate = clamp(saved.learningRate, 1, this.rules.upgrades.learningRate.maximum);
      }
      restored++;
    }
    return restored;
  }

  serialize(villagers = []) {
    return {
      energy: this.energy,
      lastRegenInterval: this.lastRegenInterval,
      cooldowns: Array.from(this.cooldowns.entries()),
      characters: villagers.map(character => ({
        id: character.id,
        attributes: { ...character.attributes },
        skills: Object.fromEntries(Object.entries(character.skills ?? {}).map(([key, skill]) => [
          key,
          { level: skill.level, xp: skill.xp },
        ])),
        learningRate: character.learningRate ?? 1,
      })),
    };
  }

  deserialize(state) {
    if (!state || typeof state !== 'object') return false;
    if (Number.isFinite(state.energy)) {
      this.energy = clamp(state.energy, 0, this.rules.energy.maximum);
    }
    if (Number.isFinite(state.lastRegenInterval)) {
      this.lastRegenInterval = Math.max(0, Math.floor(state.lastRegenInterval));
    }
    if (Array.isArray(state.cooldowns)) {
      this.cooldowns = new Map(state.cooldowns.filter(entry =>
        Array.isArray(entry) && typeof entry[0] === 'string' && Number.isFinite(entry[1]),
      ));
    }
    return true;
  }
}
