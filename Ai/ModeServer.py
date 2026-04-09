"""
ZenFlow Model Server
────────────────────
Loads your friend's emotion_model.pkl and serves predictions via HTTP.
The Node.js backend calls this server for every 5-second window.

Usage:
    pip install flask joblib scikit-learn numpy
    python model_server.py

Endpoint:
    POST http://localhost:8000/predict
    Body: { "features": { ...30 feature keys... } }

Response:
    {
        "emotion":    "frustration",   # or confusion / focus
        "confidence": 0.87,
        "scores": {
            "frustration": 0.87,
            "confusion":   0.08,
            "focus":       0.05
        }
    }
"""

from flask import Flask, request, jsonify
import joblib
import numpy as np
import os

app = Flask(__name__)

# ── Load model ─────────────────────────────────────────────────────────
MODEL_PATH = os.environ.get("MODEL_PATH", "./emotion_model.pkl")

print(f"Loading model from: {MODEL_PATH}")
model = joblib.load(MODEL_PATH)
print(f"✅ Model loaded: {type(model).__name__}")

# ── MUST match notebook's X.columns order exactly ─────────────────────
# These are the columns after: X = df.drop(columns=['emotion','user_id','start'])
FEATURE_ORDER = [
    "mouse_moves", "clicks", "keystrokes", "scrolls",
    "event_density", "mouse_ratio", "key_ratio", "click_ratio", "scroll_ratio",
    "mouse_speed", "mouse_variance", "mouse_max_dist", "mouse_path_len",
    "direction_changes", "avg_angle_change", "x_range", "y_range",
    "click_interval_mean", "click_interval_std", "rapid_clicks",
    "typing_speed", "click_rate", "movement_intensity", "click_intensity",
    "avg_time_gap", "std_time_gap", "max_time_gap",
    "pauses", "micro_pauses", "burstiness",
]

# Class names in the order the model was trained (sklearn label order)
CLASSES = ["confusion", "focus", "frustration"]  # alphabetical — sklearn default


@app.route("/predict", methods=["POST"])
def predict():
    try:
        data     = request.get_json(force=True)
        features = data.get("features", {})

        # Build feature vector in correct order (fill missing with 0)
        feature_vector = [float(features.get(k, 0)) for k in FEATURE_ORDER]
        X = np.array([feature_vector])

        # Predict
        predicted_class = model.predict(X)[0]           # e.g. "frustration"
        proba           = model.predict_proba(X)[0]     # array of probabilities

        # Map probabilities to class names
        classes = list(model.classes_)                  # actual order from training
        scores  = {cls: round(float(p), 4) for cls, p in zip(classes, proba)}

        confidence = float(max(proba))

        return jsonify({
            "emotion":    predicted_class,
            "confidence": round(confidence, 4),
            "scores":     scores,
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status":  "ok",
        "model":   type(model).__name__,
        "classes": list(model.classes_),
        "features": len(FEATURE_ORDER),
    })


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    print(f"\n🧠 ZenFlow Model Server running on http://localhost:{port}")
    print(f"   Classes : {list(model.classes_)}")
    print(f"   Features: {len(FEATURE_ORDER)}\n")
    app.run(host="0.0.0.0", port=port, debug=False)