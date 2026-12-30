const SPOTIFY_AUTH_ENDPOINT = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';
const SCOPES = 'playlist-modify-public';
const TOKEN_EXPIRY_BUFFER_MS = 60 * 1000;
const MAX_PLAYLIST_ITEMS_PER_REQUEST = 100;

const STORAGE_KEYS = {
  accessToken: 'jammming_access_token',
  refreshToken: 'jammming_refresh_token',
  expiresAt: 'jammming_expires_at',
  codeVerifier: 'jammming_pkce_code_verifier',
  oauthState: 'jammming_oauth_state',
  pendingSearch: 'jammming_pending_search',
};

let pendingCallbackPromise = null;

function getClientId() {
  const clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error(
      'Missing VITE_SPOTIFY_CLIENT_ID. Add it to .env.local (see .env.example).'
    );
  }
  return clientId;
}

function getRedirectUri() {
  if (import.meta.env.VITE_SPOTIFY_REDIRECT_URI) {
    return import.meta.env.VITE_SPOTIFY_REDIRECT_URI;
  }
  const baseUrl = import.meta.env.BASE_URL || '/';
  return `${window.location.origin}${baseUrl}`;
}

function generateRandomString(length = 64) {
  // 64-character URL-safe RFC 7636 charset (256 is divisible by 64, avoiding modulo bias).
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const randomBytes = new Uint8Array(length);
  window.crypto.getRandomValues(randomBytes);
  return Array.from(randomBytes, (byte) => charset[byte & 63]).join('');
}

async function generateCodeChallenge(codeVerifier) {
  if (!window.crypto?.subtle) {
    throw new Error(
      'Web Crypto API is unavailable. Serve the app over HTTPS or http://127.0.0.1 for Spotify PKCE authentication.'
    );
  }
  const data = new TextEncoder().encode(codeVerifier);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function storeTokens({ access_token, refresh_token, expires_in }) {
  if (access_token) {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, access_token);
  }
  if (refresh_token) {
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, refresh_token);
  }
  if (typeof expires_in === 'number') {
    const expiresAt = Date.now() + expires_in * 1000;
    sessionStorage.setItem(STORAGE_KEYS.expiresAt, String(expiresAt));
  }
}

function clearTokens() {
  sessionStorage.removeItem(STORAGE_KEYS.accessToken);
  sessionStorage.removeItem(STORAGE_KEYS.refreshToken);
  sessionStorage.removeItem(STORAGE_KEYS.expiresAt);
}

function getStoredAccessToken() {
  const token = sessionStorage.getItem(STORAGE_KEYS.accessToken);
  const expiresAt = Number(sessionStorage.getItem(STORAGE_KEYS.expiresAt) || 0);
  if (token && Date.now() < expiresAt - TOKEN_EXPIRY_BUFFER_MS) {
    return token;
  }
  return null;
}

async function refreshAccessToken() {
  const refreshToken = sessionStorage.getItem(STORAGE_KEYS.refreshToken);
  if (!refreshToken) {
    return null;
  }

  const response = await fetch(SPOTIFY_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: getClientId(),
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    clearTokens();
    return null;
  }

  const data = await response.json();
  storeTokens(data);
  return data.access_token || null;
}

async function redirectToSpotifyAuthorize(pendingSearch = '') {
  const clientId = getClientId();
  const codeVerifier = generateRandomString(64);
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateRandomString(32);

  sessionStorage.setItem(STORAGE_KEYS.codeVerifier, codeVerifier);
  sessionStorage.setItem(STORAGE_KEYS.oauthState, state);

  if (pendingSearch) {
    sessionStorage.setItem(STORAGE_KEYS.pendingSearch, pendingSearch);
  } else {
    sessionStorage.removeItem(STORAGE_KEYS.pendingSearch);
  }

  const authUrl = new URL(SPOTIFY_AUTH_ENDPOINT);
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', getRedirectUri());
  authUrl.searchParams.set('scope', SCOPES);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('state', state);

  window.location.assign(authUrl.toString());
}

async function exchangeCodeForToken(code, returnedState) {
  const expectedState = sessionStorage.getItem(STORAGE_KEYS.oauthState);
  const codeVerifier = sessionStorage.getItem(STORAGE_KEYS.codeVerifier);

  sessionStorage.removeItem(STORAGE_KEYS.oauthState);
  sessionStorage.removeItem(STORAGE_KEYS.codeVerifier);

  if (!codeVerifier || !expectedState || returnedState !== expectedState) {
    throw new Error('Spotify OAuth state or PKCE verifier validation failed.');
  }

  const response = await fetch(SPOTIFY_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: getClientId(),
      grant_type: 'authorization_code',
      code,
      redirect_uri: getRedirectUri(),
      code_verifier: codeVerifier,
    }),
  });

  if (!response.ok) {
    throw new Error(`Spotify token exchange failed (${response.status})`);
  }

  const data = await response.json();
  storeTokens(data);
  return data.access_token;
}

