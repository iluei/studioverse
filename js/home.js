// yes i MADE this with ai, i am not doing the fucking math





















(function () {



    const PANO_OFFSET_DEG = 80;  
    const PANO_Y = 100;        
    













    const world = document.getElementById('world');
    if (!world) return;

    const ring = world.querySelector('.ring');
    const slots = Array.from(ring.querySelectorAll('.slot'));
    const tabs = Array.from(world.querySelectorAll('.world-tab'));
    const video = world.querySelector('.slot-video');
    const bgVideo = world.querySelector('.world-video');
    let bgOn = false;
    const pano = world.querySelector('.world-pano');
    let ratio = 5169 / 814, panW = 3000, ww = 1200;
    const N = slots.length;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let pos = reduce ? 0 : -1.8;
    let target = 0;
    let spacing = 400;
    let dragging = false, startX = 0, startPos = 0, moved = 0, lastX = 0, lastT = 0, vel = 0;
    let leave = 0, leaving = false, leaveHref = null;

    const wrap = d => ((d + N / 2) % N + N) % N - N / 2;
    const mod = v => ((v % N) + N) % N;

    function measure() {
        const panH = Math.round(world.clientHeight);
        panW = Math.round(panH * ratio);
        ww = world.clientWidth;
        if (pano) pano.style.backgroundSize = panW + 'px ' + panH + 'px';
        spacing = slots[0].offsetWidth * (window.innerWidth < 700 ? 0.92 : 1.02);
    }

    function go(i) {
        const base = Math.round(target);
        target = base + wrap(i - base);
    }

    function step(dir) {
        target = Math.round(target) + dir;
    }

    function render() {
        ring.style.transform = `scale(${1 + leave})`;

        slots.forEach((slot, i) => {
            const o = wrap(i - pos);
            const d = Math.abs(o);
            const scale = 1 - Math.min(d, 1) * 0.18;
            slot.style.transform = `translate(-50%, -50%) translateX(${o * spacing}px) scale(${scale})`;
            const alpha = d <= 1 ? 1 - d * 0.45 : Math.max(0, 0.55 * (1.8 - d) / 0.8);
            slot.style.opacity = alpha.toFixed(3);
            slot.style.visibility = alpha < 0.05 ? 'hidden' : 'visible';
            slot.style.zIndex = String(100 - Math.round(d * 10));
            slot.classList.toggle('is-active', d < 0.5);
            slot.style.pointerEvents = d > 1.4 ? 'none' : 'auto';
        });

        const active = mod(Math.round(pos));
        tabs.forEach((tab, i) => tab.classList.toggle('active', i === active));

    
        if (pano) pano.style.backgroundPosition = (ww / 2 - (pos / N + PANO_OFFSET_DEG / 360) * panW).toFixed(1) + 'px ' + PANO_Y + '%';

        world.style.setProperty('--shift', (pos * -180).toFixed(1));
        world.style.setProperty('--spin', (pos * -22).toFixed(2) + 'deg');
        world.style.setProperty('--leave', leave.toFixed(3));

    
        const vid = reduce ? 0 : Math.max(0, Math.min(1, 1.4 - Math.abs(wrap(0 - pos)) * 2.2));
        world.style.setProperty('--video', vid.toFixed(3));
        if (bgVideo) {
            if (vid > 0.02 && !bgOn) {
                bgOn = true;
                if (video) bgVideo.currentTime = video.currentTime;
                const p = bgVideo.play();
                if (p && p.catch) p.catch(() => {});
            } else if (vid <= 0.02 && bgOn) {
                bgOn = false;
                bgVideo.pause();
            }
            if (bgOn && video && Math.abs(bgVideo.currentTime - video.currentTime) > 0.15) bgVideo.currentTime = video.currentTime;
        }
    }

    function tick() {
        if (!dragging) {
            if (reduce) pos = target;
            else pos += (target - pos) * 0.1;
            if (Math.abs(target - pos) < 0.0004) pos = target;
        }

        if (leaving) {
            leave += (1 - leave) * 0.09;
            if (leave > 0.985 && leaveHref) {
                const href = leaveHref;
                leaveHref = null;
                window.location.href = href;
            }
        }

        render();
        requestAnimationFrame(tick);
    }

    world.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.target.closest('.world-tab, .world-arrow')) return;
        dragging = true;
        moved = 0;
        startX = lastX = event.clientX;
        startPos = pos;
        lastT = performance.now();
        vel = 0;
    });

    window.addEventListener('pointermove', event => {
        if (!dragging) return;
        const dx = event.clientX - startX;
        moved = Math.max(moved, Math.abs(dx));
        const unit = Math.max(260, world.clientWidth / 3.2);
        pos = startPos - dx / unit;
        target = pos;
        const now = performance.now();
        vel = ((event.clientX - lastX) / unit) / Math.max(1, now - lastT) * 16;
        lastX = event.clientX;
        lastT = now;
    });

    function release() {
        if (!dragging) return;
        dragging = false;
        target = Math.round(pos - vel * 6);
    }

    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    let wheelTimer = 0;
    world.addEventListener('wheel', event => {
        const scrollable = document.documentElement.scrollHeight > window.innerHeight + 4;
        const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
        if (scrollable && !horizontal) return;
        event.preventDefault();
        target += (horizontal ? event.deltaX : event.deltaY) * 0.005;
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => { target = Math.round(target); }, 140);
    }, { passive: false });

    window.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') step(-1);
        else if (event.key === 'ArrowRight') step(1);
    });

    slots.forEach((slot, i) => {
        slot.draggable = false;
        slot.addEventListener('click', event => {
            if (event.detail !== 0 && moved > 6) {
                event.preventDefault();
                return;
            }
            if (!slot.classList.contains('is-active')) {
                event.preventDefault();
                go(i);
                return;
            }
            if (slot.target === '_blank' || reduce) return;
            if (event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            if (leaving) return;
            leaving = true;
            leaveHref = slot.href;
        });
        slot.addEventListener('focus', () => go(i));
    });

    tabs.forEach((tab, i) => tab.addEventListener('click', () => go(i)));
    world.querySelector('.world-arrow-prev').addEventListener('click', () => step(-1));
    world.querySelector('.world-arrow-next').addEventListener('click', () => step(1));

    if (video) video.addEventListener('playing', () => video.classList.add('is-playing'));

    window.addEventListener('pageshow', event => {
        if (!event.persisted) return;
        leaving = false;
        leave = 0;
        leaveHref = null;
    });

    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    if (document.fonts) document.fonts.ready.then(measure);

    const probe = new Image();
    probe.onload = () => { ratio = probe.naturalWidth / probe.naturalHeight; measure(); };
    probe.src = 'assets/panorama.webp';

    measure();
    requestAnimationFrame(tick);
})();