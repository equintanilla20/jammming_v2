import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import Spotify from '../../util/Spotify';

vi.mock('../../util/Spotify', () => ({
  default: {
    handleAuthCallback: vi.fn(),
    search: vi.fn(),
    savePlaylist: vi.fn(),
  },
}));

const MOCK_TRACKS = [
  {
    id: '1',
    name: 'Get Lucky',
    artist: 'Daft Punk',
    album: 'Random Access Memories',
    uri: 'spotify:track:1',
  },
  {
    id: '2',
    name: 'Instant Crush',
    artist: 'Daft Punk',
    album: 'Random Access Memories',
    uri: 'spotify:track:2',
  },
];

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Spotify.handleAuthCallback.mockResolvedValue({
      authenticated: false,
      pendingSearch: '',
    });
    Spotify.search.mockResolvedValue(MOCK_TRACKS);
    Spotify.savePlaylist.mockResolvedValue(true);
  });

  it('searches Spotify, prevents duplicate playlist additions, removes tracks, and resets playlist name on save', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Search for tracks
    const searchInput = screen.getByPlaceholderText(/Enter A Song, Album, or Artist/i);
    await user.type(searchInput, 'Daft Punk');
    await user.click(screen.getByRole('button', { name: /SEARCH/i }));

    expect(Spotify.search).toHaveBeenCalledWith('Daft Punk');
    expect(await screen.findByText('Get Lucky')).toBeInTheDocument();
    expect(screen.getByText('Instant Crush')).toBeInTheDocument();

    // Add the first track twice; should only appear once in Playlist
    const addButton = screen.getByRole('button', { name: 'Add Get Lucky' });
    await user.click(addButton);
    await user.click(addButton);

    expect(screen.getAllByRole('button', { name: 'Remove Get Lucky' })).toHaveLength(1);

    // Add second track then remove the first
    await user.click(screen.getByRole('button', { name: 'Add Instant Crush' }));
    await user.click(screen.getByRole('button', { name: 'Remove Get Lucky' }));

    expect(screen.queryByRole('button', { name: 'Remove Get Lucky' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Instant Crush' })).toBeInTheDocument();

    // Rename playlist and save
    const playlistInput = screen.getByLabelText('Playlist name');
    await user.clear(playlistInput);
    await user.type(playlistInput, 'Synth Classics');
    await user.click(screen.getByRole('button', { name: /SAVE TO SPOTIFY/i }));

    expect(Spotify.savePlaylist).toHaveBeenCalledWith('Synth Classics', ['spotify:track:2']);
    expect(playlistInput).toHaveValue('New Playlist');
    expect(screen.queryByRole('button', { name: 'Remove Instant Crush' })).not.toBeInTheDocument();
  });

  it('automatically executes a pending search after OAuth callback redirect', async () => {
    Spotify.handleAuthCallback.mockResolvedValue({
      authenticated: true,
      pendingSearch: 'Daft Punk',
    });

    render(<App />);

    expect(await screen.findByText('Get Lucky')).toBeInTheDocument();
    expect(Spotify.search).toHaveBeenCalledWith('Daft Punk');
    expect(screen.getByPlaceholderText(/Enter A Song, Album, or Artist/i)).toHaveValue(
      'Daft Punk'
    );
  });

  it('renders the Back to repo link pointing to the GitHub repository', () => {
    render(<App />);

    const repoLink = screen.getByRole('link', { name: /Back to repo/i });
    expect(repoLink).toHaveAttribute('href', 'https://github.com/equintanilla20/jammming_v2');
  });
});
