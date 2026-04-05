import { useState, useRef, useCallback, useEffect } from "react";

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

interface PlaylistHook {
  playlists: Playlist[];
  currentPlaylistId: string | null;
  currentTrackIndex: number;
  currentTrack: Track | null;
  shuffle: boolean;
  repeat: boolean;
  playTrack: (playlistId: string, trackIndex: number) => void;
  playNext: () => void;
  playPrev: () => void;
  playAll: (playlistId: string) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  createPlaylist: (name: string) => void;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, name: string) => void;
  addCurrentPage: (playlistId: string) => void;
  removeTrack: (playlistId: string, trackId: string) => void;
  load: () => void;
}

export const PlaylistFab = ({ playlist, onNavigate: _onNavigate }: { playlist: PlaylistHook; onNavigate?: (url: string) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedPl, setExpandedPl] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const newInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const isDragging = useRef(false);
  const fabPos = useRef({ x: 0, y: 0 });

  const toggle = useCallback(() => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) playlist.load();
  }, [isOpen, playlist]);

  // Position panel near FAB
  useEffect(() => {
    if (!isOpen || !fabRef.current || !panelRef.current) return;
    const fabRect = fabRef.current.getBoundingClientRect();
    const panel = panelRef.current;
    const panelW = 340;
    const panelH = panel.offsetHeight || 400;

    let left = fabRect.left - panelW + fabRect.width;
    let top = fabRect.top - panelH - 8;

    if (left < 8) left = 8;
    if (left + panelW > window.innerWidth - 8)
      left = window.innerWidth - panelW - 8;
    if (top < 40) top = fabRect.bottom + 8;

    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }, [isOpen, playlist.playlists]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        fabRef.current &&
        !fabRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isOpen]);

  // FAB drag
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      isDragging.current = false;
      const fab = fabRef.current!;
      const startX = e.clientX;
      const startY = e.clientY;
      const offsetX = e.clientX - fab.getBoundingClientRect().left;
      const offsetY = e.clientY - fab.getBoundingClientRect().top;
      fab.setPointerCapture(e.pointerId);

      const onMove = (me: PointerEvent) => {
        const dx = me.clientX - startX;
        const dy = me.clientY - startY;
        if (!isDragging.current && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
          isDragging.current = true;
        }
        if (isDragging.current) {
          fabPos.current = {
            x: me.clientX - offsetX,
            y: me.clientY - offsetY,
          };
          fab.style.left = `${fabPos.current.x}px`;
          fab.style.top = `${fabPos.current.y}px`;
          fab.style.right = "auto";
          fab.style.bottom = "auto";
        }
      };

      const onUp = () => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        if (!isDragging.current) {
          toggle();
        }
      };

      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
    },
    [toggle]
  );

  const handleCreatePlaylist = () => {
    setCreatingNew(true);
    setTimeout(() => newInputRef.current?.focus(), 50);
  };

  const submitNewPlaylist = () => {
    const val = newInputRef.current?.value.trim();
    if (val) {
      playlist.createPlaylist(val);
    }
    setCreatingNew(false);
  };

  const startRename = (plId: string, currentName: string) => {
    setRenamingId(plId);
    setTimeout(() => {
      if (renameInputRef.current) {
        renameInputRef.current.value = currentName;
        renameInputRef.current.focus();
        renameInputRef.current.select();
      }
    }, 50);
  };

  const submitRename = () => {
    const val = renameInputRef.current?.value.trim();
    if (val && renamingId) {
      playlist.renamePlaylist(renamingId, val);
    }
    setRenamingId(null);
  };

  return (
    <>
      {/* FAB */}
      <button
        ref={fabRef}
        className={`fab ${isOpen ? "open" : ""}`}
        onPointerDown={handlePointerDown}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        </svg>
      </button>

      {/* Panel */}
      <div ref={panelRef} className={`panel ${isOpen ? "visible" : ""}`}>
        <div className="panel-header">
          <span>Playlists</span>
          <div className="panel-controls">
            <button
              className="icon-btn"
              onClick={playlist.playPrev}
              title="Previous"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="19 20 9 12 19 4" />
                <rect x="5" y="4" width="2" height="16" />
              </svg>
            </button>
            <button
              className="icon-btn"
              onClick={playlist.playNext}
              title="Next"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 4 15 12 5 20" />
                <rect x="17" y="4" width="2" height="16" />
              </svg>
            </button>
            <button
              className={`icon-btn ${playlist.shuffle ? "active" : ""}`}
              onClick={playlist.toggleShuffle}
              title="Shuffle"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
              </svg>
            </button>
            <button
              className={`icon-btn ${playlist.repeat ? "active" : ""}`}
              onClick={playlist.toggleRepeat}
              title="Repeat"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M17 1l4 4-4 4" />
                <path d="M3 11V9a4 4 0 014-4h14" />
                <path d="M7 23l-4-4 4-4" />
                <path d="M21 13v2a4 4 0 01-4 4H3" />
              </svg>
            </button>
          </div>
        </div>

        <div className="panel-body">
          {playlist.playlists.map((pl, plIdx) => (
            <div
              key={pl.id}
              className="playlist-item"
              style={{ animationDelay: `${plIdx * 0.05}s` }}
            >
              <div
                className="playlist-header"
                onClick={() =>
                  setExpandedPl(expandedPl === pl.id ? null : pl.id)
                }
              >
                <span
                  className={`chevron ${expandedPl === pl.id ? "expanded" : ""}`}
                >
                  &#9654;
                </span>
                {renamingId === pl.id ? (
                  <input
                    ref={renameInputRef}
                    className="tb-input"
                    style={{ margin: 0, width: "100%" }}
                    onBlur={submitRename}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") submitRename();
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span
                    className={`playlist-name ${
                      playlist.currentPlaylistId === pl.id ? "playing" : ""
                    }`}
                  >
                    {pl.name}
                  </span>
                )}
                <span className="playlist-count">
                  {pl.tracks.length}
                </span>
                <div
                  className="playlist-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="icon-btn"
                    onClick={() => playlist.playAll(pl.id)}
                    title="Play All"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <polygon points="5 3 19 12 5 21" />
                    </svg>
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => startRename(pl.id, pl.name)}
                    title="Rename"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M17 3l4 4L7 21H3v-4L17 3z" />
                    </svg>
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => playlist.deletePlaylist(pl.id)}
                    title="Delete"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" />
                    </svg>
                  </button>
                </div>
              </div>

              <div
                className={`track-list ${expandedPl === pl.id ? "expanded" : ""}`}
              >
                {pl.tracks.map((track, tIdx) => (
                  <div
                    key={track.id}
                    className={`track ${
                      playlist.currentPlaylistId === pl.id &&
                      playlist.currentTrackIndex === tIdx
                        ? "playing"
                        : ""
                    }`}
                    onClick={() => playlist.playTrack(pl.id, tIdx)}
                  >
                    <span className="track-title">{track.title}</span>
                    <button
                      className="track-remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        playlist.removeTrack(pl.id, track.id);
                      }}
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10">
                        <line
                          x1="1"
                          y1="1"
                          x2="9"
                          y2="9"
                          stroke="currentColor"
                          strokeWidth="1.2"
                        />
                        <line
                          x1="9"
                          y1="1"
                          x2="1"
                          y2="9"
                          stroke="currentColor"
                          strokeWidth="1.2"
                        />
                      </svg>
                    </button>
                  </div>
                ))}
                <button
                  className="add-current"
                  onClick={(e) => {
                    e.stopPropagation();
                    playlist.addCurrentPage(pl.id);
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Add current page
                </button>
              </div>
            </div>
          ))}

          {creatingNew ? (
            <input
              ref={newInputRef}
              className="tb-input"
              placeholder="Playlist name..."
              onBlur={submitNewPlaylist}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitNewPlaylist();
                if (e.key === "Escape") setCreatingNew(false);
              }}
            />
          ) : (
            <button className="new-playlist" onClick={handleCreatePlaylist}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              New Playlist
            </button>
          )}
        </div>

        {playlist.currentTrack && (
          <div className="now-playing">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="#ff4757"
            >
              <polygon points="5 3 19 12 5 21" />
            </svg>
            <span className="np-title">{playlist.currentTrack.title}</span>
          </div>
        )}
      </div>
    </>
  );
};
