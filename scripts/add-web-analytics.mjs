import { lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blogSlug } from './build-blog.mjs';
import { architecturePath } from './architecture-model.mjs';
import { ciscoPath } from './cisco-architecture.mjs';

const defaultOutput = fileURLToPath(new URL('../dist/', import.meta.url));
const output = path.resolve(process.argv[2] ?? defaultOutput);
const blog = path.join(output, 'blog');
const articles = (await readdir(blog, { withFileTypes: true })).filter(entry => entry.isDirectory() && blogSlug.test(entry.name));
const pages = [path.join(output, 'index.html'), path.join(blog, 'index.html'),
    ...articles.map(entry => path.join(blog, entry.name, 'index.html'))];
for (const route of [architecturePath, ciscoPath]) {
    const explorer = path.join(output, route, 'index.html');
    const explorerFile = await lstat(explorer).catch(error => { if (error.code !== 'ENOENT') throw error; });
    if (explorerFile?.isFile()) pages.push(explorer);
}
const loaderPath = '/assets/cloudflare-web-analytics.js';
const loaderTag = '<script src="' + loaderPath + '" defer></script>';
const cspTag = /(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(">)/;

function allowSource(policy, directive, source) {
    const rule = new RegExp('(^|;\\s*)' + directive + ' ([^;]+)');
    if (!rule.test(policy)) throw new Error('CSP is missing ' + directive);
    return policy.replace(rule, (match, _separator, values) =>
        values.trim().split(/\s+/).includes(source) ? match : match + ' ' + source,
    );
}

async function configureAnalytics(page) {
    let html = await readFile(page, 'utf8');
    if (!cspTag.test(html) || !html.includes('</head>')) throw new Error('Invalid generated page: ' + page);
    html = html.replace(cspTag, (_match, start, policy, end) => {
        const scripts = allowSource(policy, 'script-src', 'https://static.cloudflareinsights.com/beacon.min.js');
        const sources = allowSource(scripts, 'connect-src', 'https://cloudflareinsights.com');
        return start + sources + end;
    });
    if (!html.includes(loaderTag)) html = html.replace('</head>', '\t' + loaderTag + '\n</head>');
    await writeFile(page, html);
}

const loader = path.join(output, loaderPath.slice(1));
await mkdir(path.dirname(loader), { recursive: true });
await writeFile(loader, await readFile(new URL('./cloudflare-web-analytics.js', import.meta.url)));
await Promise.all(pages.map(configureAnalytics));
