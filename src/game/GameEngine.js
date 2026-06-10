import { GAME_CONFIG, ASSET_TYPES, RANDOM_EVENTS, FINANCIAL_TIPS } from './config.js';
import { SaveManager } from './SaveManager.js';

function randomInRange(min, max) {
  return Math.random() * (max - min) + min;
}

function randomNormal(mean, stdDev) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return num * stdDev + mean;
}

function weightedRandomPick(items, weightKey = 'weight') {
  const totalWeight = items.reduce((sum, item) => sum + (item[weightKey] || 1), 0);
  let random = Math.random() * totalWeight;
  for (const item of items) {
    random -= (item[weightKey] || 1);
    if (random <= 0) return item;
  }
  return items[items.length - 1];
}

export class GameEngine {
  constructor() {
    this.listeners = {};
    this.reset();
  }

  reset() {
    this.state = {
      round: 0,
      assets: {
        cash: GAME_CONFIG.INITIAL_CAPITAL,
        fixed: 0,
        stock: 0,
        venture: 0,
      },
      fixedLockRounds: 0,
      history: [{
        round: 0,
        totalAssets: GAME_CONFIG.INITIAL_CAPITAL,
        assets: {
          cash: GAME_CONFIG.INITIAL_CAPITAL,
          fixed: 0,
          stock: 0,
          venture: 0,
        },
      }],
      modifiers: {
        fixedReturnMultiplier: 1,
        fixedReturnDuration: 0,
      },
      nextEventIn: this._rollNextEventInterval(),
      status: 'playing',
      lastMonthResult: null,
      currentEvent: null,
      currentTip: null,
    };
    this._emit('stateChange', this.getPublicState());
  }

  getPublicState() {
    return {
      round: this.state.round,
      totalRounds: GAME_CONFIG.TOTAL_ROUNDS,
      totalAssets: this._calculateTotalAssets(),
      assets: { ...this.state.assets },
      fixedLockRounds: this.state.fixedLockRounds,
      targetAsset: GAME_CONFIG.TARGET_ASSET,
      history: this.state.history.map(h => ({
        round: h.round,
        totalAssets: h.totalAssets,
        assets: { ...h.assets },
      })),
      status: this.state.status,
      lastMonthResult: this.state.lastMonthResult,
      currentEvent: this.state.currentEvent,
      currentTip: this.state.currentTip,
      modifiers: { ...this.state.modifiers },
      nextEventIn: this.state.nextEventIn,
    };
  }

  _calculateTotalAssets() {
    return Object.values(this.state.assets).reduce((sum, v) => sum + v, 0);
  }

