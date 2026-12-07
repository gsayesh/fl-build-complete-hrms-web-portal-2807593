/* Deployment switch.
   demo   — everything runs in the browser with sample data (used for the GitHub Pages preview)
   server — the portal talks to the PHP + MySQL API in /server (see README) */
window.CB_CONFIG = {
  mode: /[?&]mode=server\b/.test(location.search) ? 'server' : 'demo',   // or simply set this to 'server'
  apiBase: 'server/public/index.php',
};
