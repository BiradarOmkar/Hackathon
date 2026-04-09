/**
 * ZenFlow Feature Extractor
 * ─────────────────────────
 * Mirrors the Python feature engineering pipeline EXACTLY.
 * Your friend's ML model was trained on these features — never change
 * the feature names or calculation logic without syncing with the model.
 *
 * Input : array of raw interaction events (5-second window)
 * Output: flat feature object ready for ML prediction
 */

export const WINDOW_MS = 5000; // must match training window

/**
 * Compute features from a single time window of events.
 * @param {Array} events - raw event objects from frontend
 * @returns {Object} feature vector
 */
export function extractFeatures(events) {
  const features = {};

  // ── COUNT FEATURES ──────────────────────────────────────────────
  const mouseMoves = events.filter((e) => e.type === "mouse_move");
  const clicks     = events.filter((e) => e.type === "click");
  const keydowns   = events.filter((e) => e.type === "key_down");
  const scrolls    = events.filter((e) => e.type === "scroll");

  features.mouse_moves = mouseMoves.length;
  features.clicks      = clicks.length;
  features.keystrokes  = keydowns.length;
  features.scrolls     = scrolls.length;

  const total = events.length || 1;

  // ── RATIO FEATURES ──────────────────────────────────────────────
  features.event_density = total;
  features.mouse_ratio   = features.mouse_moves / total;
  features.key_ratio     = features.keystrokes  / total;

  // ── MOUSE DYNAMICS ───────────────────────────────────────────────
  if (mouseMoves.length > 1) {
    const dists = [];
    const speeds = [];
    for (let i = 1; i < mouseMoves.length; i++) {
      const dx = mouseMoves[i].x - mouseMoves[i - 1].x;
      const dy = mouseMoves[i].y - mouseMoves[i - 1].y;
      const d  = Math.sqrt(dx * dx + dy * dy);
      dists.push(d);
      speeds.push(d);
    }
    features.mouse_speed    = mean(dists);
    features.mouse_variance = variance(dists);
    features.speed_std      = std(speeds);

    // direction changes (zig-zag = confusion signal)
    let dirChanges = 0;
    const dxArr = mouseMoves.slice(1).map((e, i) => e.x - mouseMoves[i].x);
    const dyArr = mouseMoves.slice(1).map((e, i) => e.y - mouseMoves[i].y);
    for (let i = 1; i < dxArr.length; i++) {
      if (Math.sign(dxArr[i]) !== Math.sign(dxArr[i - 1]) ||
          Math.sign(dyArr[i]) !== Math.sign(dyArr[i - 1])) {
        dirChanges++;
      }
    }
    features.direction_changes = dirChanges;
  } else {
    features.mouse_speed       = 0;
    features.mouse_variance    = 0;
    features.speed_std         = 0;
    features.direction_changes = 0;
  }

  // ── INTENSITY FEATURES ───────────────────────────────────────────
  features.movement_intensity = features.mouse_speed * features.mouse_moves;
  features.click_intensity    = features.clicks / (features.mouse_moves + 1);

  // ── TYPING FEATURES ──────────────────────────────────────────────
  features.typing_speed = features.keystrokes / 5.0; // per second
  features.click_rate   = features.clicks / 5.0;

  // ── BACKSPACE / ERROR FEATURES (frustration signal) ──────────────
  const backspaces = keydowns.filter(
    (e) => e.key === "Backspace" || e.key === "Delete"
  );
  features.backspace_count = backspaces.length;
  features.backspace_ratio = backspaces.length / (features.keystrokes + 1);

  // ── TIME GAP FEATURES ────────────────────────────────────────────
  const timestamps = events.map((e) => e.timestamp).sort((a, b) => a - b);
  if (timestamps.length > 1) {
    const gaps = [];
    for (let i = 1; i < timestamps.length; i++) {
      gaps.push(timestamps[i] - timestamps[i - 1]);
    }
    features.avg_time_gap = mean(gaps);
    features.std_time_gap = std(gaps);

    // pauses > 1s = confusion signal
    features.pauses       = gaps.filter((g) => g > 1000).length;
    // micro-pauses 200-800ms = hesitation
    features.micro_pauses = gaps.filter((g) => g > 200 && g < 800).length;

    // stop-start (pause 800-2000ms = confused, then resumes)
    features.stop_start   = gaps.filter((g) => g > 800 && g < 2000).length;
  } else {
    features.avg_time_gap = 0;
    features.std_time_gap = 0;
    features.pauses       = 0;
    features.micro_pauses = 0;
    features.stop_start   = 0;
  }

  // ── COMPOSITE FEATURES ───────────────────────────────────────────

  // burstiness: rapid activity → frustration
  features.burstiness = features.mouse_moves / (features.pauses + 1);

  // erratic ratio: chaotic vs smooth
  features.erratic_ratio = features.pauses / (features.mouse_moves + 1);

  // movement consistency: focus signal (smooth = high)
  features.movement_consistency = 1 / (features.mouse_variance + 1);

  // activity balance: focus = balanced keyboard + mouse
  features.activity_balance =
    features.keystrokes / (features.mouse_moves + 1);

  // interaction diversity: engagement level
  features.interaction_diversity =
    (features.mouse_moves + features.clicks + features.keystrokes) /
    (features.event_density + 1);

  // ── RAGE CLICK DETECTION ─────────────────────────────────────────
  // Rapid clicks in same area = frustration
  let rageClicks = 0;
  for (let i = 2; i < clicks.length; i++) {
    const dt = clicks[i].timestamp - clicks[i - 2].timestamp;
    const dx = Math.abs(clicks[i].x - clicks[i - 2].x);
    const dy = Math.abs(clicks[i].y - clicks[i - 2].y);
    if (dt < 1500 && dx < 50 && dy < 50) rageClicks++;
  }
  features.rage_clicks       = rageClicks;
  features.rage_click_ratio  = rageClicks / (features.clicks + 1);

  // ── DWELL TIME (hover hesitancy) ─────────────────────────────────
  features.field_dwell = events
    .filter((e) => e.type === "field_focus_duration")
    .reduce((sum, e) => sum + (e.duration || 0), 0);

  return features;
}

// ── MATH HELPERS ─────────────────────────────────────────────────────
function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}
function variance(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return mean(arr.map((x) => (x - m) ** 2));
}
function std(arr) {
  return Math.sqrt(variance(arr));
}

/**
 * Build sliding windows from an event buffer.
 * @param {Array}  buffer    - all recent events sorted by timestamp
 * @param {number} windowMs  - window size in ms (default 5000)
 * @param {number} stepMs    - step size in ms (default 2500, 50% overlap)
 * @returns {Array} array of feature vectors
 */
export function buildWindows(buffer, windowMs = WINDOW_MS, stepMs = 2500) {
  if (!buffer.length) return [];
  const windows = [];
  const start = buffer[0].timestamp;
  const end   = buffer[buffer.length - 1].timestamp;

  for (let t = start; t < end; t += stepMs) {
    const w = buffer.filter(
      (e) => e.timestamp >= t && e.timestamp < t + windowMs
    );
    if (w.length >= 5) {
      windows.push(extractFeatures(w));
    }
  }
  return windows;
}