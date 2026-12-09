import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const architecturePath = '/projects/proxmox-infrastructure/';
export const canonical = 'https://mohammedbou-alt.github.io';
export const labels = (en, fr) => ({ en, fr });
export const languages = ['en', 'fr'];

export const groups = {
    physical: labels('Physical systems', 'Systèmes physiques'),
    bridges: labels('Bridges and routing', 'Ponts et routage'),
    segments: labels('Network segments', 'Segments réseau'),
    workloads: labels('Virtual workloads', 'Charges virtualisées'),
    services: labels('Applications and services', 'Applications et services'),
};

export const types = {
    host: labels('Physical host', 'Hôte physique'),
    firewall: labels('Firewall VM', 'VM pare-feu'),
    bridge: labels('Network bridge', 'Pont réseau'),
    segment: labels('Network segment', 'Segment réseau'),
    vm: labels('Virtual machine', 'Machine virtuelle'),
    container: labels('LXC container', 'Conteneur LXC'),
    service: labels('Service', 'Service'),
};

export const statuses = {
    configured: labels('Documented', 'Documenté'),
    planned: labels('Planned', 'Prévu'),
    unverified: labels('Verify current link', 'Liaison à confirmer'),
};

export const connectionTypes = {
    attachment: labels('Network attachment', 'Raccordement réseau'),
    tagged: labels('Tagged network', 'Réseau étiqueté'),
    hosting: labels('Hosting', 'Hébergement'),
    dependency: labels('Logical dependency', 'Dépendance logique'),
    planned: labels('Planned service', 'Service prévu'),
    unverified: labels('Unverified link', 'Liaison à confirmer'),
};

export const views = {
    overview: {
        title: labels('Infrastructure overview', 'Vue d’ensemble'),
        description: labels('Physical systems, virtual guests and network segments.',
            'Systèmes physiques, machines virtuelles et segments réseau.'),
        lanes: [['physical', 'bridges'], ['segments'], ['workloads', 'services']],
        edges: Object.keys(connectionTypes),
    },
    network: {
        title: labels('Network architecture', 'Architecture réseau'),
        description: labels('Bridges, interface assignments and tagged and untagged network attachments.',
            'Ponts, affectation des interfaces et raccordements étiquetés ou non étiquetés.'),
        lanes: [['physical', 'bridges'], ['segments'], ['workloads', 'services']],
        edges: ['attachment', 'tagged', 'unverified'],
    },
    services: {
        title: labels('Services and dependencies', 'Services et dépendances'),
        description: labels('Identity, DNS, DHCP and the applications hosted by Docker.',
            'Identité, DNS, DHCP et applications hébergées par Docker.'),
        lanes: [['physical', 'bridges'], ['segments', 'workloads'], ['services']],
        edges: ['hosting', 'dependency', 'planned'],
    },
};

const docsRoot = 'https://github.com/MohammedBou-alt/virtualized-it-infrastructure-lab/blob/';
const docsRevision = '9761ff8cd2b4f6719551ab387818f00f9148d3ba';
const docFiles = {
    'architecture/network-architecture.md': labels('Logical network architecture', 'Architecture logique du réseau'),
    'architecture/network-addressing.md': labels('Lab network and addressing notes', 'Réseaux et adressage du laboratoire'),
    'proxmox/network-bridges.md': labels('Proxmox network bridges', 'Ponts réseau Proxmox'),
    'pfsense/interface-assignments.md': labels('pfSense interface assignments', 'Affectation des interfaces pfSense'),
    'pfsense/vlan-configuration.md': labels('VLAN configuration', 'Configuration des VLAN'),
    'pfsense/firewall-rules.md': labels('Firewall and segmentation policy', 'Politique de pare-feu et de segmentation'),
    'active-directory/dhcp-relay.md': labels('DHCP relay validation', 'Validation du relais DHCP'),
};
export const documentation = Object.fromEntries(Object.entries(docFiles)
    .map(([file, name]) => [docsRoot + docsRevision + '/' + file, name]));

const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const markup = /[<>\u0000-\u001f\u007f]/u;
const address = /\b(?:\d{1,3}\.){3}\d{1,3}\b|(?:\b[0-9a-f]{1,4}:){2,}[0-9a-f:]*\b|::[0-9a-f:]+\b|\b(?:[0-9a-f]{2}[-:]){5}[0-9a-f]{2}\b|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b|\b(?:https?|ftp|ssh|rdp|mailto|javascript|data):|\b(?:password|passwd|secret|token|mot de passe|jeton)\s*[:=]/iu;

