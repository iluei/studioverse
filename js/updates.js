// かっこいいでしょ？


/* TODO - somehow automate update logs with some roblox api */

















const UPDATES_DATA_PATH = 'data/updates.json';

window.addEventListener('load', () => {
    setTimeout(() => {
        const loadingScreen = document.querySelector('.loadingscreen');
        if (loadingScreen) loadingScreen.remove();
    }, 500);
});

function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderInline(text) {
    const held = [];
    const hold = html => `\u0000${held.push(html) - 1}\u0000`;
    const link = (url, label) => hold(`<a href="${url}" target="_blank" rel="noopener">${label}</a>`);
    let out = escapeHtml(text);

    out = out.replace(/`([^`]+)`/g, (_, code) => hold(`<code>${code}</code>`));
    out = out.replace(/!\[([^\]]*)\]\(((?:https?:\/\/|assets\/)[^\s)]+)\)/g, (_, alt, url) =>
        link(url, `<img src="${url}" alt="${alt}" loading="lazy" style="max-width:100%;height:auto">`));
    out = out.replace(/\[([^\]]+)\]\(((?:https?:\/\/|assets\/)[^\s)]+)\)/g, (_, label, url) => link(url, label));
    out = out.replace(/https?:\/\/(?:(?!&lt;|&gt;|&quot;)[^\s<\u0000])+/g, match => {
        const url = match.replace(/[.,!?:;*_~|)\]]+$/, '');
        return link(url, url) + match.slice(url.length);
    });
    out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/__(.+?)__/g, '<u>$1</u>');
    out = out.replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>');
    out = out.replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, '$1<em>$2</em>');

    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => held[i]);
}

function renderBody(body) {
    const lines = String(body || '').split('\n');
    let html = '';
    let inList = false;

    function closeList() {
        if (inList) {
            html += '</ul>';
            inList = false;
        }
    }

    lines.forEach(rawLine => {
        const line = rawLine.trimEnd();
        const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
        const heading = line.match(/^#{1,3}\s+(.*)$/);

        if (bullet) {
            if (!inList) {
                html += '<ul>';
                inList = true;
            }
            html += `<li>${renderInline(bullet[1])}</li>`;
            return;
        }

        closeList();

        if (heading) {
            html += `<h3 class="update-heading">${renderInline(heading[1])}</h3>`;
            return;
        }

        if (line.trim() === '') return;

        html += `<p>${renderInline(line)}</p>`;
    });

    closeList();
    return html;
}

function formatDate(iso) {
    if (String(iso).includes('T')) {
        return new Date(iso).toLocaleString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    }

    const parts = String(iso || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return iso || '';

    const [year, month, day] = parts;
    return new Date(year, month - 1, day).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function slugify(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const profileCache = {};

function fetchProfile(username) {
    if (!profileCache[username]) {
        profileCache[username] = fetch(`/api/roblox-user?username=${encodeURIComponent(username)}`)
            .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
    }
    return profileCache[username];
}

function buildDevCard(dev) {
    const discord = dev.discord;
    const username = String(discord || dev).replace(/^@/, '');

    const card = document.createElement(discord ? 'div' : 'a');
    card.className = 'dev-card';
    if (!discord) {
        card.href = `https://www.roblox.com/search/users?keyword=${encodeURIComponent(username)}`;
        card.target = '_blank';
        card.rel = 'noopener';
    }

    const avatar = document.createElement('div');
    avatar.className = 'dev-card-avatar';
    avatar.textContent = username.charAt(0).toUpperCase();

    const info = document.createElement('div');
    info.className = 'dev-card-info';

    const label = document.createElement('span');
    label.className = 'dev-card-label';
    label.textContent = discord ? 'Discord' : 'Developer';

    const name = document.createElement('span');
    name.className = 'dev-card-name';
    name.textContent = username;

    const handle = document.createElement('span');
    handle.className = 'dev-card-handle';
    handle.textContent = `@${username}`;

    info.append(label, name, handle);
    card.append(avatar, info);

    if (!discord) fetchProfile(username).then(p => {
        name.textContent = p.displayName || p.name;
        if (p.profile) card.href = p.profile;
        handle.textContent = `@${p.name}`;
        if (p.avatar) {
            const img = document.createElement('img');
            img.src = p.avatar;
            img.alt = '';
            img.loading = 'lazy';
            avatar.textContent = '';
            avatar.appendChild(img);
        }
    }).catch(() => { /* keep the fallback card */ });

    return card;
}

function buildCard(entry) {
    const card = document.createElement('article');
    card.className = 'update-card';
    card.id = slugify(entry.version ? `v${entry.version}` : entry.date || entry.title || '');

    card.dataset.category = String(entry.category || '').toLowerCase();

    const head = document.createElement('div');
    head.className = 'update-card-head';

    const meta = document.createElement('div');
    meta.className = 'update-card-meta';

    if (entry.category) {
        const cat = document.createElement('span');
        cat.className = 'update-category';
        cat.textContent = entry.category;
        meta.appendChild(cat);
    }

    head.appendChild(meta);

    const date = document.createElement('span');
    date.className = 'update-date';
    date.textContent = formatDate(entry.date);
    head.appendChild(date);

    const title = document.createElement('h2');
    title.className = 'update-card-title';
    title.textContent = entry.title || formatDate(entry.date);

    const body = document.createElement('div');
    body.className = 'update-card-body';
    body.innerHTML = renderBody(entry.body);

    card.appendChild(head);
    card.appendChild(title);
    card.appendChild(body);

    const devs = [].concat(entry.developers || entry.username || [])
        .map(d => (typeof d === 'string' ? d : d && (d.discord ? d : d.username)))
        .filter(Boolean);

    if (devs.length) {
        const row = document.createElement('div');
        row.className = 'dev-cards';
        devs.forEach(d => row.appendChild(buildDevCard(d)));
        card.appendChild(row);
    }

    return card;
}

let allEntries = [];
let activeCategory = 'all';

function renderList() {
    const list = document.getElementById('updates-list');
    list.innerHTML = '';

    const shown = allEntries.filter(e =>
        activeCategory === 'all' || String(e.category || '').toLowerCase() === activeCategory
    );

    if (!shown.length) {
        list.innerHTML = '<p class="updates-empty">No updates yet.</p>';
        return;
    }

    shown.forEach(entry => list.appendChild(buildCard(entry)));
}

function initFilter() {
    const filter = document.getElementById('updates-filter');
    if (!filter) return;

    filter.addEventListener('click', e => {
        const btn = e.target.closest('button[data-filter]');
        if (!btn) return;

        activeCategory = btn.dataset.filter;
        filter.querySelectorAll('button').forEach(b =>
            b.classList.toggle('active', b === btn)
        );
        renderList();
    });
}

async function initUpdates() {
    const list = document.getElementById('updates-list');
    initFilter();

    try {
        const response = await fetch(UPDATES_DATA_PATH);
        if (!response.ok) throw new Error(`Failed to load ${UPDATES_DATA_PATH}`);

        allEntries = (await response.json())
            .slice()
            .sort((a, b) => String(b.date).localeCompare(String(a.date)));

        renderList();

        if (location.hash) {
            const target = document.getElementById(location.hash.slice(1));
            if (target) target.scrollIntoView();
        }
    } catch (err) {
        console.error('Could not load updates:', err);
        list.innerHTML = '<p class="updates-empty">Could not load updates. If you opened this file directly, run it through a local server so fetch() can read data/updates.json.</p>';
    }
}

initUpdates();