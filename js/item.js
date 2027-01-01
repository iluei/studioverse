// page handler thingy

// TODO - comments page on each pages











const WIKI_DATA_PATH = 'data/wiki.json';
const WIKI_INFO_PATH = 'data/wikiinfo.json';
const ASSETS_PATH = 'assets/thumbnail/';
const GALLERY_PATH = 'assets/gallery/';

const IMAGE_EXT = 'webp';
const ASSET_VERSION = 4;
const MAX_GALLERY_IMAGES = 30;

const RESERVED_INFO_KEYS = ['id', 'name', 'description', 'captions'];

window.addEventListener('load', () => {
    setTimeout(() => {
        const loadingScreen = document.querySelector('.loadingscreen');
        if (loadingScreen) loadingScreen.remove();
    }, 500);
});

function probeImage(url) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = url;
    });
}

async function findImage(basePath) {
    const url = `${basePath}.${IMAGE_EXT}?v=${ASSET_VERSION}`;
    return (await probeImage(url)) ? url : null;
}

async function buildGallery(id) {
    const slides = [];

    const thumbnail = await findImage(`${ASSETS_PATH}${id}`);
    if (thumbnail) slides.push(thumbnail);

    for (let i = 1; i <= MAX_GALLERY_IMAGES; i++) {
        const match = await findImage(`${GALLERY_PATH}${id}/${i}`);
        if (!match) break;
        slides.push(match);
    }

    return slides;
}


let gallerySlides = [];
let galleryIndex = 0;

function renderGallery() {
    const image = document.getElementById('gallery-image');
    const prevBtn = document.getElementById('gallery-prev');
    const nextBtn = document.getElementById('gallery-next');
    const dotsRow = document.getElementById('gallery-dots');

    if (gallerySlides.length === 0) {
        image.removeAttribute('src');
        image.alt = 'No images available';
        prevBtn.classList.add('is-hidden');
        nextBtn.classList.add('is-hidden');
        dotsRow.innerHTML = '';
        return;
    }

    image.src = gallerySlides[galleryIndex];
    image.classList.remove('swap');
    void image.offsetWidth;
    image.classList.add('swap');

    const hasMultiple = gallerySlides.length > 1;
    prevBtn.classList.toggle('is-hidden', !hasMultiple);
    nextBtn.classList.toggle('is-hidden', !hasMultiple);

    dotsRow.innerHTML = '';
    if (hasMultiple) {
        gallerySlides.forEach((_, i) => {
            const dot = document.createElement('button');
            dot.className = 'gallery-dot' + (i === galleryIndex ? ' active' : '');
            dot.addEventListener('click', () => {
                galleryIndex = i;
                renderGallery();
            });
            dotsRow.appendChild(dot);
        });
    }
}

function setupGalleryControls() {
    document.getElementById('gallery-prev').addEventListener('click', () => {
        if (gallerySlides.length === 0) return;
        galleryIndex = (galleryIndex - 1 + gallerySlides.length) % gallerySlides.length;
        renderGallery();
    });

    document.getElementById('gallery-next').addEventListener('click', () => {
        if (gallerySlides.length === 0) return;
        galleryIndex = (galleryIndex + 1) % gallerySlides.length;
        renderGallery();
    });

    document.addEventListener('keydown', event => {
        if (gallerySlides.length < 2) return;
        if (event.key === 'ArrowLeft') document.getElementById('gallery-prev').click();
        else if (event.key === 'ArrowRight') document.getElementById('gallery-next').click();
    });

    const viewport = document.querySelector('.gallery-viewport');
    let startX = null;
    viewport.addEventListener('touchstart', event => {
        startX = event.touches[0].clientX;
    }, { passive: true });
    viewport.addEventListener('touchend', event => {
        if (startX === null) return;
        const dx = event.changedTouches[0].clientX - startX;
        startX = null;
        if (Math.abs(dx) > 40) document.getElementById(dx < 0 ? 'gallery-next' : 'gallery-prev').click();
    });
}

function getRequestedId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id');
}


