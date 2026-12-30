import './TrackList.css';
import Track from '../Track/Track';

function TrackList({ tracks = [], onAdd, onRemove, isRemoval = false }) {
  return (
    <div className="TrackList">
      {tracks.map((track) => (
        <Track
          key={track.id}
          track={track}
          onAdd={onAdd}
          onRemove={onRemove}
          isRemoval={isRemoval}
        />
      ))}
    </div>
  );
}

export default TrackList;
