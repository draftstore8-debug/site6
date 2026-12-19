import crypto from 'node:crypto';

function parseCookies(req) {
  const out = {};
  (req.headers?.cookie || '').split(';').forEach((part) => {
    const eq = part.indexOf('=');
    if (eq < 0) return;
    out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  });
  return out;
}

// Valida a assinatura HMAC do cookie de sessão e devolve o perfil, ou null.
function readProfile(cookie) {
  if (!cookie) return null;
  const dot = cookie.lastIndexOf('.');
  if (dot < 0) return null;
  const payload = cookie.slice(0, dot);
  const sig = cookie.slice(dot + 1);

  const secret = process.env.SESSION_SECRET || 'dev-insecure-secret-change-me';
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

// GET /api/me — usado pelo frontend para saber quem está logado
export default function handler(req, res) {
  const profile = readProfile(parseCookies(req).opticore_session);
  if (!profile) return res.status(401).json({ loggedIn: false });
  res.status(200).json({ loggedIn: true, user: profile });
}
