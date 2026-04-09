// import { useState, useRef, useEffect } from "react";

// export default function FlightForm({ setErraticScore, setRageClicks, setBackspaces, setDwell, socket }) {
//   const [ticket, setTicket] = useState("");
//   const startTimeRef = useRef(Date.now());

//   const logEvent = (type, key=null) => {
//     socket.emit("log_event", { type, key, timestamp: Date.now() });
//   }

//   const handleKeyDown = (e) => {
//     if(e.key === "Backspace") setBackspaces(prev => prev + 1);
//     logEvent("keydown", e.key);
//     setErraticScore(prev => prev + 1); // demo simulation
//   };

//   const handleClick = () => {
//     logEvent("click");
//     setRageClicks(prev => prev + 1);
//     setErraticScore(prev => prev + 15); // demo simulation
//   };

//   useEffect(() => {
//     const interval = setInterval(() => {
//       setDwell(Math.floor((Date.now() - startTimeRef.current)/1000));
//     }, 1000);
//     return () => clearInterval(interval);
//   }, []);

//   return (
//     <div className="bg-gray-800 p-6 rounded-lg w-full max-w-lg shadow-lg">
//       <div className="text-red-500 mb-2">Flight CS 2847 canceled — rebook below</div>
//       <input type="text" placeholder="Booking Reference" className="w-full p-2 rounded my-2 bg-gray-700 text-white"/>
//       <input type="text" placeholder="Frequent Flyer No." className="w-full p-2 rounded my-2 bg-gray-700 text-white"/>
//       <input
//         type="text"
//         placeholder="13-Digit Ticket Number"
//         value={ticket}
//         onChange={e => setTicket(e.target.value)}
//         onKeyDown={handleKeyDown}
//         className="w-full p-2 rounded my-2 bg-gray-700 text-white"
//       />
//       <button onClick={handleClick} className="w-full bg-blue-600 hover:bg-blue-500 p-2 rounded mt-4">
//         Find Available Flights →
//       </button>
//     </div>
//   );
// }





/**
 * AirlineForm
 * ───────────
 * The standard "stressful" airline rebooking form.
 * This is intentionally complex — to demonstrate what ZenFlow SAVES Sarah from.
 *
 * Props:
 *   fieldProps(name) → spread on input for focus/blur tracking
 *   dimmed           → true when ZenModal is active
 */

import React, { useState } from "react";