function formatSectionTitle(key) {
    return key
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const LINK_PATTERN = /\(([^()]+)\)\[([^[\]]+)\]/g;

function appendTextWithLinks(parent, text) {
    LINK_PATTERN.lastIndex = 0;
    let lastIndex = 0;
    let match;

    while ((match = LINK_PATTERN.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        }

        const anchor = document.createElement('a');
        anchor.className = 'item-link';
        if (/^(https:\/\/|[^:]*$)/i.test(match[1])) anchor.href = match[1];
        anchor.textContent = match[2];
        anchor.target = '_self';
        anchor.rel = 'noopener';
        parent.appendChild(anchor);

        lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
}

function buildSection(titleText, bodyText) {
    const section = document.createElement('section');
    section.className = 'item-section';

    if (titleText !== null) {
        section.classList.add('item-section-titled');

        const label = document.createElement('span');
        label.className = 'item-section-label';
        label.textContent = formatSectionTitle(titleText);
        section.appendChild(label);
    } else {
        section.classList.add('item-continuation');
    }

    const body = document.createElement('p');
    body.className = 'item-description';
    appendTextWithLinks(body, bodyText);

    section.appendChild(body);
    return section;
}

function sectionBaseName(key) {
    return key.replace(/[-_ ]?\d+$/, '').trim().toLowerCase();
}

function buildInlineImage(id, n, caption) {
    const wrapper = document.createElement('section');
    wrapper.className = 'item-section item-inline-image-section';

    const img = document.createElement('img');
    img.className = 'item-inline-image';
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', () => wrapper.remove(), { once: true });
    img.src = `${GALLERY_PATH}${id}/${n}.${IMAGE_EXT}?v=${ASSET_VERSION}`;

    wrapper.appendChild(img);
    if (caption) {
        const text = document.createElement('p');
        text.className = 'item-image-caption';
        text.textContent = caption;
        wrapper.appendChild(text);
    }
    return wrapper;
}

function isImageKey(key) {
    return /^img/i.test(key);
}

function isCodeKey(key) {
    return /^code[-_ ]?\d*$/i.test(key);
}

function buildCodeBlock(value) {
    const section = document.createElement('section');
    section.className = 'item-section item-code-section';

    const wrap = document.createElement('div');
    wrap.className = 'item-code-wrap';

    const pre = document.createElement('pre');
    pre.className = 'item-code';

    const code = document.createElement('code');
    code.textContent = Array.isArray(value) ? value.join('\n') : String(value);

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'item-code-copy';
    copy.textContent = 'Copy';
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(code.textContent);
            copy.textContent = 'Copied';
        } catch (err) {
            copy.textContent = 'Failed';
        }
        setTimeout(() => { copy.textContent = 'Copy'; }, 1400);
    });

    pre.appendChild(code);
    wrap.appendChild(pre);
    wrap.appendChild(copy);
    section.appendChild(wrap);
    return section;
}

function renderInfoSections(info, id) {
    const container = document.getElementById('item-info-sections');
    container.innerHTML = '';

    const description = info && info.description
        ? info.description
        : 'Seems like the content of this page hasnt been made yet, this is your chance to make one!';
    container.appendChild(buildSection('Description', description));


    const seenCategories = new Set(['description']);

    if (info) {
        Object.keys(info)
            .filter(key => !RESERVED_INFO_KEYS.includes(key))
            .forEach(key => {
                if (isImageKey(key)) {
                    if (String(info[key]).startsWith('blob:')) {
                        const added = buildInlineImage(id, 1, info.captions?.[key]);
                        added.querySelector('img').src = info[key];
                        container.appendChild(added);
                        return;
                    }
                    const n = parseInt(info[key], 10);
                    if (Number.isFinite(n) && n > 0) {
                        container.appendChild(buildInlineImage(id, n, info.captions?.[key]));
                    } else {
                        console.warn(`wikiinfo.json entry "${id}": "${key}" must be a gallery image number (1, 2, 3...).`);
                    }
                    return;
                }
                if (isCodeKey(key)) {
                    container.appendChild(buildCodeBlock(info[key]));
                    return;
                }
                const base = sectionBaseName(key);
                if (seenCategories.has(base)) {
                    container.appendChild(buildSection(null, String(info[key])));
                    return;
                }
                seenCategories.add(base);
                container.appendChild(buildSection(key, String(info[key])));
            });
    }
}

