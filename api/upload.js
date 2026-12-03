import { isAuthed, savePhoto, body } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });
  if (!isAuthed(req)) return res.status(401).json({ error: 'Faça login novamente' });
  try {
    const { data, type } = await body(req);
    if (!data) return res.status(400).json({ error: 'Foto vazia' });
    const url = await savePhoto(data, type);
    return res.status(200).json({ url });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
