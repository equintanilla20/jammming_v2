import { useState, useEffect, useCallback } from 'react';
import './App.css';
import SearchBar from '../SearchBar/SearchBar';
import SearchResults from '../SearchResults/SearchResults';
import Playlist from '../Playlist/Playlist';
import Spotify from '../../util/Spotify';

const DEFAULT_PLAYLIST_NAME = 'New Playlist';
const REPO_URL = 'https://github.com/equintanilla20/jammming_v2';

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
      <header className="App-header">
        <h1>
          Ja<span className="highlight">mmm</span>ing
        </h1>
        <a className="Repo-link" href={REPO_URL}>
          <svg
            className="Repo-icon"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
          </svg>
          <span>Back to repo</span>
        </a>
      </header>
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
