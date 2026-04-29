let charts = {};

// ── CLOCK ──────────────────────────────────────────────
function clock() {
  document.getElementById("clock").innerText = new Date().toLocaleTimeString();
}
setInterval(clock, 1000);
clock();

// ── TOAST ──────────────────────────────────────────────
function toast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── TABS ───────────────────────────────────────────────
function switchTab(tab) {
  const isMetrics = tab === "metrics";
  document.getElementById("viewMetrics").style.display = isMetrics ? "block" : "none";
  document.getElementById("viewCost").style.display    = isMetrics ? "none"  : "block";
  document.getElementById("tabMetrics").classList.toggle("active",  isMetrics);
  document.getElementById("tabCost").classList.toggle("active",    !isMetrics);
}

// ── TERMINATE MODAL ────────────────────────────────────
function showTerminateModal() {
  document.getElementById("terminateModal").classList.add("visible");
}
function closeModal() {
  document.getElementById("terminateModal").classList.remove("visible");
}

// ── CHART DEFAULTS ─────────────────────────────────────
Chart.defaults.color       = "#9ca3af";
Chart.defaults.borderColor = "#1f2937";

function lineOptions(yLabel) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { mode: "index", intersect: false }
    },
    scales: {
      x: { grid: { color: "#1f2937" }, ticks: { maxRotation: 0, maxTicksLimit: 6, font: { size: 11 } } },
      y: {
        grid: { color: "#1f2937" },
        ticks: { font: { size: 11 } },
        title: { display: !!yLabel, text: yLabel, font: { size: 11 } }
      }
    }
  };
}

function renderChart(id, metric, yLabel, color) {
  const canvas = document.getElementById(id);
  if (!canvas) return;

  if (!metric || metric.length === 0) {
    if (charts[id]) { charts[id].destroy(); delete charts[id]; }
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#4b5563";
    ctx.font = "12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("No data", canvas.width / 2, canvas.height / 2);

    const valEl = document.getElementById(`val-${id}`);
    if (valEl) valEl.firstChild.textContent = "—";
    return;
  }

  const ctx = canvas.getContext("2d");
  if (charts[id]) charts[id].destroy();

  charts[id] = new Chart(ctx, {
    type: "line",
    data: {
      labels: metric.map(d => d.time),
      datasets: [{
        data: metric.map(d => d.value),
        borderColor: color,
        backgroundColor: color + "18",
        borderWidth: 2,
        tension: 0.4,
        fill: true,
        pointRadius: 2,
        pointHoverRadius: 5
      }]
    },
    options: lineOptions(yLabel)
  });

  const valEl = document.getElementById(`val-${id}`);
  if (valEl) {
    const last = metric[metric.length - 1].value;
    valEl.firstChild.textContent = last;
  }
}

// ── INSTANCE INFO ──────────────────────────────────────
async function loadInstance() {
  try {
    const res  = await fetch("/api/instance");
    if (!res.ok) return;
    const inst = await res.json();
    if (inst.error) return;

    document.getElementById("inst-name").textContent      = inst.name;
    document.getElementById("inst-type").textContent      = inst.type;
    document.getElementById("inst-region").textContent    = inst.region;
    document.getElementById("inst-az").textContent        = inst.az;
    document.getElementById("inst-public-ip").textContent = inst.public_ip;
    document.getElementById("inst-private-ip").textContent= inst.private_ip;
    document.getElementById("inst-ami").textContent       = inst.ami;
    document.getElementById("inst-launch").textContent    = inst.launch_time;

    // Instance ID badge in navbar and terminate modal
    document.getElementById("navInstanceId").textContent  = inst.id;
    document.getElementById("modal-inst-id").textContent  = inst.id;

    // State badge in navbar
    const stateEl = document.getElementById("navState");
    stateEl.textContent = inst.state;
    stateEl.className   = `state-badge state-${inst.state}`;

    // Status dot
    const dot = document.getElementById("statusDot");
    if (dot) {
      dot.className = inst.state === "running" ? "status-dot running"
                    : inst.state === "stopped" ? "status-dot stopped"
                    : "status-dot";
    }
  } catch {
    // silently ignore — instance panel stays at "—"
  }
}

