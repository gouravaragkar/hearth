// Short link: /jobagent counts the click, then forwards to the Job Apply Agent.
// Stores only the link name, the time and whether it looked like a bot.
const TARGET = 'https://claude.ai/artifact/FRN74dYtDJTdbX48BfZ9pj';
const BOT = /bot|crawl|spider|preview|facebookexternalhit|slurp|whatsapp|curl|wget|python|headless/i;

async function recordClick(isBot) {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const response = await fetch(`${url}/rest/v1/rpc/record_link_click`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_link: 'jobagent', p_is_bot: isBot }),
    signal: AbortSignal.timeout(2000),
  });
  if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const userAgent = req.headers['user-agent'] || '';
    try {
      await recordClick(!userAgent || BOT.test(userAgent));
    } catch (error) {
      // A failed count must never stop the visitor reaching the page.
      console.error('Click not counted:', error.message);
    }
  }

  // Temporary and uncached, so every visit comes back here and is counted.
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Location', TARGET);
  res.statusCode = 302;
  res.end();
}
