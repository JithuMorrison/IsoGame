import { ECONOMY_RULES } from '../data/economy.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { TICKS_PER_GAME_DAY } from '../constants.js';

const TREASURY = 'treasury';
const WELFARE = 'welfare_fund';
const FOOD_ITEMS = Object.keys(ECONOMY_RULES.foodPrices);

export class EconomySystem {
  constructor(rules = ECONOMY_RULES) {
    this.rules = {
      ...rules,
      foodPrices: { ...rules.foodPrices },
      basePrices: { ...rules.basePrices },
    };
    this.accounts = new Map();
    this.ledger = [];
    this.rations = new Map();
    this._nextTransactionId = 1;
    this._lastWageDay = 0;
    this._lastTransaction = null;
    this._lastTreasuryTransaction = null;
    this.registerAccount(TREASURY, rules.startingTreasury, 'Initial settlement treasury', 0);
    this.registerAccount(WELFARE, rules.startingWelfareFund, 'Initial welfare reserve', 0);
    this.registerAccount('regional_market', 1000000, 'Initial regional market reserves', 0);
  }

  registerAccount(accountId, balance = 0, reason = 'Account opened', tick = 0, time = 'Day 1') {
    if (typeof accountId !== 'string' || !accountId || this.accounts.has(accountId)) {
      return { success: false, reason: 'Account name is invalid or already registered' };
    }
    if (!Number.isSafeInteger(balance) || balance < 0) {
      return { success: false, reason: 'Account balance must be a non-negative whole number' };
    }
    this.accounts.set(accountId, balance);
    if (balance > 0) this._record('regional_funds', accountId, balance, reason, tick, time);
    return { success: true };
  }

  getBalance(accountId = TREASURY) {
    return this.accounts.get(accountId) ?? 0;
  }

  canTransfer(source, destination, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return { canTransfer: false, reason: 'Amount must be a positive whole number' };
    if (!this.accounts.has(source) || !this.accounts.has(destination)) return { canTransfer: false, reason: 'Unknown account' };
    if (source === destination) return { canTransfer: false, reason: 'Source and destination must differ' };
    if (this.getBalance(source) < amount) return { canTransfer: false, reason: `${source} has insufficient funds` };
    return { canTransfer: true, reason: '' };
  }

  transfer(source, destination, amount, reason, tick = 0, time = 'Day 1', relatedEntity = null) {
    const check = this.canTransfer(source, destination, amount);
    if (!check.canTransfer) return { success: false, reason: check.reason };
    this.accounts.set(source, this.getBalance(source) - amount);
    this.accounts.set(destination, this.getBalance(destination) + amount);
    return { success: true, transaction: this._record(source, destination, amount, reason, tick, time, relatedEntity) };
  }

  setFoodPrice(itemId, price) {
    if (!FOOD_ITEMS.includes(itemId)) return { success: false, reason: 'This item is not priced as food' };
    if (!Number.isSafeInteger(price) || price < 0 || price > 100) return { success: false, reason: 'Food price must be between 0 and 100 coins' };
    this.rules.foodPrices[itemId] = price;
    return { success: true };
  }

