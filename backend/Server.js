// const express = require("express");
// const http = require("http");
// const { Server } = require("socket.io");
// const axios = require("axios");
// const cors = require("cors");

// const app = express();
// app.use(cors());
// const server = http.createServer(app);
// const io = new Server(server, { cors: { origin: "*" } });

// let userEvents = {};

// io.on("connection", (socket) => {
//   console.log("User connected", socket.id);

//   socket.on("log_event", async (event) => {
//     if (!userEvents[socket.id]) userEvents[socket.id] = [];
//     userEvents[socket.id].push(event);

//     if(userEvents[socket.id].length >= 5){ // aggregate 5 events
//       const eventsToSend = userEvents[socket.id];
//       userEvents[socket.id] = [];

//       // Call ML model
//       try{
//         const res = await axios.post("http://localhost:5000/predict", { events: eventsToSend });
//         const prediction = res.data;
//         if(prediction.erratic_score > 0.7){
//           socket.emit("ui_action", {
//             action: "show_modal",
//             text: "Your flight was canceled! Next flight: 3 PM. Click to claim.",
//             button_text: "Claim Seat"
//           });
//         }
//       }catch(err){
//         console.error("ML API error", err);
//       }
//     }
//   });
// });

// server.listen(4000, ()=>console.log("Backend running on port 4000"));










/**
 * ZenFlow Backend Server
 * ──────────────────────
 * Express (REST) + ws (WebSocket) server
 *
 * WebSocket endpoint: ws://localhost:4000
 * REST endpoint:      POST http://localhost:4000/api/predict
 * Health check:       GET  http://localhost:4000/api/health
 */

import express from "express";
import http from "http";
// import WebSocket from "ws";
import cors from "cors";
import { v4 as uuidv4 } from "uuid";

import { WebSocketServer } from "ws";



import { extractFeatures, buildWindows, WINDOW_MS } from "./FeatureExtractor.js";
// import { classify } from "./emotionEngine.js";
import { classify } from "./Emotionengine.js";

// ── CONFIG ───────────────────────────────────────────────────────────
const PORT        = process.env.PORT || 4000;
const BUFFER_TTL  = 10_000; // keep events for 10s
const PREDICT_MS  = 2_000;  // run prediction every 2s

// ── APP SETUP ────────────────────────────────────────────────────────
const app    = express();
const server = http.createServer(app);

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "1mb" }));

// ── SESSION STORE ────────────────────────────────────────────────────
// sessionId → { buffer: Event[], lastPrediction, intervalId }
const sessions = new Map();

function getOrCreateSession(id) {
  if (!sessions.has(id)) {
    sessions.set(id, { buffer: [], lastPrediction: null, ws: null });
  }
  return sessions.get(id);
}

function pruneBuffer(buffer) {
  const cutoff = Date.now() - BUFFER_TTL;
  return buffer.filter((e) => e.timestamp >= cutoff);
}

// ── PREDICTION LOGIC ─────────────────────────────────────────────────
function runPrediction(session) {
  const buffer = pruneBuffer(session.buffer);
  session.buffer = buffer;

  if (buffer.length < 5) return null;

  // Latest 5-second window
  const now    = Date.now();
  const window = buffer.filter((e) => e.timestamp >= now - WINDOW_MS);

  if (window.length < 5) return null;

  const features   = extractFeatures(window);
  const prediction = classify(features);

  session.lastPrediction = prediction;
  return prediction;
}

// ── WEBSOCKET SERVER ──────────────────────────────────────────────────
const wss = new WebSocketServer({ server });
wss.on("connection", (ws, req) => {
  const sessionId = uuidv4();
  const session   = getOrCreateSession(sessionId);
  session.ws      = ws;

  console.log(`[WS] Client connected — session: ${sessionId}`);

  // Send session id to client
  ws.send(JSON.stringify({ type: "session_init", sessionId }));

  // Predict on interval
  const intervalId = setInterval(() => {
    if (ws.readyState !== WebSocket.OPEN) return;
    const prediction = runPrediction(session);
    if (prediction) {
      ws.send(
        JSON.stringify({
          type: "prediction",
          sessionId,
          timestamp: Date.now(),
          ...prediction,
        })
      );
    }
  }, PREDICT_MS);

  // Handle incoming messages
  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw);

      if (msg.type === "events") {
        // Batch of events from frontend
        const events = (msg.events || []).map((e) => ({
          ...e,
          timestamp: e.timestamp || Date.now(),
        }));
        session.buffer.push(...events);
        // Keep buffer from growing unbounded
        if (session.buffer.length > 2000) {
          session.buffer = session.buffer.slice(-1000);
        }
      }

      if (msg.type === "ping") {
        ws.send(JSON.stringify({ type: "pong", ts: Date.now() }));
      }
    } catch (err) {
      console.error("[WS] Parse error:", err.message);
    }
  });

  ws.on("close", () => {
    clearInterval(intervalId);
    sessions.delete(sessionId);
    console.log(`[WS] Client disconnected — session: ${sessionId}`);
  });

  ws.on("error", (err) => {
    clearInterval(intervalId);
    console.error(`[WS] Error on session ${sessionId}:`, err.message);
  });
});

// ── REST ENDPOINTS ────────────────────────────────────────────────────

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", sessions: sessions.size, ts: Date.now() });
});

// One-shot HTTP prediction (fallback / testing)
app.post("/api/predict", (req, res) => {
  const { events } = req.body;
  if (!Array.isArray(events) || events.length < 3) {
    return res.status(400).json({ error: "Need at least 3 events" });
  }
  try {
    const features   = extractFeatures(events);
    const prediction = classify(features);
    res.json({ success: true, ...prediction, features });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get current session state (debug)
app.get("/api/session/:id", (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: "Session not found" });
  res.json({
    bufferSize:      session.buffer.length,
    lastPrediction:  session.lastPrediction,
  });
});

// ── START ─────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n🧘 ZenFlow Backend running`);
  console.log(`   REST : http://localhost:${PORT}/api`);
  console.log(`   WS   : ws://localhost:${PORT}\n`);
});