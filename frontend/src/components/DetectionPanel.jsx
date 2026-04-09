export default function DetectionPanel({ erraticScore, rageClicks, backspaces, dwell }) {
  return (
    <div className="bg-gray-800 p-4 rounded-lg w-full max-w-lg mt-4 shadow-lg">
      <h2 className="text-lg font-bold mb-2">ZenFlow Detection Panel</h2>
      <div className="flex justify-between">
        <div>Erratic Score: {erraticScore}</div>
        <div>Rage Clicks: {rageClicks}</div>
        <div>Backspaces: {backspaces}</div>
        <div>Dwell: {dwell}s</div>
      </div>
    </div>
  );
}