  setWage(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > 100) return { success: false, reason: 'Wage must be between 0 and 100 coins per day' };
    this.rules.wagePerDay = amount;
    return { success: true };
  }

  setWelfarePolicy(rationsPerDay) {
    if (!Number.isSafeInteger(rationsPerDay) || rationsPerDay < 0 || rationsPerDay > 10) return { success: false, reason: 'Free rations must be between 0 and 10 per day' };
    this.rules.minimumFreeRationsPerDay = rationsPerDay;
    return { success: true };
  }

  purchaseFood(villager, itemId, tick, clock) {
    const price = this.rules.foodPrices[itemId];
    if (!Number.isSafeInteger(price)) return { success: false, reason: 'No food price is configured' };
    const walletId = this.ensureVillagerAccount(villager);
    const day = Math.floor(tick / TICKS_PER_GAME_DAY);
    const walletBalance = this.getBalance(walletId);
    if (price === 0) return { success: true, subsidized: false, price: 0 };
    if (walletBalance >= price) {
      const result = this.transfer(walletId, TREASURY, price, `Food purchase: ${RESOURCE_DEFS[itemId]?.name ?? itemId}`, tick, clock?.getTimeString?.() ?? 'Day 1', villager.id);
      return { ...result, subsidized: false, price };
    }
    const rationKey = `${villager.id}:${day}`;
    const used = this.rations.get(rationKey) ?? 0;
    if (used >= this.rules.minimumFreeRationsPerDay) {
      return { success: false, reason: 'No money or free ration remaining today' };
    }
    const result = this.transfer(WELFARE, TREASURY, price, `Welfare ration: ${RESOURCE_DEFS[itemId]?.name ?? itemId}`, tick, clock?.getTimeString?.() ?? 'Day 1', villager.id);
    if (!result.success) return { success: false, reason: 'Welfare reserve is exhausted' };
    this.rations.set(rationKey, used + 1);
    return { ...result, subsidized: true, price };
  }

  tick(tick, villagers, clock) {
    const day = Math.floor(tick / TICKS_PER_GAME_DAY);
    if (day <= this._lastWageDay) return [];
    this._lastWageDay = day;
    for (const key of this.rations.keys()) {
      if (Number(key.slice(key.lastIndexOf(':') + 1)) < day) this.rations.delete(key);
    }
    const paid = [];
    for (const villager of villagers) {
      if (!villager.job || this.rules.wagePerDay <= 0) continue;
      const walletId = this.walletId(villager.id);
      if (!this.accounts.has(walletId)) this.registerAccount(walletId, 0, 'Villager wallet opened', tick, clock?.getTimeString?.() ?? 'Day 1');
      const result = this.transfer(TREASURY, walletId, this.rules.wagePerDay, `Daily wage: ${villager.name.first}`, tick, clock?.getTimeString?.() ?? 'Day 1', villager.id);
      if (result.success) paid.push(villager.id);
    }
    return paid;
  }

  ensureVillagerAccount(villager) {
    const id = this.walletId(villager.id);
    if (!this.accounts.has(id)) this.registerAccount(id, 0, 'Villager wallet opened');
    return id;
  }

  walletId(villagerId) {
    return `wallet:${villagerId}`;
  }

  getFoodPrices() {
    return { ...this.rules.foodPrices };
  }

  getLedger(limit = 100) {
    return this.ledger.slice(-limit).reverse();
  }

  getSnapshot() {
    const ledger = this.getLedger();
    const recent = ledger.slice(0, 20);
    return {
      treasury: this.getBalance(TREASURY),
      welfareFund: this.getBalance(WELFARE),
      wagePerDay: this.rules.wagePerDay,
      minimumFreeRationsPerDay: this.rules.minimumFreeRationsPerDay,
      foodPrices: this.getFoodPrices(),
      ledger,
      lastTransaction: this._lastTransaction,
      lastTreasuryTransaction: this._lastTreasuryTransaction,
      income: recent.filter(entry => entry.destination === TREASURY).reduce((sum, entry) => sum + entry.amount, 0),
      expenses: recent.filter(entry => entry.source === TREASURY).reduce((sum, entry) => sum + entry.amount, 0),
      treasuryDelta: this._lastTreasuryTransaction
        ? (this._lastTreasuryTransaction.destination === TREASURY ? this._lastTreasuryTransaction.amount : 0) -
          (this._lastTreasuryTransaction.source === TREASURY ? this._lastTreasuryTransaction.amount : 0)
        : 0,
    };
  }

  _record(source, destination, amount, reason, tick, time, relatedEntity = null) {
    const transaction = {
      id: this._nextTransactionId++,
      tick,
      time,
      amount,
      source,
      destination,
      reason,
      relatedEntity,
    };
    this.ledger.push(transaction);
    if (this.ledger.length > 1000) this.ledger.shift();
    this._lastTransaction = transaction;
    if (source === TREASURY || destination === TREASURY) this._lastTreasuryTransaction = transaction;
    return transaction;
  }
}
