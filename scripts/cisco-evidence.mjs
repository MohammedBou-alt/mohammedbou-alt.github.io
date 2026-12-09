import { labels } from './architecture-model.mjs';

const figures = {
    overview: [
        ['network-topology', 988, 384, 'Logical topology and device cabling', 'Topologie logique et câblage des appareils'],
        ['vlan-configuration', 730, 291, 'VLAN membership and switch access ports', 'VLAN et ports d’accès du commutateur'],
        ['trunk-verification', 560, 211, 'Switch Fa0/1 trunk verification', 'Vérification du trunk Fa0/1 du commutateur'],
    ],
    network: [
        ['acl-configuration', 738, 233, 'Router extended ACL output, including the 0.0.0.25 wildcard', 'Sortie des ACL étendues du routeur, avec le masque générique 0.0.0.25'],
    ],
    services: [
        ['dhcp-validation', 1280, 562, 'PC0 DHCP assignment', 'Attribution DHCP sur PC0'],
        ['dns-configuration', 1280, 667, 'Server0 internal DNS A record', 'Enregistrement DNS A interne de Server0'],
        ['http-validation', 1280, 663, 'Internal HTTP page opened on PC0', 'Page HTTP interne ouverte sur PC0'],
        ['connectivity-tests', 1280, 661, 'PC0 ping output with 0% and 100% packet loss', 'Résultats ping de PC0 : 0 % et 100 % de pertes'],
    ],
};
const image = slug => 'assets/blog/cisco-' + slug + '.webp';
export const ciscoEvidenceAssets = Object.values(figures).flat().map(([slug]) => image(slug));

export function ciscoEvidence(t, e) {
    const tr = (en, fr) => t(labels(en, fr));
    const rows = [
        ['Ping 192.168.30.10', 'Ping 192.168.30.10', 'Successful · 0% packet loss', 'Réussi · 0 % de pertes'],
        ['Ping 192.168.10.22', 'Ping 192.168.10.22', 'Failed · 100% packet loss', 'Échec · 100 % de pertes'],
        ['DHCP assignment', 'Attribution DHCP', 'Successful', 'Réussie'],
        ['Internal DNS and HTTP', 'DNS et HTTP internes', 'Successful at www.company.local', 'Réussis sur www.company.local'],
    ];
    const acl = [
        ['BLOCK-V10-toV20', '10 deny ip 192.168.20.0 0.0.0.255 192.168.10.0 0.0.0.25\n20 permit ip any any'],
        ['BLOCK-V20-toV10', '10 permit ip 192.168.10.0 0.0.0.255 host 192.168.30.10\n20 deny ip 192.168.10.0 0.0.0.255 192.168.20.0 0.0.0.255\n30 permit ip any any'],
    ];
    const section = {
        overview: '<h3>' + tr('Topology evidence', 'Captures de la topologie') + '</h3><p>' +
            tr('ITGROUP uses VLAN 10 (192.168.20.0/24), HR uses VLAN 20 (192.168.10.0/24), and SERVER uses VLAN 30 (192.168.30.0/24). The trunk capture lists VLAN 1 as native, with 1, 10, 20 and 30 active.',
                'ITGROUP utilise le VLAN 10 (192.168.20.0/24), HR le VLAN 20 (192.168.10.0/24) et SERVER le VLAN 30 (192.168.30.0/24). La capture du trunk indique le VLAN 1 comme natif et les VLAN 1, 10, 20 et 30 comme actifs.') + '</p>',
        network: '<h3>' + tr('Documented extended ACLs', 'ACL étendues documentées') + '</h3><p>' +
            tr('The intended policy restricts routed traffic between IT and HR while retaining access to centralized services. The HR-to-IT ACL explicitly permits traffic to the server before its IT deny rule.',
                'La politique vise à restreindre le trafic routé entre IT et RH tout en conservant l’accès aux services centralisés. L’ACL RH vers IT autorise explicitement le trafic vers le serveur avant la règle de refus vers IT.') + '</p>' +
            acl.map(([name, rules]) => '<h4>' + e(name) + '</h4><pre><code>' + e(rules) + '</code></pre>').join('') +
            '<p class="explorer-notice">' +
            tr('The captured BLOCK-V10-toV20 rule uses 0.0.0.25 for the destination. A /24 wildcard would be 0.0.0.255. The capture does not establish where either ACL was applied, and the recorded tests do not establish full bidirectional isolation.',
                'La règle BLOCK-V10-toV20 capturée utilise 0.0.0.25 comme masque générique de destination. Le masque générique d’un /24 serait 0.0.0.255. Les captures ne montrent pas où les ACL sont appliquées et les tests ne démontrent pas une isolation bidirectionnelle complète.') + '</p>',
        services: '<h3>' + tr('Recorded PC0 validation', 'Validation PC0 enregistrée') + '</h3><p>' +
            tr('The simulated server provides DHCP, DNS and HTTP at 192.168.30.10. Its DNS A record maps www.company.local to 192.168.30.10. These results describe the original simulation run.',
                'Le serveur simulé fournit DHCP, DNS et HTTP à l’adresse 192.168.30.10. Son enregistrement DNS A associe www.company.local à 192.168.30.10. Ces résultats proviennent de la simulation d’origine.') + '</p><dl class="cisco-results">' +
            rows.map(([en, fr, resultEn, resultFr]) => '<div><dt>' + tr(en, fr) + '</dt><dd>' + tr(resultEn, resultFr) + '</dd></div>').join('') + '</dl>',
    };
    return Object.entries(figures).map(([view, items]) => '<section class="cisco-evidence" data-view-description="' + view + '">' + section[view] +
        '<div class="cisco-figures">' + items.map(([slug, width, height, en, fr]) => {
            const file = '/' + image(slug);
            return '<figure><a href="' + e(file) + '"><img src="' + e(file) + '" width="' + width + '" height="' + height +
                '" loading="lazy" decoding="async" alt="">' + tr(en, fr) + '</a></figure>';
        }).join('') + '</div></section>').join('');
}