function formatLabel(slug) {
    return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function renderCrumbs(entry) {
    const nav = document.getElementById('item-crumbs');
    const page = document.getElementById('item-page');
    nav.replaceChildren();
    if (!entry) return;

    page.dataset.category = entry['main-category'] || '';

    const trail = [
        { text: 'Wiki', href: 'wiki.html' },
        { text: entry['main-category'] ? formatLabel(entry['main-category']) : '', main: true },
        { text: entry.category ? formatLabel(entry.category) : '' }
    ].filter(part => part.text);

    trail.forEach((part, i) => {
        if (i > 0) {
            const sep = document.createElement('span');
            sep.className = 'item-crumb-sep';
            sep.setAttribute('aria-hidden', 'true');
            sep.textContent = '/';
            nav.appendChild(sep);
        }
        const node = document.createElement(part.href ? 'a' : 'span');
        node.className = 'item-crumb' + (part.main ? ' item-crumb-main' : '');
        node.textContent = part.text;
        if (part.href) node.href = part.href;
        nav.appendChild(node);
    });
}

async function renderUpdateLog(id) {
    const dates = await fetch('data/dates.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const log = dates[id]?.log || [];
    document.getElementById('item-log-list').replaceChildren(...log.map(({ by, at }) => {
        const row = document.createElement('li');
        const when = new Date(at).toLocaleString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
        row.textContent = `${by} — ${when}`;
        return row;
    }));
    document.getElementById('item-log').hidden = !log.length;
}

async function initItemPage() {
    const titleEl = document.getElementById('item-title-text');

    const id = getRequestedId();

    if (!id) {
        titleEl.textContent = 'Item Not Found';
        renderInfoSections(null, id);
        renderGallery();
        return;
    }

    setupGalleryControls();
    renderUpdateLog(id);

    try {
        const [wikiRes, infoRes] = await Promise.all([
            fetch(WIKI_DATA_PATH),
            fetch(WIKI_INFO_PATH)
        ]);

        if (!wikiRes.ok) throw new Error(`Failed to load ${WIKI_DATA_PATH}`);

        const entries = await wikiRes.json();
        const entry = entries.find(e => e.id === id);

        let infoEntries = [];
        if (infoRes.ok) infoEntries = await infoRes.json();
        const info = infoEntries.find(e => e.id === id);

        if (info && !info.name) {
            console.warn(`wikiinfo.json entry "${id}" is missing its required "name" field.`);
        }
        if (info && !info.description) {
            console.warn(`wikiinfo.json entry "${id}" is missing its required "description" field.`);
        }

        titleEl.textContent = (info && info.name) || (entry && entry.name) || 'Item Not Found';
        document.title = `${titleEl.textContent} — StudioVerse Wiki`;
        renderCrumbs(entry);
        renderInfoSections(info, id);

        gallerySlides = await buildGallery(id);
        galleryIndex = 0;
        renderGallery();
    } catch (err) {
        console.error('Could not load item data:', err);
        titleEl.textContent = 'Item Not Found';
        renderInfoSections(null, id);
        renderGallery();
    }
}

function setupBackButton() {
    const backLink = document.getElementById('item-back-link');
    if (!backLink) return;

    backLink.addEventListener('click', event => {
        if (window.history.length > 1) {
            event.preventDefault();
            window.history.back();
        }
    });
}

// the editor loads this page in a frame and sends it the unsaved content
function initPreview() {
    document.querySelectorAll('header, footer, .item-back, .item-edit-toggle, .loadingscreen').forEach(el => el.remove());
    setupGalleryControls();
    let galleryId = null;
    let saved = [];
    let latest = 0;

    window.addEventListener('message', async event => {
        if (event.origin !== location.origin || event.source !== window.parent) return;
        const data = event.data;
        const turn = ++latest;

        document.getElementById('item-title-text').textContent = data.title;
        renderCrumbs(data.entry);
        renderInfoSections(data.info, data.id);

        if (data.id !== galleryId) {
            const slides = data.id ? await buildGallery(data.id) : [];
            if (turn !== latest) return;
            galleryId = data.id;
            saved = slides;
        }
        gallerySlides = data.thumb ? [data.thumb, ...saved.filter(url => !url.startsWith(ASSETS_PATH))] : saved;
        galleryIndex = 0;
        renderGallery();
    });
}

if (new URLSearchParams(location.search).has('preview')) {
    initPreview();
} else {
    setupBackButton();
    initItemPage();
}