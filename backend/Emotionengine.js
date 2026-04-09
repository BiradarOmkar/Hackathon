/**
 * ZenFlow Emotion Engine
 * Calls Python model server (model_server.py) → emotion_model.pkl
 * Falls back to heuristic if server is unreachable.
 */

import http from "http";

export const UI_ACTIONS = {
  frustration: {
    action: "show_zen_modal",
    severity: "high",
    message: "We see your flight to Chicago was canceled. Take a breath.",
    cta: "Instantly claim your next seat — no booking reference needed",
    ctaLabel: "Claim Next Available Flight →",
  },
  confusion: {
    action: "show_contextual_help",
    severity: "medium",
    message: "Need help? We can guide you step by step.",
    cta: "Let us find your options automatically",
    ctaLabel: "Show Me My Options",
  },
  focus: {
    action: "remove_distractions",
    severity: "low",
    message: null,
    cta: null,
    ctaLabel: null,
  },
  idle: {
    action: "gentle_nudge",
    severity: "low",
    message: "Still looking? We have 4 seats left on the next flight.",
    cta: null,
    ctaLabel: null,
  },
};

export async function classify(features) {
  try {
    const prediction = await callModelServer(features);
    const uiAction = UI_ACTIONS[prediction.emotion] || UI_ACTIONS.idle;
    return { ...prediction, uiAction };
  } catch (err) {
    console.warn(
      "[EmotionEngine] Model server unreachable — fallback heuristic:",
      err.message
    );
    const prediction = fallbackHeuristic(features);
    const uiAction = UI_ACTIONS[prediction.emotion] || UI_ACTIONS.idle;
    return { ...prediction, uiAction };
  }
}

function callModelServer(features) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ features });
    const options = {
      hostname: "localhost",
      port: 8000,
      path: "/predict",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          parsed.erraticScore = computeErraticScore(parsed.scores || {});
          resolve(parsed);
        } catch {
          reject(new Error("Invalid JSON from model server"));
        }
      });
    });

    req.on("error", reject);
    req.setTimeout(500, () => {
      req.destroy();
      reject(new Error("Model server timeout"));
    });

    req.write(body);
    req.end();
  });
}

function computeErraticScore(scores) {
  return Math.min(
    1,
    (scores.frustration || 0) * 0.6 + (scores.confusion || 0) * 0.4
  );
}

function fallbackHeuristic(f) {
  const fScore = clamp(
    (f.rapid_clicks / 5) * 2.5 +
      (f.direction_changes / 20) * 1.5 +
      (f.burstiness > 15 ? 0.4 : 0)
  );
  const cScore = clamp(
    (f.pauses / 5) * 2.0 +
      (f.micro_pauses / 10) * 1.0 +
      (f.max_time_gap > 2000 ? 0.4 : 0)
  );
  const focusScore = clamp(
    (f.event_density > 50 ? 0.4 : 0) +
      (f.pauses === 0 ? 0.4 : 0) +
      (f.rapid_clicks === 0 ? 0.3 : 0)
  );

  const raw = { frustration: fScore, confusion: cScore, focus: focusScore, idle: 0.1 };
  const scores = softmax(raw);
  const emotion = argmax(scores);
  return { emotion, confidence: scores[emotion], scores, erraticScore: computeErraticScore(scores) };
}

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function softmax(obj) {
  const keys = Object.keys(obj);
  const expSum = keys.reduce((sum, k) => sum + Math.exp(obj[k]), 0);
  const out = {};
  keys.forEach((k) => {
    out[k] = Math.exp(obj[k]) / expSum;
  });
  return out;
}

function argmax(obj) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1])[0][0];
}