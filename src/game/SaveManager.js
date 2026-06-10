const STORAGE_KEY_PREFIX = 'finance_game_save_';
const AUTO_SAVE_SLOT = 'auto';
const MANUAL_SAVE_SLOTS = ['slot1', 'slot2', 'slot3'];

export class SaveManager {
  static getAllSlots() {
    return [AUTO_SAVE_SLOT, ...MANUAL_SAVE_SLOTS];
  }

  static getSlotName(slot) {
    const names = {
      [AUTO_SAVE_SLOT]: '自动存档',
      'slot1': '存档位 1',
      'slot2': '存档位 2',
      'slot3': '存档位 3',
    };
    return names[slot] || slot;
  }

  static getStorageKey(slot) {
    return `${STORAGE_KEY_PREFIX}${slot}`;
  }

  static saveGame(slot, state, round) {
    const saveData = {
      version: 1,
      timestamp: Date.now(),
      round: round,
      state: JSON.parse(JSON.stringify(state)),
    };

    try {
      localStorage.setItem(this.getStorageKey(slot), JSON.stringify(saveData));
      return { success: true };
    } catch (e) {
      console.error('保存游戏失败:', e);
      return { success: false, message: '保存失败：浏览器存储空间不足' };
    }
  }

  static loadGame(slot) {
    try {
      const raw = localStorage.getItem(this.getStorageKey(slot));
      if (!raw) {
        return { success: false, message: '该存档位为空' };
      }

      const saveData = JSON.parse(raw);
      if (saveData.version !== 1) {
        return { success: false, message: '存档版本不兼容' };
      }

      return { success: true, data: saveData };
    } catch (e) {
      console.error('读取存档失败:', e);
      return { success: false, message: '存档数据损坏' };
    }
  }

  static deleteSave(slot) {
    try {
      localStorage.removeItem(this.getStorageKey(slot));
      return { success: true };
    } catch (e) {
      console.error('删除存档失败:', e);
      return { success: false, message: '删除存档失败' };
    }
  }

  static getSaveInfo(slot) {
    try {
      const raw = localStorage.getItem(this.getStorageKey(slot));
      if (!raw) {
        return { slot, exists: false };
      }

      const saveData = JSON.parse(raw);
      return {
        slot,
        exists: true,
        round: saveData.round,
        timestamp: saveData.timestamp,
        totalAssets: saveData.state.assets
          ? Object.values(saveData.state.assets).reduce((sum, v) => sum + v, 0)
          : 0,
        version: saveData.version,
      };
    } catch (e) {
      return { slot, exists: false, error: true };
    }
  }

  static getAllSaveInfos() {
    return this.getAllSlots().map(slot => this.getSaveInfo(slot));
  }

  static hasAnySave() {
    return this.getAllSaveInfos().some(info => info.exists);
  }

  static getLatestSave() {
    const saves = this.getAllSaveInfos().filter(info => info.exists);
    if (saves.length === 0) return null;
    return saves.reduce((latest, current) =>
      current.timestamp > latest.timestamp ? current : latest
    );
  }

  static formatDate(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return '刚刚';
    if (diffMins < 60) return `${diffMins}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 7) return `${diffDays}天前`;

    return date.toLocaleDateString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  static formatMoney(value) {
    if (value >= 10000) {
      return `¥${(value / 10000).toFixed(2)}万`;
    }
    return `¥${value.toFixed(2)}`;
  }
}
