/**
 * ZenFlow Emotion Engine
 * ──────────────────────
 * ⚠️  INTEGRATION POINT — replace predictEmotion() with your friend's model.
 *
 * Output contract:
 * {
 *   emotion:     "frustration" | "confusion" | "focus" | "idle",
 *   confidence:  0.0–1.0,
 *   scores: {
 *     frustration: 0.0–1.0,
 *     confusion:   0.0–1.0,
 *     focus:       0.0–1.0,
 *     idle:        0.0–1.0,
 *   },
 *   erraticScore: 0.0–1.0
 * }
 */

// ── UI ACTION MAP ────────────────────────────────────────────────────
export const UI_ACTIONS = {
  frustration: {
    action:   "show_zen_modal",
    severity: "high",
    message:  "We see your flight to Chicago was canceled. Take a breath.",
    cta:      "Instantly claim your next seat — no booking reference needed",
    ctaLabel: "Claim Next Available Flight →",
  },
  confusion: {
    action:   "show_contextual_help",
    severity: "medium",
    message:  "Need help? We can guide you step by step.",
    cta:      "Let us find your options automatically",
    ctaLabel: "Show Me My Options",
  },
  focus: {
    action:   "remove_distractions",
    severity: "low",
    message:  null,
    cta:      null,
    ctaLabel: null,
  },
  idle: {
    action:   "gentle_nudge",
    severity: "low",
    message:  "Still looking? We have 4 seats left on the next flight.",
    cta:      null,
    ctaLabel: null,
  },
};

/**
 * REPLACE THIS FUNCTION WITH YOUR FRIEND'S MODEL
 */
function predictEmotion(features) {
  // Placeholder heuristic — replace with actual model call
  return ruleBasedHeuristic(features);
}

function ruleBasedHeuristic(f) {
  const frustrationScore = clamp(
    f.rage_click_ratio  * 3.0 +
    f.backspace_ratio   * 2.0 +
    f.erratic_ratio     * 1.5 +
    (f.burstiness > 10 ? 0.3 : 0) +
    (f.rage_clicks > 2  ? 0.4 : 0)
  );

  const confusionScore = clamp(
    (f.pauses / 5)          * 2.0 +
    (f.stop_start / 5)      * 1.5 +
    (f.direction_changes / 20) * 1.5 +
    f.erratic_ratio         * 1.0 +
    (f.micro_pauses / 10)   * 0.5
  );

  const focusScore = clamp(
    f.movement_consistency  * 1.5 +
    f.interaction_diversity * 1.5 +
    (f.pauses === 0 ? 0.5 : 0) +
    (f.rage_clicks === 0 ? 0.3 : 0)
  );

  const idleScore = clamp(
    f.event_density < 10 ? 1.0 : 0
  );

  const raw = { frustration: frustrationScore, confusion: confusionScore, focus: focusScore, idle: idleScore };
  const scores = softmax(raw);
  const emotion    = argmax(scores);
  const confidence = scores[emotion];
  const erraticScore = clamp(frustrationScore * 0.6 + confusionScore * 0.4);

  return { emotion, confidence, scores, erraticScore };
}

/**
 * Attach UI action to prediction result.
 */
export function classify(features) {
  const prediction = predictEmotion(features);
  const uiAction   = UI_ACTIONS[prediction.emotion] || UI_ACTIONS.idle;
  return { ...prediction, uiAction };
}

// ── HELPERS ──────────────────────────────────────────────────────────
function clamp(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }

function softmax(obj) {
  const keys   = Object.keys(obj);
  const vals   = keys.map((k) => obj[k]);
  const expSum = vals.reduce((s, v) => s + Math.exp(v), 0);
  const out    = {};
  keys.forEach((k) => { out[k] = Math.exp(obj[k]) / expSum; });
  return out;
}

function argmax(obj) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1])[0][0];
}