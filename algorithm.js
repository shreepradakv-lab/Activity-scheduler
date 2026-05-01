// algorithm.js — Greedy Activity Selection Algorithm logic only

/**
 * runActivitySelection(activities)
 *
 * Implements the classic Greedy Activity Selection algorithm:
 *   1. Sort all activities by their finish (end) time.
 *   2. Greedily pick the next activity whose start >= last selected end.
 *
 * @param {Array} activities  Array of { id, name, start, end }
 * @returns {{ selected: Array, skipped: Array, steps: Array }}
 */
function runActivitySelection(activities) {
  // Guard: need at least one activity
  if (!activities || activities.length === 0) {
    return { selected: [], skipped: [], steps: [] };
  }

  // Step 1 — Sort by end time (greedy choice property)
  const sorted = [...activities].sort((a, b) => {
    if (a.end !== b.end) return a.end - b.end;
    return a.start - b.start; // tie-break: earlier start wins
  });

  const selected = [];
  const skipped  = [];
  const steps    = [];

  let lastEnd = -Infinity; // tracks the finish time of the last selected activity

  steps.push({
    phase: "sort",
    message: `Sorted ${sorted.length} activit${sorted.length === 1 ? "y" : "ies"} by end time.`,
    detail: sorted.map(a => `${a.name} [${a.start}–${a.end}]`).join(", ")
  });

  // Step 2 — Greedy scan
  for (let i = 0; i < sorted.length; i++) {
    const activity = sorted[i];
    const duration = activity.end - activity.start;

    if (activity.start >= lastEnd) {
      // Non-overlapping → select it
      selected.push(activity);
      steps.push({
        phase: "select",
        index: i + 1,
        activity,
        message: `✅ Selected "${activity.name}" [${activity.start}–${activity.end}] (duration ${duration}h). Start (${activity.start}) ≥ last end (${lastEnd}).`,
        reason: "Non-overlapping with last selected activity."
      });
      lastEnd = activity.end;
    } else {
      // Overlapping → skip it
      skipped.push(activity);
      steps.push({
        phase: "skip",
        index: i + 1,
        activity,
        message: `⛔ Skipped  "${activity.name}" [${activity.start}–${activity.end}] (duration ${duration}h). Start (${activity.start}) < last end (${lastEnd}).`,
        reason: "Overlaps with the previously selected activity."
      });
    }
  }

  steps.push({
    phase: "done",
    message: `Algorithm complete. Selected ${selected.length} / ${sorted.length} activities.`,
    detail: `Skipped ${skipped.length} activit${skipped.length === 1 ? "y" : "ies"}.`
  });

  return { selected, skipped, steps };
}
