import { useState, useEffect, useCallback } from 'react';
import './App.css';
import SearchBar from '../SearchBar/SearchBar';
import SearchResults from '../SearchResults/SearchResults';
import Playlist from '../Playlist/Playlist';
import Spotify from '../../util/Spotify';

const DEFAULT_PLAYLIST_NAME = 'New Playlist';

function App() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [playlistName, setPlaylistName] = useState(DEFAULT_PLAYLIST_NAME);
  const [playlistTracks, setPlaylistTracks] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  const search = useCallback(async (term) => {
    try {
      const results = await Spotify.search(term);
      if (results !== null) {
        setSearchResults(results);
      }
    } catch (error) {
      console.error('Error searching Spotify:', error);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    Spotify.handleAuthCallback()
      .then(({ authenticated, pendingSearch }) => {
        if (!isMounted) return;
        if (authenticated && pendingSearch) {
          setSearchTerm(pendingSearch);
          search(pendingSearch);
        }
      })
      .catch((error) => {
        console.error('Error completing Spotify authentication:', error);
      });

    return () => {
      isMounted = false;
    };
  }, [search]);

  const addTrack = useCallback((track) => {
    setPlaylistTracks((prevTracks) => {
      if (prevTracks.some((savedTrack) => savedTrack.id === track.id)) {
        return prevTracks;
      }
      return [...prevTracks, track];
    });
  }, []);

  const removeTrack = useCallback((track) => {
    setPlaylistTracks((prevTracks) =>
      prevTracks.filter((savedTrack) => savedTrack.id !== track.id)
    );
  }, []);

  const updatePlaylistName = useCallback((name) => {
    setPlaylistName(name);
  }, []);

  const savePlaylist = useCallback(async () => {
    if (isSaving) return;

    const trackURIs = playlistTracks.map((track) => track.uri);
    if (!playlistName.trim() || trackURIs.length === 0) {
      return;
    }

    setIsSaving(true);
    try {
      const saved = await Spotify.savePlaylist(playlistName, trackURIs);
      if (saved) {
        setPlaylistName(DEFAULT_PLAYLIST_NAME);
        setPlaylistTracks([]);
      }
    } catch (error) {
      console.error('Error saving playlist to Spotify:', error);
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, playlistName, playlistTracks]);

  return (
    <div>
      <h1>
        Ja<span className="highlight">mmm</span>ing
      </h1>
      <div className="App">
        <SearchBar
          term={searchTerm}
          onTermChange={setSearchTerm}
          onSearch={search}
        />
        <div className="App-playlist">
          <SearchResults searchResults={searchResults} onAdd={addTrack} />
          <Playlist
            playlistTracks={playlistTracks}
            playlistName={playlistName}
            onNameChange={updatePlaylistName}
            onRemove={removeTrack}
            onSave={savePlaylist}
            isSaving={isSaving}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
