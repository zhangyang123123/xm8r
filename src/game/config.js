export const GAME_CONFIG = {
  INITIAL_CAPITAL: 100000,
  TARGET_ASSET: 1000000,
  TOTAL_ROUNDS: 60,
  EVENT_INTERVAL_MIN: 2,
  EVENT_INTERVAL_MAX: 4,
  BANKRUPTCY_THRESHOLD: 0,
};

export const ASSET_TYPES = {
  CASH: {
    id: 'cash',
    name: '活期存款',
    icon: '🏦',
    description: '随存随取，几乎无风险，但收益极低',
    risk: '极低',
    monthlyReturnMin: 0.001,
    monthlyReturnMax: 0.0025,
    lockPeriod: 0,
    color: '#4CAF50',
  },
  FIXED: {
    id: 'fixed',
    name: '定期理财',
    icon: '📜',
    description: '锁定3个月不能取出，收益稳定',
    risk: '低',
    monthlyReturnMin: 0.003,
    monthlyReturnMax: 0.006,
    lockPeriod: 3,
    color: '#2196F3',
  },
  STOCK: {
    id: 'stock',
    name: '股票基金',
    icon: '📈',
    description: '波动大，有涨有跌，长期可能有不错收益',
    risk: '中高',
    monthlyReturnMin: -0.15,
    monthlyReturnMax: 0.15,
    volatility: 0.08,
    lockPeriod: 0,
    color: '#FF9800',
  },
  VENTURE: {
    id: 'venture',
    name: '创业项目',
    icon: '🚀',
    description: '高风险高回报，可能血本无归也可能翻倍',
    risk: '极高',
    monthlyReturnMin: -0.3,
    monthlyReturnMax: 0.5,
    bigWinChance: 0.1,
    bigWinMultiplier: 2,
    bigLossChance: 0.1,
    bigLossMultiplier: 0.5,
    lockPeriod: 0,
    color: '#E91E63',
  },
};

