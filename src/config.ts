// Single source of truth for the API base URL (we deliberately do NOT use Angular
// environment.ts files — one file, imported directly by anything that calls the API).
// '' = same origin: `ng serve` forwards /api and /uploads to the API on :3000 (proxy.conf.json), so the
// app also works from another computer (npm run start:demo — LAN demo, user 2026-12-03) with no CORS.
// Production: serve the API under the same host (IIS reverse proxy /api) or put its URL here before you build.
const config = {
  apiServer: '',
};

export default config;
