/**
 * electron/preload.cjs の tubebox の代わり。ページの中で動く。保存先はメモリだけ。YouTube にはつながない。
 * @param {{ id: string, name: string, tracks: { id: string, url: string, title: string, thumbnail: string }[] }[]} playlists
 */
export function fakeDevice(playlists) {
  let count = 0;
  const id = () => `new-${(count += 1)}`;
  const of = (wanted) => playlists.find((one) => one.id === wanted);
  const nothing = async () => {};
  window.tubebox = {
    minimize: nothing, maximize: nothing, close: nothing, setMiniPlayer: nothing,
    toggleAlwaysOnTop: async () => true,
    getPlaylists: async () => structuredClone(playlists),
    createPlaylist: async (name) => { const made = { id: id(), name, tracks: [] }; playlists.push(made); return made; },
    deletePlaylist: async (wanted) => { playlists = playlists.filter((one) => one.id !== wanted); },
    renamePlaylist: async (wanted, name) => { of(wanted).name = name; },
    addTrack: async (wanted, track) => { const made = { id: id(), ...track }; of(wanted).tracks.push(made); return made; },
    removeTrack: async (wanted, track) => { of(wanted).tracks = of(wanted).tracks.filter((one) => one.id !== track); },
    reorderTracks: nothing,
  };
}