  _rollNextEventInterval() {
    return Math.floor(randomInRange(GAME_CONFIG.EVENT_INTERVAL_MIN, GAME_CONFIG.EVENT_INTERVAL_MAX + 1));
  }

  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
    return () => {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    };
  }

  _emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  allocateFunds(allocations) {
    if (this.state.status !== 'playing') {
      return { success: false, message: '游戏已结束' };
    }

    const totalAllocated = Object.values(allocations).reduce((sum, v) => sum + v, 0);
    const availableCash = this.state.assets.cash;

    if (totalAllocated > availableCash + 0.01) {
      return { success: false, message: '分配金额超过可用现金' };
    }

    for (const [assetType, amount] of Object.entries(allocations)) {
      if (amount < -0.01) {
        return { success: false, message: '分配金额不能为负数' };
      }
    }

    if ((allocations.fixed || 0) > 0 && this.state.fixedLockRounds > 0) {
      return { success: false, message: `定期理财锁定中，还有${this.state.fixedLockRounds}个月` };
    }

    if ((allocations.fixed || 0) > 0) {
      this.state.assets.fixed += allocations.fixed;
      this.state.assets.cash -= allocations.fixed;
      this.state.fixedLockRounds = ASSET_TYPES.FIXED.lockPeriod;
    }

    if ((allocations.stock || 0) > 0) {
      this.state.assets.stock += allocations.stock;
      this.state.assets.cash -= allocations.stock;
    }

    if ((allocations.venture || 0) > 0) {
      this.state.assets.venture += allocations.venture;
      this.state.assets.cash -= allocations.venture;
    }

    this._emit('stateChange', this.getPublicState());
    this._autoSave();
    return { success: true };
  }

  withdrawFunds(withdrawals) {
    if (this.state.status !== 'playing') {
      return { success: false, message: '游戏已结束' };
    }

    if ((withdrawals.fixed || 0) > 0 && this.state.fixedLockRounds > 0) {
      return { success: false, message: `定期理财锁定中，还有${this.state.fixedLockRounds}个月才能取出` };
    }

    for (const [assetType, amount] of Object.entries(withdrawals)) {
      if (amount > (this.state.assets[assetType] || 0) + 0.01) {
        const assetName = ASSET_TYPES[assetType.toUpperCase()]?.name || assetType;
        return { success: false, message: `${assetName}余额不足` };
      }
    }

    for (const [assetType, amount] of Object.entries(withdrawals)) {
      if (amount > 0) {
        this.state.assets[assetType] -= amount;
        this.state.assets.cash += amount;
      }
    }

    if ((withdrawals.fixed || 0) > 0) {
      this.state.fixedLockRounds = 0;
    }

    this._emit('stateChange', this.getPublicState());
    return { success: true };
  }

  advanceMonth() {
    if (this.state.status !== 'playing') {
      return { success: false, message: '游戏已结束' };
    }

    this.state.round += 1;
    const round = this.state.round;

    const monthResult = {
      round,
      returns: {},
      event: null,
      tip: FINANCIAL_TIPS[Math.floor(Math.random() * FINANCIAL_TIPS.length)],
    };

    const cashReturn = randomInRange(ASSET_TYPES.CASH.monthlyReturnMin, ASSET_TYPES.CASH.monthlyReturnMax);
    const cashGain = this.state.assets.cash * cashReturn;
    this.state.assets.cash += cashGain;
    monthResult.returns.cash = { rate: cashReturn, gain: cashGain };

    let fixedMultiplier = 1;
    if (this.state.modifiers.fixedReturnDuration > 0) {
      fixedMultiplier = this.state.modifiers.fixedReturnMultiplier;
      this.state.modifiers.fixedReturnDuration -= 1;
      if (this.state.modifiers.fixedReturnDuration <= 0) {
        this.state.modifiers.fixedReturnMultiplier = 1;
      }
    }
    const fixedReturn = randomInRange(ASSET_TYPES.FIXED.monthlyReturnMin, ASSET_TYPES.FIXED.monthlyReturnMax) * fixedMultiplier;
    const fixedGain = this.state.assets.fixed * fixedReturn;
    this.state.assets.fixed += fixedGain;
    monthResult.returns.fixed = { rate: fixedReturn, gain: fixedGain };

    if (this.state.fixedLockRounds > 0) {
      this.state.fixedLockRounds -= 1;
    }

    let stockReturn = randomNormal(0.005, ASSET_TYPES.STOCK.volatility);
    stockReturn = Math.max(ASSET_TYPES.STOCK.monthlyReturnMin, Math.min(ASSET_TYPES.STOCK.monthlyReturnMax, stockReturn));
    const stockGain = this.state.assets.stock * stockReturn;
    this.state.assets.stock += stockGain;
    monthResult.returns.stock = { rate: stockReturn, gain: stockGain };

    let ventureReturn;
    const ventureRoll = Math.random();
    if (ventureRoll < ASSET_TYPES.VENTURE.bigWinChance) {
      ventureReturn = ASSET_TYPES.VENTURE.bigWinMultiplier - 1;
    } else if (ventureRoll < ASSET_TYPES.VENTURE.bigWinChance + ASSET_TYPES.VENTURE.bigLossChance) {
      ventureReturn = -(1 - ASSET_TYPES.VENTURE.bigLossMultiplier);
    } else {
      ventureReturn = randomInRange(ASSET_TYPES.VENTURE.monthlyReturnMin, ASSET_TYPES.VENTURE.monthlyReturnMax);
    }
    const ventureGain = this.state.assets.venture * ventureReturn;
    this.state.assets.venture += ventureGain;
    monthResult.returns.venture = { rate: ventureReturn, gain: ventureGain };

    this.state.nextEventIn -= 1;
    if (this.state.nextEventIn <= 0) {
      const event = weightedRandomPick(RANDOM_EVENTS);
      monthResult.event = {
        id: event.id,
        name: event.name,
        description: event.description,
        choices: event.choices || null,
      };
      this.state.currentEvent = { ...monthResult.event };
      this.state.nextEventIn = this._rollNextEventInterval();

      if (!event.choices) {
        const effectResult = event.effect(this.state);
        monthResult.eventResult = effectResult;
        this.state.currentEvent.result = effectResult;
      }
    }

    this.state.currentTip = monthResult.tip;
    this.state.lastMonthResult = monthResult;

    this.state.history.push({
      round,
      totalAssets: this._calculateTotalAssets(),
      assets: { ...this.state.assets },
    });

    this._checkGameEnd();
    this._emit('stateChange', this.getPublicState());
    this._emit('monthAdvanced', { ...monthResult });
    this._autoSave();

    return { success: true, result: monthResult };
  }

  resolveEventChoice(choiceIndex) {
    if (!this.state.currentEvent || !this.state.currentEvent.choices) {
      return { success: false, message: '没有需要选择的事件' };
    }

    const event = RANDOM_EVENTS.find(e => e.id === this.state.currentEvent.id);
    if (!event || !event.choices || !event.choices[choiceIndex]) {
      return { success: false, message: '无效的选择' };
    }

    const choice = event.choices[choiceIndex];
    const result = choice.effect(this.state);
    this.state.currentEvent.result = result;
    this.state.lastMonthResult.eventResult = result;

    this._checkGameEnd();
    this._emit('stateChange', this.getPublicState());
    this._emit('eventResolved', result);
    this._autoSave();

    return { success: true, result };
  }

  dismissEvent() {
    this.state.currentEvent = null;
    this._emit('stateChange', this.getPublicState());
  }

  _checkGameEnd() {
    const total = this._calculateTotalAssets();

    if (total <= GAME_CONFIG.BANKRUPTCY_THRESHOLD) {
      this.state.status = 'bankrupt';
      this._emit('gameEnd', { status: 'bankrupt', totalAssets: total });
      return;
    }

    if (total >= GAME_CONFIG.TARGET_ASSET) {
      this.state.status = 'won';
      this._emit('gameEnd', { status: 'won', totalAssets: total });
      return;
    }

    if (this.state.round >= GAME_CONFIG.TOTAL_ROUNDS) {
      this.state.status = 'finished';
      this._emit('gameEnd', { status: 'finished', totalAssets: total });
    }
  }

  _autoSave() {
    if (this.state.status === 'playing') {
      SaveManager.saveGame('auto', this.state, this.state.round);
      this._emit('autoSaved', { round: this.state.round });
    }
  }

  saveToSlot(slot) {
    const result = SaveManager.saveGame(slot, this.state, this.state.round);
    if (result.success) {
      this._emit('saved', { slot, round: this.state.round });
    }
    return result;
  }

  loadState(saveData) {
    if (!saveData || !saveData.state) {
      return { success: false, message: '无效的存档数据' };
    }

    try {
      this.state = JSON.parse(JSON.stringify(saveData.state));
      this._emit('stateChange', this.getPublicState());
      this._emit('gameLoaded', { round: this.state.round });
      return { success: true };
    } catch (e) {
      console.error('加载存档失败:', e);
      return { success: false, message: '加载存档失败' };
    }
  }
}
