const $ = id => document.getElementById(id);
const say = text => { $('status').textContent = text; };
const file = new URLSearchParams(location.search).get('file');

const blobUrl = data => URL.createObjectURL(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'image/webp' }));

function show(frame, record, side) {
  const { entry, info } = record[side];
  const data = { id: record.id, title: info?.name || 'Does not exist yet', entry: entry || {}, info: { ...info } };
  if (side === 'after') {
    record.images.forEach((image, i) => {
      const url = blobUrl(image.data);
      if (image.slot === 'thumbnail') data.thumb = url;
      for (const key in data.info) if (data.info[key] === `upload:${i}`) data.info[key] = url;
    });
  }
  $(frame).onload = () => $(frame).contentWindow.postMessage(data, location.origin);
  $(frame).src = 'item.html?preview=1';
}

async function decide(action, force = false) {
  if (!force && !confirm(`${action === 'approve' ? 'Approve' : 'Reject'} this submission?`)) return;
  $('approve').disabled = $('reject').disabled = true;
  say('Working…');
  const res = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file, action, force, reason: $('reason').value }) });
  const out = await res.json().catch(() => ({ error: 'Something went wrong. Check the Vercel logs.' }));
  if (res.ok) {
    if (!out.dm) alert('Done, but SV-BOT could not DM the author. Their DMs may be closed.');
    return location.assign('review.html');
  }
  say(out.error);
  $('approve').disabled = $('reject').disabled = false;
  if (res.status === 409 && action === 'approve' && confirm(`${out.error}\nOverwrite the live page with this version anyway?`)) decide(action, true);
}

async function init() {
  const res = await fetch('/api/review' + (file ? `?file=${encodeURIComponent(file)}` : ''));
  const out = await res.json();
  if (!res.ok) return say(out.error);

  if (!file) {
    say(out.total ? `${out.total} waiting for review` : 'Nothing to review.');
    $('list').className = 'queue';
    $('list').replaceChildren(...out.items.map(item => {
      const line = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
      const card = document.createElement('a');
      card.className = 'ticket';
      card.href = `review.html?file=${item.file}`;
      card.append(
        line('b', `${item.isNew ? 'New page' : 'Edit'}: ${item.entry.name}`),
        line('span', `By ${item.author.username} (ID ${item.author.id})`),
        line('span', new Date(item.submitted).toLocaleString()),
        line('span', `Category: ${item.entry['main-category']} / ${item.entry.category || 'none'}`),
        line('span', `Description: ${item.description}`),
        line('span', `Sections: ${item.sections.join(', ') || 'none'}. Images: ${item.images}`),
        line('span', `Note: ${item.note || 'none'}`)
      );
      return card;
    }));
    return;
  }

  const { record, changed } = out;
  say(changed ? 'Warning: the live page changed after this was submitted.' : `${record.before.info ? 'Edit' : 'New page'}: ${record.id}`);
  $('meta').textContent = `By ${record.author.username} (ID ${record.author.id}). Category: ${record.after.entry['main-category']} / ${record.after.entry.category || 'none'}. Note: ${record.note || 'none'}`;
  $('app').hidden = false;
  $('actions').hidden = false;
  show('before', record, 'before');
  show('after', record, 'after');
  $('approve').onclick = () => decide('approve');
  $('reject').onclick = () => decide('reject');
}
init().catch(() => say('Could not load. Check the Vercel logs.'));