export const RANDOM_EVENTS = [
  {
    id: 'market_boom',
    name: '牛市狂欢 🎉',
    description: '市场情绪高涨，股票基金迎来一波大涨！',
    weight: 10,
    effect: (state) => {
      const stockGain = state.assets.stock * 0.25;
      state.assets.stock *= 1.25;
      return {
        message: `股票基金大涨25%，赚了 ¥${stockGain.toFixed(2)}！`,
        type: 'good',
      };
    },
  },
  {
    id: 'market_crash',
    name: '黑天鹅暴跌 📉',
    description: '突发利空消息，股市遭遇暴跌！',
    weight: 8,
    effect: (state) => {
      const stockLoss = state.assets.stock * 0.3;
      state.assets.stock *= 0.7;
      return {
        message: `股票基金暴跌30%，亏了 ¥${stockLoss.toFixed(2)}...`,
        type: 'bad',
      };
    },
  },
  {
    id: 'family_emergency',
    name: '家中急事 🏥',
    description: '家里有人生病急需用钱，必须取出现金！',
    weight: 8,
    effect: (state) => {
      const needed = Math.min(state.assets.cash, 20000);
      state.assets.cash -= needed;
      return {
        message: `紧急支出 ¥${needed.toFixed(2)}，使用了活期存款。`,
        type: 'neutral',
      };
    },
  },
  {
    id: 'investment_scam',
    name: '理财骗局陷阱 ⚠️',
    description: '有人向你推荐高收益"投资项目"，要试试吗？',
    weight: 6,
    choices: [
      {
        text: '投，搏一搏！',
        effect: (state) => {
          const amount = Math.min(state.assets.cash, 30000);
          if (Math.random() < 0.2) {
            const gain = amount * 0.5;
            state.assets.cash += gain;
            return { message: `运气不错！赚了 ¥${gain.toFixed(2)}`, type: 'good' };
          } else {
            state.assets.cash -= amount;
            return { message: `上当了！亏了 ¥${amount.toFixed(2)}`, type: 'bad' };
          }
        },
      },
      {
        text: '不，天上不会掉馅饼',
        effect: () => {
          return { message: '你明智地选择了拒绝，保住了本金。', type: 'good' };
        },
      },
    ],
  },
  {
    id: 'bonus',
    name: '年终奖金 🎁',
    description: '公司业绩不错，发了一笔年终奖！',
    weight: 10,
    effect: (state) => {
      const bonus = 8000 + Math.random() * 12000;
      state.assets.cash += bonus;
      return {
        message: `获得年终奖 ¥${bonus.toFixed(2)}，已存入活期！`,
        type: 'good',
      };
    },
  },
  {
    id: 'interest_rate_cut',
    name: '央行降息 📊',
    description: '央行宣布降息，固定理财收益下降！',
    weight: 5,
    effect: (state) => {
      state.modifiers.fixedReturnMultiplier = 0.7;
      state.modifiers.fixedReturnDuration = 3;
      return {
        message: '未来3个月定期理财收益降低30%',
        type: 'neutral',
      };
    },
  },
  {
    id: 'venture_success',
    name: '创业风口 🌟',
    description: '你的创业项目突然火了！',
    weight: 4,
    effect: (state) => {
      const gain = state.assets.venture * 0.8;
      state.assets.venture *= 1.8;
      return {
        message: `创业项目大爆发，增值80%！赚了 ¥${gain.toFixed(2)}`,
        type: 'good',
      };
    },
  },
  {
    id: 'venture_failure',
    name: '创业危机 💥',
    description: '创业项目遇到重大挫折...',
    weight: 4,
    effect: (state) => {
      const loss = state.assets.venture * 0.4;
      state.assets.venture *= 0.6;
      return {
        message: `创业项目受挫，缩水40%，亏了 ¥${loss.toFixed(2)}`,
        type: 'bad',
      };
    },
  },
  {
    id: 'tax_refund',
    name: '退税到账 💰',
    description: '个人所得税退税审核通过！',
    weight: 6,
    effect: (state) => {
      const refund = 2000 + Math.random() * 5000;
      state.assets.cash += refund;
      return {
        message: `收到退税 ¥${refund.toFixed(2)}`,
        type: 'good',
      };
    },
  },
  {
    id: 'inflation',
    name: '通胀来袭 🛒',
    description: '物价上涨，现金购买力下降...',
    weight: 5,
    effect: (state) => {
      const loss = state.assets.cash * 0.03;
      state.assets.cash *= 0.97;
      return {
        message: `通胀导致现金缩水3%，损失 ¥${loss.toFixed(2)}`,
        type: 'bad',
      };
    },
  },
  {
    id: 'lucky_stock',
    name: '内幕消息？ 🤫',
    description: '朋友说有只股票要涨，你信吗？',
    weight: 5,
    choices: [
      {
        text: '全仓买入！',
        effect: (state) => {
          const cashToUse = Math.min(state.assets.cash, 50000);
          state.assets.cash -= cashToUse;
          if (Math.random() < 0.4) {
            const gain = cashToUse * 0.6;
            state.assets.stock += cashToUse + gain;
            return { message: `消息靠谱！投入 ¥${cashToUse.toFixed(2)}，赚了 ¥${gain.toFixed(2)}`, type: 'good' };
          } else {
            const loss = cashToUse * 0.5;
            state.assets.stock += cashToUse - loss;
            return { message: `消息是假的！投入 ¥${cashToUse.toFixed(2)}，亏了 ¥${loss.toFixed(2)}`, type: 'bad' };
          }
        },
      },
      {
        text: '不信谣不传谣',
        effect: () => {
          return { message: '你选择不投机，错过了可能的收益也避开了风险。', type: 'neutral' };
        },
      },
    ],
  },
];

export const FINANCIAL_TIPS = [
  '💡 "不要把鸡蛋放在同一个篮子里"——分散投资是降低风险的有效方法。',
  '💡 复利是世界第八大奇迹，坚持长期投资才能感受到它的威力。',
  '💡 高收益必然伴随高风险，天下没有免费的午餐。',
  '💡 投资前先问自己：这笔钱亏了会影响生活吗？只用闲钱投资。',
  '💡 市场大跌时不要恐慌割肉，市场大涨时也不要盲目追高。',
  '💡 定期定额投资（定投）可以平滑市场波动的风险。',
  '💡 保持流动性很重要，至少预留3-6个月生活费作为应急资金。',
  '💡 不懂的投资不要碰，知识是最好的风险管理工具。',
  '💡 通货膨胀会悄悄侵蚀你的现金储蓄，适当投资才能保值增值。',
  '💡 投资心态比投资技术更重要，不要让情绪左右你的决策。',
  '💡 "别人贪婪我恐惧，别人恐惧我贪婪"——巴菲特的投资箴言。',
  '💡 资产配置的核心是平衡收益与风险，找到适合自己的比例。',
  '💡 短期看市场是投票机，长期看市场是称重机。',
  '💡 投资自己是回报率最高的投资，学习永远不会亏。',
  '💡 理财规划要趁早，时间是你最大的朋友。',
];
