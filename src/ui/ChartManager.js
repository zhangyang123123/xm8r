import { Chart, registerables } from 'chart.js';
import { ASSET_TYPES } from '../game/config.js';

Chart.register(...registerables);

export class ChartManager {
  constructor() {
    this.pieChart = null;
    this.lineChart = null;
  }

  initPieChart(canvasId) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    this.pieChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: Object.values(ASSET_TYPES).map(a => `${a.icon} ${a.name}`),
        datasets: [{
          data: [0, 0, 0, 0],
          backgroundColor: Object.values(ASSET_TYPES).map(a => a.color),
          borderWidth: 3,
          borderColor: '#fff',
          hoverOffset: 10,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            titleColor: '#333',
            bodyColor: '#666',
            borderColor: '#eee',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            titleFont: {
              size: 14,
              weight: 'bold',
            },
            bodyFont: {
              size: 13,
            },
            callbacks: {
              label: (context) => {
                const value = context.raw;
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                return ` ¥${value.toFixed(2)} (${percentage}%)`;
              },
            },
          },
        },
      },
    });
  }

  initLineChart(canvasId) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    this.lineChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: '总资产',
            data: [],
            borderColor: '#8B5CF6',
            backgroundColor: 'rgba(139, 92, 246, 0.1)',
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 6,
            pointHoverBackgroundColor: '#8B5CF6',
            pointHoverBorderColor: '#fff',
            pointHoverBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          intersect: false,
          mode: 'index',
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            titleColor: '#333',
            bodyColor: '#666',
            borderColor: '#eee',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            titleFont: {
              size: 14,
              weight: 'bold',
            },
            bodyFont: {
              size: 13,
            },
            callbacks: {
              title: (items) => `第 ${items[0].label} 个月`,
              label: (context) => ` ${context.dataset.label}: ¥${context.raw.toFixed(2)}`,
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            ticks: {
              color: '#999',
              font: {
                size: 11,
              },
              maxTicksLimit: 12,
            },
          },
          y: {
            grid: {
              color: 'rgba(0, 0, 0, 0.05)',
            },
            ticks: {
              color: '#999',
              font: {
                size: 11,
              },
              callback: (value) => {
                if (value >= 10000) {
                  return `¥${(value / 10000).toFixed(1)}万`;
                }
                return `¥${value}`;
              },
            },
          },
        },
      },
    });
  }

  updatePieChart(assets) {
    if (!this.pieChart) return;
    this.pieChart.data.datasets[0].data = [
      assets.cash,
      assets.fixed,
      assets.stock,
      assets.venture,
    ];
    this.pieChart.update('none');
  }

  updateLineChart(history) {
    if (!this.lineChart) return;
    this.lineChart.data.labels = history.map(h => h.round.toString());
    this.lineChart.data.datasets[0].data = history.map(h => h.totalAssets);

    const lastIdx = this.lineChart.data.datasets[0].data.length - 1;
    if (lastIdx >= 0) {
      const pointColors = this.lineChart.data.datasets[0].data.map((_, i) => {
        if (i === lastIdx) return '#8B5CF6';
        return 'rgba(139, 92, 246, 0)';
      });
      this.lineChart.data.datasets[0].pointBackgroundColor = pointColors;
      this.lineChart.data.datasets[0].pointRadius = this.lineChart.data.datasets[0].data.map((_, i) => {
        if (i === lastIdx) return 5;
        return 0;
      });
    }

    this.lineChart.update('none');
  }
}
