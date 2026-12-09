import { readFile, writeFile, copyFile, mkdir, lstat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { bundleBrowser } from './browser-bundles.mjs';
import {
    canonical, labels, languages, statuses, proxmoxArchitecture,
} from './architecture-model.mjs';
import { ciscoEvidence } from './cisco-evidence.mjs';

const e = value => String(value).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const t = (value, tag = 'span') => languages.map(lang => '<' + tag + ' lang="' + lang +
    '" data-language="' + lang + '"' + (lang === 'fr' ? ' hidden' : '') + '>' + e(value[lang]) + '</' + tag + '>').join('');
const line = (en, fr) => t(labels(en, fr));
const title = labels('Infrastructure Architecture Explorer', 'Explorateur d’architecture d’infrastructure');
const description = labels(
    'Explore a documented Proxmox lab, from the pfSense firewall and VLANs to its virtual workloads and physical directory server.',
    'Explorez un laboratoire Proxmox documenté, du pare-feu pfSense et des VLAN jusqu’aux charges virtualisées et au serveur d’annuaire physique.',
);
const publicationMarker = '<!-- generated architecture explorer -->';
const width = 922;
const boxWidth = 226;
const boxHeight = 54;
const laneWidth = 308;
const paths = {
    router: 'M2 7h16v9H2z M6 11h8m-6-2-2 2 2 2m4-4 2 2-2 2',
    switch: 'M2 7h16v8H2z M5 10v2m3-2v2m4-2v2m3-2v2',
    workstation: 'M3 4h14v10H3z M7 17h6m-3-3v3',
    host: 'M3 4h14v5H3z M3 11h14v5H3z M6 6.5h1m-1 7h1',
    firewall: 'M10 2l6 3v4c0 4-2 6-6 9-4-3-6-5-6-9V5z M7 10l2 2 4-4',
    bridge: 'M3 5h14v10H3z M6 8h2m4 0h2m-8 4h2m4 0h2',
    segment: 'M10 3v5M4 12v-3h12v3M2 12h4v4H2z M8 12h4v4H8z M14 12h4v4h-4z',
    vm: 'M3 4h14v10H3z M7 17h6m-3-3v3',
    container: 'M10 2l7 4v8l-7 4-7-4V6z M3 6l7 4 7-4m-7 4v8',
    service: 'M7 3h6v4H7z M3 13h4v4H3z M13 13h4v4h-4z M10 7v3m-5 3v-3h10v3',
};
const short = (text, limit) => text.length > limit ? text.slice(0, limit - 1).trimEnd() + '…' : text;
function svgText(value, x, y, className, limit = 28) {
    return languages.map(lang => '<text x="' + x + '" y="' + y + '" class="' + className + '" lang="' + lang +
        '" data-language="' + lang + '"' + (lang === 'fr' ? ' hidden' : '') + '>' + e(short(value[lang], limit)) + (className === 'node-name' ? ' ' : '') + '</text>').join('');
}

function graph(components, connections, view, { views, groups, types, key }) {
    const { lanes, edges, title } = views[view];
    const nodes = new Map();
    const backgrounds = [];
    let height = 360;
    for (const [column, lane] of lanes.entries()) {
        const x = 40 + column * laneWidth;
        let top = 22;
        for (const group of lane) {
            const members = components.filter(item => item[view] && item.group === group);
            if (!members.length) continue;
            const groupHeight = 50 + members.length * 66;
            backgrounds.push('<g aria-hidden="true" class="network-group-' + group + '"><rect class="group-frame" x="' + (x - 15) + '" y="' + top +
                '" width="' + (boxWidth + 30) + '" height="' + groupHeight + '" rx="14"/>' +
                svgText(groups[group], x, top + 26, 'group-name', 32) + '</g>');
            members.forEach((item, index) => nodes.set(item.id, { item, x, y: top + 42 + index * 66, column }));
            top += groupHeight + 15;
        }
        height = Math.max(height, top + 8);
    }
    const links = connections.filter(edge => nodes.has(edge.from) && nodes.has(edge.to) && edges.includes(edge.type));
    const counts = new Map();
    const wires = links.map(edge => {
        const a = nodes.get(edge.from);
        const b = nodes.get(edge.to);
        const key = [edge.from, edge.to].sort().join(':');
        const count = counts.get(key) ?? 0;
        counts.set(key, count + 1);
        const direction = a.column <= b.column ? 1 : -1;
        const branch = key === 'cisco' && edge.from === 'switch';
        const y1 = a.y + boxHeight / 2 + count * 8 + (branch ? Math.max(-17, Math.min(17, (b.y - a.y) * .10)) : 0);
        const y2 = b.y + boxHeight / 2 - count * 8;
        const x1 = a.x + (direction > 0 ? boxWidth : 0);
        const x2 = b.x + (a.column === b.column || direction < 0 ? boxWidth : 0);
        const bend = a.column === b.column ? 37 + count * 9 : Math.max(28, Math.abs(x2 - x1) * .45) * direction;
        const cx1 = x1 + bend;
        const cx2 = x2 + (a.column === b.column ? bend : -bend);
        return '<path class="wire wire-' + edge.type + '" data-from="' + edge.from + '" data-to="' + edge.to +
            '" d="M ' + x1 + ' ' + y1 + ' C ' + cx1 + ' ' + y1 + ' ' + cx2 + ' ' + y2 + ' ' + x2 + ' ' + y2 + '"/>';
    });
    const cards = [...nodes.values()].map(({ item, x, y }) => '<g transform="translate(' + x + ' ' + y +
        ')" class="arch-node type-' + item.type + ' status-' + item.status + '" data-node="' + item.id +
        '">' +
        '<title>' + e(item.name.en) + '</title>' +
        '<rect class="node-shell" width="' + boxWidth + '" height="' + boxHeight + '" rx="9"/>' +
        '<rect class="node-icon-bg" x="9" y="10" width="33" height="33" rx="8"/>' +
        '<path class="node-icon" d="' + paths[item.type] + '" transform="translate(16 17)"/>' +
        svgText(item.name, 51, 22, 'node-name', 27) + svgText(types[item.type], 51, 39, 'node-type') +
        '<circle class="node-status" cx="213" cy="40" r="3"/>' +
        '</g>');
    return '<section class="map-view" data-view="' + view + '"' + (view === 'overview' ? '' : ' hidden') + '>' +
        '<svg xmlns="http://www.w3.org/2000/svg" aria-label="' + e(title.en) + '" viewBox="0 0 ' + width + ' ' + height +
        '" data-map="' + view + '" preserveAspectRatio="xMidYMin meet">' + backgrounds.join('') +
        '<g class="wires" aria-hidden="true">' + wires.join('') + '</g>' + cards.join('') + '</svg></section>';
}

function componentDetails(item, components, connections, { types, connectionTypes, documentation }) {
    const neighbors = connections.filter(edge => edge.from === item.id || edge.to === item.id);
    const links = item.documentation.map(url => '<li><a href="' + e(url) + '"' + (url.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"') + '>' +
        t(documentation[url]) + '</a></li>').join('');
    return '<div class="component-detail" data-details="' + item.id + '"><div class="component-meta">' +
        '<span>' + t(types[item.type]) + '</span><span class="status status-' + item.status + '">' + t(statuses[item.status]) +
        '</span></div><p class="technology">' + e(item.technology) + '</p><p>' + t(item.role) + '</p>' +
        '<dl><dt>' + line('Documented configuration', 'Configuration documentée') + '</dt><dd>' + t(item.configuration) + '</dd></dl>' +
        '<h4>' + line('Connected components', 'Composants connectés') + '</h4>' +
        (neighbors.length ? '<ul class="connections">' + neighbors.map(edge => {
            const other = components.get(edge.from === item.id ? edge.to : edge.from);
            return '<li class="connection-' + edge.type + '"><a href="#component-' + other.id +
                '" data-select-component="' + other.id + '">' + t(other.name) + '</a><span class="connection-label">' +
                t(connectionTypes[edge.type]) + ' · ' + t(edge.label) + '</span></li>';
        }).join('') + '</ul>' : '<p>' + line('No documented connections in this configuration.', 'Aucune connexion documentée dans cette configuration.') + '</p>') +
        (links ? '<h4>' + line('Technical documentation', 'Documentation technique') + '</h4><ul class="docs">' + links + '</ul>' : '') +
        '</div>';
}

function componentIndex(data, architecture) {
    const { groups } = architecture;
    const components = new Map(data.components.map(item => [item.id, item]));
    return Object.entries(groups).map(([group, name]) => {
        const entries = data.components.filter(item => item.group === group);
        if (!entries.length) return '';
        return '<section class="index-group"><h3>' + t(name) + '</h3>' + entries.map(item =>
            '<details id="component-' + item.id + '" data-component="' + item.id + '"><summary>' + t(item.name) + '</summary>' +
            componentDetails(item, components, data.connections, architecture) + '</details>').join('') + '</section>';
    }).join('');
}

const button = (key, en, fr, content) => '<button type="button" data-control="' + key +
    '" aria-label="' + e(en) + '" data-label-fr="' + e(fr) + '" title="' + e(en) + '">' + content + '</button>';

async function existingFolder(output, architecturePath) {
    const project = path.join(output, 'projects');
    const route = path.join(output, architecturePath);
    for (const dir of [output, project, route]) {
        const info = await lstat(dir).catch(error => { if (error.code !== 'ENOENT') throw error; });
        if (!info) break;
        if (!info.isDirectory()) throw new Error('Invalid architecture output directory');
        if (dir === route) return route;
    }
    return null;
}

export async function writeExplorerAssets(source, output) {
    const folder = path.join(output, 'assets/explorer');
    await mkdir(folder, { recursive: true });
    await bundleBrowser(source, folder, 'explorer/view3d.jsx', 'view3d.bundle.js');
    for (const file of ['explorer.css', 'explorer.js', 'load-3d.js']) {
        await copyFile(path.join(source, 'explorer', file), path.join(folder, file));
    }
}

export async function writeArchitecture(source, output, data, branding, socialImage, architecture = proxmoxArchitecture) {
    const { path: architecturePath, suffix, key, kicker, views, groups, types, connectionTypes, documentation, initial } = architecture;
    const heading = architecture.title ?? title;
    const summary = architecture.description ?? description;
    let folder = await existingFolder(output, architecturePath);
    const files = ['explorer.css', 'explorer.js', 'load-3d.js'];
    if (!data) {
        if (!folder) return;
        const page = await readFile(path.join(folder, 'index.html'), 'utf8')
            .catch(error => { if (error.code !== 'ENOENT') throw error; });
        if (page?.startsWith(publicationMarker)) {
            for (const file of ['index.html', ...files, 'view3d.bundle.js', 'scene-data.json']) await unlink(path.join(folder, file))
                .catch(error => { if (error.code !== 'ENOENT') throw error; });
        }
        return;
    }
    folder ??= path.join(output, architecturePath);
    await mkdir(folder, { recursive: true });
    const page = await readFile(path.join(source, 'explorer/page.html'), 'utf8');
    const url = canonical + architecturePath;
    const graphMarkup = Object.keys(views).map(view => graph(data.components, data.connections, view, architecture)).join('');
    const first = data.components.find(item => item.id === initial && item.overview) ?? data.components.find(item => item.overview);
    const values = {
        TITLE: e(heading.en),
        DESCRIPTION: e(summary.en),
        SUFFIX: e(suffix),
        ARCHITECTURE: e(key),
        KICKER: e(kicker),
        NOTICE: t(architecture.notice ?? labels(
            'Interactive illustration of the documented lab. Live management and telemetry are outside its scope.',
            'Illustration interactive du laboratoire documenté. Elle ne permet ni gestion ni télémétrie en direct.')),
        EVIDENCE: key === 'cisco' ? ciscoEvidence(t, e) : '',
        LIMITS: key === 'proxmox' ? await readFile(path.join(source, 'explorer/proxmox-limits.html'), 'utf8') : '',
        CANONICAL: e(url),
        SOCIAL_IMAGE: e(socialImage),
        SCHEMA: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: heading.en, url,
            description: summary.en, inLanguage: languages, isPartOf: { '@type': 'WebSite', url: canonical + '/' } })
            .replaceAll('<', '\\u003c'),
        BRAND: (branding.logo ? '<img src="' + e(branding.logo) + '" alt="" width="44" height="44">' : '') + e(branding.name),
        HEADING: t(heading), INTRO: t(summary),
        VIEWS: Object.entries(views).map(([key, view]) => '<button type="button" data-tab="' + key +
            '" aria-pressed="' + (key === 'overview') + '">' + t(view.title) + '</button>').join(''),
        VIEW_DESCRIPTIONS: Object.entries(views).map(([key, view]) => '<span data-view-description="' + key + '"' +
            (key === 'overview' ? '' : ' hidden') + '>' + t(view.description) + '</span>').join(''),
        MAPS: graphMarkup,
        LEGEND: Object.entries(connectionTypes).map(([key, name]) => '<li><i class="legend-mark wire-' + key + '" aria-hidden="true"></i>' +
            t(name) + '</li>').join(''),
        CONTROLS: button('zoom-in', 'Zoom in', 'Agrandir', '+') + button('zoom-out', 'Zoom out', 'Réduire', '−') +
            button('pan-left', 'Pan left', 'Déplacer à gauche', '←') + button('pan-up', 'Pan up', 'Déplacer en haut', '↑') +
            button('pan-down', 'Pan down', 'Déplacer en bas', '↓') + button('pan-right', 'Pan right', 'Déplacer à droite', '→') +
            button('fit', 'Fit diagram', 'Ajuster le diagramme', line('Fit', 'Ajuster')) +
            button('reset', 'Reset view', 'Réinitialiser la vue', line('Reset', 'Réinitialiser')) +
            button('fullscreen', 'Fullscreen', 'Plein écran', line('Fullscreen', 'Plein écran')),
        COMPONENT_ID: first.id, COMPONENT_NAME: t(first.name),
        INITIAL_DETAIL: componentDetails(first, new Map(data.components.map(item => [item.id, item])), data.connections, architecture),
        INDEX: componentIndex(data, architecture),
    };
    const html = page.replace(/@@([A-Z_]+)@@/g, (_, key) => {
        if (!Object.hasOwn(values, key)) throw new Error('Unknown architecture template field: ' + key);
        return values[key];
    });
    await writeFile(path.join(folder, 'index.html'), publicationMarker + '\n' + html);
    await writeFile(path.join(folder, 'scene-data.json'), JSON.stringify({ ...data, key, initial, groups, types, statuses, connectionTypes, documentation }));
}
