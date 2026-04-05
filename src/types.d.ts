interface TubeBoxAPI {
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  close: () => Promise<void>;
  toggleAlwaysOnTop: () => Promise<boolean>;
  setMiniPlayer: (enabled: boolean) => Promise<void>;
  getPlaylists: () => Promise<Playlist[]>;
  createPlaylist: (name: string) => Promise<Playlist>;
  deletePlaylist: (id: string) => Promise<void>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  addTrack: (
    playlistId: string,
    track: { url: string; title: string; thumbnail: string }
  ) => Promise<Track>;
  removeTrack: (playlistId: string, trackId: string) => Promise<void>;
  reorderTracks: (playlistId: string, trackIds: string[]) => Promise<void>;
}

interface Track {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
}

interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
}

declare global {
  interface Window {
    tubebox: TubeBoxAPI;
  }
}

export {};
