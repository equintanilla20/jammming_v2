import './Playlist.css';
import TrackList from '../TrackList/TrackList';

function Playlist({
  playlistName,
  playlistTracks,
  onNameChange,
  onRemove,
  onSave,
  isSaving = false,
}) {
  const handleNameChange = (event) => {
    onNameChange(event.target.value);
  };

  return (
    <div className="Playlist">
      <input
        type="text"
        value={playlistName}
        aria-label="Playlist name"
        onChange={handleNameChange}
      />
      <TrackList
        tracks={playlistTracks}
        onRemove={onRemove}
        isRemoval={true}
      />
      <button
        type="button"
        className="Playlist-save"
        onClick={onSave}
        disabled={isSaving}
      >
        SAVE TO SPOTIFY
      </button>
    </div>
  );
}

export default Playlist;
