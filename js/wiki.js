// wikipedgage
























// tis reads entries from data/wiki.json and builds one card per entry automatically
// to add a new item, just add a new object to data/wiki.json gg freaking ez



const WIKI_DATA_PATH = 'data/wiki.json';
const ASSETS_PATH = 'assets/thumbnail/';

const IMAGE_EXT = 'webp';
const ASSET_VERSION = 2;

const MAIN_CATEGORIES = [
    { 
        id: 'plot', 
        label: 'PLOT', 
        description: 'Information about the Plots and Configs', 
        subCategories: {
            configurations: 'Configurations'
        } 
    },


    {
        id: 'parts',
        label: 'PARTS',
        description: 'Information about the Parts',
        subCategories: {
            parts: 'Parts',
            shapes: 'Shapes',
            meshes: 'Meshes',
            advanced: 'Advanced',
            logic: 'Logic',
            'complex-logic': 'Complex Logic',
            mechanical: 'Mechanical',
            rigs: 'Rigs'
        }
    },


    { 
        id: 'editor', 
        label: 'EDITOR', 
        description: 'Information about the Editor', 
        subCategories: {} 
    },


    { 
        id: 'miscellaneous', 
        label: 'MISC', 
        description: 'Random Information about Random Stuff', 
        subCategories: {
            events: 'Events',
            groups: 'Groups',
            others: 'Others'
        } 
    }
];


let allEntries = [];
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

function buildCard(entry) {
    const card = document.createElement('a');
    card.className = 'item-card';
    card.href = entry.id ? `item.html?id=${encodeURIComponent(entry.id)}` : '#';
    card.dataset.mainCategory = entry['main-category'] || '';
    card.dataset.category = entry.category || '';

    const thumb = document.createElement('div');
    thumb.className = 'item-thumb';

    if (entry.id) {
        const img = document.createElement('img');
        img.className = entry['main-category'] === 'parts' ? 'item-thumb-img' : 'item-thumb-img-full';
        img.alt = entry.name || '';
        attachImage(img, entry.id);
        thumb.appendChild(img);
    }

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = entry.name || 'Untitled';

    const meta = document.createElement('span');
    meta.className = 'item-meta';
    meta.textContent = entry.category ? subCategoryLabel(entry['main-category'], entry.category) : '';

    card.appendChild(thumb);
    card.appendChild(title);
    card.appendChild(meta);

    return card;
}

// renderi shi (avici hell)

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
    searchBar.style.display = view === 'root' ? 'none' : '';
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
        view = 'root';
        subCategory = 'all';
        renderAll();
    });

    return btn;
}

function renderCategoryRow() {
    const row = document.getElementById('category-row');
    row.innerHTML = '';
    row.classList.remove('is-leaving');
    row.classList.toggle('category-row-root', view === 'root');

    if (view === 'root') {
        MAIN_CATEGORIES.forEach(main => {
            const btn = document.createElement('button');
            btn.className = 'main-category-card';
            btn.dataset.mainCategory = main.id;

            const header = document.createElement('span');
            header.className = 'card-headers';
            header.textContent = main.label;

            const description = document.createElement('span');
            description.className = 'card-description';
            description.textContent = main.description || '';

            const link = document.createElement('span');
            link.className = 'card-link';
            link.textContent = 'Take a Lookie →';

            const mark = document.createElement('span');
            mark.className = 'card-watermark';
            mark.setAttribute('aria-hidden', 'true');
            mark.textContent = main.label;

            btn.appendChild(mark);
            btn.appendChild(header);
            btn.appendChild(description);
            btn.appendChild(link);

            btn.addEventListener('click', () => chooseCategory(btn, main.id));

            row.appendChild(btn);
        });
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

    if (view === 'root') {
        const empty = document.createElement('p');
        empty.className = 'item-grid-empty';
        empty.textContent = 'come pick a category above to browse';
        grid.appendChild(empty);
        return;
    }

    const entries = currentFilteredEntries();

    if (entries.length === 0) {
        const hasAny = allEntries.some(e => e['main-category'] === view);
        const empty = document.createElement('p');
        empty.className = 'item-grid-empty';
        empty.textContent = hasAny ? 'No entries match your search.' : 'Coming soon.';
        grid.appendChild(empty);
        return;
    }

    entries.forEach((entry, i) => {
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

function chooseCategory(btn, id) {
    const row = document.getElementById('category-row');
    if (row.classList.contains('is-leaving')) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.querySelectorAll('.main-category-card').forEach(card => {
        card.getAnimations().forEach(animation => animation.finish());
    });
    void row.offsetWidth;
    row.classList.add('is-leaving');
    btn.classList.add('is-chosen');
    clearTimeout(chooseCategory.timer);
    chooseCategory.timer = setTimeout(() => {
        view = id;
        subCategory = 'all';
        renderAll();
        playEnter();
        window.scrollTo({ top: 0 });
    }, reduce ? 0 : 600);
}

function renderAll() {
    clearTimeout(chooseCategory.timer);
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
        setupSearch();
        renderAll();
    } catch (err) {
        console.error('Could not load wiki data:', err);
        grid.innerHTML = '<p class="item-grid-empty">Could not load wiki entries. If you\'re opening this file directly, run it through a local server (e.g. VS Code Live Server) — fetch() needs http:// to read data/wiki.json.</p>';
    }
}

initWiki();