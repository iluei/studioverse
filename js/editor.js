// hai
// TODO - 













const $ = id => document.getElementById(id);
let wiki, infos, sections = [], base = null, focused;

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = t => { $('status').textContent = t; };

const readWebp = file => new Promise((ok, bad) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.split(',')[1]);
  r.onerror = bad;
  r.readAsDataURL(file);
});
function checkFile(input) {
  const f = input.files[0];
  if (f && (f.type !== 'image/webp' || f.size > 600000)) {
    input.value = '';
    toast('Images must be .webp and under 600 KB. You can convert them at https://towebp.io/');
  }
  return input.files[0];
}
const badName = n => !n || /^(id|name|description|captions)$/i.test(n) || /^img|^code[-_ ]?\d*$|^\d+$/i.test(n);

function preview() {
  const info = {};
  for (const s of sections) {
    const value = s.type === 'img' ? s.url || s.text : s.text;
    if (!value) continue;
    let key = s.type, c = 1;
    while (key in info || key === 'description') key = s.type + ++c;
    info[key] = value;
    if (s.type === 'img' && s.caption?.trim()) (info.captions ||= {})[key] = s.caption.trim();
  }
  info.description = $('desc').value;
  const thumb = $('thumb').files[0];
  $('frame').contentWindow.postMessage({
    id: $('page').value,
    title: $('name').value || 'Untitled',
    entry: { 'main-category': $('main').value, category: $('sub').value },
    info,
    thumb: thumb && URL.createObjectURL(thumb)
  }, location.origin);
}

function draw() {
  $('sections').replaceChildren(...sections.map((s, i) => {
    const move = d => () => { const j = i + d; if (sections[j]) { [sections[i], sections[j]] = [sections[j], sections[i]]; draw(); } };
    let field;
    if (s.type !== 'img') field = el('textarea', { value: s.text, oninput: e => { s.text = e.target.value; preview(); } });
    else if (s.text) field = el('span', { textContent: `Existing gallery image ${s.text}` });
    else field = el('input', { type: 'file', accept: 'image/webp', onchange: e => { s.file = checkFile(e.target); s.url = s.file && URL.createObjectURL(s.file); preview(); } });
    const caption = s.type === 'img' ? [el('input', { placeholder: 'Caption (optional)', maxLength: 200, value: s.caption || '', oninput: e => { s.caption = e.target.value; preview(); } })] : [];
    const label = { img: 'Image', code: 'Code' }[s.type] || s.type;
    return el('div', { className: 'sec' }, el('b', {}, label), field, ...caption, el('div', { className: 'row' },
      el('button', { textContent: '↑', onclick: move(-1) }),
      el('button', { textContent: '↓', onclick: move(1) }),
      el('button', { textContent: 'Remove', onclick: () => { sections.splice(i, 1); draw(); } })));
  }));
  preview();
}

function fillSubs(selected = '') {
  const subs = MAIN_CATEGORIES.find(m => m.id === $('main').value)?.subCategories || {};
  const list = Object.entries(subs);
  $('sub').replaceChildren(new Option(list.length ? 'Choose a subcategory' : 'None', ''), ...list.map(([id, label]) => new Option(label, id)));
  $('sub').value = selected in subs ? selected : '';
  $('sub').disabled = !list.length;
}

function load(id) {
  const e = wiki.find(x => x.id === id) || {};
  base = infos.find(x => x.id === id) || null;
  $('name').value = base?.name || e.name || '';
  $('main').value = e['main-category'] || '';
  fillSubs(e.category);
  $('desc').value = base?.description || '';
  const seen = new Set();
  sections = Object.entries(base || {}).filter(([k]) => !['id', 'name', 'description', 'captions'].includes(k)).map(([k, v]) => {
    let type = k;
    if (/^img/i.test(k)) type = 'img';
    else if (/^code[-_ ]?\d*$/i.test(k)) type = 'code';
    else {
      const stem = k.replace(/[-_ ]?\d+$/, '');
      if (seen.has(stem.toLowerCase()) || stem.toLowerCase() === 'description') type = stem;
      seen.add(stem.toLowerCase());
    }
    return { type, text: Array.isArray(v) ? v.join('\n') : String(v), caption: base.captions?.[k] || '' };
  });
  draw();
}

function toast(text) {
  const box = el('div', { className: 'toast', textContent: text, role: 'status' });
  document.querySelector('.toast')?.remove();
  document.body.append(box);
  setTimeout(() => box.remove(), 6000);
}

