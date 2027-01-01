// wikipedgage
























// tis reads entries from data/wiki.json and builds one card per entry automatically
// to add a new item, just add a new object to data/wiki.json gg freaking ez



const WIKI_DATA_PATH = 'data/wiki.json';
const ASSETS_PATH = 'assets/thumbnail/';

const IMAGE_EXT = 'webp';
const ASSET_VERSION = 4;

let allEntries = [];
let pageDates = {};
let filledPages = null;
let view = 'root';
let subCategory = 'all';

window.addEventListener('load', () => {
    setTimeout(() => {
        const loadingScreen = document.querySelector('.loadingscreen');
        if (loadingScreen) loadingScreen.remove();
    }, 500);
});

function formatLabel(slug) {
    return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function getMainCategory(id) {
    return MAIN_CATEGORIES.find(m => m.id === id);
}

function subCategoryLabel(mainId, category) {
    const main = getMainCategory(mainId);
    const configured = main && main.subCategories && main.subCategories[category];
    return configured || formatLabel(category);
}

function getSubCategories(mainId) {
    const main = getMainCategory(mainId);
    const list = Object.entries((main && main.subCategories) || {})
        .map(([id, label]) => ({ id, label }));

    const known = new Set(list.map(s => s.id));
    allEntries.forEach(e => {
        if (e['main-category'] === mainId && e.category && !known.has(e.category)) {
            known.add(e.category);
            list.push({ id: e.category, label: formatLabel(e.category) });
        }
    });

    return list;
}


function attachImage(imgEl, baseName) {
    imgEl.loading = 'lazy';
    imgEl.decoding = 'async';
    imgEl.addEventListener('error', () => imgEl.remove(), { once: true });
    imgEl.src = `${ASSETS_PATH}${baseName}.${IMAGE_EXT}?v=${ASSET_VERSION}`;
}

const cardCache = new Map();

function getCard(entry) {
    let card = cardCache.get(entry);
    if (!card) {
        card = buildCard(entry);
        cardCache.set(entry, card);
    }
    return card;
}

function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return date.toLocaleString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function isOutdated(value) {
    if (!value) return false;
    const limit = new Date(value);
    limit.setMonth(limit.getMonth() + 1);
    return Date.now() >= limit.getTime();
}

function buildCard(entry) {
    const card = document.createElement('a');
    card.className = 'item-card';
    card.href = entry.id ? `item.html?id=${encodeURIComponent(entry.id)}` : '#';

    const cell = (className, text = '') => {
        const el = document.createElement('span');
        el.className = className;
        el.textContent = text;
        card.appendChild(el);
        return el;
    };

    const dates = pageDates[entry.id] || {};
    cell('item-title', entry.name || 'Untitled');
    cell('item-meta', entry.category ? subCategoryLabel(entry['main-category'], entry.category) : '—');
    cell('item-meta', `Last Updated: ${formatDate(dates.updated)}`);
    if (filledPages && entry.id && !filledPages.has(entry.id)) {
        cell('item-meta item-outdated item-empty', '! EMPTY, NEEDS EDITING').addEventListener('click', event => {
            event.preventDefault();
            location.assign(`editor.html?id=${encodeURIComponent(entry.id)}`);
        });
    } else {
        cell('item-meta item-outdated', isOutdated(dates.updated) ? '! POTENTIALLY OUTDATED' : '');
    }
    const thumb = cell('item-thumb');

    if (entry.id) {
        const img = document.createElement('img');
        img.className = entry['main-category'] === 'parts' ? 'item-thumb-img' : 'item-thumb-img-full';
        img.alt = entry.name || '';
        attachImage(img, entry.id);
        thumb.appendChild(img);
    }

    return card;
}


function renderTitle() {
    const titleEl = document.getElementById('wiki-title-text');
    if (view === 'root') {
        titleEl.textContent = 'CATEGORIES';
    } else {
        const main = getMainCategory(view);
        titleEl.textContent = main ? main.label : view.toUpperCase();
    }
}

function toggleSearchBar() {
    const searchBar = document.getElementById('wiki-search-bar');
    searchBar.style.display = '';
}

function makeBackButton() {
    const btn = document.createElement('button');
    btn.className = 'category-card back-card';
    btn.dataset.action = 'back';

    const label = document.createElement('span');
    label.className = 'category-label';
    label.textContent = '← Categories';

    btn.appendChild(label);
    btn.addEventListener('click', () => {
        switchView('root');
    });

    return btn;
}

function renderCategoryRow() {
    const row = document.getElementById('category-row');
    row.innerHTML = '';
    row.classList.remove('is-leaving');
    row.classList.toggle('category-row-root', view === 'root');

    clearInterval(renderCategoryRow.timer);

    if (view === 'root') {
        const rotators = [];
        MAIN_CATEGORIES.forEach(main => {
            const pages = allEntries.filter(e => e['main-category'] === main.id);
            const btn = document.createElement('button');
            btn.className = 'main-category-card';
            btn.dataset.mainCategory = main.id;

            const add = (className, text = '') => {
                const el = document.createElement('span');
                el.className = className;
                el.textContent = text;
                btn.appendChild(el);
                return el;
            };

            add('card-headers', main.label);
            add('card-description', main.description || '');
            add('card-count', `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`);
            rotators.push({ box: add('card-thumbs'), pages });

            btn.addEventListener('click', () => {
                switchView(main.id);
            });

            row.appendChild(btn);
        });

        const shuffle = () => rotators.forEach(rotator => {
            const { box, pages } = rotator;
            if (pages.length === 1 && box.firstChild) return;
            const picks = pages.filter(p => p !== rotator.last).sort(() => Math.random() - 0.5).slice(0, 1);
            if (!picks.length) picks.push(...pages);
            rotator.last = picks[0];
            box.replaceChildren(...picks.map(entry => {
                const img = document.createElement('img');
                img.alt = '';
                attachImage(img, entry.id);
                img.loading = 'eager';
                return img;
            }));
        });
        shuffle();
        renderCategoryRow.timer = setInterval(() => {
            rotators.forEach(({ box, pages }) => {
                if (pages.length > 1) box.classList.add('fading');
            });
            setTimeout(() => {
                shuffle();
                rotators.forEach(({ box }) => box.classList.remove('fading'));
            }, 400);
        }, 2500);
        return;
    }

    row.appendChild(makeBackButton());

    const subs = getSubCategories(view);

    if (subs.length > 0) {
        [{ id: 'all', label: 'All' }, ...subs].forEach(sub => {
            const btn = document.createElement('button');
            btn.className = 'category-card' + (sub.id === subCategory ? ' active' : '');
            btn.dataset.category = sub.id;

            const label = document.createElement('span');
            label.className = 'category-label';
            label.textContent = sub.label;

            btn.appendChild(label);
            btn.addEventListener('click', () => {
                subCategory = sub.id;
                renderCategoryRow();
                renderItems();
                playEnter();
            });

            row.appendChild(btn);
        });
    }
}

function currentFilteredEntries() {
    const searchInput = document.querySelector('.wiki-search-box input');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

    let entries = allEntries;

    if (view !== 'root') {
        entries = entries.filter(e => e['main-category'] === view);

        if (subCategory !== 'all') {
            entries = entries.filter(e => e.category === subCategory);
        }
    }

    if (query) {
        entries = entries.filter(e => (e.name || '').toLowerCase().includes(query));
    }

    return [...entries].sort((a, b) =>
        (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base', numeric: true })
    );
}

function renderItems() {
    const grid = document.getElementById('item-grid');
    grid.replaceChildren();

    const query = document.querySelector('.wiki-search-box input').value.trim();
    document.getElementById('category-row').hidden = view === 'root' && query !== '';
    if (view === 'root' && !query) return;

    const entries = currentFilteredEntries();

    if (entries.length === 0) {
        const hasAny = view === 'root' || allEntries.some(e => e['main-category'] === view);
        const empty = document.createElement('p');
        empty.className = 'item-grid-empty';
        empty.textContent = hasAny ? 'No entries match your search.' : 'Coming soon.';
        grid.appendChild(empty);
        return;
    }

    let group = '';
    entries.forEach((entry, i) => {
        const first = (entry.name || '#').charAt(0).toUpperCase();
        const letter = /[A-Z]/.test(first) ? first : '#';
        if (letter !== group) {
            group = letter;
            const heading = document.createElement('h2');
            heading.className = 'item-letter';
            heading.textContent = letter;
            grid.appendChild(heading);
        }
        const card = getCard(entry);
        card.style.setProperty('--i', Math.min(i, 14));
        grid.appendChild(card);
    });
}

function playEnter() {
    const grid = document.getElementById('item-grid');
    grid.classList.remove('entering');
    void grid.offsetWidth;
    grid.classList.add('entering');
    clearTimeout(playEnter.timer);
    playEnter.timer = setTimeout(() => grid.classList.remove('entering'), 1400);
}

function switchView(next) {
    const parts = ['wiki-title-text', 'category-row', 'item-grid'].map(id => document.getElementById(id));
    parts.forEach(el => el.classList.add('view-fade', 'view-out'));
    clearTimeout(switchView.timer);
    switchView.timer = setTimeout(() => {
        view = next;
        subCategory = 'all';
        renderAll();
        window.scrollTo({ top: 0 });
        parts.forEach(el => el.classList.remove('view-out'));
    }, 250);
}

function renderAll() {
    renderTitle();
    toggleSearchBar();
    renderCategoryRow();
    renderItems();
}

function setupSearch() {
    const searchInput = document.querySelector('.wiki-search-box input');
    searchInput.addEventListener('input', () => renderItems());
}

async function initWiki() {
    const grid = document.getElementById('item-grid');

    try {
        const response = await fetch(WIKI_DATA_PATH);
        if (!response.ok) throw new Error(`Failed to load ${WIKI_DATA_PATH}`);

        allEntries = await response.json();
        pageDates = await fetch('data/dates.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
        filledPages = await fetch('data/wikiinfo.json').then(r => r.ok ? r.json() : null).then(list => list && new Set(list.map(i => i.id))).catch(() => null);
        setupSearch();
        renderAll();
    } catch (err) {
        console.error('Could not load wiki data:', err);
        grid.innerHTML = '<p class="item-grid-empty">Could not load wiki entries. If you\'re opening this file directly, run it through a local server (e.g. VS Code Live Server) — fetch() needs http:// to read data/wiki.json.</p>';
    }
}

initWiki();