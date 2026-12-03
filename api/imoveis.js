import { readList, writeList, isAuthed, clean, body, removePhotos } from './_lib.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const list = await readList();
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(list);
    }
    if (!isAuthed(req)) return res.status(401).json({ error: 'Faça login novamente' });

    const list = await readList();

    if (req.method === 'POST') {
      const item = { id: 'n' + Date.now(), ...clean(await body(req)) };
      list.unshift(item);
      await writeList(list);
      return res.status(201).json(item);
    }
    if (req.method === 'PUT') {
      const b = await body(req);
      const i = list.findIndex((x) => x.id === String(b.id));
      if (i < 0) return res.status(404).json({ error: 'Imóvel não encontrado' });
      const old = list[i];
      const upd = { id: old.id, ...clean({ link: old.link, ...b }) };
      await removePhotos((old.fotos || []).filter((u) => !upd.fotos.includes(u)));
      list[i] = upd;
      await writeList(list);
      return res.status(200).json(upd);
    }
    if (req.method === 'DELETE') {
      const id = String(req.query.id || '');
      const item = list.find((x) => x.id === id);
      if (!item) return res.status(404).json({ error: 'Imóvel não encontrado' });
      await writeList(list.filter((x) => x.id !== id));
      await removePhotos(item.fotos);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Método não permitido' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
