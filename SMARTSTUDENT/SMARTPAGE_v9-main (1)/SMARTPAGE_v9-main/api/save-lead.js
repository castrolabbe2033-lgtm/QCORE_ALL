// Vercel serverless function (api/save-lead.js)
// Saves a lead to the consolidated Google Sheet via Apps Script.
//
// Environment variables required (Vercel Project Settings -> Environment Variables):
// - LEADS_SHEET_URL  (required) Google Apps Script web-app URL for the consolidated leads sheet
//
// Accepted POST body:
// {
//   source: "demo" | "whitepaper" | "calculator",
//   email: "user@example.com",
//   name?: "John",
//   institution?: "School ABC",
//   role?: "Director",
//   lang?: "es",
//   referrer?: "https://...",
//   userAgent?: "Mozilla/..."
// }

module.exports = async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { source, email, name, institution, role, lang, referrer, userAgent } = req.body || {};

  // Minimal validation
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid or missing email' });
  }
  if (!source) {
    return res.status(400).json({ error: 'Missing source (demo, whitepaper, calculator)' });
  }

  const LEADS_SHEET_URL = process.env.LEADS_SHEET_URL;

  if (!LEADS_SHEET_URL) {
    console.error('Missing LEADS_SHEET_URL environment variable');
    return res.status(500).json({ error: 'Server config error: LEADS_SHEET_URL not set' });
  }

  const timestamp = new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' });

  const payload = {
    timestamp,
    source: source || 'unknown',
    name: name || '',
    email,
    institution: institution || '',
    role: role || '',
    lang: lang || 'es',
    referrer: referrer || '',
    userAgent: userAgent || '',
  };

  try {
    // Use GET with ?data= param — Google Apps Script handles GET reliably from server-side
    const encoded = encodeURIComponent(JSON.stringify(payload));
    const url = `${LEADS_SHEET_URL}?data=${encoded}`;
    const r = await fetch(url, { redirect: 'follow' });

    if (r.ok) {
      return res.status(200).json({ ok: true });
    }

    const text = await r.text();
    console.error('Sheet API error:', r.status, text);
    return res.status(502).json({ error: 'sheet_error', details: text });
  } catch (err) {
    console.error('Save lead failed:', err);
    return res.status(500).json({ error: 'save_failed', details: err.message });
  }
};
