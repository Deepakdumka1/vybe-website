const { forwardInstallationEvent } = require('../lib/installation-backend');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    res.setHeader('Allow', 'POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const result = await forwardInstallationEvent(req);
    return res.status(result.status).json(result.body);
  } catch {
    // Do not log request headers, bodies, or installation identifiers.
    return res.status(503).json({ error: 'Installation statistics temporarily unavailable' });
  }
};
