export default function InterventionModel({ modal, setModal }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50">
      <div className="bg-gray-900 p-6 rounded-lg w-full max-w-md shadow-lg text-center">
        <div className="text-green-400 font-bold mb-2">ZenFlow Intervention</div>
        <p className="mb-4">{modal.text}</p>
        <div className="bg-gray-800 p-4 rounded mb-4">
          <div className="font-bold">{modal.flight}</div>
          <div>{modal.departure}</div>
        </div>
        <button onClick={() => setModal(null)} className="w-full bg-green-600 hover:bg-green-500 p-2 rounded">
          {modal.buttonText}
        </button>
      </div>
    </div>
  );
}