async function spotifyFetch(url, options = {}, pendingSearch = '') {
  let token = await Spotify.getAccessToken({ pendingSearch });
  if (!token) {
    return null;
  }

  const makeRequest = (bearerToken) =>
    fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${bearerToken}`,
      },
    });

  let response = await makeRequest(token);

  if (response.status === 401) {
    token = await refreshAccessToken();
    if (token) {
      response = await makeRequest(token);
    } else {
      clearTokens();
      await redirectToSpotifyAuthorize(pendingSearch);
      return null;
    }
  }

  return response;
}

const Spotify = {
  /**
   * Handles the OAuth PKCE redirect callback if ?code= or ?error= is present in the URL.
   * Safe under React StrictMode double-invocation via in-flight promise deduplication.
   */
  handleAuthCallback() {
    if (pendingCallbackPromise) {
      return pendingCallbackPromise;
    }

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');

    if (!code && !error) {
      return Promise.resolve({ authenticated: Boolean(getStoredAccessToken()), pendingSearch: '' });
    }

    // Clean OAuth query params from the address bar while preserving the current base path.
    window.history.replaceState({}, document.title, window.location.pathname);

    if (error) {
      sessionStorage.removeItem(STORAGE_KEYS.codeVerifier);
      sessionStorage.removeItem(STORAGE_KEYS.oauthState);
      sessionStorage.removeItem(STORAGE_KEYS.pendingSearch);
      return Promise.reject(new Error(`Spotify authorization failed: ${error}`));
    }

    pendingCallbackPromise = exchangeCodeForToken(code, state)
      .then(() => {
        const pendingSearch = sessionStorage.getItem(STORAGE_KEYS.pendingSearch) || '';
        sessionStorage.removeItem(STORAGE_KEYS.pendingSearch);
        return { authenticated: true, pendingSearch };
      })
      .finally(() => {
        pendingCallbackPromise = null;
      });

    return pendingCallbackPromise;
  },

  async getAccessToken({ pendingSearch = '' } = {}) {
    const existingToken = getStoredAccessToken();
    if (existingToken) {
      return existingToken;
    }

    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      return refreshedToken;
    }

    await redirectToSpotifyAuthorize(pendingSearch);
    return null;
  },

  async search(term) {
    const trimmedTerm = term?.trim();
    if (!trimmedTerm) {
      return [];
    }

    const response = await spotifyFetch(
      `${SPOTIFY_API_BASE}/search?type=track&q=${encodeURIComponent(trimmedTerm)}`,
      {},
      trimmedTerm
    );

    if (!response) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Spotify search failed (${response.status})`);
    }

    const jsonResponse = await response.json();
    const items = jsonResponse.tracks?.items;
    if (!Array.isArray(items)) {
      return [];
    }

    return items.map((track) => ({
      id: track.id,
      name: track.name,
      artist:
        track.artists?.map((artist) => artist.name).join(', ') || 'Unknown Artist',
      album: track.album?.name || 'Unknown Album',
      uri: track.uri,
    }));
  },

  async savePlaylist(playlistName, trackURIs) {
    const trimmedName = playlistName?.trim();
    if (!trimmedName || !Array.isArray(trackURIs) || trackURIs.length === 0) {
      return false;
    }

    const createResponse = await spotifyFetch(`${SPOTIFY_API_BASE}/me/playlists`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmedName }),
    });

    if (!createResponse) {
      return false;
    }

    if (!createResponse.ok) {
      throw new Error(`Failed to create playlist (${createResponse.status})`);
    }

    const playlist = await createResponse.json();
    const playlistId = playlist.id;

    for (let i = 0; i < trackURIs.length; i += MAX_PLAYLIST_ITEMS_PER_REQUEST) {
      const batch = trackURIs.slice(i, i + MAX_PLAYLIST_ITEMS_PER_REQUEST);
      const addItemsResponse = await spotifyFetch(
        `${SPOTIFY_API_BASE}/playlists/${encodeURIComponent(playlistId)}/items`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uris: batch }),
        }
      );

      if (!addItemsResponse) {
        return false;
      }

      if (!addItemsResponse.ok) {
        throw new Error(`Failed to add items to playlist (${addItemsResponse.status})`);
      }
    }

    return true;
  },

  clearSession() {
    clearTokens();
    sessionStorage.removeItem(STORAGE_KEYS.codeVerifier);
    sessionStorage.removeItem(STORAGE_KEYS.oauthState);
    sessionStorage.removeItem(STORAGE_KEYS.pendingSearch);
  },
};

export default Spotify;
