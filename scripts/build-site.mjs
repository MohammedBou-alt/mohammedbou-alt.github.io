import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, copyFile, lstat, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { opensInNewTab, prepareBlog, summaryInfo } from './build-blog.mjs';
import { architecturePath, readArchitecture } from './architecture-model.mjs';
import { writeArchitecture, writeExplorerAssets } from './build-architecture.mjs';
import { ciscoArchitecture, ciscoArticlePath, ciscoArticleSlug, ciscoPath } from './cisco-architecture.mjs';
import { ciscoEvidenceAssets } from './cisco-evidence.mjs';
import { bundleBrowser } from './browser-bundles.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] ?? root);
const output = path.resolve(process.argv[3] ?? path.join(root, 'dist'));
if (output === source || source.startsWith(output + path.sep)) throw new Error('Use a separate output directory.');
const canonical = 'https://mohammedbou-alt.github.io/';
const publicSections = ['education', 'skills', 'experience', 'projects', 'certifications'];
const text = value => typeof value === 'string' ? value.trim() : '';
const english = value => text(value?.en);
const items = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const tag = (name, value) => value ? '<' + name + '>' + escape(value) + '</' + name + '>' : '';
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const privateName = /(?:^|[/._-])(?:backups?|private|drafts?|secrets?|credentials?|tokens?|local)(?:[/._-]|$)/i;
const mediaExtensions = '(?:jpe?g|png|webp|pdf)';
const mediaPath = new RegExp('^assets/(?:[a-z0-9][a-z0-9_-]*/)*[a-z0-9][a-z0-9._-]*\\.' + mediaExtensions + '$', 'i');

