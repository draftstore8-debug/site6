import crypto from 'node:crypto';

function parseCookies(req) {
  const out = {};
  (req.headers?.cookie || '').split(';').forEach((part) => {
    const eq = part.indexOf('=');
    if (eq < 0) return;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    out[key] = val;
  });
  return out;
}

function sign(payload) {
  const secret = process.env.SESSION_SECRET || 'dev-insecure-secret-change-me';
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

// GET /api/discord-callback
// O Discord redireciona para cá com ?code=...&state=...
export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');
  const cookies = parseCookies(req);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

  if (oauthError) {
    return res
      .status(302)
      .setHeader('Location', `/?auth_error=${encodeURIComponent(oauthError)}`)
      .end();
  }

  if (!code || !state || cookies.dc_oauth_state !== state) {
    return res
      .status(403)
      .send('state inválido ou ausente. Clique em "Entrar com Discord" e tente de novo.');
  }

  // O state é de uso único: limpa o cookie
  res.setHeader(
    'Set-Cookie',
    `dc_oauth_state=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`
  );

  try {
    // 1) Troca o code por access_token (chamada server-side, usando o Client Secret)
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI,
      }),
    });
    const token = await tokenRes.json();
    if (!tokenRes.ok) {
      throw new Error(token.error_description || token.error || 'Falha ao trocar o código por token');
    }

    // 2) Busca o perfil do usuário autorizado
    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    const user = await userRes.json();
    if (!userRes.ok) throw new Error('Falha ao buscar o perfil no Discord');

    const avatarUrl = user.avatar
      ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`
      : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(user.id) >> 22n) % 6n)}.png`;

    const profile = {
      id: user.id,
      username: user.username,
      name: user.global_name || user.username,
      email: user.email || null,
      avatarUrl,
    };

    // 3) Sessão em cookie HttpOnly assinado (HMAC); o segredo nunca vai ao navegador
    const payload = Buffer.from(JSON.stringify(profile), 'utf8').toString('base64url');
    const cookieValue = `${payload}.${sign(payload)}`;
    res.setHeader(
      'Set-Cookie',
      `opticore_session=${cookieValue}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800${secure}`
    );

    res.status(302).setHeader('Location', '/').end();
  } catch (err) {
    res.status(502).send('Erro no login com Discord: ' + err.message);
  }
}
