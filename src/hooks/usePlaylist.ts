import { useState, useCallback, useEffect, RefObject } from "react";

export interface Track {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
}

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
}

const api = () => window.tubebox;

export const usePlaylist = (webviewRef: RefObject<HTMLWebViewElement | null>) => {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [currentPlaylistId, setCurrentPlaylistId] = useState<string | null>(null);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [shuffleOrder, setShuffleOrder] = useState<number[]>([]);
  const [shuffleIndex, setShuffleIndex] = useState(-1);

  const load = useCallback(async () => {
    const pls = await api().getPlaylists();
    setPlaylists(pls || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const generateShuffleOrder = (length: number) => {
    const arr = Array.from({ length }, (_, i) => i);
    for (let j = arr.length - 1; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [arr[j], arr[k]] = [arr[k], arr[j]];
    }
    return arr;
  };

  const navigateTo = useCallback((url: string) => {
    const wv = webviewRef.current as any;
    if (wv && wv.loadURL) {
      wv.loadURL(url);
    }
  }, [webviewRef]);

  const playTrack = useCallback(
    (playlistId: string, trackIndex: number) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || trackIndex < 0 || trackIndex >= pl.tracks.length) return;
      setCurrentPlaylistId(playlistId);
      setCurrentTrackIndex(trackIndex);
      navigateTo(pl.tracks[trackIndex].url);
    },
    [playlists, navigateTo]
  );

  const playNext = useCallback(() => {
    const pl = playlists.find((p) => p.id === currentPlaylistId);
    if (!pl || pl.tracks.length === 0) return;

    if (shuffle) {
      const nextIdx = shuffleIndex + 1;
      if (nextIdx >= shuffleOrder.length) {
        if (repeat) {
          const newOrder = generateShuffleOrder(pl.tracks.length);
          setShuffleOrder(newOrder);
          setShuffleIndex(0);
          playTrack(currentPlaylistId!, newOrder[0]);
        }
        return;
      }
      setShuffleIndex(nextIdx);
      playTrack(currentPlaylistId!, shuffleOrder[nextIdx]);
    } else {
      const next = currentTrackIndex + 1;
      if (next >= pl.tracks.length) {
        if (repeat) playTrack(currentPlaylistId!, 0);
        return;
      }
      playTrack(currentPlaylistId!, next);
    }
  }, [playlists, currentPlaylistId, currentTrackIndex, shuffle, repeat, shuffleOrder, shuffleIndex, playTrack]);

  const playPrev = useCallback(() => {
    const pl = playlists.find((p) => p.id === currentPlaylistId);
    if (!pl || pl.tracks.length === 0) return;

    if (shuffle) {
      const prevIdx = Math.max(0, shuffleIndex - 1);
      setShuffleIndex(prevIdx);
      playTrack(currentPlaylistId!, shuffleOrder[prevIdx]);
    } else {
      const prev = currentTrackIndex - 1 < 0 ? pl.tracks.length - 1 : currentTrackIndex - 1;
      playTrack(currentPlaylistId!, prev);
    }
  }, [playlists, currentPlaylistId, currentTrackIndex, shuffle, shuffleOrder, shuffleIndex, playTrack]);

  const playAll = useCallback(
    (playlistId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || pl.tracks.length === 0) return;
      if (shuffle) {
        const order = generateShuffleOrder(pl.tracks.length);
        setShuffleOrder(order);
        setShuffleIndex(0);
        playTrack(playlistId, order[0]);
      } else {
        playTrack(playlistId, 0);
      }
    },
    [playlists, shuffle, playTrack]
  );

  const toggleShuffle = useCallback(() => {
    const next = !shuffle;
    setShuffle(next);
    if (next && currentPlaylistId) {
      const pl = playlists.find((p) => p.id === currentPlaylistId);
      if (pl) {
        const order = generateShuffleOrder(pl.tracks.length);
        setShuffleOrder(order);
        setShuffleIndex(order.indexOf(currentTrackIndex));
      }
    }
  }, [shuffle, currentPlaylistId, playlists, currentTrackIndex]);

  const toggleRepeat = useCallback(() => setRepeat((r) => !r), []);

  const createPlaylist = useCallback(async (name: string) => {
    await api().createPlaylist(name);
    await load();
  }, [load]);

  const deletePlaylist = useCallback(async (playlistId: string) => {
    if (currentPlaylistId === playlistId) {
      setCurrentPlaylistId(null);
      setCurrentTrackIndex(-1);
    }
    await api().deletePlaylist(playlistId);
    await load();
  }, [load, currentPlaylistId]);

  const renamePlaylist = useCallback(async (playlistId: string, name: string) => {
    await api().renamePlaylist(playlistId, name);
    await load();
  }, [load]);

  const addCurrentPage = useCallback(async (playlistId: string) => {
    const wv = webviewRef.current as any;
    if (!wv) return;

    try {
      const url = wv.getURL();
      if (!url || !url.includes("watch")) return;

      const title = await wv.executeJavaScript("document.title.replace(' - YouTube', '').trim()");
      const videoIdMatch = url.match(/[?&]v=([^&]+)/);
      const videoId = videoIdMatch ? videoIdMatch[1] : "";
      const thumbnail = videoId ? `https://img.youtube.com/vi/${videoId}/default.jpg` : "";

      await api().addTrack(playlistId, { url, title: title || videoId, thumbnail });
      await load();
    } catch (e) {
      console.error("Failed to add current page:", e);
    }
  }, [load, webviewRef]);

  const removeTrack = useCallback(async (playlistId: string, trackId: string) => {
    await api().removeTrack(playlistId, trackId);
    await load();
  }, [load]);

  // Video end detection — poll the webview
  useEffect(() => {
    if (!currentPlaylistId) return;

    const interval = setInterval(async () => {
      const wv = webviewRef.current as any;
      if (!wv || !wv.executeJavaScript) return;
      try {
        const ended = await wv.executeJavaScript(
          "(function(){ var v = document.querySelector('video'); return v ? v.ended : false; })()"
        );
        if (ended) {
          playNext();
        }
      } catch {
        // webview not ready
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [currentPlaylistId, playNext, webviewRef]);

  const currentTrack = (() => {
    if (!currentPlaylistId) return null;
    const pl = playlists.find((p) => p.id === currentPlaylistId);
    if (!pl || currentTrackIndex < 0 || currentTrackIndex >= pl.tracks.length) return null;
    return pl.tracks[currentTrackIndex];
  })();

  return {
    playlists, currentPlaylistId, currentTrackIndex, currentTrack,
    shuffle, repeat, load, playTrack, playNext, playPrev, playAll,
    toggleShuffle, toggleRepeat, createPlaylist, deletePlaylist,
    renamePlaylist, addCurrentPage, removeTrack,
  };
};
