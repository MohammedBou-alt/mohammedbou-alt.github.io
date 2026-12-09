import { labels } from './architecture-model.mjs';

export const ciscoArticleSlug = 'enterprise-network-cisco-packet-tracer';
export const ciscoArticlePath = '/blog/' + ciscoArticleSlug + '/';
export const ciscoPath = '/projects/cisco-packet-tracer/';

const view = (en, fr, description, lanes) => ({
    title: labels(en, fr), description, lanes, edges: ['attachment', 'tagged'],
});

export const ciscoArchitecture = {
    file: 'content/cisco-architecture.json',
    path: ciscoPath,
    key: 'cisco',
    initial: 'switch',
    suffix: 'Cisco Packet Tracer',
    kicker: 'Cisco Packet Tracer',
    title: labels('Enterprise Network Architecture Explorer', 'Explorateur d’architecture réseau d’entreprise'),
    description: labels('Explore the documented Cisco Packet Tracer topology, VLAN policies and historical service tests.',
        'Explorez la topologie Cisco Packet Tracer documentée, les politiques VLAN et les tests de services historiques.'),
    notice: labels('All addresses and test results come from the Packet Tracer simulation. The explorer illustrates historical evidence.',
        'Toutes les adresses et tous les résultats proviennent de la simulation Packet Tracer. L’explorateur présente des observations historiques.'),
    groups: {
    "core": {
        "en": "Routing and switching",
        "fr": "Routage et commutation"
    },
    "it": {
        "en": "VLAN 10 · ITGROUP",
        "fr": "VLAN 10 · ITGROUP"
    },
    "hr": {
        "en": "VLAN 20 · HR",
        "fr": "VLAN 20 · HR"
    },
    "server": {
        "en": "VLAN 30 · SERVER",
        "fr": "VLAN 30 · SERVER"
    }
},
    types: { router: labels('Router', 'Routeur'), switch: labels('Switch', 'Commutateur'),
        workstation: labels('Workstation', 'Poste client'), host: labels('Server', 'Serveur') },
    connectionTypes: { attachment: labels('Access link', 'Liaison d’accès'), tagged: labels('802.1Q trunk', 'Trunk 802.1Q') },
    documentation: { [ciscoArticlePath]: labels('Original Cisco Packet Tracer article', 'Article Cisco Packet Tracer original') },
    views: {
        overview: view('Network topology', 'Topologie réseau', labels('The Cisco 2811, switch and five connected endpoints.', 'Le Cisco 2811, le commutateur et les cinq terminaux reliés.'), [['it'], ['core'], ['hr', 'server']]),
        network: view('VLANs and policies', 'VLAN et politiques', labels('Access-port membership, router ACLs and the documented isolation limitation.', 'Ports d’accès, ACL du routeur et limites de la validation de l’isolation.'), [['it'], ['core'], ['hr', 'server']]),
        services: view('Services and validation', 'Services et validation', labels('Follow the documented PC0 path to the centralized server.', 'Suivez le chemin documenté de PC0 vers le serveur central.'), [['it'], ['core'], ['server']]),
    },
    simulatedIdentifiers: /(?<![\w.])(?:192\.168\.(?:20\.(?:0|1|22)|10\.(?:0|22)|30\.(?:0|10))|255\.255\.255\.0|www\.company\.local)(?!\w|\.[\w.])/giu,
};
