import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import FlightForm from "./Form";
import DetectionPanel from "./DetectionPanel";
import InterventionModal from "./InterventionModel";

function Demo() {
  const [socket] = useState(io("http://localhost:4000"));
  const [modal, setModal] = useState(null);
  const [erraticScore, setErraticScore] = useState(0);
  const [rageClicks, setRageClicks] = useState(0);
  const [backspaces, setBackspaces] = useState(0);
  const [dwell, setDwell] = useState(0);

  useEffect(() => {
    socket.on("ui_action", (data) => setModal(data));
    return () => socket.disconnect();
  }, [socket]);

  useEffect(() => {
    if(erraticScore > 70){  // demo threshold
      setModal({
        text: "Sarah, we've got you. No booking reference needed — we located your reservation.",
        flight: "ORD → CHI",
        departure: "3:00 PM - Gate B14",
        buttonText: "Claim My Seat — No Form Needed"
      });
    }
  }, [erraticScore]);

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center p-4">
      <h1 className="text-3xl font-bold my-4">Sarah's Rebooking Experience</h1>
      <FlightForm
        setErraticScore={setErraticScore}
        setRageClicks={setRageClicks}
        setBackspaces={setBackspaces}
        setDwell={setDwell}
        socket={socket}
      />
      <DetectionPanel erraticScore={erraticScore} rageClicks={rageClicks} backspaces={backspaces} dwell={dwell}/>
      {modal && <InterventionModal modal={modal} setModal={setModal} />}
    </div>
  );
}

export default Demo;