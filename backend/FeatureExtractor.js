/**
 * ZenFlow Feature Extractor
 * ─────────────────────────
 * ⚠️  EXACTLY mirrors the Python notebook's extract_features() function.
 *     Feature names, order, and calculations must never diverge from training.
 *
 * Notebook source: HistGradientBoostingClassifier trained on these 30 features.
 *
 * Input : array of raw interaction events (5-second window)
 * Output: flat feature object — sent directly to Python model server
 */

export const WINDOW_MS = 5000; // must match WINDOW = 5000 in notebook

/**
 * Mirrors Python extract_features(window) exactly.
 * @param {Array} events - raw event objects [{type, x, y, key, timestamp}]
 * @returns {Object} 30-feature vector matching notebook column order
 */
export function extractFeatures(events) {
  const features = {};
  const total = events.length || 1;

  // ── EVENT COUNTS (matches notebook exactly) ──────────────────────
  const mouseMoves   = events.filter((e) => e.type === "mouse_move");
  const clicks       = events.filter((e) => e.type === "click");
  const keydowns     = events.filter((e) => e.type === "key_down");
  const scrolls      = events.filter((e) => e.type === "scroll");

  features.mouse_moves = mouseMoves.length;
  features.clicks      = clicks.length;
  features.keystrokes  = keydowns.length;
  features.scrolls     = scrolls.length;

  // ── RATIOS ───────────────────────────────────────────────────────
  features.event_density = total;
  features.mouse_ratio   = features.mouse_moves / Math.max(total, 1);
  features.key_ratio     = features.keystrokes  / Math.max(total, 1);
  features.click_ratio   = features.clicks      / Math.max(total, 1);
  features.scroll_ratio  = features.scrolls     / Math.max(total, 1);

  // ── MOUSE MOVEMENT FEATURES ──────────────────────────────────────
  if (mouseMoves.length > 1) {
    const dx   = [];
    const dy   = [];
    const dist = [];

    for (let i = 1; i < mouseMoves.length; i++) {
      const ddx = mouseMoves[i].x - mouseMoves[i - 1].x;
      const ddy = mouseMoves[i].y - mouseMoves[i - 1].y;
      dx.push(ddx);
      dy.push(ddy);
      dist.push(Math.sqrt(ddx * ddx + ddy * ddy));
    }

    features.mouse_speed    = mean(dist);
    features.mouse_variance = variance(dist);
    features.mouse_max_dist = Math.max(...dist);
    features.mouse_path_len = dist.reduce((a, b) => a + b, 0);

    const angles = dx.map((x, i) => Math.atan2(dy[i], x));
    const angleChanges = [];
    for (let i = 1; i < angles.length; i++) {
      angleChanges.push(Math.abs(angles[i] - angles[i - 1]));
    }
    features.direction_changes = angleChanges.filter((a) => a > Math.PI / 4).length;
    features.avg_angle_change  = angleChanges.length ? mean(angleChanges) : 0;

    const xs = mouseMoves.map((e) => e.x);
    const ys = mouseMoves.map((e) => e.y);
    features.x_range = Math.max(...xs) - Math.min(...xs);
    features.y_range = Math.max(...ys) - Math.min(...ys);
  } else {
    features.mouse_speed       = 0;
    features.mouse_variance    = 0;
    features.mouse_max_dist    = 0;
    features.mouse_path_len    = 0;
    features.direction_changes = 0;
    features.avg_angle_change  = 0;
    features.x_range           = 0;
    features.y_range           = 0;
  }

  // ── CLICK FEATURES ────────────────────────────────────────────────
  if (clicks.length > 1) {
    const sortedClicks = [...clicks].sort((a, b) => a.timestamp - b.timestamp);
    const ct = [];
    for (let i = 1; i < sortedClicks.length; i++) {
      ct.push(sortedClicks[i].timestamp - sortedClicks[i - 1].timestamp);
    }
    features.click_interval_mean = mean(ct);
    features.click_interval_std  = std(ct);
    features.rapid_clicks        = ct.filter((t) => t < 300).length;
  } else {
    features.click_interval_mean = 0;
    features.click_interval_std  = 0;
    features.rapid_clicks        = 0;
  }

  // ── TYPING & INTENSITY FEATURES ───────────────────────────────────
  features.typing_speed       = features.keystrokes / 5.0;
  features.click_rate         = features.clicks / 5.0;
  features.movement_intensity = features.mouse_speed * features.mouse_moves;
  features.click_intensity    = features.clicks / (features.mouse_moves + 1);

  // ── TIME GAP FEATURES ─────────────────────────────────────────────
  const timestamps = [...events].map((e) => e.timestamp).sort((a, b) => a - b);

  if (timestamps.length > 1) {
    const dt = [];
    for (let i = 1; i < timestamps.length; i++) dt.push(timestamps[i] - timestamps[i - 1]);
    features.avg_time_gap = mean(dt);
    features.std_time_gap = std(dt);
    features.max_time_gap = Math.max(...dt);
    features.pauses       = dt.filter((g) => g > 1000).length;
    features.micro_pauses = dt.filter((g) => g > 200).length;
  } else {
    features.avg_time_gap = 0;
    features.std_time_gap = 0;
    features.max_time_gap = 0;
    features.pauses       = 0;
    features.micro_pauses = 0;
  }

  // ── BURSTINESS ────────────────────────────────────────────────────
  features.burstiness = features.mouse_moves / (features.pauses + 1);

  return features;
}

// ── MATH HELPERS (match numpy behaviour) ─────────────────────────────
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
 * Extract features from the most recent WINDOW_MS of the event buffer.
 * Called every 2s by server.js.
 */
export function extractFromBuffer(buffer) {
  const now    = Date.now();
  const window = buffer.filter((e) => e.timestamp >= now - WINDOW_MS);
  if (window.length < 5) return null;
  return extractFeatures(window);
}

/**
 * Returns the ordered feature array matching notebook's X.columns order.
 */
export const FEATURE_ORDER = [
  "mouse_moves", "clicks", "keystrokes", "scrolls",
  "event_density", "mouse_ratio", "key_ratio", "click_ratio", "scroll_ratio",
  "mouse_speed", "mouse_variance", "mouse_max_dist", "mouse_path_len",
  "direction_changes", "avg_angle_change", "x_range", "y_range",
  "click_interval_mean", "click_interval_std", "rapid_clicks",
  "typing_speed", "click_rate", "movement_intensity", "click_intensity",
  "avg_time_gap", "std_time_gap", "max_time_gap",
  "pauses", "micro_pauses", "burstiness",
];

export function toFeatureArray(featureObj) {
  return FEATURE_ORDER.map((k) => featureObj[k] ?? 0);
}