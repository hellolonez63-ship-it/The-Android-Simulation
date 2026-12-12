// Serves the static Android simulator from ./public (Workers Static Assets).
// Docs: https://developers.cloudflare.com/workers/static-assets/
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
