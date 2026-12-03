import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultOutput = fileURLToPath(new URL('../dist/', import.meta.url));
const output = path.resolve(process.argv[2] ?? defaultOutput);
const homepage = path.join(output, 'index.html');
const loaderPath = 'assets/cloudflare-web-analytics.js';
const loaderTag = '<script src="' + loaderPath + '" defer></script>';
const cspTag = /(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(">)/;

function allowSource(policy, directive, source) {
    const rule = new RegExp('(^|;\\s*)' + directive + ' ([^;]+)');
    if (!rule.test(policy)) throw new Error('Homepage CSP is missing ' + directive);
    return policy.replace(rule, (match, _separator, values) =>
        values.trim().split(/\s+/).includes(source) ? match : match + ' ' + source,
    );
}

let html = await readFile(homepage, 'utf8');
if (!cspTag.test(html) || !html.includes('</head>')) throw new Error('Invalid generated homepage');
html = html.replace(cspTag, (_match, start, policy, end) => {
    const scripts = allowSource(policy, 'script-src', 'https://static.cloudflareinsights.com/beacon.min.js');
    const sources = allowSource(scripts, 'connect-src', 'https://cloudflareinsights.com');
    return start + sources + end;
});
if (!html.includes(loaderTag)) html = html.replace('</head>', '\t' + loaderTag + '\n</head>');

const loader = path.join(output, loaderPath);
await mkdir(path.dirname(loader), { recursive: true });
await writeFile(loader, await readFile(new URL('./cloudflare-web-analytics.js', import.meta.url)));
await writeFile(homepage, html);
