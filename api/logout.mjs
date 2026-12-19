// POST /api/logout — encerra a sessão apagando o cookie assinado
export default function handler(req, res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `opticore_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`
  );
  res.status(200).json({ ok: true });
}
