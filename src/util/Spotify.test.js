import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Spotify from './Spotify';

describe('Spotify API utility', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
    vi.stubEnv('VITE_SPOTIFY_CLIENT_ID', 'test-client-id');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('returns an empty array for blank search terms without calling fetch', async () => {
    globalThis.fetch = vi.fn();

    const results = await Spotify.search('   ');

    expect(results).toEqual([]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('throws a clear error when VITE_SPOTIFY_CLIENT_ID is not configured', async () => {
    vi.stubEnv('VITE_SPOTIFY_CLIENT_ID', '');

    await expect(Spotify.getAccessToken()).rejects.toThrow(/VITE_SPOTIFY_CLIENT_ID/);
  });

  it('URL-encodes search terms and maps Spotify track results', async () => {
    sessionStorage.setItem('jammming_access_token', 'valid-token');
    sessionStorage.setItem('jammming_expires_at', String(Date.now() + 3600 * 1000));

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        tracks: {
          items: [
            {
              id: 'track-1',
              name: 'Rock & Roll',
              artists: [{ name: 'Artist A' }, { name: 'Artist B' }],
              album: { name: 'Greatest Hits' },
              uri: 'spotify:track:track-1',
            },
          ],
        },
      }),
    });

    const results = await Spotify.search('Rock & Roll');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/search?type=track&q=Rock%20%26%20Roll',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer valid-token',
        }),
      })
    );
    expect(results).toEqual([
      {
        id: 'track-1',
        name: 'Rock & Roll',
        artist: 'Artist A, Artist B',
        album: 'Greatest Hits',
        uri: 'spotify:track:track-1',
      },
    ]);
  });

  it('returns false when saving an empty playlist or blank name', async () => {
    globalThis.fetch = vi.fn();

    await expect(Spotify.savePlaylist('', ['spotify:track:1'])).resolves.toBe(false);
    await expect(Spotify.savePlaylist('My Playlist', [])).resolves.toBe(false);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('creates a playlist via POST /v1/me/playlists and adds tracks via POST /v1/playlists/{id}/items', async () => {
    sessionStorage.setItem('jammming_access_token', 'valid-token');
    sessionStorage.setItem('jammming_expires_at', String(Date.now() + 3600 * 1000));

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ id: 'playlist-123' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ snapshot_id: 'snap-1' }),
      });

    const saved = await Spotify.savePlaylist('Road Trip', [
      'spotify:track:1',
      'spotify:track:2',
    ]);

    expect(saved).toBe(true);
    expect(globalThis.fetch).toHaveBeenNthCalledWith(
      1,
      'https://api.spotify.com/v1/me/playlists',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer valid-token',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ name: 'Road Trip' }),
      })
    );
    expect(globalThis.fetch).toHaveBeenNthCalledWith(
      2,
      'https://api.spotify.com/v1/playlists/playlist-123/items',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer valid-token',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          uris: ['spotify:track:1', 'spotify:track:2'],
        }),
      })
    );
  });

  it('exchanges PKCE authorization code on callback and returns pending search', async () => {
    sessionStorage.setItem('jammming_pkce_code_verifier', 'test-verifier');
    sessionStorage.setItem('jammming_oauth_state', 'test-state');
    sessionStorage.setItem('jammming_pending_search', 'Daft Punk');
    window.history.replaceState({}, '', '/jammming_v2/?code=auth-code-123&state=test-state');

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
      }),
    });

    const result = await Spotify.handleAuthCallback();

    expect(result).toEqual({ authenticated: true, pendingSearch: 'Daft Punk' });
    expect(sessionStorage.getItem('jammming_access_token')).toBe('new-access-token');
    expect(sessionStorage.getItem('jammming_refresh_token')).toBe('new-refresh-token');
    expect(window.location.pathname).toBe('/jammming_v2/');
    expect(window.location.search).toBe('');
  });
});
