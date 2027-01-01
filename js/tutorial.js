// tutoriaial palge

// TODO - remove the stupid comments below during a large commit















const TUTORIALS_DATA_PATH = 'data/tutorials.json';

let allTutorials = [];

window.addEventListener('load', () => {
    setTimeout(() => {
        const loadingScreen = document.querySelector('.loadingscreen');
        if (loadingScreen) loadingScreen.remove();
    }, 500);
});

function extractYoutubeId(url) {
    if (!url) return null;
    const patterns = [
        /youtu\.be\/([\w-]{11})/,
        /youtube\.com\/watch\?v=([\w-]{11})/,
        /youtube\.com\/embed\/([\w-]{11})/,
        /youtube\.com\/shorts\/([\w-]{11})/
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

async function fetchYoutubeTitle(videoId) {
    try {
        const res = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${videoId}`);
        if (!res.ok) return null;
        const data = await res.json();
        return data.title || null;
    } catch (err) {
        return null;
    }
}

function closeModal() {
    const overlay = document.getElementById('tutorial-modal-overlay');
    if (overlay) overlay.remove();
    document.removeEventListener('keydown', handleModalKeydown);
}

function handleModalKeydown(event) {
    if (event.key === 'Escape') closeModal();
}

function openModal(videoId, title) {
    const overlay = document.createElement('div');
    overlay.id = 'tutorial-modal-overlay';
    overlay.className = 'tutorial-modal-overlay';

    const modal = document.createElement('div');
    modal.className = 'tutorial-modal';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'tutorial-modal-close';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', closeModal);

    const player = document.createElement('div');
    player.className = 'tutorial-modal-player';

    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
    iframe.title = title || 'YouTube video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.setAttribute('frameborder', '0');

    player.appendChild(iframe);

    const caption = document.createElement('span');
    caption.className = 'tutorial-modal-title';
    caption.textContent = title || '';

    modal.appendChild(closeBtn);
    modal.appendChild(player);
    modal.appendChild(caption);
    overlay.appendChild(modal);

    overlay.addEventListener('click', event => {
        if (event.target === overlay) closeModal();
    });

    document.body.appendChild(overlay);
    document.addEventListener('keydown', handleModalKeydown);
}

function buildCard(entry) {
    const videoId = extractYoutubeId(entry.youtube);

    const card = document.createElement('button');
    card.className = 'tutorial-card';
    card.type = 'button';

    const media = document.createElement('div');
    media.className = 'tutorial-media';

    if (videoId) {
        const thumb = document.createElement('img');
        thumb.className = 'tutorial-thumb';
        thumb.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
        thumb.alt = entry.title || '';
        media.appendChild(thumb);
    }

    const overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay';
    media.appendChild(overlay);

    const playIcon = document.createElement('span');
    playIcon.className = 'tutorial-play-icon';
    playIcon.textContent = '▶';
    media.appendChild(playIcon);

    const title = document.createElement('span');
    title.className = 'tutorial-title';
    title.textContent = entry.title || 'Untitled';
    media.appendChild(title);

    card.appendChild(media);

    card.addEventListener('click', () => {
        if (!videoId) return;
        openModal(videoId, entry.title);
    });

    return card;
}

function renderGrid(entries) {
    const grid = document.getElementById('tutorial-grid');
    grid.innerHTML = '';

    if (entries.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'item-grid-empty';
        empty.textContent = 'No tutorials match your search.';
        grid.appendChild(empty);
        return;
    }

    entries.forEach(entry => grid.appendChild(buildCard(entry)));
}

function applyFilter() {
    const searchInput = document.querySelector('.wiki-search-box input');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

    const entries = query
        ? allTutorials.filter(e => (e.title || '').toLowerCase().includes(query))
        : allTutorials;

    renderGrid(entries);
}

function setupSearch() {
    const searchInput = document.querySelector('.wiki-search-box input');
    searchInput.addEventListener('input', applyFilter);
}

async function initTutorials() {
    const grid = document.getElementById('tutorial-grid');

    try {
        const response = await fetch(TUTORIALS_DATA_PATH);
        if (!response.ok) throw new Error(`Failed to load ${TUTORIALS_DATA_PATH}`);

        allTutorials = await response.json();

        for (let i = allTutorials.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allTutorials[i], allTutorials[j]] = [allTutorials[j], allTutorials[i]];
        }

        await Promise.all(allTutorials.map(async entry => {
            if (entry.title) return;
            const videoId = extractYoutubeId(entry.youtube);
            if (!videoId) return;
            entry.title = await fetchYoutubeTitle(videoId) || 'Untitled';
        }));

        setupSearch();
        applyFilter();
    } catch (err) {
        console.error('Could not load tutorials data:', err);
        grid.innerHTML = '<p class="item-grid-empty">Could not load tutorials. If you\'re opening this file directly, run it through a local server — fetch() needs http:// to read data/tutorials.json.</p>';
    }
}

initTutorials();