// ── MAIN DATA LOAD ─────────────────────────────────────
async function load() {
  try {
    const res = await fetch("/api/data");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (!data.metrics) return;

    renderChart("cpu",      data.metrics.cpu,         "%",     "#3b82f6");
    renderChart("netin",    data.metrics.network_in,  "Bytes", "#10b981");
    renderChart("netout",   data.metrics.network_out, "Bytes", "#f59e0b");
    renderChart("pin",      data.metrics.packets_in,  "pkt",   "#8b5cf6");
    renderChart("pout",     data.metrics.packets_out, "pkt",   "#ec4899");
    renderChart("credit",   data.metrics.cpu_credit,  "cr",    "#06b6d4");
    renderChart("balance",  data.metrics.cpu_balance, "cr",    "#0ea5e9");
    renderChart("diskread", data.metrics.disk_read,   "Bytes", "#f97316");
    renderChart("diskwrite",data.metrics.disk_write,  "Bytes", "#a78bfa");

    // Cost
    if (data.cost) {
      document.getElementById("total").textContent = data.cost.total;

      const errEl = document.getElementById("costError");
      if (errEl) errEl.style.display = data.cost_error ? "block" : "none";

      const costCtx = document.getElementById("costChart").getContext("2d");
      if (charts.costChart) charts.costChart.destroy();

      charts.costChart = new Chart(costCtx, {
        type: "bar",
        data: {
          labels: data.cost.dates.map(d => d.slice(5)),
          datasets: [{
            label: "Daily Cost",
            data: data.cost.costs,
            backgroundColor: "#3b82f622",
            borderColor: "#3b82f6",
            borderWidth: 1,
            borderRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => `$${ctx.parsed.y.toFixed(3)}` } }
          },
          scales: {
            x: { grid: { color: "#1f2937" }, ticks: { font: { size: 11 }, maxRotation: 45 } },
            y: { grid: { color: "#1f2937" }, ticks: { font: { size: 11 }, callback: v => `$${v}` } }
          }
        }
      });
    }

    // Alert banner
    const banner  = document.getElementById("alertBanner");
    const alertEl = document.getElementById("alertText");
    if (data.alert && data.alert !== "Normal") {
      alertEl.textContent = data.alert;
      banner.classList.add("visible");
    } else {
      banner.classList.remove("visible");
    }

  } catch (e) {
    console.error("Dashboard load error:", e);
    toast("Failed to load dashboard data", "error");
  }
}

// ── EC2 CONTROLS ───────────────────────────────────────
async function startEC2() {
  try {
    const res = await fetch("/start", { method: "POST" });
    if (!res.ok) throw new Error();
    toast("Start requested — instance is booting", "success");
    document.getElementById("navState").textContent  = "pending";
    document.getElementById("navState").className    = "state-badge state-pending";
    setTimeout(loadInstance, 8000);
  } catch {
    toast("Could not start instance", "error");
  }
}

async function pauseEC2() {
  try {
    const res = await fetch("/pause", { method: "POST" });
    if (!res.ok) throw new Error();
    toast("Pause requested — instance is stopping (data preserved)", "info");
    document.getElementById("navState").textContent = "stopping";
    document.getElementById("navState").className   = "state-badge state-stopping";
    setTimeout(loadInstance, 8000);
  } catch {
    toast("Could not pause instance", "error");
  }
}

async function confirmTerminate() {
  closeModal();
  try {
    const res = await fetch("/terminate", { method: "POST" });
    if (!res.ok) throw new Error();
    toast("Instance terminated", "error");
    document.getElementById("navState").textContent = "terminated";
    document.getElementById("navState").className   = "state-badge state-terminated";
  } catch {
    toast("Could not terminate instance", "error");
  }
}

// Close modal on overlay click
document.getElementById("terminateModal").addEventListener("click", function(e) {
  if (e.target === this) closeModal();
});

// ── INIT ───────────────────────────────────────────────
loadInstance();
load();
setInterval(load, 30000);
setInterval(loadInstance, 60000);
