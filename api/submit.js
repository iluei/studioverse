import { SITE, session, blocked, github } from './_lib.js';
import '../js/categories.js';
const fail = (res, code, error) => res.status(code).json({ error });
export default async function handler(req, res) {
  if (req.method !== 'POST' || req.headers.origin !== SITE) return fail(res, 403, 'Not allowed.');
  const s = session(req);
  if (!s) return fail(res, 401, 'Log in again.');
  const why = await blocked(s.token, s.id);
  if (why) return fail(res, 403, why);

  const { id, entry, info, base, images = [], note = '' } = req.body || {};
  if (!/^[a-z0-9-]{1,60}$/.test(id) || !entry?.name || !entry['main-category'] || (!entry.category && entry['main-category'] !== 'editor') || !info?.description) return fail(res, 400, 'Name, category, subcategory and description are required.');
  const subs = Object.keys(MAIN_CATEGORIES.find(m => m.id === entry['main-category'])?.subCategories ?? {});
  const known = MAIN_CATEGORIES.some(m => m.id === entry['main-category']);
  if (!known || (subs.length ? !subs.includes(entry.category) : entry.category)) return fail(res, 400, 'Pick a category and subcategory from the list.');
  if (images.length > 4 || images.some(i => !/^UklGR[A-Za-z0-9+/=]{1,800000}$/.test(i.data))) return fail(res, 400, 'Images must be WebP, under 600 KB, max 4.');

  if (!images.some(i => i.slot === 'thumbnail')) {
    const thumb = await github('studioverse', `assets/thumbnail/${id}.webp`);
    if (thumb.status === 404) return fail(res, 400, 'Add a thumbnail image before submitting');
    if (!thumb.ok) return fail(res, 502, 'Could not check the thumbnail, try again');
  }

  const [w, i] = await Promise.all(['wiki', 'wikiinfo'].map(f => github('studioverse', `data/${f}.json`)));
  if (!w.ok || !i.ok) return fail(res, 502, 'Could not read the live wiki.');
  const before = {
    entry: (await w.json()).find(e => e.id === id) || null,
    info: (await i.json()).find(e => e.id === id) || null
  };
  if (JSON.stringify(before.info) !== JSON.stringify(base)) return fail(res, 409, base ? 'This page changed since you opened it. Reload and try again.' : 'That page already exists.');

  const record = { id, author: { id: s.id, username: s.name }, submitted: new Date().toISOString(), note: String(note).slice(0, 500), before, after: { entry: { ...entry, id }, info: { ...info, id } }, images };
  const file = `pending/${Date.now()}-${s.id}.json`;
  const saved = await github('svwiki-submissions', file, { method: 'PUT', body: JSON.stringify({ message: `${s.name} (${s.id}): ${id}`, content: Buffer.from(JSON.stringify(record, null, 2)).toString('base64') }) });
  if (!saved.ok) return fail(res, 502, 'Could not save. Tell the site owner to check the GitHub token.');

  await fetch(process.env.DISCORD_WEBHOOK_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ allowed_mentions: { users: [s.id] }, content: `**${before.entry ? 'Edit' : 'New page'}: ${id}** by <@${s.id}> (${s.name}, ID ${s.id})\n${SITE}/review.html?file=${file.slice('pending/'.length)}` })
  }).catch(() => {});
  res.json({ ok: true });
}
