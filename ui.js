// ui.js — DOM manipulation, rendering, and event handling

/* ──────────────────────────────────────────────────
   Internal state
   ────────────────────────────────────────────────── */
let tasks    = [];   // current activity list (mutable)
let _nextId  = 11;   // auto-increment id for user-added activities

/* ──────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────── */
function getStatusFor(activity, selected, skipped) {
  if (selected.some(s => s.id === activity.id)) return "selected";
  if (skipped.some(s =>  s.id === activity.id)) return "skipped";
  return "pending";
}

function fmt(h) {
  // Convert hour number → readable label, e.g. 9 → "9:00 AM"
  const period = h < 12 ? "AM" : "PM";
  const hour   = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${period}`;
}

/* ──────────────────────────────────────────────────
   renderTable(tasks, selected, skipped)
   Updates the <tbody> of #activity-table
   ────────────────────────────────────────────────── */
function renderTable(tasks, selected, skipped) {
  const tbody = document.querySelector("#activity-table tbody");
  if (!tbody) return;

  if (tasks.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-empty">No activities yet. Add one above or load the sample data.</td></tr>`;
    return;
  }

  const rows = tasks.map((act, idx) => {
    const status   = getStatusFor(act, selected, skipped);
    const duration = act.end - act.start;
    const rowClass = `row-${status}`;

    const badgeMap = {
      selected: '<span class="badge badge-selected">Selected</span>',
      skipped:  '<span class="badge badge-skipped">Skipped</span>',
      pending:  '<span class="badge badge-pending">Pending</span>'
    };

    return `
      <tr class="${rowClass}" data-id="${act.id}">
        <td>${idx + 1}</td>
        <td>${escapeHtml(act.name)}</td>
        <td>${fmt(act.start)}</td>
        <td>${fmt(act.end)}</td>
        <td>${duration}h</td>
        <td>${badgeMap[status]}</td>
      </tr>`;
  });

  tbody.innerHTML = rows.join("");
}

/* ──────────────────────────────────────────────────
   renderTimeline(tasks, selected)
   Draws an SVG horizontal Gantt-style timeline
   ────────────────────────────────────────────────── */
function renderTimeline(tasks, selected) {
  const container = document.getElementById("timeline-container");
  if (!container) return;

  if (tasks.length === 0) {
    container.innerHTML = `<p class="steps-empty">Run the algorithm to see the timeline.</p>`;
    return;
  }

  const selectedIds = new Set(selected.map(s => s.id));

  // Determine time range
  const minT = Math.min(...tasks.map(a => a.start));
  const maxT = Math.max(...tasks.map(a => a.end));
  const range = maxT - minT || 1;

  const ROW_H    = 32;
  const ROW_GAP  = 8;
  const LABEL_W  = 140;
  const PAD_R    = 16;
  const AXIS_H   = 28;
  const svgW     = "100%";
  const svgH     = tasks.length * (ROW_H + ROW_GAP) + AXIS_H + 10;

  // Sort by start time for display
  const sorted = [...tasks].sort((a, b) => a.start - b.start);

  // Build bar rows
  const bars = sorted.map((act, i) => {
    const isSelected = selectedIds.has(act.id);
    const barClass   = isSelected ? "timeline-bar-selected" : "timeline-bar-skipped";
    const y          = AXIS_H + i * (ROW_H + ROW_GAP);
    // percentage positions (label area subtracted in CSS via viewBox trick)
    const leftPct  = ((act.start - minT) / range * 100).toFixed(2);
    const widthPct = ((act.end   - act.start) / range * 100).toFixed(2);

    return `
      <g class="bar-group" data-id="${act.id}">
        <rect
          class="${barClass}"
          x="${LABEL_W + parseFloat(leftPct) / 100 * (800 - LABEL_W - PAD_R)}"
          y="${y}"
          width="${parseFloat(widthPct) / 100 * (800 - LABEL_W - PAD_R)}"
          height="${ROW_H}"
          rx="4"
        />
        <text
          class="timeline-label"
          x="${LABEL_W - 8}"
          y="${y + ROW_H / 2 + 4}"
          text-anchor="end"
          font-size="11"
        >${escapeHtml(act.name.length > 18 ? act.name.slice(0,17)+"…" : act.name)}</text>
      </g>`;
  });

  // Build axis ticks
  const tickCount = Math.min(range, 10);
  const step = Math.ceil(range / tickCount);
  const ticks = [];
  for (let t = minT; t <= maxT; t += step) {
    const x = LABEL_W + ((t - minT) / range) * (800 - LABEL_W - PAD_R);
    ticks.push(`
      <line x1="${x}" y1="${AXIS_H - 6}" x2="${x}" y2="${svgH - 2}" stroke="#e2e8f0" stroke-width="1"/>
      <text class="timeline-tick-label" x="${x}" y="${AXIS_H - 9}" text-anchor="middle">${fmt(t)}</text>
    `);
  }

  const svgMarkup = `
    <svg id="timeline-svg" viewBox="0 0 800 ${svgH}" preserveAspectRatio="xMidYMid meet" aria-label="Activity timeline">
      ${ticks.join("")}
      ${bars.join("")}
    </svg>`;

  container.innerHTML = svgMarkup;

  // Legend
  const legend = document.getElementById("timeline-legend");
  if (legend) {
    legend.innerHTML = `
      <span><span class="legend-dot selected"></span>Selected</span>
      <span><span class="legend-dot skipped"></span>Skipped / Overlapping</span>`;
  }
}

