const { readInstallationStats } = require('../lib/installation-backend');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const stats = await readInstallationStats();
    // Counts are public aggregates only; individual records have no read route.
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=60');
    return res.status(200).json(stats);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'Installation statistics temporarily unavailable' });
  }
};
