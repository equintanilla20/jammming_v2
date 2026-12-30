import './Track.css';

function Track({ track, onAdd, onRemove, isRemoval }) {
  const handleAdd = () => {
    onAdd(track);
  };

  const handleRemove = () => {
    onRemove(track);
  };

  return (
    <div className="Track">
      <div className="Track-information">
        <h3>{track.name}</h3>
        <p>
          {track.artist} | {track.album}
        </p>
      </div>
      {isRemoval ? (
        <button
          type="button"
          className="Track-action"
          onClick={handleRemove}
          aria-label={`Remove ${track.name}`}
        >
          -
        </button>
      ) : (
        <button
          type="button"
          className="Track-action"
          onClick={handleAdd}
          aria-label={`Add ${track.name}`}
        >
          +
        </button>
      )}
    </div>
  );
}

export default Track;
