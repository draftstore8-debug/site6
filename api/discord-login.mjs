import crypto from 'node:crypto';

// GET /api/discord-login
// Gera um state anti-CSRF, salva em cookie HttpOnly e redireciona ao Discord.
export default function handler(req, res) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri = process.env.DISCORD_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return res.status(500).send(
      'Configure DISCORD_CLIENT_ID e DISCORD_REDIRECT_URI nas Environment Variables (Vercel: Settings → Environment Variables).'
    );
  }

  const state = crypto.randomBytes(16).toString('hex');
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `dc_oauth_state=${state}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600${secure}`
  );

  const url = new URL('https://discord.com/api/oauth2/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'identify email');
  url.searchParams.set('state', state);

  res.status(302).setHeader('Location', url.toString());
  res.end();
}
