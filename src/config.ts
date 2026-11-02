// Single source of truth for the API base URL (we deliberately do NOT use Angular
// environment.ts files — one file, imported directly by anything that calls the API).
// Change apiServer to the production URL before you deploy.
const config = {
  apiServer: 'http://localhost:3000',
};

export default config;
