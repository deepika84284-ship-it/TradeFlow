import { useEffect, useState } from "react";
import API_URL from "../api";

export function BackendTest() {
  const [message, setMessage] = useState("Connecting...");

  useEffect(() => {
    fetch(`${API_URL}/`)
      .then((response) => response.json())
      .then((data) => setMessage(data.message))
      .catch(() => setMessage("Backend Connection Failed"));
  }, []);

  return (
    <div className="fixed bottom-3 right-3 z-40 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur">
      <h2 className="m-0">{message}</h2>
    </div>
  );
}

export default BackendTest;
