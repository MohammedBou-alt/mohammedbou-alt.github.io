import { mkdir, readFile, writeFile, copyFile, lstat, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { opensInNewTab, prepareBlog } from './build-blog.mjs';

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

function period(start, end, current = false) {
    const date = value => {
        if (typeof value !== 'string' || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return '';
        const iso = value.length === 4 ? value + '-01-01' : value.length === 7 ? value + '-01' : value;
        const parsed = new Date(iso + 'T00:00:00Z');
        if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) return '';
        const precision = value.length === 4 ? {} : value.length === 7 ? { month: 'long' } : { month: 'long', day: 'numeric' };
        const label = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'UTC', ...precision }).format(parsed);
        return '<time datetime="' + value + '">' + escape(label) + '</time>';
    };
    const label = [date(start), current ? 'Present' : date(end)].filter(Boolean).join(' – ');
    return label ? '<p class="experience-period">' + label + '</p>' : '';
}

function experience(item) {
    return period(item.start, item.end, item.current === true) + tag('h3', english(item.position)) +
        tag('p', [text(item.company), english(item.location)].filter(Boolean).join(' · ')) +
        tag('p', [english(item.employmentType), english(item.department)].filter(Boolean).join(' · ')) +
        tag('p', english(item.description)) + (list(item.responsibilities) ? '<h4>Responsibilities</h4>' + list(item.responsibilities) : '') +
        items(item.learning).map(group => tag('h4', english(group.title)) + list(group.items)).join('');
}

