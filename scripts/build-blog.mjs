import { copyFile, lstat, mkdir, readFile, readdir, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import MarkdownIt from 'markdown-it';

export const blogSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const canonical = 'https://mohammedbou-alt.github.io';
const marker = '<!-- Generated technical blog page -->';
const langs = ['en', 'fr'];
const categories = new Map([
    ['networking', ['Networking', 'Réseaux']],
    ['systems', ['Systems administration', 'Administration système']],
    ['virtualization', ['Virtualization and containers', 'Virtualisation et conteneurs']],
    ['security', ['Security', 'Sécurité']],
    ['troubleshooting', ['Troubleshooting', 'Dépannage']],
    ['automation', ['Automation', 'Automatisation']],
]);
const languages = new Map(Object.entries({
    bash: 'Bash', sh: 'Shell', shell: 'Shell', powershell: 'PowerShell', ps1: 'PowerShell',
    python: 'Python', py: 'Python', yaml: 'YAML', yml: 'YAML', json: 'JSON',
    ini: 'INI', toml: 'TOML', conf: 'Configuration', text: 'Text',
}));
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const label = (en, fr) => ({ en, fr });
const title = label('Technical Blog', 'Blog technique');
const intro = label('Tutorials and troubleshooting guides for IT infrastructure, networks, and systems.',
    'Tutoriels et guides de dépannage pour les infrastructures, les réseaux et les systèmes informatiques.');
const home = label('Portfolio', 'Portfolio');
const defaultImage = canonical + '/assets/favicon.png';
const safeJSON = value => JSON.stringify(value).replaceAll('<', '\\u003c');

function translated(values, tag = 'span') {
    return langs.map(lang => '<' + tag + ' lang="' + lang + '" data-blog-lang="' + lang + '"' +
        (lang === 'fr' ? ' hidden' : '') + '>' + esc(values[lang]) + '</' + tag + '>').join('');
}

function requiredText(value, field, max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw Error('Invalid ' + field);
    return value.trim();
}

function localize(value, field, max) {
    return Object.fromEntries(langs.map(lang => [lang, requiredText(value?.[lang], field + '.' + lang, max)]));
}

function date(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error('Use a YYYY-MM-DD date');
    const parsed = new Date(value + 'T00:00:00Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw Error('Invalid date ' + value);
    return value;
}

function time(value, lang) {
    return '<time datetime="' + value + '">' +
        esc(new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'))) +
        '</time>';
}

function imagePath(value, media, publicMedia) {
    const relative = media(value);
    if (!relative) return '';
    publicMedia.add(relative);
    return '/' + relative;
}

function safeLink(value) {
    if (/[\u0000-\u0020\u007f\\]/.test(value)) return false;
    if (value.startsWith('#')) return true;
    if (/^\/(?!\/)/.test(value)) {
        return !/%(?:2f|5c|2e)|(?:^|\/)\.{1,2}(?:\/|$)/i.test(value);
    }
    try {
        const url = new URL(value);
        return /^https?:\/\//i.test(value) && !url.username && !url.password;
    } catch {
        return false;
    }
}

export function opensInNewTab(href) {
    if (!/^https?:\/\//i.test(href)) return false;
    const url = new URL(href);
    return url.hostname !== new URL(canonical).hostname || Boolean(url.port);
}

function anchor(text) {
    return text.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72) || 'section';
}

function textContent(tokens) {
    return tokens.map(token => token.children ? textContent(token.children) :
        ['text', 'code_inline', 'softbreak'].includes(token.type) ? token.content || ' ' : '').join('');
}

const parser = new MarkdownIt({ html: false, linkify: false, typographer: false });
parser.validateLink = safeLink;
parser.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
    const token = tokens[index];
    if (opensInNewTab(token.attrGet("href"))) {
        token.attrSet("target", "_blank");
        token.attrSet("rel", "noopener noreferrer");
    }
    return renderer.renderToken(tokens, index, options);
};
parser.renderer.rules.image = (tokens, index, _settings, env) => {
    const token = tokens[index];
    const src = imagePath(token.attrGet('src'), env.media, env.publicMedia);
    const alt = textContent(token.children ?? []).trim();
    if (!src || !alt) throw Error('Screenshots require a valid local image and alternative text');
    const caption = token.attrGet('title');
    const image = '<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">';
    return token.meta?.standalone
        ? '<figure class="blog-screenshot">' + image + (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '') + '</figure>'
        : image;
};
parser.renderer.rules.fence = (tokens, index, _settings, env) => {
    const token = tokens[index];
    const codeType = languages.get(token.info.trim().split(/\s+/)[0].toLowerCase());
    const button = env.lang === 'fr' ? 'Copier le code' : 'Copy code';
    return '<div class="blog-code"><div class="blog-code-bar"><span>' + esc(codeType ?? 'Code') +
        '</span><button type="button" data-copy-code hidden>' + button + '</button></div><pre tabindex="0"><code>' +
        esc(token.content) + '</code></pre></div>\n';
};
parser.renderer.rules.table_open = (_tokens, _index, _settings, env) => '<div class="blog-table" tabindex="0" role="region" aria-label="' +
    (env.lang === 'fr' ? 'Tableau défilant' : 'Scrollable table') + '"><table>';
parser.renderer.rules.table_close = () => '</table></div>\n';

function markdown(body, lang, media, publicMedia) {
    const env = { lang, media, publicMedia };
    const tokens = parser.parse(body, env);
    const headings = [];
    const ids = new Set();
    const anchors = new Map();
    for (const [index, token] of tokens.entries()) {
        if (token.type === 'heading_open') {
            const level = Math.max(2, Number(token.tag.slice(1)));
            const label = textContent(tokens[index + 1].children ?? []).trim() || 'Section';
            const key = anchor(label);
            const base = 'heading-' + lang + '-' + key;
            let id = base;
            for (let suffix = 2; ids.has(id); suffix++) id = base + "-" + suffix;
            ids.add(id);
            if (!anchors.has(key)) anchors.set(key, id);
            headings.push({ id, label, level });
            token.attrSet('id', id);
            token.tag = tokens[index + 2].tag = 'h' + level;
        }
        if (token.type === 'inline' && token.children?.length === 1 && token.children[0].type === 'image' &&
            tokens[index - 1]?.type === 'paragraph_open' && tokens[index + 1]?.type === 'paragraph_close') {
            token.children[0].meta = { standalone: true };
            tokens[index - 1].hidden = tokens[index + 1].hidden = true;
        }
    }
    for (const token of tokens) {
        for (const child of token.children ?? []) {
            if (child.type === 'link_open' && child.attrGet('href')?.startsWith('#')) {
                const relative = anchors.get(anchor(child.attrGet('href').slice(1)));
                if (relative) child.attrSet('href', '#' + relative);
            }
        }
    }
    const minutes = Math.max(1, Math.ceil((body.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) / 220));
    return { content: parser.renderer.render(tokens, parser.options, env), headings, minutes };
}

function cover(article, lang, eager = false, displayImage = article.cover) {
    return article.cover ? '<img class="blog-cover" src="' + esc(displayImage) +
        '" alt="' + esc(article.coverAlt[lang]) + '" width="800" height="450" decoding="async"' +
        (eager ? ' fetchpriority="high"' : ' loading="lazy"') + '>' : '';
}

function meta(name, value, type = 'name') {
    return '<meta ' + type + '="' + name + '" content="' + esc(value) + '">';
}

function document(profile, { url, name, description, image, schema, body, article = false }) {
    const pageTitle = name.en + ' | ' + profile.name;
    return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<meta http-equiv="Content-Security-Policy" content="' + policy + '">\n' +
        '<meta name="referrer" content="strict-origin-when-cross-origin">\n' +
        '<title>' + esc(pageTitle) + '</title>\n' + meta('description', description.en) + '\n' +
        '<link rel="canonical" href="' + url + '">\n' +
        [['og:type', article ? 'article' : 'website'], ['og:title', pageTitle], ['og:description', description.en],
            ['og:url', url], ['og:image', image ?? defaultImage]].map(([key, value]) => meta(key, value, 'property')).join('\n') + '\n' +
        (schema ? '<script type="application/ld+json">' + safeJSON(schema) + '</script>\n' : '') +
        '<link rel="icon" href="/assets/favicon.png" type="image/png">\n<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">\n' +
        '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/blog/blog.css">\n' +
        '<script src="/blog/blog.js" defer></script>\n</head>\n<body class="blog-page" data-portfolio-name="' + esc(profile.name) + '">\n' +
        '<a class="skip-link" href="#main-content">' + translated(label('Skip to main content', 'Aller au contenu principal')) + '</a>\n' +
        '<header class="blog-header"><nav aria-label="Portfolio and blog" data-label-fr="Portfolio et blog">' +
        '<a class="blog-brand" href="/">' + (profile.brandLogo ?
            '<img src="' + esc(profile.brandLogo) + '" width="48" height="48" alt="">' : '') + esc(profile.name) + '</a>' +
        '<div class="blog-nav-links"><a href="/">' + translated(home) + '</a><a href="/blog/"' +
        (article ? '' : ' aria-current="page"') + '>' + translated(label('Blog', 'Blog')) + '</a></div></nav>' +
        '<div class="blog-preferences" data-blog-controls hidden>' +
        '<label for="blog-language">' + translated(label('Language', 'Langue')) + '</label>' +
        '<select id="blog-language"><option value="en" lang="en">English</option><option value="fr" lang="fr">Français</option></select>' +
        '<label for="blog-theme">' + translated(label('Theme', 'Thème')) + '</label>' +
        '<select id="blog-theme"><option value="dark" data-en="Dark" data-fr="Sombre">Dark</option>' +
        '<option value="light" data-en="Light" data-fr="Clair">Light</option></select></div></header>\n' +
        '<main id="main-content" tabindex="-1">' + body + '</main>\n' +
        '<footer class="blog-footer"><a href="/">' + translated(label('Back to portfolio', 'Retour au portfolio')) + '</a></footer>\n' +
        '</body>\n</html>\n';
}

export function summaryInfo(article, lang) {
    const i = langs.indexOf(lang);
    return '<p class="blog-meta"><span class="blog-category">' + esc(categories.get(article.category)[i]) + '</span>' +
        '<span>' + time(article.published, lang) + '</span><span>' +
        (lang === 'fr' ? article.body[lang].minutes + ' min de lecture' : article.body[lang].minutes + ' min read') + '</span></p>';
}

function listing(profile, articles, listingCover) {
    const categoryOptions = [...new Set(articles.map(article => article.category))].map(key => {
        const [en, fr] = categories.get(key);
        return '<option value="' + key + '" data-en="' + esc(en) + '" data-fr="' + esc(fr) + '">' + esc(en) + '</option>';
    }).join('');
    const card = article => '<article class="blog-card" data-article data-date="' + article.published + '" data-category="' + article.category + '">' +
        langs.map(lang => '<div lang="' + lang + '" data-blog-lang="' + lang + '"' + (lang === 'fr' ? ' hidden' : '') + '>' +
            cover(article, lang, false, listingCover(article.cover)) + '<div class="blog-card-copy">' + summaryInfo(article, lang) +
            '<h2><a href="/blog/' + article.slug + '/">' + esc(article.title[lang]) + '</a></h2>' +
            '<p>' + esc(article.summary[lang]) + '</p>' + tagList(article.tags) + '</div></div>').join('') + '</article>';
    const filters = articles.length ? '<div class="blog-filters" data-blog-controls hidden>' +
        '<label for="blog-search">' + translated(label('Search articles', 'Rechercher des articles')) + '</label><input id="blog-search" type="search">' +
        '<label for="blog-category">' + translated(label('Category', 'Catégorie')) + '</label>' +
        '<select id="blog-category"><option value="" data-en="All categories" data-fr="Toutes les catégories">All categories</option>' + categoryOptions + '</select>' +
        '<label for="blog-sort">' + translated(label('Sort by date', 'Trier par date')) + '</label>' +
        '<select id="blog-sort"><option value="newest" data-en="Newest first" data-fr="Plus récents">Newest first</option>' +
        '<option value="oldest" data-en="Oldest first" data-fr="Plus anciens">Oldest first</option></select></div>' +
        '<p class="blog-results" id="blog-results" role="status"></p>' : '';
    const empty = articles.length ? '' : '<div class="blog-empty">' +
        '<h2>' + translated(label('No articles yet', 'Aucun article pour le moment')) + '</h2>' +
        '<p>' + translated(label('Published tutorials and troubleshooting guides will appear here.',
            'Les tutoriels et guides de dépannage publiés apparaîtront ici.')) + '</p></div>';
    const body = '<div class="blog-intro"><h1 data-blog-title>' + translated(title) + '</h1><p>' + translated(intro) + '</p></div>' +
        filters + empty + '<div class="blog-grid" id="blog-articles">' + articles.map(card).join('') + '</div>';
    return document(profile, { url: canonical + '/blog/', name: title, description: intro, body });
}

function tagList(tags) {
    return tags.length ? '<ul class="blog-tags">' + tags.map(tag => '<li>' + esc(tag) + '</li>').join('') + '</ul>' : '';
}

function articlePage(profile, article, articles) {
    const url = canonical + '/blog/' + article.slug + '/';
    const image = article.cover ? canonical + article.cover : '';
    const related = articles.filter(other => other !== article &&
        (other.category === article.category || other.tags.some(tag => article.tags.includes(tag)))).slice(0, 3);
    const body = '<a class="blog-back" href="/blog/">' + translated(label('← Back to the blog', '← Retour au blog')) + '</a>' +
        langs.map(lang => {
            const fr = lang === 'fr';
            const entry = article.body[lang];
            const contents = entry.headings.length ? '<nav class="blog-toc" aria-label="' + (fr ? 'Sommaire' : 'Table of contents') + '">' +
                '<h2>' + (fr ? 'Sommaire' : 'Table of contents') + '</h2><ol>' + entry.headings.map(item =>
                    '<li data-level="' + item.level + '"><a href="#' + item.id + '">' + esc(item.label) + '</a></li>').join('') + '</ol></nav>' : '';
            const more = related.length ? '<section class="blog-related"><h2>' + (fr ? 'Articles connexes' : 'Related articles') + '</h2><ul>' +
                related.map(item => '<li><a href="/blog/' + item.slug + '/">' + esc(item.title[lang]) + '</a></li>').join('') + '</ul></section>' : '';
            const explorerRoute = profile.explorerRoutes[article.slug];
            const explorer = explorerRoute
                ? '<p class="blog-architecture-link"><a class="hero-button project-architecture-link" href="' + esc(explorerRoute) + '">' +
                    (fr ? 'Explorer l’architecture interactive' : 'Explore Interactive Architecture') + '</a></p>' : '';
            return '<article class="blog-article" lang="' + lang + '" data-blog-lang="' + lang + '"' + (fr ? ' hidden' : '') + '>' +
                '<header class="blog-article-header">' + summaryInfo(article, lang) +
                '<h1 data-blog-title>' + esc(article.title[lang]) + '</h1><p class="blog-deck">' + esc(article.summary[lang]) + '</p>' +
                (article.updated ? '<p class="blog-updated">' + (fr ? 'Mis à jour le ' : 'Updated ') + time(article.updated, lang) + '</p>' : '') +
                tagList(article.tags) + explorer + '</header>' + cover(article, lang, true) + contents +
                '<div class="blog-prose">' + entry.content + '</div>' + more + '</article>';
        }).join('');
    const schema = {
        '@context': 'https://schema.org', '@type': 'BlogPosting', mainEntityOfPage: url, url,
        headline: article.title.en, description: article.summary.en, inLanguage: langs,
        author: { '@type': 'Person', name: profile.name, url: canonical + '/' },
        datePublished: article.published, ...(article.updated ? { dateModified: article.updated } : {}),
        ...(image ? { image } : {}),
    };
    return document(profile, { url, name: article.title, description: article.summary, image: image || undefined, schema, body, article: true });
}

async function filesIn(folder) {
    try { return await readdir(folder, { withFileTypes: true }); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}

async function readArticles(source, media, publicMedia) {
    const entries = await filesIn(path.join(source, 'content', 'blog'));
    const slugs = new Set();
    const articles = [];
    for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        try {
            const file = path.join(source, 'content', 'blog', entry.name);
            if ((await lstat(file)).size > 256 * 1024) throw Error('Article JSON exceeds 256 KiB');
            const item = JSON.parse(await readFile(file, 'utf8'));
            if (item.status !== 'published') continue;
            const slug = requiredText(item.slug, 'slug', 96);
            if (!blogSlug.test(slug) || slugs.has(slug)) throw Error('Use a unique lowercase slug with hyphens');
            if (!categories.has(item.category)) throw Error('Unknown category');
            const published = date(item.published);
            const updated = item.updated ? date(item.updated) : '';
            if (updated && updated < published) throw Error('Update date precedes publication date');
            const title = localize(item.title, 'title', 180);
            const summary = localize(item.summary, 'summary', 500);
            const body = localize(item.body, 'body', 96_000);
            const cover = item.cover ? imagePath(item.cover, media, publicMedia) : '';
            if (item.cover && !cover) throw Error('Cover must be an existing local image');
            const coverAlt = cover ? localize(item.coverAlt, 'cover alt text', 300) : null;
            const tags = Array.isArray(item.tags) ? [...new Set(item.tags.map(tag => requiredText(tag, 'tag', 50)))] : [];
            if (tags.length > 12) throw Error('Use at most 12 tags');
            articles.push({ slug, title, summary, published, updated, category: item.category, cover, coverAlt, tags,
                body: Object.fromEntries(langs.map(lang => [lang, markdown(body[lang], lang, media, publicMedia)])) });
            slugs.add(slug);
        } catch (error) {
            throw new Error('Blog entry ' + entry.name + ': ' + error.message, { cause: error });
        }
    }
    return articles.sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
}

async function prune(output, published) {
    const blog = path.join(output, 'blog');
    for (const entry of await filesIn(blog)) {
        if (!entry.isDirectory() || !blogSlug.test(entry.name) || published.has(entry.name)) continue;
        const folder = path.join(blog, entry.name);
        const page = path.join(folder, 'index.html');
        const info = await lstat(page).catch(error => error.code === 'ENOENT' ? null : Promise.reject(error));
        if (!info?.isFile() || !(await readFile(page, 'utf8')).endsWith(marker + '\n')) continue;
        await unlink(page);
        await rmdir(folder).catch(error => { if (error.code !== 'ENOTEMPTY') throw error; });
    }
}

export async function prepareBlog(source, profile, media) {
    const usedMedia = new Set();
    const articles = await readArticles(source, media, usedMedia);
    return {
        usedMedia,
        articles,
        async write(output, listingCover = file => file, { brandLogo = '', explorerRoutes = {} } = {}) {
            const brandedProfile = { ...profile, brandLogo, explorerRoutes };
            const blog = path.join(output, 'blog');
            await mkdir(blog, { recursive: true });
            if (!(await lstat(blog)).isDirectory()) throw Error('Invalid generated blog directory');
            await prune(output, new Set(articles.map(article => article.slug)));
            for (const file of ['blog.css', 'blog.js']) await copyFile(path.join(source, 'blog', file), path.join(blog, file));
            await writeFile(path.join(blog, 'index.html'), listing(brandedProfile, articles, listingCover));
            for (const article of articles) {
                const folder = path.join(blog, article.slug);
                await mkdir(folder, { recursive: true });
                if (!(await lstat(folder)).isDirectory()) throw Error('Invalid article output directory');
                await writeFile(path.join(folder, 'index.html'), articlePage(brandedProfile, article, articles) + marker + '\n');
            }
            const entries = [
                { path: '/' }, { path: '/blog/' },
                ...Object.values(explorerRoutes).map(path => ({ path })),
                ...articles.map(article => ({ path: '/blog/' + article.slug + '/', lastmod: article.updated || article.published })),
            ];
            const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                entries.map(item => '  <url><loc>' + canonical + item.path + '</loc>' +
                    (item.lastmod ? '<lastmod>' + item.lastmod + '</lastmod>' : '') + '</url>').join('\n') + '\n</urlset>\n';
            await writeFile(path.join(output, 'sitemap.xml'), sitemap);
        },
    };
}
