import { ADMIN_USER, ADMIN_PASS, makeToken, safeEq, body } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });
  const { user, pass } = await body(req);
  if (safeEq(user || '', ADMIN_USER) && safeEq(pass || '', ADMIN_PASS)) {
    return res.status(200).json({ token: makeToken() });
  }
  await new Promise((r) => setTimeout(r, 600));
  return res.status(401).json({ error: 'Usuário ou senha incorretos' });
}
