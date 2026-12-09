(() => {
    'use strict';

    const root = document.documentElement;
    const projectName = document.title.split(' | ').at(-1);
    const workspace = document.querySelector('.explorer-workspace');
    const viewport = workspace.querySelector('.map-viewport');
    const tabs = [...workspace.querySelectorAll('[data-tab]')];
    const controls = new Map([...workspace.querySelectorAll('[data-control]')].map(button => [button.dataset.control, button]));
    const zoomLevel = workspace.querySelector('.zoom-level');
    const announcement = document.getElementById('explorer-announcement');
    const languageField = document.getElementById('explorer-language');
    const themeField = document.getElementById('explorer-theme');
    const componentPicker = document.getElementById('component-picker');
    const details = new Map([...document.querySelectorAll('[data-component]')].map(entry => [entry.dataset.component, entry]));
    const inspectorTitle = document.getElementById('inspector-title');
    const inspector = document.getElementById('inspector-content');
    const indexLink = document.getElementById('inspector-index');
    const schemas = [...viewport.querySelectorAll('[data-view]')].map(section => {
        const svg = section.querySelector('svg');
        const natural = svg.viewBox.baseVal;
        const base = { x: natural.x, y: natural.y, width: natural.width, height: natural.height };
        const nodes = [...svg.querySelectorAll('[data-node]')];
        return [section.dataset.view, {
            section, svg, label: svg.getAttribute('aria-label'), base, box: { ...base }, nodes,
            wires: [...svg.querySelectorAll('.wire')],
        }];
    });
    const maps = new Map(schemas);
    const englishLabels = new Map([...document.querySelectorAll('[data-label-fr]')]
        .map(element => [element, element.getAttribute('aria-label')]));
    const englishOptions = new Map([...document.querySelectorAll('[data-option-fr]')]
        .map(option => [option, option.textContent]));
    const fullscreenSiblings = [...document.body.children, ...workspace.parentElement.children]
        .filter(item => item !== workspace && item !== workspace.parentElement);
    let view = 'overview';
    let selected = inspector.querySelector('[data-details]').dataset.details;
    const initialSelection = selected;
    let highlighting = false;
    let drag = null;
    let language = preference('portfolio-language') === 'fr' ? 'fr' : 'en';
    let theme = preference('portfolio-public-theme') === 'light' ? 'light' : 'dark';

    function preference(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }

    function remember(key, value) {
        try { localStorage.setItem(key, value); } catch { /* Display preferences can work for this visit. */ }
    }

    function setLanguageNodes(container) {
        for (const node of container.querySelectorAll('[data-language]')) {
            node.toggleAttribute('hidden', node.dataset.language !== language);
        }
    }

    function labelFor(node, lang = language) {
        return details.get(node.dataset.node).querySelector('summary [data-language="' + lang + '"]').textContent;
    }

    function applyLanguage() {
        root.lang = language;
        setLanguageNodes(document);
        for (const [element, english] of englishLabels) {
            const label = language === 'fr' ? element.dataset.labelFr : english;
            element.setAttribute('aria-label', label);
            if (element.hasAttribute('title')) element.title = label;
        }
        for (const [option, english] of englishOptions) {
            option.textContent = language === 'fr' ? option.dataset.optionFr : english;
        }
        for (const [id, map] of maps) {
            map.svg.setAttribute('aria-label', language === 'fr' ?
                tabs.find(tab => tab.dataset.tab === id).querySelector('[lang="fr"]').textContent : map.label);
            for (const node of map.nodes) {
                const visibleName = node.querySelector('.node-name[data-language="' + language + '"]').textContent.trim();
                const visibleType = node.querySelector('.node-type[data-language="' + language + '"]').textContent;
                const fullName = labelFor(node);
                node.querySelector('title').textContent = fullName;
                node.setAttribute('aria-label', visibleName + ' ' + visibleType + (fullName === visibleName ? '' : ' · ' + fullName));
            }
        }
        document.title = document.querySelector('h1 [data-language="' + language + '"]').textContent + ' | ' + projectName;
        languageField.value = language;
        updatePicker();
        syncFullscreen();
    }

    function applyTheme() {
        root.dataset.theme = theme;
        themeField.value = theme;
    }

    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    function renderBox(map) {
        const { base, box, svg } = map;
        box.x = clamp(box.x, 0, base.width - box.width);
        box.y = clamp(box.y, 0, base.height - box.height);
        svg.setAttribute('viewBox', [box.x, box.y, box.width, box.height].join(' '));
        zoomLevel.value = Math.round(base.width / box.width * 100) + '%';
        controls.get('zoom-in').disabled = box.width <= base.width / 3.5 + .01;
        controls.get('zoom-out').disabled = box.width >= base.width - .01;
    }

    function zoom(map, factor) {
        const { box, base } = map;
        const width = clamp(box.width / factor, base.width / 3.5, base.width);
        const height = width * base.height / base.width;
        box.x += (box.width - width) / 2;
        box.y += (box.height - height) / 2;
        box.width = width;
        box.height = height;
        renderBox(map);
    }

    function resetBox(map) {
        map.box = { ...map.base };
        renderBox(map);
    }

    function focusNode(map, node) {
        if (!node) return;
        const transform = node.transform.baseVal.getItem(0).matrix;
        const bounds = node.getBBox();
        const { box } = map;
        const centerX = transform.e + bounds.x + bounds.width / 2;
        const centerY = transform.f + bounds.y + bounds.height / 2;
        if (centerX < box.x + 25 || centerX > box.x + box.width - 25) box.x = centerX - box.width / 2;
        if (centerY < box.y + 25 || centerY > box.y + box.height - 25) box.y = centerY - box.height / 2;
        renderBox(map);
        for (const candidate of map.nodes) candidate.setAttribute('tabindex', candidate === node ? '0' : '-1');
        node.focus({ preventScroll: true });
    }

    function updatePicker() {
        const options = maps.get(view).nodes.map(node => new Option(labelFor(node), node.dataset.node));
        const containsSelection = options.some(option => option.value === selected);
        if (!containsSelection) options.unshift(new Option(language === 'fr' ? 'Sélectionner…' : 'Select…', ''));
        componentPicker.replaceChildren(...options);
        componentPicker.value = containsSelection ? selected : '';
    }

    function paintSelection() {
        const map = maps.get(view);
        const neighbors = new Set();
        const present = map.nodes.some(node => node.dataset.node === selected);
        for (const wire of map.wires) {
            const connected = present && highlighting && [wire.dataset.from, wire.dataset.to].includes(selected);
            wire.toggleAttribute('data-active', connected);
            wire.toggleAttribute('data-dim', present && highlighting && !connected);
            if (connected) {
                neighbors.add(wire.dataset.from);
                neighbors.add(wire.dataset.to);
            }
        }
        updatePicker();
        const tabStop = map.nodes.find(node => node.dataset.node === selected) ?? map.nodes[0];
        for (const node of map.nodes) {
            const active = node.dataset.node === selected;
            node.setAttribute('aria-pressed', String(active));
            node.setAttribute('tabindex', node === tabStop ? '0' : '-1');
            node.toggleAttribute('data-neighbor', !active && neighbors.has(node.dataset.node));
            node.toggleAttribute('data-dim', present && highlighting && !active && !neighbors.has(node.dataset.node));
        }
    }

    function renderInspector() {
        const entry = details.get(selected);
        const summary = entry.querySelector('summary');
        inspectorTitle.replaceChildren(...[...summary.children].map(child => child.cloneNode(true)));
        inspector.replaceChildren(entry.querySelector('.component-detail').cloneNode(true));
        setLanguageNodes(inspectorTitle);
        setLanguageNodes(inspector);
        indexLink.href = '#' + entry.id;
    }

    function chooseView(next) {
        view = next;
        for (const [id, map] of maps) map.section.hidden = id !== view;
        for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.tab === view));
        for (const description of workspace.querySelectorAll('[data-view-description]')) {
            description.hidden = description.dataset.viewDescription !== view;
        }
        renderBox(maps.get(view));
        paintSelection();
    }

    function select(id, follow = false, moveFocus = false) {
        if (!details.has(id)) return;
        selected = id;
        highlighting = true;
        if (follow && !maps.get(view).nodes.some(node => node.dataset.node === id)) {
            for (const [key, map] of maps) {
                if (!map.nodes.some(node => node.dataset.node === id)) continue;
                chooseView(key);
                break;
            }
        }
        renderInspector();
        paintSelection();
        const node = maps.get(view).nodes.find(candidate => candidate.dataset.node === id);
        if (moveFocus) focusNode(maps.get(view), node);
        const name = inspectorTitle.querySelector('[data-language="' + language + '"]').textContent;
        announcement.textContent = language === 'fr' ? 'Composant sélectionné : ' + name : 'Selected component: ' + name;
    }

    function setFallbackFullscreen(active) {
        workspace.toggleAttribute('data-fullscreen', active);
        for (const item of fullscreenSiblings) item.inert = active;
    }

    function syncFullscreen() {
        const active = document.fullscreenElement === workspace || workspace.hasAttribute('data-fullscreen');
        const button = controls.get('fullscreen');
        button.setAttribute('aria-pressed', String(active));
        const text = active ? ['Exit fullscreen', 'Quitter le plein écran'] : ['Fullscreen', 'Plein écran'];
        button.querySelector('[lang=en]').textContent = text[0];
        button.querySelector('[lang=fr]').textContent = text[1];
        const label = text[language === 'fr' ? 1 : 0];
        button.setAttribute('aria-label', label);
        button.title = label;
    }

    async function fullscreen() {
        if (document.fullscreenElement === workspace) {
            await document.exitFullscreen();
        } else if (workspace.hasAttribute('data-fullscreen')) {
            setFallbackFullscreen(false);
        } else {
            try {
                if (!workspace.requestFullscreen) throw new Error('Fullscreen unavailable');
                await workspace.requestFullscreen();
            } catch {
                setFallbackFullscreen(true);
            }
        }
        applyLanguage();
    }

    const directions = { 'pan-left': [-1, 0], 'pan-up': [0, -1], 'pan-down': [0, 1], 'pan-right': [1, 0] };
    for (const [action, button] of controls) {
        button.addEventListener('click', () => {
            const map = maps.get(view);
            if (action === 'zoom-in') zoom(map, 1.35);
            if (action === 'zoom-out') zoom(map, 1 / 1.35);
            if (action === 'fit') resetBox(map);
            if (action === 'reset') {
                selected = map.nodes.some(node => node.dataset.node === initialSelection) ? initialSelection : map.nodes[0].dataset.node;
                highlighting = false;
                resetBox(map);
                renderInspector();
                paintSelection();
            }
            if (action === 'fullscreen') void fullscreen();
            if (Object.hasOwn(directions, action)) {
                const [x, y] = directions[action];
                map.box.x += x * map.box.width * .16;
                map.box.y += y * map.box.height * .16;
                renderBox(map);
            }
        });
    }

    for (const [id, map] of maps) {
        for (const [index, node] of map.nodes.entries()) {
            node.setAttribute('role', 'button');
            node.setAttribute('tabindex', index === 0 ? '0' : '-1');
            node.setAttribute('aria-pressed', 'false');
            node.addEventListener('click', () => select(node.dataset.node));
            node.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    select(node.dataset.node);
                    return;
                }
                const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
                if (!direction) return;
                event.preventDefault();
                focusNode(map, map.nodes[(index + direction + map.nodes.length) % map.nodes.length]);
            });
        }
        map.svg.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.target.closest('[data-node]') || map.box.width >= map.base.width) return;
            const scale = map.svg.getScreenCTM()?.a;
            if (!scale) return;
            drag = { id, x: event.clientX, y: event.clientY, boxX: map.box.x, boxY: map.box.y, scale };
            map.svg.setPointerCapture(event.pointerId);
            viewport.toggleAttribute('data-dragging', true);
        });
        map.svg.addEventListener('pointermove', event => {
            if (drag?.id !== id) return;
            map.box.x = drag.boxX - (event.clientX - drag.x) / drag.scale;
            map.box.y = drag.boxY - (event.clientY - drag.y) / drag.scale;
            renderBox(map);
        });
        map.svg.addEventListener('lostpointercapture', () => {
            drag = null;
            viewport.removeAttribute('data-dragging');
        });
    }

    workspace.addEventListener('click', event => {
        const link = event.target.closest('[data-select-component]');
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(link.dataset.selectComponent, true, true);
    });
    function openIndexEntry() {
        const entry = [...details.values()].find(item => '#' + item.id === location.hash);
        if (entry) entry.open = true;
    }

    for (const tab of tabs) tab.addEventListener('click', () => chooseView(tab.dataset.tab));
    componentPicker.addEventListener('change', () => select(componentPicker.value));
    window.addEventListener('hashchange', openIndexEntry);
    document.addEventListener('fullscreenchange', applyLanguage);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && workspace.hasAttribute('data-fullscreen')) {
            setFallbackFullscreen(false);
            applyLanguage();
            controls.get('fullscreen').focus();
        }
    });
    languageField.addEventListener('change', () => {
        language = languageField.value === 'fr' ? 'fr' : 'en';
        remember('portfolio-language', language);
        applyLanguage();
    });
    themeField.addEventListener('change', () => {
        theme = themeField.value === 'light' ? 'light' : 'dark';
        remember('portfolio-public-theme', theme);
        applyTheme();
    });
    applyLanguage();
    applyTheme();
    chooseView(view);
    openIndexEntry();
    viewport.setAttribute('data-ready', '');
    for (const item of document.querySelectorAll('[data-interactive]')) item.hidden = false;
})();