async function submit() {
  const name = $('name').value.trim();
  const main = $('main').value, sub = $('sub').value.trim();
  if (!name || !$('desc').value.trim() || !main || (!sub && main !== 'editor')) {
    return toast('Fill in the name, category, subcategory and description first.');
  }
  if (!confirm('Submit this page for review?')) return;
  const id = $('page').value || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const info = { id, name, description: $('desc').value.trim() }, images = [];
  $('submit').disabled = true;
  say('Submitting…');
  try {
    for (const [n, s] of sections.entries()) {
      if (s.type === 'img' ? !s.text && !s.file : !s.text.trim()) continue;
      let key = s.type, c = 1;
      while (key in info || key === 'description') key = s.type + ++c;
      info[key] = s.file ? `upload:${images.length}` : s.text;
      if (s.type === 'img' && s.caption?.trim()) (info.captions ||= {})[key] = s.caption.trim();
      if (s.file) images.push({ slot: key, data: await readWebp(s.file) });
    }
    if ($('thumb').files[0]) images.push({ slot: 'thumbnail', data: await readWebp($('thumb').files[0]) });
    const entry = { name, 'main-category': $('main').value, category: sub, id };
    const res = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, entry, info, base, images, note: $('note').value }) });
    const out = await res.json();
    const message = res.ok ? 'Your request has been submitted! It goes live after approval.' : out.error;
    say(message);
    toast(message);
    if (res.ok) setTimeout(() => location.assign('wiki.html'), 2000);
    else $('submit').disabled = false;
  } catch {
    say('Submitting failed. Your text is still here, so try again.');
    toast('Submitting failed. Try again.');
    $('submit').disabled = false;
  }
}

async function init() {
  const res = await fetch('/api/me');
  if (!res.ok) { $('login').hidden = false; return say('Log in to create or edit pages.'); }
  const me = await res.json();
  if (me.error) { $('login').hidden = false; return say(me.error); }
  [wiki, infos] = await Promise.all(['wiki', 'wikiinfo'].map(f => fetch(`data/${f}.json`, { cache: 'no-store' }).then(r => r.json())));
  const pages = new Map();
  [...wiki].sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
    const label = e.name + (infos.some(i => i.id === e.id) ? '' : ' (empty)');
    pages.set(label.toLowerCase(), e.id);
    pages.set(e.name.toLowerCase(), e.id);
    $('pages').append(new Option(label));
  });
  $('main').prepend(new Option('Choose a category', ''));
  $('main').addEventListener('change', () => { fillSubs(); preview(); });
  $('pageSearch').oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    const id = q ? pages.get(q) : '';
    if (id === undefined || id === $('page').value) return;
    $('page').value = id;
    $('submit').disabled = false;
    load(id);
  };
  const add = type => { sections.push({ type, text: '' }); draw(); };
  $('addText').onclick = () => {
    const name = $('title').value.trim();
    if (badName(name)) return toast('Pick another section name. It can’t be empty, only numbers, “name”, “id”, “description”, “code” or start with “img”.');
    add(name);
    $('title').value = '';
  };
  $('addCode').onclick = () => add('code');
  $('addImg').onclick = () => add('img');
  $('thumb').onchange = e => { checkFile(e.target); preview(); };
  document.querySelectorAll('[data-tab]').forEach(t => t.onclick = () => {
    document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === t));
    document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  });
  $('name').oninput = $('desc').oninput = $('sub').onchange = preview;
  $('frame').onload = preview;
  document.addEventListener('focusin', e => { if (e.target.tagName === 'TEXTAREA') focused = e.target; });
  $('search').oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    const hits = q ? wiki.filter(w => w.name.toLowerCase().includes(q)).slice(0, 8) : [];
    $('results').replaceChildren(...hits.map(w => el('button', { textContent: w.name, onclick: () => {
      if (!focused?.isConnected) return toast('Click inside a text box first.');
      focused.setRangeText(`(item.html?id=${w.id})[${w.name}]`, focused.selectionStart, focused.selectionEnd, 'end');
      focused.dispatchEvent(new Event('input'));
      focused.focus();
    } })));
  };
  $('submit').onclick = submit;
  $('rules').hidden = true;
  $('app').hidden = false;
  say(`Logged in as ${me.name}`);
  load('');
  const wanted = new URLSearchParams(location.search).get('id');
  const page = wiki.find(w => w.id === wanted);
  if (page) {
    $('pageSearch').value = page.name;
    $('page').value = page.id;
    load(page.id);
  }
}
init();