function fail(field, message) {
    throw new Error('Architecture configuration (' + field + '): ' + message);
}

function record(value, keys, field) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).some(key => !keys.includes(key))) fail(field, 'unexpected or non-object fields');
}

function cleanText(value, maximum, field, simulatedIdentifiers) {
    if (typeof value !== 'string' || !value.trim() || value.length > maximum)
        fail(field, 'expected nonempty text up to ' + maximum + ' characters');
    if (markup.test(value) || address.test(simulatedIdentifiers ? value.replace(simulatedIdentifiers, '') : value))
        fail(field, 'use plain public text without markup, addresses, domains or credential assignments');
    return value.trim();
}

function bilingual(value, maximum, field, simulatedIdentifiers) {
    record(value, languages, field);
    return Object.fromEntries(languages.map(lang => [lang, cleanText(value[lang], maximum, field + '.' + lang, simulatedIdentifiers)]));
}

function option(value, allowed, field) {
    if (typeof value !== 'string' || !Object.hasOwn(allowed, value)) fail(field, 'unknown option');
    return value;
}

function list(value, limit, field) {
    if (!Array.isArray(value) || value.length > limit) fail(field, 'expected a list with at most ' + limit + ' entries');
    return value;
}

export const proxmoxArchitecture = {
    file: 'content/architecture.json', path: architecturePath, key: 'proxmox', initial: 'pfsense',
    suffix: 'Proxmox Lab', kicker: 'Proxmox VE', groups, types, connectionTypes, views, documentation,
};

export async function readArchitecture(source, architecture = proxmoxArchitecture) {
    const { file, groups, types, connectionTypes, views, documentation, simulatedIdentifiers } = architecture;
    let raw;
    try {
        raw = await readFile(path.join(source, file), 'utf8');
    } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
    }
    if (raw.length > 160_000) fail('file', 'configuration exceeds the size limit');
    const input = JSON.parse(raw.replace(/^\uFEFF/, ''));
    record(input, ['enabled', 'components', 'connections'], 'file');
    if (input.enabled === undefined || input.enabled === false) return null;
    if (input.enabled !== true) fail('enabled', 'expected a boolean');

    const ids = new Set();
    const components = list(input.components, 36, 'components').map((item, index) => {
        const field = 'components[' + index + ']';
        record(item, ['id', 'group', 'type', 'status', ...Object.keys(views),
            'name', 'technology', 'role', 'configuration', 'documentation'], field);
        if (typeof item.id !== 'string' || item.id.length > 40 || !idPattern.test(item.id) || ids.has(item.id))
            fail(field + '.id', 'expected a unique lowercase identifier');
        ids.add(item.id);
        const groupsByView = Object.fromEntries(Object.keys(views).map(view => {
            if (item[view] !== undefined && typeof item[view] !== 'boolean') fail(field + '.' + view, 'expected a boolean');
            return [view, item[view] === true];
        }));
        if (!Object.values(groupsByView).some(Boolean)) fail(field, 'assign at least one view');
        const docs = list(item.documentation ?? [], 6, field + '.documentation');
        if (docs.some(url => typeof url !== 'string' || !Object.hasOwn(documentation, url)) || new Set(docs).size !== docs.length)
            fail(field + '.documentation', 'use distinct links from the approved documentation list');
        return { id: item.id, group: option(item.group, groups, field + '.group'),
            type: option(item.type, types, field + '.type'), status: option(item.status, statuses, field + '.status'),
            name: bilingual(item.name, 68, field + '.name'), technology: cleanText(item.technology, 100, field + '.technology'),
            role: bilingual(item.role, 240, field + '.role'), configuration: bilingual(item.configuration, 800, field + '.configuration', simulatedIdentifiers),
            documentation: docs, ...groupsByView };
    });
    if (!Object.keys(views).every(view => components.some(item => item[view]))) fail('components', 'every view needs at least one component');

    const links = new Set();
    const connections = list(input.connections ?? [], 96, 'connections').map((edge, index) => {
        const field = 'connections[' + index + ']';
        record(edge, ['from', 'to', 'type', 'label'], field);
        if (!ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to) fail(field, 'unknown or identical connection endpoints');
        const type = option(edge.type, connectionTypes, field + '.type');
        const endpoints = ['attachment', 'tagged', 'unverified'].includes(type) ? [edge.from, edge.to].sort() : [edge.from, edge.to];
        const key = [...endpoints, type].join(':');
        if (links.has(key)) fail(field, 'duplicate connection');
        links.add(key);
        return { from: edge.from, to: edge.to, type, label: bilingual(edge.label, 180, field + '.label') };
    });
    return { components, connections };
}