export function Form({ fieldProps, dimmed }) {
  const [form, setForm] = useState({
    ticketNumber:    "",
    frequentFlyer:   "",
    lastName:        "",
    origin:          "LAX",
    destination:     "ORD",
    date:            "",
    class:           "economy",
    flexFare:        false,
    newsletter:      false,
  });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const inputStyle = {
    width:        "100%",
    background:   "rgba(255,255,255,0.04)",
    border:       "1px solid rgba(255,255,255,0.1)",
    borderRadius: "10px",
    padding:      "12px 16px",
    color:        "#e2e8f0",
    fontSize:     "14px",
    fontFamily:   "'DM Sans', sans-serif",
    transition:   "border-color 0.2s",
  };

  const labelStyle = {
    display:      "block",
    fontSize:     "11px",
    fontWeight:   500,
    color:        "#64748b",
    letterSpacing:"0.08em",
    textTransform:"uppercase",
    marginBottom: "6px",
  };

  const sectionStyle = {
    background:   "rgba(255,255,255,0.02)",
    border:       "1px solid rgba(255,255,255,0.06)",
    borderRadius: "16px",
    padding:      "24px",
    marginBottom: "16px",
    transition:   "opacity 0.3s ease",
    opacity:      dimmed ? 0.15 : 1,
  };

  return (
    <div style={{ transition: "all 0.3s ease" }}>

      {/* REQUIRED IDs SECTION */}
      <div style={sectionStyle}>
        <div style={{ fontSize: "13px", fontWeight: 600, color: "#d4a843", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
          <span>⚠</span> Required Information
        </div>

        <div style={{ display: "grid", gap: "16px" }}>
          {/* Ticket number — intentionally long/painful */}
          <div>
            <label style={labelStyle}>Ticket Number (13 digits) *</label>
            <input
              style={{
                ...inputStyle,
                fontFamily: "'JetBrains Mono', monospace",
                fontSize:   "15px",
                letterSpacing: "0.08em",
              }}
              placeholder="e.g. 0012345678901"
              maxLength={13}
              value={form.ticketNumber}
              onChange={set("ticketNumber")}
              {...(fieldProps ? fieldProps("ticketNumber") : {})}
            />
            {form.ticketNumber && form.ticketNumber.length < 13 && (
              <div style={{ fontSize: "11px", color: "#f97316", marginTop: "4px" }}>
                {13 - form.ticketNumber.length} more digits required
              </div>
            )}
          </div>

          {/* Frequent flyer */}
          <div>
            <label style={labelStyle}>Frequent Flyer Number *</label>
            <input
              style={inputStyle}
              placeholder="AA-XXXXXXXX"
              value={form.frequentFlyer}
              onChange={set("frequentFlyer")}
              {...(fieldProps ? fieldProps("frequentFlyer") : {})}
            />
          </div>

          {/* Last name */}
          <div>
            <label style={labelStyle}>Last Name (as on passport) *</label>
            <input
              style={inputStyle}
              placeholder="JOHNSON"
              value={form.lastName}
              onChange={set("lastName")}
              {...(fieldProps ? fieldProps("lastName") : {})}
            />
          </div>
        </div>
      </div>

      {/* FLIGHT DETAILS SECTION */}
      <div style={sectionStyle}>
        <div style={{ fontSize: "13px", fontWeight: 600, color: "#94a3b8", marginBottom: "20px" }}>
          ✈ Original Flight Details
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          <div>
            <label style={labelStyle}>Origin Airport</label>
            <select style={{ ...inputStyle, cursor: "pointer" }} value={form.origin} onChange={set("origin")}>
              <option value="LAX">LAX — Los Angeles</option>
              <option value="JFK">JFK — New York</option>
              <option value="SFO">SFO — San Francisco</option>
              <option value="MIA">MIA — Miami</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Destination</label>
            <select style={{ ...inputStyle, cursor: "pointer" }} value={form.destination} onChange={set("destination")}>
              <option value="ORD">ORD — Chicago O'Hare</option>
              <option value="MDW">MDW — Chicago Midway</option>
              <option value="BOS">BOS — Boston</option>
              <option value="DFW">DFW — Dallas</option>
            </select>
          </div>

          <div>
            <label style={labelStyle}>Original Travel Date</label>
            <input
              type="date"
              style={inputStyle}
              value={form.date}
              onChange={set("date")}
              {...(fieldProps ? fieldProps("date") : {})}
            />
          </div>

          <div>
            <label style={labelStyle}>Class of Service</label>
            <select style={{ ...inputStyle, cursor: "pointer" }} value={form.class} onChange={set("class")}>
              <option value="economy">Economy</option>
              <option value="premium">Premium Economy</option>
              <option value="business">Business</option>
              <option value="first">First Class</option>
            </select>
          </div>
        </div>
      </div>

      {/* PREFERENCES — intentionally overwhelming */}
      <div style={sectionStyle}>
        <div style={{ fontSize: "13px", fontWeight: 600, color: "#94a3b8", marginBottom: "20px" }}>
          Rebooking Preferences
        </div>

        <div style={{ display: "grid", gap: "12px" }}>
          {[
            { label: "Flexible fare (allows future changes)", key: "flexFare" },
            { label: "Sign me up for promotional offers", key: "newsletter" },
          ].map(({ label, key }) => (
            <label key={key} style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontSize: "13px", color: "#94a3b8" }}>
              <input
                type="checkbox"
                checked={form[key]}
                onChange={set(key)}
                style={{ width: "16px", height: "16px", accentColor: "#0d9488" }}
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      {/* SUBMIT BUTTON */}
      <button
        style={{
          width:        "100%",
          padding:      "16px",
          background:   dimmed
            ? "rgba(212,168,67,0.1)"
            : "linear-gradient(135deg, #b8862a, #d4a843)",
          border:       "none",
          borderRadius: "14px",
          color:        dimmed ? "#d4a843" : "#0a0f1e",
          fontSize:     "15px",
          fontWeight:   700,
          fontFamily:   "'DM Sans', sans-serif",
          cursor:       "pointer",
          letterSpacing:"0.03em",
          transition:   "all 0.2s ease",
          opacity:      dimmed ? 0.3 : 1,
        }}
      >
        {dimmed ? "Paused — ZenFlow Assisting" : "Find Alternative Flights →"}
      </button>
    </div>
  );
}