function linkNavigation(url) {
    return opensInNewTab(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
}

function project(item) {
    const repository = https(item.repository);
    const demo = https(item.demo);
    const link = (url, label) => url ? '<a href="' + escape(url) + '"' + linkNavigation(url) + '>' + label + '</a>' : '';
    const details = list(item.details);
    const shots = items(item.screenshots).filter(shot => media(shot.image));
    const cover = media(item.cover);
    const position = shots.findIndex(shot => media(shot.image) === cover);
    const shot = position >= 0 ? shots[position] : cover ? { image: cover } : shots[0];
    const shotTitle = english(shot?.title) || 'Screenshot ' + (Math.max(position, 0) + 1);
    const preview = shot
        ? '<figure class="project-gallery static-gallery"><div class="gallery-stage"><img src="' + escape(media(shot.image)) +
            '" alt="' + escape(shotTitle + ' — ' + english(item.title)) + '" width="640" height="360" loading="lazy" decoding="async"></div>' +
            '<figcaption class="gallery-caption">' + tag('strong', shotTitle) + tag('p', english(shot.description)) + '</figcaption></figure>'
        : '<div class="project-preview"><span>Screenshot placeholder</span></div>';
    return preview + '<div class="project-content">' +
        (english(item.status) ? '<p class="project-status">' + escape(english(item.status)) + '</p>' : '') + tag('h3', english(item.title)) +
        tag('p', english(item.description)) + list(item.technologies, 'skill-tags') +
        '<div class="project-links">' + link(repository, 'GitHub repository') + link(demo, 'Live demo') + '</div>' +
        (details ? '<details><summary>View Details</summary>' + details + '</details>' : '') + '</div>';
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
    if (!good || buffer.length > limit) throw new Error('Invalid format or oversized public asset: ' + file);
}

const portrait = media(profile.profile);
const cv = media(profile.cv, true);
const blog = await prepareBlog(source, profile, media);
const portfolioAssets = new Set([portrait, cv, ...projects.flatMap(project =>
    [media(project.cover), ...(Array.isArray(project.screenshots) ? project.screenshots.map(shot => media(shot?.image)) : [])]),
    ...certs.map(item => media(item.image))]);
const publishedAssets = assets.filter(file => !file.startsWith('assets/blog/') || blog.usedMedia.has(file) || portfolioAssets.has(file));
const name = text(profile.name);
const headline = english(profile.homepage.title);
const title = name + ' | ' + headline.split(' | ')[0] + ' Portfolio';
const description = english(profile.homepage.intro);
const image = portrait ? new URL(portrait, canonical).href : '';
const linkedIn = https(profile.contact?.linkedin);
const github = https(profile.contact?.github);
const sameAs = [linkedIn, github && /^https:\/\/github\.com\/[^/]+\/?$/i.test(github) ? github : ''].filter(Boolean);
const person = {
    '@type': 'Person', '@id': canonical + '#person', name, description, url: canonical,
    ...(image ? { image } : {}), ...(sameAs.length ? { sameAs } : {}),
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
    meta('property', 'og:url', canonical),
    meta('property', 'og:locale', 'en_US'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('name', 'twitter:card', 'summary'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    ...(image ? [
        meta('property', 'og:image', image),
        meta('property', 'og:image:alt', 'Portrait of ' + name),
        meta('name', 'twitter:image', image),
        meta('name', 'twitter:image:alt', 'Portrait of ' + name),
    ] : []),
    '<script type="application/ld+json">' + json(schema) + '</script>',
].join('\n\t');

let html = await readFile(path.join(source, 'index.html'), 'utf8');
function replaceBlock(label, value) {
    const pattern = new RegExp('<!-- ' + label + ':start -->[\\s\\S]*?<!-- ' + label + ':end -->');
    if (!pattern.test(html)) throw new Error('Missing template block: ' + label);
    html = html.replace(pattern, () => '<!-- ' + label + ':start -->' + value + '<!-- ' + label + ':end -->');
}
function fill(name, value) {
    const pattern = new RegExp('(<(?:ol|div)\\b[^>]*\\bid="portfolio-' + name + '"[^>]*>)(?=</(?:ol|div)>)');
    if (!pattern.test(html)) throw new Error('Missing portfolio mount: ' + name);
    html = html.replace(pattern, (_all, opening) => opening + value);
}
function fillText(id, value) {
    const pattern = new RegExp('(\\bid="' + id + '"[^>]*>)[^<]*');
    html = html.replace(pattern, (_all, opening) => opening + escape(value));
}
replaceBlock('seo', '\n\t' + seo + '\n\t');
fillText('portfolio-name', name);
fillText('footer-name', name);
for (const key of ['title', 'intro', 'location', 'status']) fillText('hero-' + (key === 'title' ? 'role' : key), english(profile.homepage[key]));
fillText('typed-role', english(profile.homepage.terminal));
fillText('public-email', text(profile.contact?.email));
const icons = new Map(Array.from(html.matchAll(/<template data-expertise-icon="([a-z-]+)">([\s\S]*?)<\/template>/g), ([, key, icon]) => [key, icon]));
fill('expertise', cards(profile.expertise, 'expertise-card', item =>
    (icons.get(item.icon) ?? '') + tag('h3', english(item.title)) + tag('p', english(item.description))));
fill('about', items(profile.about).map(item => tag('p', english(item))).join(''));
fill('education', timeline(education, item => period(item.start, item.end) + tag('h3', english(item.school)) + tag('p', english(item.qualification)) + tag('p', english(item.location))));
fill('skills', cards(skills, 'skill-card', item => tag('h3', english(item.title)) + list(item.technologies, 'skill-tags')));
fill('experience', timeline(work, experience));
fill('projects', cards(projects, 'project-card', project));
fill('certifications', timeline(certs, item => period(item.date) + tag('h3', english(item.title)) + tag('p', english(item.issuer))));
if (certs.length) html = html.replace('id="certifications-empty">', 'id="certifications-empty" hidden>').replace('id="portfolio-certifications" hidden', 'id="portfolio-certifications"');
if (text(profile.contact?.email)) html = html.replace('id="email-placeholder">', 'id="email-placeholder" hidden>');
if (profile.homepage.available === true) html = html.replace('id="hero-availability" hidden', 'id="hero-availability"');
if (cv) html = html.replace(/(id="download-cv"[^>]+) hidden>/, (_all, opening) => opening + ' href="' + escape(cv) + '">');
for (const [service, url] of Object.entries({ github, linkedin: linkedIn })) {
    if (!url) continue;
    const link = new RegExp('(id="(?:public|hero)-' + service + '"[^>]*?) hidden>', 'g');
    html = html.replace(link, (_all, opening) => opening + ' href="' + escape(url) + '"' + linkNavigation(url) + '>');
    html = html.replace('id="' + service + '-placeholder">', 'id="' + service + '-placeholder" hidden>');
}
if (portrait) {
    html = html.replace('data-photo-slot="profile">', 'data-photo-slot="profile" data-has-image>');
    html = html.replace('data-photo-placeholder aria-hidden="true"', 'data-photo-placeholder aria-hidden="true" hidden');
    replaceBlock('portrait', '<img class="published-image" src="' + escape(portrait) + '" width="320" height="320" fetchpriority="high" decoding="async" alt="' + escape('Portrait of ' + name) + '">');
    html = html.replace('<figcaption>Profile photo placeholder</figcaption>', '<figcaption>' + escape(name) + '</figcaption>');
}

await mkdir(output, { recursive: true });
for (const file of [...files, ...publishedAssets, 'style.css', 'script.js', 'admin/index.html', 'robots.txt']) {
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
await writeFile(path.join(output, 'index.html'), html);
await blog.write(output);
console.log('Built public portfolio in ' + output);
