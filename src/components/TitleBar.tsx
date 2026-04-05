import { useState } from "react";

const api = () => window.tubebox;

export const TitleBar = () => {
  const [isPinned, setIsPinned] = useState(false);
  const [isMini, setIsMini] = useState(false);

  const handlePin = async () => {
    const result = await api().toggleAlwaysOnTop();
    setIsPinned(result);
  };

  const handleMini = async () => {
    const next = !isMini;
    await api().setMiniPlayer(next);
    setIsMini(next);
    setIsPinned(next);
  };

  return (
    <div className="titlebar">
      <div className="titlebar-left">
        <div className="titlebar-logo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
          <span>TubeBox</span>
        </div>
        <button className={`tb-btn ${isPinned ? "active" : ""}`} onClick={handlePin} title="Always on Top">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v6M9 4l3 4 3-4" /><rect x="7" y="10" width="10" height="8" rx="1" />
          </svg>
        </button>
        <button className={`tb-btn ${isMini ? "active" : ""}`} onClick={handleMini} title="Mini Player">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="2" width="20" height="20" rx="2" /><rect x="11" y="11" width="11" height="11" rx="1" />
          </svg>
        </button>
      </div>
      <div className="titlebar-drag" />
      <div className="titlebar-controls">
        <button className="tb-btn" onClick={() => api().minimize()} title="Minimize">
          <svg width="10" height="1" viewBox="0 0 10 1"><rect width="10" height="1" fill="currentColor" /></svg>
        </button>
        <button className="tb-btn" onClick={() => api().maximize()} title="Maximize">
          <svg width="10" height="10" viewBox="0 0 10 10">
            <rect width="10" height="10" rx="1" fill="none" stroke="currentColor" strokeWidth="1" />
          </svg>
        </button>
        <button className="tb-btn close" onClick={() => api().close()} title="Close">
          <svg width="10" height="10" viewBox="0 0 10 10">
            <line x1="1" y1="1" x2="9" y2="9" stroke="currentColor" strokeWidth="1.2" />
            <line x1="9" y1="1" x2="1" y2="9" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
    </div>
  );
};
