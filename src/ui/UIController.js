import { ASSET_TYPES } from '../game/config.js';
import { ChartManager } from './ChartManager.js';
import { soundManager } from '../game/SoundManager.js';
import { SaveManager } from '../game/SaveManager.js';

function formatMoney(value) {
  if (value >= 10000) {
    return `¥${(value / 10000).toFixed(2)}万`;
  }
  return `¥${value.toFixed(2)}`;
}

function formatPercent(value) {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${(value * 100).toFixed(2)}%`;
}

export class UIController {
  constructor(gameEngine) {
    this.engine = gameEngine;
    this.chartManager = new ChartManager();
    this.toastTimer = null;
    this.saveIndicatorTimer = null;
    this.saveModalMode = 'save';
    this.confirmCallback = null;
  }

  init() {
    this.chartManager.initPieChart('pieChart');
    this.chartManager.initLineChart('lineChart');
    this._bindEvents();
    this._updateTitleScreenButtons();

    this.engine.on('stateChange', (state) => this.render(state));
    this.engine.on('monthAdvanced', (result) => this._onMonthAdvanced(result));
    this.engine.on('gameEnd', (result) => this._onGameEnd(result));
    this.engine.on('eventResolved', (result) => this._onEventResolved(result));
    this.engine.on('autoSaved', (info) => this._onAutoSaved(info));
    this.engine.on('saved', (info) => this._onSaved(info));
    this.engine.on('gameLoaded', (info) => this._onGameLoaded(info));
  }

  _bindEvents() {
    document.getElementById('newGameBtn').addEventListener('click', () => {
      soundManager.click();
      this._startNewGame();
    });

    document.getElementById('continueBtn').addEventListener('click', () => {
      soundManager.click();
      this._continueGame();
    });

    document.getElementById('loadGameBtn').addEventListener('click', () => {
      soundManager.click();
      this._openLoadModal();
    });

    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      soundManager.click();
      this.engine.advanceMonth();
    });

    document.getElementById('restartBtn').addEventListener('click', () => {
      soundManager.click();
      this._showConfirm('确定要重新开始吗？当前进度将会丢失。', () => {
        this.engine.reset();
        this._hideGameOverModal();
      });
    });

    document.getElementById('titleBtn').addEventListener('click', () => {
      soundManager.click();
      this._showConfirm('确定要返回标题页吗？当前进度已自动保存。', () => {
        this._showTitleScreen();
      });
    });

    document.getElementById('saveBtn').addEventListener('click', () => {
      soundManager.click();
      this._openSaveModal();
    });

    document.getElementById('loadBtn').addEventListener('click', () => {
      soundManager.click();
      this._openLoadModal();
    });

    document.getElementById('restartBtnEnd').addEventListener('click', () => {
      soundManager.click();
      this._showConfirm('确定要再玩一次吗？', () => {
        this.engine.reset();
        this._hideGameOverModal();
      });
    });

    document.getElementById('backToTitleBtn').addEventListener('click', () => {
      soundManager.click();
      this._hideGameOverModal();
      this._showTitleScreen();
    });

    document.getElementById('soundToggle').addEventListener('click', () => {
      const enabled = soundManager.toggle();
      document.getElementById('soundToggle').textContent = enabled ? '🔊' : '🔇';
    });

    document.getElementById('eventCloseBtn').addEventListener('click', () => {
      soundManager.click();
      this.engine.dismissEvent();
      this._hideEventModal();
    });

    document.getElementById('saveModalClose').addEventListener('click', () => {
      soundManager.click();
      this._hideSaveModal();
    });

    document.getElementById('confirmOkBtn').addEventListener('click', () => {
      soundManager.click();
      this._hideConfirmModal();
      if (this.confirmCallback) {
        this.confirmCallback();
        this.confirmCallback = null;
      }
    });

    document.getElementById('confirmCancelBtn').addEventListener('click', () => {
      soundManager.click();
      this._hideConfirmModal();
      this.confirmCallback = null;
    });

    Object.values(ASSET_TYPES).forEach((asset) => {
      if (asset.id === 'cash') return;

      const investBtn = document.getElementById(`invest-${asset.id}`);
      const withdrawBtn = document.getElementById(`withdraw-${asset.id}`);
      const input = document.getElementById(`input-${asset.id}`);

      investBtn?.addEventListener('click', () => {
        soundManager.click();
        const amount = parseFloat(input.value) || 0;
        if (amount <= 0) {
          this._showToast('请输入有效金额', 'warning');
          return;
        }
        const result = this.engine.allocateFunds({ [asset.id]: amount });
        if (result.success) {
          soundManager.allocate();
          input.value = '';
          this._showToast(`已投资 ${asset.name} ¥${amount.toFixed(2)}`, 'success');
        } else {
          this._showToast(result.message, 'error');
        }
      });

      withdrawBtn?.addEventListener('click', () => {
        soundManager.click();
        const amount = parseFloat(input.value) || 0;
        if (amount <= 0) {
          this._showToast('请输入有效金额', 'warning');
          return;
        }
        const result = this.engine.withdrawFunds({ [asset.id]: amount });
        if (result.success) {
          soundManager.allocate();
          input.value = '';
          this._showToast(`已从 ${asset.name} 取出 ¥${amount.toFixed(2)}`, 'success');
        } else {
          this._showToast(result.message, 'error');
        }
      });
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          if (overlay.id === 'saveModal') {
            this._hideSaveModal();
          } else if (overlay.id === 'confirmModal') {
            this._hideConfirmModal();
            this.confirmCallback = null;
          }
        }
      });
    });
  }

  _updateTitleScreenButtons() {
    const hasSaves = SaveManager.hasAnySave();
    const latestSave = SaveManager.getLatestSave();
    const continueBtn = document.getElementById('continueBtn');
    const loadBtn = document.getElementById('loadGameBtn');

    if (hasSaves && latestSave) {
      continueBtn.disabled = false;
      continueBtn.classList.remove('disabled');
      const timeStr = SaveManager.formatDate(latestSave.timestamp);
      const moneyStr = SaveManager.formatMoney(latestSave.totalAssets);
      continueBtn.querySelector('span:last-child').textContent = `继续游戏 (第${latestSave.round}月)`;
    } else {
      continueBtn.disabled = true;
      continueBtn.classList.add('disabled');
    }

    loadBtn.disabled = !hasSaves;
    loadBtn.classList.toggle('disabled', !hasSaves);
  }

  _startNewGame() {
    this.engine.reset();
    this._showGameScreen();
    this._showToast('新游戏开始！祝你好运！', 'success');
  }

  _continueGame() {
    const latestSave = SaveManager.getLatestSave();
    if (!latestSave) {
      this._showToast('没有可继续的存档', 'warning');
      return;
    }

    const result = SaveManager.loadGame(latestSave.slot);
    if (result.success) {
      this.engine.loadState(result.data);
      this._showGameScreen();
      this._showToast(`已载入 ${SaveManager.getSlotName(latestSave.slot)}`, 'success');
    } else {
      this._showToast(result.message, 'error');
    }
  }

  _showTitleScreen() {
    document.getElementById('titleScreen').style.display = 'flex';
    document.getElementById('gameScreen').style.display = 'none';
    this._updateTitleScreenButtons();
  }

  _showGameScreen() {
    document.getElementById('titleScreen').style.display = 'none';
    document.getElementById('gameScreen').style.display = 'block';
    this.render(this.engine.getPublicState());
  }

  _openSaveModal() {
    this.saveModalMode = 'save';
    document.getElementById('saveModalTitle').textContent = '保存到存档位';
    this._renderSaveSlots();
    document.getElementById('saveModal').style.display = 'flex';
  }

  _openLoadModal() {
    this.saveModalMode = 'load';
    document.getElementById('saveModalTitle').textContent = '选择要载入的存档';
    this._renderSaveSlots();
    document.getElementById('saveModal').style.display = 'flex';
  }

  _hideSaveModal() {
    document.getElementById('saveModal').style.display = 'none';
  }

  _renderSaveSlots() {
    const container = document.getElementById('saveSlotList');
    const saveInfos = SaveManager.getAllSaveInfos();
    const isSaveMode = this.saveModalMode === 'save';

    container.innerHTML = '';

    saveInfos.forEach((info) => {
      const slotEl = document.createElement('div');
      slotEl.className = 'save-slot-item';
      if (!info.exists) {
        slotEl.classList.add('empty');
      }
      if (info.slot === 'auto') {
        slotEl.classList.add('auto-slot');
      }

      let contentHtml = '';
      if (info.exists) {
        contentHtml = `
          <div class="save-slot-info">
            <div class="save-slot-name">
              ${info.slot === 'auto' ? '⚡' : '💾'} ${SaveManager.getSlotName(info.slot)}
            </div>
            <div class="save-slot-details">
              <span class="save-round">第 ${info.round} 月</span>
              <span class="save-assets">${formatMoney(info.totalAssets)}</span>
              <span class="save-time">${SaveManager.formatDate(info.timestamp)}</span>
            </div>
          </div>
        `;
      } else {
        contentHtml = `
          <div class="save-slot-info">
            <div class="save-slot-name">
              ${info.slot === 'auto' ? '⚡' : '💾'} ${SaveManager.getSlotName(info.slot)}
            </div>
            <div class="save-slot-empty">空</div>
          </div>
        `;
      }

      const actionsHtml = isSaveMode
        ? `
          <div class="save-slot-actions">
            <button class="btn btn-primary save-slot-btn" data-action="save" data-slot="${info.slot}">
              ${info.exists ? '覆盖' : '保存'}
            </button>
            ${info.exists && info.slot !== 'auto' ? `
              <button class="btn btn-danger save-slot-btn" data-action="delete" data-slot="${info.slot}">删除</button>
            ` : ''}
          </div>
        `
        : `
          <div class="save-slot-actions">
            <button class="btn btn-primary save-slot-btn" data-action="load" data-slot="${info.slot}" ${!info.exists ? 'disabled' : ''}>
              载入
            </button>
            ${info.exists && info.slot !== 'auto' ? `
              <button class="btn btn-danger save-slot-btn" data-action="delete" data-slot="${info.slot}">删除</button>
            ` : ''}
          </div>
        `;

      slotEl.innerHTML = contentHtml + actionsHtml;
      container.appendChild(slotEl);
    });

    container.querySelectorAll('.save-slot-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const action = e.currentTarget.dataset.action;
        const slot = e.currentTarget.dataset.slot;
        this._handleSlotAction(action, slot);
      });
    });
  }

  _handleSlotAction(action, slot) {
    soundManager.click();

    if (action === 'save') {
      const info = SaveManager.getSaveInfo(slot);
      if (info.exists) {
        this._showConfirm(
          `确定要覆盖 ${SaveManager.getSlotName(slot)} 吗？`,
          () => this._doSave(slot)
        );
      } else {
        this._doSave(slot);
      }
    } else if (action === 'load') {
      this._doLoad(slot);
    } else if (action === 'delete') {
      this._showConfirm(
        `确定要删除 ${SaveManager.getSlotName(slot)} 吗？此操作不可恢复。`,
        () => this._doDelete(slot)
      );
    }
  }

  _doSave(slot) {
    const result = this.engine.saveToSlot(slot);
    if (result.success) {
      this._showToast(`已保存到 ${SaveManager.getSlotName(slot)}`, 'success');
      this._renderSaveSlots();
      this._updateTitleScreenButtons();
    } else {
      this._showToast(result.message, 'error');
    }
  }

  _doLoad(slot) {
    const result = SaveManager.loadGame(slot);
    if (result.success) {
      this.engine.loadState(result.data);
      this._hideSaveModal();
      this._showGameScreen();
      this._showToast(`已载入 ${SaveManager.getSlotName(slot)}`, 'success');
    } else {
      this._showToast(result.message, 'error');
    }
  }

  _doDelete(slot) {
    const result = SaveManager.deleteSave(slot);
    if (result.success) {
      this._showToast(`已删除 ${SaveManager.getSlotName(slot)}`, 'success');
      this._renderSaveSlots();
      this._updateTitleScreenButtons();
    } else {
      this._showToast(result.message, 'error');
    }
  }

  _showConfirm(message, callback) {
    document.getElementById('confirmMessage').textContent = message;
    this.confirmCallback = callback;
    document.getElementById('confirmModal').style.display = 'flex';
  }

  _hideConfirmModal() {
    document.getElementById('confirmModal').style.display = 'none';
  }

  render(state) {
    this._renderHeader(state);
    this._renderAssetOverview(state);
    this._renderAssetCards(state);
    this._renderTip(state);
    this.chartManager.updatePieChart(state.assets);
    this.chartManager.updateLineChart(state.history);
    this._renderProgress(state);

    if (state.currentEvent) {
      this._showEventModal(state.currentEvent);
    }
  }

  _renderHeader(state) {
    document.getElementById('roundDisplay').textContent = `第 ${state.round} / ${state.totalRounds} 月`;
    document.getElementById('totalAssetsDisplay').textContent = formatMoney(state.totalAssets);

    const progress = Math.min((state.totalAssets / state.targetAsset) * 100, 100);
    const progressEl = document.getElementById('goalProgress');
    progressEl.style.width = `${progress}%`;
    document.getElementById('goalText').textContent = `目标: ${formatMoney(state.targetAsset)} (${progress.toFixed(1)}%)`;
  }

  _renderAssetOverview(state) {
    const total = state.totalAssets || 1;

    document.getElementById('overviewCash').textContent = formatMoney(state.assets.cash);
    document.getElementById('overviewFixed').textContent = formatMoney(state.assets.fixed);
    document.getElementById('overviewStock').textContent = formatMoney(state.assets.stock);
    document.getElementById('overviewVenture').textContent = formatMoney(state.assets.venture);

    document.getElementById('percentCash').textContent = `${((state.assets.cash / total) * 100).toFixed(1)}%`;
    document.getElementById('percentFixed').textContent = `${((state.assets.fixed / total) * 100).toFixed(1)}%`;
    document.getElementById('percentStock').textContent = `${((state.assets.stock / total) * 100).toFixed(1)}%`;
    document.getElementById('percentVenture').textContent = `${((state.assets.venture / total) * 100).toFixed(1)}%`;
  }

  _renderAssetCards(state) {
    Object.values(ASSET_TYPES).forEach((asset) => {
      if (asset.id === 'cash') return;

      const balanceEl = document.getElementById(`balance-${asset.id}`);
      if (balanceEl) {
        balanceEl.textContent = formatMoney(state.assets[asset.id] || 0);
      }

      const returnEl = document.getElementById(`return-${asset.id}`);
      if (returnEl && state.lastMonthResult && state.lastMonthResult.returns[asset.id]) {
        const r = state.lastMonthResult.returns[asset.id];
        returnEl.textContent = `${formatPercent(r.rate)} (${r.gain >= 0 ? '+' : ''}¥${r.gain.toFixed(2)})`;
        returnEl.className = `asset-return ${r.gain >= 0 ? 'positive' : 'negative'}`;
      }

      if (asset.id === 'fixed') {
        const lockEl = document.getElementById('lock-info');
        if (state.fixedLockRounds > 0) {
          lockEl.textContent = `🔒 锁定中: 还剩 ${state.fixedLockRounds} 个月`;
          lockEl.style.display = 'block';
        } else {
          lockEl.style.display = 'none';
        }
      }
    });

    document.getElementById('cashAvailable').textContent = `可用: ${formatMoney(state.assets.cash)}`;
  }

  _renderTip(state) {
    const tipEl = document.getElementById('tipContent');
    if (state.currentTip) {
      tipEl.textContent = state.currentTip;
    }
  }

  _renderProgress(state) {
    document.getElementById('eventCountdown').textContent = `下一个事件: ${state.nextEventIn} 个月后`;
  }

  _onMonthAdvanced(result) {
    soundManager.monthAdvance();

    let totalGain = 0;
    Object.values(result.returns).forEach(r => totalGain += r.gain);
    if (totalGain > 0) {
      soundManager.gain();
    } else if (totalGain < 0) {
      soundManager.loss();
    }

    if (result.event) {
      setTimeout(() => soundManager.eventAppear(), 300);
    }

    this._animateTotalAssets();
  }

  _onAutoSaved(info) {
    this._showSaveIndicator();
  }

  _onSaved(info) {
    this._showToast(`已保存到 ${SaveManager.getSlotName(info.slot)}`, 'success');
  }

  _onGameLoaded(info) {
    this._showToast(`已载入存档，当前第 ${info.round} 月`, 'success');
  }

  _showSaveIndicator() {
    const indicator = document.getElementById('saveIndicator');
    indicator.style.display = 'block';
    indicator.style.opacity = '1';

    if (this.saveIndicatorTimer) {
      clearTimeout(this.saveIndicatorTimer);
    }

    this.saveIndicatorTimer = setTimeout(() => {
      indicator.style.opacity = '0';
      setTimeout(() => {
        indicator.style.display = 'none';
      }, 300);
    }, 2000);
  }

  _animateTotalAssets() {
    const el = document.getElementById('totalAssetsDisplay');
    el.classList.add('bounce');
    setTimeout(() => el.classList.remove('bounce'), 500);
  }

  _onEventResolved(result) {
    if (result.type === 'good') {
      soundManager.gain();
    } else if (result.type === 'bad') {
      soundManager.loss();
    }
  }

  _onGameEnd(result) {
    if (result.status === 'won') {
      soundManager.gameWin();
    } else {
      soundManager.gameLose();
    }
    this._showGameOverModal(result);
  }

  _showEventModal(event) {
    const modal = document.getElementById('eventModal');
    document.getElementById('eventTitle').textContent = event.name;
    document.getElementById('eventDescription').textContent = event.description;

    const choicesContainer = document.getElementById('eventChoices');
    const resultContainer = document.getElementById('eventResult');
    const closeBtn = document.getElementById('eventCloseBtn');

    if (event.result) {
      choicesContainer.innerHTML = '';
      choicesContainer.style.display = 'none';
      resultContainer.style.display = 'block';
      resultContainer.textContent = event.result.message;
      resultContainer.className = `event-result ${event.result.type}`;
      closeBtn.style.display = 'inline-block';
      closeBtn.textContent = '知道了';
    } else if (event.choices) {
      resultContainer.style.display = 'none';
      closeBtn.style.display = 'none';
      choicesContainer.style.display = 'flex';
      choicesContainer.innerHTML = '';
      event.choices.forEach((choice, idx) => {
        const btn = document.createElement('button');
        btn.className = 'event-choice-btn';
        btn.textContent = choice.text;
        btn.addEventListener('click', () => {
          soundManager.click();
          this.engine.resolveEventChoice(idx);
        });
        choicesContainer.appendChild(btn);
      });
    } else {
      choicesContainer.innerHTML = '';
      choicesContainer.style.display = 'none';
      resultContainer.style.display = 'block';
      closeBtn.style.display = 'inline-block';
      closeBtn.textContent = '知道了';
    }

    modal.style.display = 'flex';
  }

  _hideEventModal() {
    document.getElementById('eventModal').style.display = 'none';
  }

  _showGameOverModal(result) {
    const modal = document.getElementById('gameOverModal');
    const titleEl = document.getElementById('gameOverTitle');
    const messageEl = document.getElementById('gameOverMessage');
    const finalAssetEl = document.getElementById('finalAssets');
    const iconEl = document.getElementById('gameOverIcon');

    finalAssetEl.textContent = formatMoney(result.totalAssets);

    if (result.status === 'won') {
      iconEl.textContent = '🎉';
      titleEl.textContent = '恭喜！目标达成！';
      messageEl.textContent = '你成功地让资产翻倍，成为了理财高手！';
    } else if (result.status === 'bankrupt') {
      iconEl.textContent = '💸';
      titleEl.textContent = '破产了...';
      messageEl.textContent = '资产归零了，下次记得分散投资，控制风险哦！';
    } else {
      iconEl.textContent = '⏰';
      titleEl.textContent = '时间到！';
      if (result.totalAssets >= 100000) {
        messageEl.textContent = `5年时间结束，你的资产${result.totalAssets >= 200000 ? '有不错的增长' : '略有增值'}，继续努力！`;
      } else {
        messageEl.textContent = '5年时间结束，资产缩水了，下次更谨慎一些吧！';
      }
    }

    modal.style.display = 'flex';
  }

  _hideGameOverModal() {
    document.getElementById('gameOverModal').style.display = 'none';
  }

  _showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast toast-${type}`;
    toast.style.display = 'block';
    toast.style.animation = 'none';
    toast.offsetHeight;
    toast.style.animation = 'slideIn 0.3s ease-out';

    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease-in forwards';
      setTimeout(() => {
        toast.style.display = 'none';
      }, 300);
    }, 2500);
  }
}
