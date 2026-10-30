/**
 * AAS (Autonomous AI Suite) - Application Controller & Chart Renderer
 */
class AASApp {
  constructor() {
    this.currentView = 'analytics';
    this.charts = {};
    window.appState = this;
  }

  init() {
    this.setupNavigation();
    this.setupThemeToggle();
    this.initCharts();

    if (window.ShaderEngine) {
      window.shaderEngine = new ShaderEngine('webgl-background-canvas');
    }
  }

  setupNavigation() {
    const navLinks = document.querySelectorAll('[data-view-target]');
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = link.getAttribute('data-view-target');
        this.navigateTo(targetView);
      });
    });
  }

  navigateTo(viewName) {
    this.currentView = viewName;
    const views = document.querySelectorAll('.app-view');
    views.forEach(v => v.classList.add('hidden'));

    const targetEl = document.getElementById(`view-${viewName}`);
    if (targetEl) {
      targetEl.classList.remove('hidden');
    }

    const navLinks = document.querySelectorAll('[data-view-target]');
    navLinks.forEach(link => {
      if (link.getAttribute('data-view-target') === viewName) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    if (viewName === 'analytics') {
      this.updateCharts();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setupThemeToggle() {
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (!themeBtn) return;
    themeBtn.addEventListener('click', () => {
      this.showToast('Theme preferences updated', 'info');
    });
  }

  initCharts() {
    if (typeof Chart === 'undefined') return;

    // 1. Executive Overview Chart (Purple glowing curve & Cyan dashed curve)
    const ctxOverview = document.getElementById('chart-executive-overview');
    if (ctxOverview) {
      const gradientPurple = ctxOverview.getContext('2d').createLinearGradient(0, 0, 0, 300);
      gradientPurple.addColorStop(0, 'rgba(196, 192, 255, 0.3)');
      gradientPurple.addColorStop(1, 'rgba(196, 192, 255, 0.0)');

      this.charts.overview = new Chart(ctxOverview, {
        type: 'line',
        data: {
          labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
          datasets: [
            {
              label: 'Processing Speed',
              data: [25, 28, 30, 48, 65, 70, 75, 88, 82, 92],
              borderColor: '#C4C0FF',
              borderWidth: 3,
              backgroundColor: gradientPurple,
              fill: true,
              tension: 0.45,
              pointRadius: 0
            },
            {
              label: 'Decision Accuracy',
              data: [15, 18, 22, 28, 35, 42, 40, 48, 55, 58],
              borderColor: '#00E3FD',
              borderWidth: 2,
              borderDash: [5, 5],
              tension: 0.4,
              pointRadius: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { display: false },
            y: { display: false }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }

    // 2. Social Reach Bar Chart
    const ctxSocial = document.getElementById('chart-social-reach');
    if (ctxSocial) {
      this.charts.social = new Chart(ctxSocial, {
        type: 'bar',
        data: {
          labels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
          datasets: [{
            data: [30, 45, 35, 85, 40, 50, 42],
            backgroundColor: ['#2A2933', '#2A2933', '#2A2933', '#C4C0FF', '#2A2933', '#2A2933', '#2A2933'],
            borderRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { display: false },
            y: { display: false }
          },
          plugins: { legend: { display: false } }
        }
      });
    }

    // 3. Comm Volume Area Chart
    const ctxComm = document.getElementById('chart-comm-volume');
    if (ctxComm) {
      const gradientCyan = ctxComm.getContext('2d').createLinearGradient(0, 0, 0, 100);
      gradientCyan.addColorStop(0, 'rgba(0, 227, 253, 0.2)');
      gradientCyan.addColorStop(1, 'rgba(0, 227, 253, 0)');

      this.charts.comm = new Chart(ctxComm, {
        type: 'line',
        data: {
          labels: ['1', '2', '3', '4', '5', '6', '7'],
          datasets: [{
            data: [12, 15, 10, 22, 18, 35, 28],
            borderColor: '#8781FF',
            borderWidth: 2,
            backgroundColor: gradientCyan,
            fill: true,
            tension: 0.4,
            pointRadius: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { display: false }, y: { display: false } },
          plugins: { legend: { display: false } }
        }
      });
    }
  }

  updateCharts() {
    Object.values(this.charts).forEach(c => c && c.update());
  }

  showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl backdrop-blur-xl border border-white/20 shadow-2xl text-xs font-semibold flex items-center gap-2 bg-[#1B1B24] text-[#E4E1EE]`;
    toast.innerHTML = `<span class="material-symbols-outlined text-sm text-[#00E3FD]">info</span> ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new AASApp();
  app.init();
});
