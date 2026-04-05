import { useRef, useCallback } from "react";
import { TitleBar } from "./components/TitleBar";
import { PlaylistFab } from "./components/PlaylistFab";
import { usePlaylist } from "./hooks/usePlaylist";

const App = () => {
  const webviewRef = useRef<HTMLWebViewElement>(null);
  const playlist = usePlaylist(webviewRef);

  const handleNavigate = useCallback((url: string) => {
    const wv = webviewRef.current;
    if (wv) {
      const target = url.startsWith("http") ? url : `https://${url}`;
      (wv as any).loadURL(target);
    }
  }, []);

  return (
    <div className="app">
      <TitleBar />
      <div className="youtube-area">
        <webview
          ref={webviewRef as any}
          src="https://www.youtube.com"
          style={{ width: "100%", height: "100%" }}
          // @ts-ignore — Electron webview attributes
          allowpopups="true"
          partition="persist:youtube"
        />
      </div>
      <PlaylistFab playlist={playlist} onNavigate={handleNavigate} />
    </div>
  );
};

export default App;
