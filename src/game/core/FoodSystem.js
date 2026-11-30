/**
 * FoodSystem — emergency eating and granary ration policy.
 * @module core/FoodSystem
 */
const FOOD_VALUES = {
  prepared_meal: 60,
  bread: 45,
  fish: 34,
  meat: 34,
  berry: 28,
  herb: 18,
  wheat: 14,
};

export class FoodSystem {
  constructor(inventory, storageSystem, notifications, economySystem = null) {
    this.inventory = inventory;
    this.storageSystem = storageSystem;
    this.notifications = notifications;
    this.economySystem = economySystem;
  }

  getFoodSources() {
    return Object.keys(FOOD_VALUES).flatMap(itemId =>
      this.inventory.findStored(itemId).map(entry => ({ ...entry, itemId }))
    );
  }

  feed(character, clock) {
    if (!character || character.needs.hunger >= 15) return { fed: false, reason: 'Not hungry' };
    const granaryFood = this.getFoodSources().filter(source =>
      this.storageSystem.getBuilding(source.locationId)?.storageType === 'granary'
    );
    const emergencyFood = granaryFood.length ? granaryFood : this.getFoodSources();
    if (!emergencyFood.length) {
      this.notifications?.push('No food available — villagers are rationing', 'danger', {
        dedupKey: 'empty_granary',
      });
      return { fed: false, reason: 'No food available' };
    }
    const source = emergencyFood[0];
    const payment = this.economySystem?.purchaseFood(character, source.itemId, clock?.tick ?? 0, clock);
    if (payment && !payment.success) {
      this.notifications?.push(`${character.name.first} cannot get food: ${payment.reason}`, 'warning', {
        dedupKey: `food_unaffordable_${character.id}_${Math.floor((clock?.tick ?? 0) / 480)}`,
      });
      return { fed: false, reason: payment.reason };
    }
    const removed = this.inventory.remove(source.locationId, source.itemId, 1, 'stored');
    if (removed <= 0) return { fed: false, reason: 'No food available' };
    character.needs.hunger = Math.min(100, character.needs.hunger + FOOD_VALUES[source.itemId]);
    return { fed: true, itemId: source.itemId, subsidized: payment?.subsidized ?? false };
  }

  tick(villagers, clock) {
    for (const villager of villagers) {
      if (villager.needs.hunger < 15) this.feed(villager, clock);
    }
  }
}
