# Jammming

A React web application for searching the Spotify catalog, building custom playlists, and saving them directly to your Spotify account.

## Tech Stack

- **React 19** (functional components & hooks)
- **Vite** (dev server & production bundler)
- **Vitest + React Testing Library** (unit & component tests)
- **Spotify Web API** using **OAuth 2.0 Authorization Code Flow with PKCE**

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and set your Spotify Client ID:
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_SPOTIFY_CLIENT_ID` in `.env.local` (this file is gitignored; never put a Client Secret in any `VITE_*` variable).

3. Configure your Spotify app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard):
   - Add the following **Redirect URIs** (Spotify requires explicit `127.0.0.1` loopback for local HTTP development and HTTPS for production):
     - Local dev: `http://127.0.0.1:5173/`
     - GitHub Pages: `https://equintanilla20.github.io/jammming_v2/`

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` (or `npm start`) | Starts the Vite dev server on `http://127.0.0.1:5173/` |
| `npm run build` | Builds the production bundle into `dist/` (with `/jammming_v2/` base path) |
| `npm run preview` | Previews the production build locally on `http://127.0.0.1:4173/` |
| `npm test` | Runs unit and component tests with Vitest |
| `npm run lint` | Runs ESLint across the codebase |
| `npm run deploy` | Builds and deploys `dist/` to GitHub Pages via `gh-pages` |
