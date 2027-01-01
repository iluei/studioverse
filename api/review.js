import { SITE, session } from './_lib.js';

const gh = async (repo, path, options = {}) => {
  const r = await fetch(`https://api.github.com/repos/iluei/${repo}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: options.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }
  });
  if (!r.ok) throw Object.assign(new Error(`GitHub error ${r.status} on ${path}`), { status: r.status });
  return options.raw ? r.text() : r.json();
};
const send = (method, body) => ({ method, body: JSON.stringify(body) });
const readData = async (name, ref) => {
  const raw = await gh('studioverse', `/contents/data/${name}.json${ref ? `?ref=${ref}` : ''}`, { raw: true });
  return { raw, list: JSON.parse(raw) };
};

const spans = raw => {
  const found = [];
  let depth = 0, start = 0, quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === '{') { if (!depth++) start = i; }
    else if (c === '}' && !--depth) found.push([start, i + 1]);
  }
  return found;
};
export const upsert = (raw, item, oneLine) => {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const text = oneLine
    ? `{ ${Object.entries(item).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`
    : JSON.stringify(item, null, 4).split('\n').join(`${eol}    `);
  const all = spans(raw);
  const hit = all.find(([a, b]) => JSON.parse(raw.slice(a, b)).id === item.id);
  const out = hit
    ? raw.slice(0, hit[0]) + text + raw.slice(hit[1])
    : raw.slice(0, all.at(-1)[1]) + `,${eol}    ${text}` + raw.slice(all.at(-1)[1]);
  JSON.parse(out);
  return out;
};

async function notify(record, action, reason) {
  const bot = async (path, body) => {
    const r = await fetch(`https://discord.com/api/v10${path}`, {
      method: 'POST', headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error(`Discord ${r.status}`);
    return r.json();
  };
  const user = record.author.id;
  const result = action === 'approve'
    ? `**YOUR PAGE HAS BEEN APPROVED** ✅\n\nHere’s the page! (give it a few minutes to show up)\n${SITE}/item.html?id=${record.id}`
    : `**YOUR PAGE HAS BEEN REJECTED** ❌\n\nReason: ${String(reason).slice(0, 1000) || 'none given'}`;
  const channel = await bot('/users/@me/channels', { recipient_id: user });
  await bot(`/channels/${channel.id}/messages`, { content: `<@${user}>\n${result}`, allowed_mentions: { users: [user] } });
}

async function publish(record, force) {
  const { id, before, after, images, author } = record;
  const branch = (await gh('studioverse', '')).default_branch;
  const head = (await gh('studioverse', `/git/ref/heads/${branch}`)).object.sha;
  const [wiki, infos] = await Promise.all([readData('wiki', head), readData('wikiinfo', head)]);

  const live = infos.list.find(e => e.id === id) || null;
  if (!force && JSON.stringify(live) !== JSON.stringify(before.info)) throw Object.assign(new Error('The live page changed after this was submitted.'), { status: 409 });

  let n = 0;
  if (images.some(i => i.slot !== 'thumbnail')) {
    try {
      const files = await gh('studioverse', `/contents/assets/gallery/${id}?ref=${head}`);
      n = Math.max(0, ...files.map(f => parseInt(f.name, 10) || 0));
    } catch (e) { if (e.status !== 404) throw e; }
  }

  const info = { ...after.info };
  const tree = [];
  for (const [index, image] of images.entries()) {
    let path = `assets/thumbnail/${id}.webp`;
    if (image.slot !== 'thumbnail') {
      path = `assets/gallery/${id}/${++n}.webp`;
      const slot = Object.keys(info).find(k => info[k] === `upload:${index}`);
      if (slot) info[slot] = String(n);
    }
    const blob = await gh('studioverse', '/git/blobs', send('POST', { content: image.data, encoding: 'base64' }));
    tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  tree.push({ path: 'data/wiki.json', mode: '100644', type: 'blob', content: upsert(wiki.raw, after.entry, true) });
  tree.push({ path: 'data/wikiinfo.json', mode: '100644', type: 'blob', content: upsert(infos.raw, info, false) });

  const dates = await readData('dates', head).then(d => d.list, e => { if (e.status === 404) return {}; throw e; });
  const now = new Date().toISOString();
  dates[id] = { added: dates[id]?.added || now, updated: now, log: [{ by: author.username, at: now }, ...(dates[id]?.log || [])].slice(0, 10) };
  tree.push({ path: 'data/dates.json', mode: '100644', type: 'blob', content: JSON.stringify(dates, null, 4) });

  const parent = await gh('studioverse', `/git/commits/${head}`);
  const made = await gh('studioverse', '/git/trees', send('POST', { base_tree: parent.tree.sha, tree }));
  const commit = await gh('studioverse', '/git/commits', send('POST', { message: `Wiki: ${id} by ${author.username} (${author.id})`, tree: made.sha, parents: [head] }));
  await gh('studioverse', `/git/refs/heads/${branch}`, send('PATCH', { sha: commit.sha }));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const s = session(req);
  if (!s || s.id !== process.env.ADMIN_DISCORD_ID) return res.status(403).json({ error: 'Admin only. Log in on the editor page first.' });
  const post = req.method === 'POST';
  if (post && req.headers.origin !== SITE) return res.status(403).json({ error: 'Not allowed.' });
  const file = post ? req.body?.file : req.query.file;
  try {
    if (!file && !post) {
      const list = await gh('svwiki-submissions', '/contents/pending').catch(e => { if (e.status === 404) return []; throw e; });
      const items = await Promise.all(list.slice(0, 50).map(async f => {
        const r = JSON.parse(await gh('svwiki-submissions', `/contents/pending/${f.name}`, { raw: true }));
        return {
          file: f.name, id: r.id, author: r.author, submitted: r.submitted, note: r.note,
          isNew: !r.before.info && !r.before.entry, entry: r.after.entry,
          description: String(r.after.info.description).slice(0, 200),
          sections: Object.keys(r.after.info).filter(k => !['id', 'name', 'description', 'captions'].includes(k)),
          images: r.images.length
        };
      }));
      return res.json({ items, total: list.length });
    }
    if (!/^\d+-\d+\.json$/.test(file)) return res.status(400).json({ error: 'Bad file name.' });
    const record = JSON.parse(await gh('svwiki-submissions', `/contents/pending/${file}`, { raw: true }));
    if (!post) {
      const infos = await readData('wikiinfo');
      const live = infos.list.find(e => e.id === record.id) || null;
      return res.json({ record, changed: JSON.stringify(live) !== JSON.stringify(record.before.info) });
    }

    const { action, reason = '', force } = req.body;
    if (action !== 'approve' && action !== 'reject') return res.status(400).json({ error: 'Unknown action.' });
    if (action === 'approve') await publish(record, force);

    const folder = action === 'approve' ? 'approved' : 'rejected';
    const done = { ...record, images: record.images.map(i => i.slot), reason, reviewed: new Date().toISOString() };
    await gh('svwiki-submissions', `/contents/${folder}/${file}`, send('PUT', { message: `${folder}: ${record.id}`, content: Buffer.from(JSON.stringify(done, null, 2)).toString('base64') }));
    const old = await gh('svwiki-submissions', `/contents/pending/${file}`);
    await gh('svwiki-submissions', `/contents/pending/${file}`, send('DELETE', { message: `${folder}: ${record.id}`, sha: old.sha }));

    const dm = await notify(record, action, reason).then(() => true, e => { console.error(e.message); return false; });
    res.json({ ok: true, dm });
  } catch (e) {
    res.status(e.status === 409 ? 409 : 502).json({ error: e.message });
  }
}