/* ──────────────────────────────────────────────────
   renderSteps(steps)
   Shows the step-by-step algorithm trace
   ────────────────────────────────────────────────── */
function renderSteps(steps) {
  const container = document.getElementById("steps-output");
  if (!container) return;

  if (!steps || steps.length === 0) {
    container.innerHTML = `<p class="steps-empty">Click "Run Algorithm" to see the trace.</p>`;
    return;
  }

  const iconMap = {
    sort:   "🔢",
    select: "✅",
    skip:   "⛔",
    done:   "🏁"
  };

  const items = steps.map((step, i) => {
    const icon  = iconMap[step.phase] || "•";
    const cls   = `step-${step.phase}`;
    const detail = step.detail ? `<small>${escapeHtml(step.detail)}</small>` : "";
    return `
      <div class="step-item ${cls}" style="animation-delay:${i * 0.04}s">
        <span class="step-icon">${icon}</span>
        <div class="step-text">
          ${escapeHtml(step.message)}
          ${detail}
        </div>
      </div>`;
  });

  container.innerHTML = items.join("");
}

/* ──────────────────────────────────────────────────
   renderMetrics(total, selectedCount, skippedCount)
   Updates the summary chips
   ────────────────────────────────────────────────── */
function renderMetrics(total, selectedCount, skippedCount) {
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  set("metric-total",    total);
  set("metric-selected", selectedCount);
  set("metric-skipped",  skippedCount);
}

/* ──────────────────────────────────────────────────
   Utility: HTML escape
   ────────────────────────────────────────────────── */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ──────────────────────────────────────────────────
   resetView — clears result-dependent UI only
   ────────────────────────────────────────────────── */
function resetView() {
  renderTable(tasks, [], []);
  renderTimeline([], []);
  renderSteps([]);
  renderMetrics(tasks.length, 0, 0);
}

/* ──────────────────────────────────────────────────
   Button: Add Activity
   ────────────────────────────────────────────────── */
document.getElementById("btn-add").addEventListener("click", () => {
  const nameEl  = document.getElementById("input-name");
  const startEl = document.getElementById("input-start");
  const endEl   = document.getElementById("input-end");

  const name  = nameEl.value.trim();
  const start = parseFloat(startEl.value);
  const end   = parseFloat(endEl.value);

  // Validate
  if (!name) {
    showError(nameEl, "Activity name is required.");
    return;
  }
  if (isNaN(start) || isNaN(end)) {
    showError(startEl, "Enter valid start and end times.");
    return;
  }
  if (start < 0 || end < 0) {
    showError(startEl, "Times must be non-negative.");
    return;
  }
  if (end <= start) {
    showError(endEl, "End time must be after start time.");
    return;
  }

  tasks.push({ id: _nextId++, name, start, end });

  // Clear inputs
  nameEl.value = "";
  startEl.value = "";
  endEl.value = "";
  nameEl.focus();

  resetView();
});

/* ──────────────────────────────────────────────────
   Button: Run Algorithm
   ────────────────────────────────────────────────── */
document.getElementById("btn-run").addEventListener("click", () => {
  if (tasks.length === 0) {
    alert("Add at least one activity before running the algorithm.");
    return;
  }

  const result = runActivitySelection(tasks);

  renderTable(tasks, result.selected, result.skipped);
  renderTimeline(tasks, result.selected);
  renderSteps(result.steps);
  renderMetrics(tasks.length, result.selected.length, result.skipped.length);
});

/* ──────────────────────────────────────────────────
   Button: Load Sample Data
   ────────────────────────────────────────────────── */
document.getElementById("btn-sample").addEventListener("click", () => {
  tasks = sampleActivities.map(a => ({ ...a }));
  resetView();
});

/* ──────────────────────────────────────────────────
   Button: Clear All
   ────────────────────────────────────────────────── */
document.getElementById("btn-clear").addEventListener("click", () => {
  tasks = [];
  _nextId = 11;
  resetView();
});

/* ──────────────────────────────────────────────────
   Error display helper (inline field error)
   ────────────────────────────────────────────────── */
function showError(inputEl, msg) {
  inputEl.focus();
  inputEl.style.borderColor = "var(--clr-red)";
  setTimeout(() => {
    inputEl.style.borderColor = "";
  }, 1800);
  // Remove any prior error tooltip
  const prev = inputEl.parentElement.querySelector(".field-error");
  if (prev) prev.remove();
  const err = document.createElement("span");
  err.className = "field-error";
  err.style.cssText = "color:var(--clr-red);font-size:0.75rem;margin-top:2px;display:block;";
  err.textContent = msg;
  inputEl.parentElement.appendChild(err);
  setTimeout(() => err.remove(), 2500);
}

/* ──────────────────────────────────────────────────
   Initialise on page load — show sample data table
   ────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  tasks = sampleActivities.map(a => ({ ...a }));
  resetView();
});
