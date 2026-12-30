import './SearchBar.css';

function SearchBar({ term, onTermChange, onSearch }) {
  const handleTermChange = (event) => {
    onTermChange(event.target.value);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSearch(term);
  };

  return (
    <form className="SearchBar" onSubmit={handleSubmit}>
      <input
        type="text"
        value={term}
        placeholder="Enter A Song, Album, or Artist"
        aria-label="Enter a song, album, or artist"
        onChange={handleTermChange}
      />
      <button type="submit" className="SearchButton">
        SEARCH
      </button>
    </form>
  );
}

export default SearchBar;
