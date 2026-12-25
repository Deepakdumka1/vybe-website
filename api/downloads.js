const { getDownloadStats } = require('../lib/downloads');

let cachedStats;
let pendingStats;
const CACHE_MS = 15 * 60 * 1000;

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    if (!cachedStats || Date.now() - Date.parse(cachedStats.fetchedAt) >= CACHE_MS) {
      if (!pendingStats) {
        pendingStats = getDownloadStats()
          .then((stats) => { cachedStats = stats; })
          .finally(() => { pendingStats = undefined; });
      }
      await pendingStats;
    }
    // Keep browsers briefly cached; share the response at Vercel's CDN.
    res.setHeader('Cache-Control', 'public, max-age=60');
    const remainingSeconds = Math.max(1, Math.floor((CACHE_MS - (Date.now() - Date.parse(cachedStats.fetchedAt))) / 1000));
    res.setHeader('Vercel-CDN-Cache-Control', `public, max-age=${remainingSeconds}`);
    return res.status(200).json(cachedStats);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'Download statistics are temporarily unavailable' });
  }
};
