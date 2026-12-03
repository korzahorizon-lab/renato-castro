import { put, head, del } from '@vercel/blob';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHmac, timingSafeEqual } from 'node:crypto';

const DATA = 'data/imoveis.json';
const SECRET = process.env.ADMIN_SECRET || process.env.BLOB_READ_WRITE_TOKEN || 'renato-castro';
export const ADMIN_USER = process.env.ADMIN_USER || 'admin';
export const ADMIN_PASS = process.env.ADMIN_PASS || 'admin';

const sign = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

export function makeToken() {
  const exp = String(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 dias
  return exp + '.' + sign(exp);
}

export function isAuthed(req) {
  const h = req.headers['authorization'] || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function safeEq(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

async function seed() {
  const txt = await readFile(join(process.cwd(), 'data', 'imoveis.json'), 'utf8');
  return JSON.parse(txt);
}

export async function readList() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return seed();
  try {
    const h = await head(DATA);
    const r = await fetch(h.url + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('fetch ' + r.status);
    return await r.json();
  } catch (e) {
    const m = String((e && e.name) || '') + ' ' + String((e && e.message) || e);
    if (/notfound|not found|does not exist/i.test(m)) return seed();
    throw e;
  }
}

export async function writeList(list) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Armazenamento (Vercel Blob) não conectado ao projeto.');
  await put(DATA, JSON.stringify(list), {
    access: 'public', addRandomSuffix: false, allowOverwrite: true,
    contentType: 'application/json', cacheControlMaxAge: 60,
  });
}

export async function savePhoto(base64, type) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Armazenamento (Vercel Blob) não conectado ao projeto.');
  const buf = Buffer.from(base64, 'base64');
  if (buf.length > 4 * 1024 * 1024) throw new Error('Foto muito grande.');
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const b = await put('fotos/' + Date.now() + '.' + ext, buf, { access: 'public', addRandomSuffix: true, contentType: type || 'image/jpeg' });
  return b.url;
}

export async function removePhotos(urls) {
  const mine = (urls || []).filter((u) => /\.blob\.vercel-storage\.com\//.test(u));
  if (mine.length && process.env.BLOB_READ_WRITE_TOKEN) { try { await del(mine); } catch {} }
}

const num = (v) => { const n = Number(String(v ?? '').replace(/[^\d]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const str = (v, max = 120) => String(v ?? '').trim().slice(0, max);

export function clean(x) {
  const fotos = Array.isArray(x.fotos) ? x.fotos.filter((u) => /^https:\/\//.test(u)).slice(0, 12) : [];
  return {
    tipo: str(x.tipo, 40) || 'Casa',
    titulo: str(x.titulo) || str(x.tipo, 40) || 'Imóvel',
    bairro: str(x.bairro), cidade: str(x.cidade) || 'Maringá',
    preco: num(x.preco) || 0,
    quartos: num(x.quartos), banheiros: num(x.banheiros), area: num(x.area), vagas: num(x.vagas),
    tag: str(x.tag, 30), descricao: str(x.descricao, 2000),
    fotos, link: /^https:\/\//.test(x.link || '') ? str(x.link, 300) : '',
  };
}

export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