function https(value) {
    try {
        const candidate = text(value);
        if (!/^https:\/\//i.test(candidate) || /[\u0000-\u0020\u007f\\]/.test(candidate)) return '';
        const url = new URL(candidate);
        return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch {
        return '';
    }
}

function list(values, className = '') {
    const children = items(values).map(value => tag('li', english(value))).join('');
    return children ? '<ul' + (className ? ' class="' + className + '"' : '') + '>' + children + '</ul>' : '';
}

function cards(values, className, render) {
    return items(values).map(value => '<article class="' + className + '">' + render(value) + '</article>').join('');
}

function timeline(values, render) {
    return items(values).map(value => '<li class="timeline-entry">' + render(value) + '</li>').join('');
}

function dateMarkup(value) {
    if (typeof value !== 'string' || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return '';
    const iso = value.length === 4 ? value + '-01-01' : value.length === 7 ? value + '-01' : value;
    const parsed = new Date(iso + 'T00:00:00Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) return '';
    const precision = value.length === 4 ? {} : value.length === 7 ? { month: 'long' } : { month: 'long', day: 'numeric' };
    const label = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'UTC', ...precision }).format(parsed);
    return '<time datetime="' + value + '">' + escape(label) + '</time>';
}

function period(start, end, current = false) {
    const label = [dateMarkup(start), current ? 'Present' : dateMarkup(end)].filter(Boolean).join(' – ');
    return label ? '<p class="experience-period">' + label + '</p>' : '';
}

function activeExperience(item) {
    const today = new Date().toISOString().slice(0, 10);
    return item.current === true && Boolean(dateMarkup(item.start)) && item.start <= today.slice(0, item.start.length) &&
        (!item.end || (Boolean(dateMarkup(item.end)) && item.end >= today.slice(0, item.end.length)));
}

function biography(paragraph, qualifications) {
    const copy = english(paragraph);
    if (!copy) return '';
    const focus = qualifications.find(term => copy.includes(term));
    if (!focus) return tag('p', copy);
    const offset = copy.indexOf(focus);
    return '<p>' + escape(copy.slice(0, offset)) + '<strong>' + escape(focus) + '</strong>' + escape(copy.slice(offset + focus.length)) + '</p>';
}

function organization(content, logo) {
    const file = media(logo);
    if (!file) return content;
    return '<div class="organization-brand"><div class="organization-copy">' + content + '</div>' +
        '<img class="organization-logo" src="' + escape(file) + '" alt="" loading="lazy" decoding="async"></div>';
}

function experience(item) {
    const active = activeExperience(item);
    const internship = /^internship$/i.test(english(item.employmentType)) || /^stage$/i.test(text(item.employmentType?.fr));
    const status = active ? '<span class="experience-status">' + (internship ? 'Current internship' : 'Current role') + '</span>' : '';
    const date = period(item.start, item.end, active);
    const timeline = date || status ? '<div class="experience-meta">' + date + status + '</div>' : '';
    const company = text(item.company);
    const location = english(item.location);
    const place = [company ? '<strong>' + escape(company) + '</strong>' : '', escape(location)].filter(Boolean).join(' · ');
    const groups = [{ title: { en: "Responsibilities" }, items: item.responsibilities }, ...items(item.learning)];
    const topics = groups.map(group => {
        const entries = list(group.items);
        if (!entries) return '';
        const icon = learningIcons.get(group.tone);
        const tone = icon ? ' data-topic-tone="' + group.tone + '"' : '';
        return '<div class="experience-topic"' + tone + '><div class="experience-topic-heading">' + (icon || '') +
            tag('h4', english(group.title)) + '</div>' + entries + '</div>';
    }).join('');
    const heading = tag('h3', english(item.position)) + (place ? '<p class="experience-company">' + place + '</p>' : '');
    return timeline + organization(heading, item.logo) +
        tag('p', [english(item.employmentType), english(item.department)].filter(Boolean).join(' · ')) +
        tag('p', english(item.description)) + (topics ? '<div class="experience-topics">' + topics + '</div>' : '');
}

function linkNavigation(url) {
    return opensInNewTab(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
}

function projectArticleLink(value) {
    const address = text(value);
    return /^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(address) ? address : https(address);
}

function linkedinPost(value) {
    const address = https(value);
    return /^https:\/\/(?:www\.linkedin\.com|linkedin\.com|lnkd\.in)\/[^/?#]/.test(address) ? address : '';
}

function previewFor(file) {
    return imagePreviews[file.replace(/^\//, '')]?.src || file;
}

function project(item) {
    const repository = https(item.repository);
    const demo = https(item.demo);
    const release = https(item.release);
    const linkedin = linkedinPost(item.linkedin);
    const link = (url, label) => url ? '<a href="' + escape(url) + '"' + linkNavigation(url) + '>' + label + '</a>' : '';
    const details = list(item.details);
    const shots = items(item.screenshots).filter(shot => media(shot.image));
    const logoCover = item.usePersonalLogo === true && personalLogo;
    const cover = logoCover || media(item.cover);
    const position = shots.findIndex(shot => media(shot.image) === cover);
    const featured = repository === featuredRepository;
    const article = projectArticleLink(item.article) || (featured && infrastructureArticle ? '/blog/' + infrastructureArticle.slug + '/' : '');
    const architecture = featured ? explorerRoute : article === ciscoArticlePath ? ciscoRoute : '';
    const shot = position >= 0 ? shots[position] : logoCover ? { image: logoCover, title: { en: "Portfolio logo" } } : cover ? { image: cover } : shots[0];
    const imageSet = imagePreviews[media(shot?.image)];
    const responsive = imageSet?.srcset ? ' srcset="' + escape(imageSet.srcset) + '" sizes="' + escape(imageSet.sizes) + '"' : '';
    const shotTitle = english(shot?.title) || 'Screenshot ' + (Math.max(position, 0) + 1);
    const preview = shot
        ? '<figure class="project-gallery static-gallery"><div class="gallery-stage"><img src="' + escape(previewFor(media(shot.image))) + '"' + responsive +
            ' alt="' + escape(shotTitle + ' — ' + english(item.title)) + '" width="640" height="360" ' + (featured ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"') + ' decoding="async"></div>' +
            '<figcaption class="gallery-caption">' + tag('strong', shotTitle) + tag('p', english(shot.description)) + '</figcaption></figure>'
        : '<div class="project-preview"><span>Screenshot placeholder</span></div>';
    const label = english(item.featuredLabel) || (featured ? 'Featured infrastructure project' : '');
    const id = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(text(item.slug)) ? ' id="project-' + escape(text(item.slug)) + '"' : '';
    return '<article class="project-card' + (label ? ' project-featured' : '') + '"' + id + '>' +
        preview + '<div class="project-content">' +
        (label ? '<p class="featured-label">' + escape(label) + '</p>' : '') +
        (english(item.status) ? '<p class="project-status" data-status-color="' + escape(text(item.statusColor)) + '">' + escape(english(item.status)) + '</p>' : '') + tag('h3', english(item.title)) +
        tag('p', english(item.description)) + list(item.technologies, 'skill-tags') +
        (architecture ? '<a data-project-explorer class="hero-button project-architecture-link" href="' + architecture + '">Explore Interactive Architecture</a>' : '') +
        (release ? '<a class="hero-button project-architecture-link" href="' + escape(release) + '"' + linkNavigation(release) + '>View source release</a>' : '') +
        '<div class="project-links">' + link(repository, featured ? 'GitHub documentation' : 'GitHub repository') + link(demo, 'Live demo') +
        (linkedin ? '<a class="project-linkedin" href="' + escape(linkedin) + '"' + linkNavigation(linkedin) + '>' + linkedinIcon + '<span>View LinkedIn post</span></a>' : '') +
        link(article, 'Read the technical article') + '</div>' +
        (details ? '<details><summary>' + (featured ? 'View project' : 'View Details') + '</summary>' + details + '</details>' : '') + '</div></article>';
}

const read = async file => JSON.parse(await readFile(path.join(source, file), 'utf8'));
const files = ['portfolio-public.json', ...publicSections.map(name => 'content/' + name + '.json')];
const [profile, education, skills, work, projects, certs] = await Promise.all(files.map(read));
if (!text(profile.name) || !english(profile.homepage?.title) || !english(profile.homepage?.intro)) {
    throw new Error('The public profile requires a name, English title and introduction.');
}
if (![education, skills, work, projects, certs].every(Array.isArray)) throw new Error('Unexpected CMS collection format.');

async function publicAssets(folder) {
    const result = [];
    for (const entry of await readdir(path.join(source, folder), { withFileTypes: true })) {
        const relative = folder + '/' + entry.name;
        if (privateName.test(relative) || entry.name.startsWith('.')) continue;
        if (entry.isDirectory()) result.push(...await publicAssets(relative));
        else if (entry.isFile() && (relative === 'assets/favicon.png' || mediaPath.test(relative))) result.push(relative);
    }
    return result;
}

const assets = await publicAssets('assets');

function media(value, pdf = false) {
    const file = text(value).replace(/^\//, '');
    return assets.includes(file) && /\.pdf$/i.test(file) === pdf ? file : '';
}

function verifyMedia(file, buffer) {
    const extension = path.extname(file).toLowerCase();
    const good = extension === '.pdf' ? buffer.subarray(0, 5).toString() === '%PDF-'
        : extension === '.webp' ? buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP'
        : extension === '.png' ? buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
        : buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
    const limit = (extension === '.pdf' ? 5 : 2) * 1024 * 1024;
    const complete = !certificatePdfs.has(file) || buffer.subarray(-1024).includes(Buffer.from('%%EOF'));
    if (!good || !complete || buffer.length > limit) throw new Error('Invalid format or oversized public asset: ' + file);
}

function certificateAsset(value, pdf = false) {
    if (value === undefined || value === null || value === '') return '';
    const file = media(value, pdf);
    if (!file) throw new Error('Certificate ' + (pdf ? 'PDF' : 'image') + ' must be a supported local asset.');
    return file;
}

const certificates = items(certs).map(item => ({
    ...item, image: certificateAsset(item.image), pdf: certificateAsset(item.pdf, true),
    issuerLogo: certificateAsset(item.issuerLogo),
}));

const certificatePdfs = new Set(certificates.map(item => item.pdf).filter(Boolean));

function certificate(item, index) {
    const title = english(item.title);
    const credential = https(item.credential);
    const pdf = item.pdf ? '<a class="certificate-button" href="' + escape(item.pdf) +
        '" aria-label="Open PDF in a new tab" target="_blank" rel="noopener noreferrer">Open PDF</a>' : '';
    const verification = credential ? '<a href="' + escape(credential) + '"' + linkNavigation(credential) + '>View credential</a>' : '';
    const media = item.image ? '<details class="certificate-disclosure" name="portfolio-certificates">' +
        '<summary class="certificate-summary" aria-labelledby="certificate-action-' + index + ' certificate-title-' + index + '">' +
        '<span id="certificate-action-' + index + '"><span class="certificate-label-open">View certificate</span>' +
        '<span class="certificate-label-close">Hide certificate</span></span><span class="certificate-chevron" aria-hidden="true"></span></summary>' +
        '<div class="certificate-preview"><div class="certificate-media" data-image="' + escape(item.image) +
        '" data-alt="' + escape('Course completion certificate: ' + title) + '"><noscript><img src="' + escape(item.image) +
        '" alt="' + escape('Course completion certificate: ' + title) + '" loading="lazy" decoding="async"></noscript></div>' +
        '<a class="certificate-button certificate-fullscreen" href="' + escape(item.image) + '">Open fullscreen preview</a></div></details>' : '';
    const meta = tag('span', english(item.category)) + dateMarkup(item.date);
    const issuerMark = item.issuerLogo ? '<img src="' + escape(item.issuerLogo) +
        '" alt="" width="64" height="64" loading="lazy" decoding="async">' : certificateIcon;
    return '<li class="certificate-card"><div class="certificate-header"><span class="certificate-icon">' + issuerMark +
        '</span><div class="certificate-content"><h3 id="certificate-title-' + index + '">' + escape(title) + '</h3>' + tag('p', english(item.issuer)) +
        (meta ? '<div class="certificate-meta">' + meta + '</div>' : '') + '</div>' +
        (pdf || verification ? '<div class="certificate-actions">' + pdf + verification + '</div>' : '') +
        '</div>' + media + '</li>';
}

const portrait = media(profile.profile);
const personalLogo = media(profile.logo);
if (text(profile.logo) && !/\.png$/i.test(personalLogo)) throw new Error('The personal logo must be a local PNG image.');
const cv = media(profile.cv, true);
const blog = await prepareBlog(source, profile, media);
const topology = await readArchitecture(source);
const explorerRoute = topology ? architecturePath : '';
const cisco = await readArchitecture(source, ciscoArchitecture);
const ciscoRoute = cisco ? ciscoPath : '';
const featuredRepository = 'https://github.com/MohammedBou-alt/virtualized-it-infrastructure-lab';
const infrastructureArticle = blog.articles.find(article => article.slug === 'network-segmentation-pfsense-vlans');
const portfolioAssets = new Set([portrait, personalLogo, cv, ...(cisco ? ciscoEvidenceAssets : []), ...projects.flatMap(project =>
    [media(project.cover), ...(Array.isArray(project.screenshots) ? project.screenshots.map(shot => media(shot?.image)) : [])]),
    ...certificates.flatMap(item => [item.image, item.pdf, item.issuerLogo]),
    ...items(education).map(item => media(item.logo)), ...items(work).map(item => media(item.logo))]);
// Use the smaller display versions while their CMS originals match the source images.
const previewSources = {
  "assets/branding/personal-logo.png": [
    "personal-logo.webp",
    "b432f5b961b6c3c1bfd9594344ff359b74e9c5bfc8006896f6f0172606641889"
  ],
  "assets/1788697899056.jpg": [
    "profile-336.webp",
    "48d4e8ad93b3a7111724a199cba4474ece39d8b50cbd34b923c2de37df445898",
    { small: "profile-280.webp", width: 280, large: 336, original: 400, sizes: "(max-width: 28rem) calc(100vw - 3.65rem), 400px" }
  ],
  "assets/blog/proxmox-lab-overview.webp": [
    "proxmox-lab-overview-960.webp",
    "403436041c630a57b8085ec7148a3bbff77c80057b30e0bb42ea220b701f1f9f",
    { small: "proxmox-lab-overview-640.webp", thumbnail: "proxmox-lab-overview-thumb.webp", width: 640, large: 960, original: 1280, sizes: "(max-width: 59rem) calc(100vw - 4rem), (max-width: 82rem) 55vw, 44rem" }
  ],
  "assets/projects/portfolio/screenshot-01.webp": [
    "portfolio-project.webp",
    "29c3ed0f187a21efdae129ffc15bec156b523e4836a53beaa9b077782ae9c9c5",
    { small: "portfolio-project-small.webp", thumbnail: "portfolio-project-thumb.webp", width: 560, large: 960, sizes: "(max-width: 52rem) calc(100vw - 3rem), (max-width: 82rem) 41vw, 33rem" }
  ]
};
const imagePreviews = Object.create(null);
const activePreviews = new Set();
for (const [file, [previewName, expectedHash, variants]] of Object.entries(previewSources)) {
    const preview = media('assets/previews/' + previewName);
    if (!media(file) || !preview || !(blog.usedMedia.has(file) || portfolioAssets.has(file))) continue;
    const original = await readFile(path.join(source, file));
    if (createHash('sha256').update(original).digest('hex') !== expectedHash) continue;
    const image = { src: preview };
    if (variants) {
        const small = media('assets/previews/' + variants.small);
        if (small) {
            image.srcset = small + ' ' + variants.width + 'w, ' + preview + ' ' + variants.large + 'w';
            if (variants.original) image.srcset += ', ' + file + ' ' + variants.original + 'w';
            image.sizes = variants.sizes;
            activePreviews.add(small);
        }
    }
    const thumbnail = variants?.thumbnail && media("assets/previews/" + variants.thumbnail);
    if (thumbnail) {
        image.thumbnail = thumbnail;
        activePreviews.add(thumbnail);
    }
    imagePreviews[file] = image;
    activePreviews.add(preview);
}
const publishedAssets = assets.filter(file => {
    if (file.startsWith('assets/previews/')) return activePreviews.has(file);
    if (/^assets\/(?:certificates|organizations|branding)\//.test(file)) return portfolioAssets.has(file);
    return !file.startsWith('assets/blog/') || blog.usedMedia.has(file) || portfolioAssets.has(file);
});
const name = text(profile.name);
const headline = english(profile.homepage.title);
const title = name + ' | ' + headline.split(' | ')[0] + ' Portfolio';
const description = english(profile.homepage.intro);
const portraitUrl = portrait ? new URL(portrait, canonical).href : '';
const sharingImage = personalLogo ? new URL(personalLogo, canonical).href : portraitUrl;
const sharingImageAlt = (personalLogo ? 'Personal logo of ' : 'Portrait of ') + name;
const linkedIn = https(profile.contact?.linkedin);
const github = https(profile.contact?.github);
const sameAs = [linkedIn, github && /^https:\/\/github\.com\/[^/]+\/?$/i.test(github) ? github : ''].filter(Boolean);
const person = {
    '@type': 'Person', '@id': canonical + '#person', name, description, url: canonical,
    ...(portraitUrl ? { image: portraitUrl } : {}), ...(sameAs.length ? { sameAs } : {}),
};
const schema = {
    '@context': 'https://schema.org', '@type': 'ProfilePage',
    '@id': canonical + '#profile', url: canonical, name: title, description,
    inLanguage: 'en', mainEntity: person,
};
const meta = (type, key, value) => '<meta ' + type + '="' + key + '" content="' + escape(value) + '">';
const seo = [
    '<title>' + escape(title) + '</title>',
    meta('name', 'description', description),
    '<link rel="canonical" href="' + canonical + '">',
    meta('property', 'og:type', 'profile'),
    meta('property', 'og:site_name', name + ' Portfolio'),
    meta('property', 'og:url', canonical),
    meta('property', 'og:locale', 'en_US'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('name', 'twitter:card', 'summary'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    ...(sharingImage ? [
        meta('property', 'og:image', sharingImage),
        meta('property', 'og:image:alt', sharingImageAlt),
        meta('name', 'twitter:image', sharingImage),
        meta('name', 'twitter:image:alt', sharingImageAlt),
    ] : []),
    '<script type="application/ld+json">' + json(schema) + '</script>',
].join('\n\t');

function latestArticles(articles) {
    if (!articles.length) return '';
    const localized = (en, fr, tag = 'span') => '<' + tag + ' data-home-language="en" lang="en">' + en +
        '</' + tag + '><' + tag + ' data-home-language="fr" lang="fr" hidden>' + fr + '</' + tag + '>';
    const cards = articles.slice(0, 4).map(article => '<article class="latest-card">' +
        (article.cover ? '<div class="latest-cover"><img src="' + escape('/' + previewFor(article.cover).replace(/^\//, '')) +
            '" width="800" height="450" loading="lazy" decoding="async" alt="' + escape(article.coverAlt.en) +
            '" data-cover-alt-en="' + escape(article.coverAlt.en) + '" data-cover-alt-fr="' + escape(article.coverAlt.fr) + '"></div>' : '') +
        '<div class="latest-copy"><div class="latest-meta">' + localized(summaryInfo(article, 'en'), summaryInfo(article, 'fr'), 'div') +
        '</div><h3>' + localized(escape(article.title.en), escape(article.title.fr)) + '</h3><p class="latest-summary">' +
        localized(escape(article.summary.en), escape(article.summary.fr)) + '</p><a class="latest-read" href="/blog/' + article.slug + '/">' +
        localized('Read article', 'Lire l’article') + '<span aria-hidden="true">→</span></a></div></article>').join('');
    return '<section id="latest-articles" class="latest-articles bento-card" aria-labelledby="latest-title"><div class="latest-heading">' +
        '<h2 id="latest-title">Latest technical articles</h2><a href="/blog/">Browse the blog</a></div><div class="latest-grid">' + cards + '</div></section>';
}

let html = await readFile(path.join(source, 'index.html'), 'utf8');
const linkedinIcon = html.match(/<a[^>]*data-project-linkedin[^>]*>\s*(<svg[\s\S]*?<\/svg>)/)?.[1] ?? '';
html = html.replace('<body>', '<body data-static-portfolio>');
html = html.replace('data-featured-project>', 'data-featured-project data-article="' +
    (infrastructureArticle ? '/blog/' + infrastructureArticle.slug + '/' : '') + '" data-explorer="' + explorerRoute + '" data-cisco-explorer="' + ciscoRoute +
    '" data-image-previews="' + escape(JSON.stringify(imagePreviews)) + '">');
function replaceBlock(label, value) {
    const pattern = new RegExp('<!-- ' + label + ':start -->[\\s\\S]*?<!-- ' + label + ':end -->');
    if (!pattern.test(html)) throw new Error('Missing template block: ' + label);
    html = html.replace(pattern, () => '<!-- ' + label + ':start -->' + value + '<!-- ' + label + ':end -->');
}
if (personalLogo) {
    replaceBlock('brand', '<img src="' + escape(previewFor(personalLogo)) + '" width="48" height="48" alt="">');
    replaceBlock('footer-logo', '<img src="' + escape(previewFor(personalLogo)) + '" width="48" height="48" alt="" loading="lazy" decoding="async">');
}
html = html.replace('type="image/png">', 'type="image/png">\n\t<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">');
function fill(name, value) {
    const pattern = new RegExp('(<(?:ol|ul|div)\\b[^>]*\\bid="portfolio-' + name + '"[^>]*>)(?=</(?:ol|ul|div)>)');
    if (!pattern.test(html)) throw new Error('Missing portfolio mount: ' + name);
    html = html.replace(pattern, (_all, opening) => opening + value);
}
function fillText(id, value) {
    const pattern = new RegExp('(\\bid="' + id + '"[^>]*>)[^<]*');
    html = html.replace(pattern, (_all, opening) => opening + escape(value));
}
replaceBlock('seo', '\n\t' + seo + '\n\t');
replaceBlock('latest', latestArticles(blog.articles));
fillText('portfolio-name', name);
fillText('footer-name', name);
fillText('footer-role', english(profile.homepage?.title));
fillText('contact-location', english(profile.homepage?.location));
if (english(profile.homepage?.location)) html = html.replace('id="contact-location-card" hidden', 'id="contact-location-card"');
for (const key of ['title', 'intro', 'location', 'status', 'availability']) fillText('hero-' + (key === 'title' ? 'role' : key), english(profile.homepage[key]));
fillText('typed-role', english(profile.homepage.terminal));
const contactEmail = text(profile.contact?.email);
fillText('public-email', contactEmail);
if (/^[^\s@?&#]+@[^\s@?&#]+$/.test(contactEmail)) {
    html = html.replace('id="footer-email" hidden', 'id="footer-email" href="mailto:' + escape(contactEmail) + '"');
}
const icons = new Map(Array.from(html.matchAll(/<template data-expertise-icon="([a-z-]+)">([\s\S]*?)<\/template>/g), ([, key, icon]) => [key, icon]));
fill('expertise', cards(profile.expertise, 'expertise-card', item =>
    (icons.get(item.icon) ?? '') + tag('h3', english(item.title)) + tag('p', english(item.description))));
const qualifications = items(education).map(item => english(item.qualification).replace(/[.!?]+$/, '')).filter(Boolean);
fill('about', items(profile.about).map(item => biography(item, qualifications)).join(''));
const languages = items(profile.languages).filter(item => english(item.name) && english(item.level));
fill('languages', languages.map(item => '<li>' + tag('strong', english(item.name)) + tag('span', english(item.level)) + '</li>').join(''));
if (languages.length) html = html.replace('aria-labelledby="languages-title" hidden', 'aria-labelledby="languages-title"');
fill('education', timeline(education, item => {
    const details = tag('h3', english(item.school)) +
        (english(item.qualification) ? '<p class="education-qualification">' + escape(english(item.qualification)) + '</p>' : '') + tag('p', english(item.location));
    return period(item.start, item.end) + organization(details, item.logo);
}));
const skillIcons = new Map(Array.from(html.matchAll(/<template data-skill-icon="([a-z-]+)">([\s\S]*?)<\/template>/g),
    ([, key, icon]) => [key, icon]));
fill('skills', items(skills).map(item => {
    const style = skillIcons.has(item.style) ? item.style : 'neutral';
    const learning = list(item.learning, 'skill-tags');
    const heading = '<div class="skill-heading"><span class="skill-icon">' + skillIcons.get(style) + '</span>' + tag('h3', english(item.title)) + '</div>';
    const learningGroup = learning ? '<div class="skill-learning"><h4>Currently Learning</h4>' + learning + '</div>' : '';
    return '<article class="skill-card" data-skill-style="' + style + '">' + heading +
        '<div class="skill-content">' + list(item.technologies, 'skill-tags') + learningGroup + '</div></article>';
}).join(''));
const learningIcons = new Map(Array.from(html.matchAll(/<template data-learning-icon="([a-z-]+)">([\s\S]*?)<\/template>/g),
    ([, key, icon]) => [key, icon]));
fill('experience', timeline(work, experience));
fill('projects', items(projects).map(project).join(''));
const certificateIcon = html.match(/<template id="certificate-icon-template">([\s\S]*?)<\/template>/)?.[1] ?? '';
fill('certifications', certificates.map(certificate).join(''));
if (certificates.length) {
    fillText('certifications-intro', certificates.length + (certificates.length === 1 ? ' certificate' : ' certificates'));
    html = html.replace('id="certifications-empty">', 'id="certifications-empty" hidden>')
        .replace('id="certifications-intro" hidden', 'id="certifications-intro"')
        .replace('id="portfolio-certifications" hidden', 'id="portfolio-certifications"');
}
if (text(profile.contact?.email)) html = html.replace('id="email-placeholder">', 'id="email-placeholder" hidden>');
if (english(profile.homepage.availability)) html = html.replace('id="hero-availability" hidden', 'id="hero-availability"');
if (cv) html = html.replace(/(id="(?:nav-)?download-cv"[^>]+) hidden>/g, (_all, opening) => opening + ' href="' + escape(cv) + '">');
for (const [service, url] of Object.entries({ github, linkedin: linkedIn })) {
    if (!url) continue;
    const link = new RegExp('(id="(?:public|hero|footer)-' + service + '"[^>]*?) hidden>', 'g');
    html = html.replace(link, (_all, opening) => opening + ' href="' + escape(url) + '"' + linkNavigation(url) + '>');
    html = html.replace('id="' + service + '-placeholder">', 'id="' + service + '-placeholder" hidden>');
}
if (portrait) {
    html = html.replace('data-photo-slot="profile">', 'data-photo-slot="profile" data-has-image>');
    html = html.replace('data-photo-placeholder aria-hidden="true"', 'data-photo-placeholder aria-hidden="true" hidden');
    const display = imagePreviews[portrait];
    const responsive = display?.srcset ? ' srcset="' + escape(display.srcset) + '" sizes="' + escape(display.sizes) + '"' : '';
    replaceBlock('portrait', '<img class="published-image" src="' + escape(portrait) + '"' + responsive +
        ' fetchpriority="high" decoding="async" alt="' + escape('Portrait of ' + name) + '">');
    html = html.replace('<figcaption>Profile photo placeholder</figcaption>', '<figcaption>' + escape(name) + '</figcaption>');
}

await mkdir(output, { recursive: true });
for (const file of [...files, ...publishedAssets, 'style.css', 'script.js', 'admin/index.html', 'robots.txt', 'assets/circuit-traces.svg']) {
    const input = path.join(source, file);
    if (!(await lstat(input)).isFile()) throw new Error('Not a regular file: ' + file);
    const target = path.join(output, file);
    await mkdir(path.dirname(target), { recursive: true });
    if (assets.includes(file)) {
        const buffer = await readFile(input);
        verifyMedia(file, buffer);
        await writeFile(target, buffer);
    } else {
        await copyFile(input, target);
    }
}
const optimizedLogo = personalLogo === 'assets/branding/personal-logo.png' && imagePreviews[personalLogo];
for (const [icon, optimized] of [['favicon.png', 'personal-favicon.png'], ['apple-touch-icon.png', 'personal-touch-icon.png']]) {
    const sourceIcon = (optimizedLogo && media('assets/previews/' + optimized)) || personalLogo || 'assets/favicon.png';
    const image = await readFile(path.join(source, sourceIcon));
    verifyMedia(sourceIcon, image);
    await writeFile(path.join(output, 'assets', icon), image);
}
await copyFile(path.join(source, 'motion/load.js'), path.join(output, 'motion-loader.js'));
await bundleBrowser(source, output, 'motion/home.js', 'motion.bundle.js');
await writeFile(path.join(output, 'index.html'), html);
const brandLogo = personalLogo ? '/' + previewFor(personalLogo) : '';
if (topology || cisco) await writeExplorerAssets(source, output);
await writeArchitecture(source, output, topology, { name, logo: brandLogo }, canonical + (brandLogo.slice(1) || 'assets/favicon.png'));
await writeArchitecture(source, output, cisco, { name, logo: brandLogo }, canonical + ciscoEvidenceAssets[0], ciscoArchitecture);
const explorerRoutes = {
    ...(explorerRoute ? { 'network-segmentation-pfsense-vlans': explorerRoute } : {}),
    ...(ciscoRoute ? { [ciscoArticleSlug]: ciscoRoute } : {}),
};
await blog.write(output, file => '/' + previewFor(file).replace(/^\//, ''), { brandLogo, explorerRoutes });
console.log('Built public portfolio in ' + output);
