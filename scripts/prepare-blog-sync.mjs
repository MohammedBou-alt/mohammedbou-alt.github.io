import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

if (process.argv.length !== 4) {
    throw Error('Usage: node scripts/prepare-blog-sync.mjs <installed-sync-folder> <new-staging-folder>');
}
const source = fileURLToPath(new URL('../', import.meta.url));
const installed = path.resolve(process.argv[2]);
const staging = path.resolve(process.argv[3]);
if (installed.toLowerCase() === staging.toLowerCase() || staging.toLowerCase().startsWith(installed.toLowerCase() + path.sep)) {
    throw Error('Use a separate staging directory. This command leaves the running service untouched.');
}
await mkdir(staging);
const bundle = path.join(staging, 'step28-build');
const descriptor = {};
for (const name of ['scripts/build-site.mjs', 'scripts/build-blog.mjs', 'package-lock.json']) {
    const input = (await readFile(path.join(source, name), 'utf8')).replace(/\r\n/g, '\n');
    const target = path.join(bundle, name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, input);
    descriptor[name] = createHash('sha1').update('blob ' + Buffer.byteLength(input) + '\0').update(input).digest('hex');
}
await cp(path.join(source, 'node_modules'), path.join(bundle, 'node_modules'), { recursive: true });
await cp(path.join(installed, 'build-site.mjs'), path.join(staging, 'build-site.mjs'));

let service = (await readFile(path.join(installed, 'sync.cjs'), 'utf8')).replace(/\r\n/g, '\n');
function replace(before, after) {
    if (!service.includes(before)) throw Error('The installed Step 25 sync service differs. Expected: ' + before);
    service = service.replace(before, () => Array.isArray(after) ? after.join('\n') : after);
}

replace("const generatedFiles = new Set(['robots.txt', 'sitemap.xml']);", [
    "const generatedFiles = new Set(['robots.txt', 'sitemap.xml']);",
    'const approvedBlogBundle = new Map(Object.entries(' + JSON.stringify(descriptor) + '));',
    'const blogPath = /^blog\\/[a-z0-9]+(?:-[a-z0-9]+)*\\/index\\.html$/;',
    'const articleSource = /^content\\/blog\\/[a-z0-9][a-z0-9._-]*\\.json$/i;',
]);
replace('    let builder;', '    let builder;\n    const blogSources = new Map();\n    const bundleBlobs = new Map();');
replace('      if (filename === BUILDER) builder = blob;', [
    '      if (filename === BUILDER) builder = blob;',
    '      if (approvedBlogBundle.has(filename)) bundleBlobs.set(filename, blob);',
    "      if (articleSource.test(filename) || filename === 'blog/blog.css' || filename === 'blog/blog.js') blogSources.set(filename, blob);",
]);
replace('    if (!builder) return { commit, files };', '    if (!builder) return { commit, files, outputs: new Map() };');
replace([
    '    if (builder !== APPROVED_BUILDER) throw Error("The Pages builder changed and needs a local review");',
    '    const homepage = await buildHomepage(files);',
    '    return { commit, files, homepage };',
].join('\n'), [
    '    const blog = builder === approvedBlogBundle.get(BUILDER);',
    '    if (!blog && builder !== APPROVED_BUILDER) throw Error("The Pages builder changed and needs a local review");',
    '    if (blog && [...approvedBlogBundle].some(([file, hash]) => bundleBlobs.get(file) !== hash)) {',
    '      throw Error("The blog build bundle changed and needs a local review");',
    '    }',
    '    const outputs = await buildOutputs(files, blog ? blogSources : null);',
    '    return { commit, files, outputs };',
]);
replace('  async function buildHomepage(files) {', '  async function buildOutputs(files, blogSources) {');
replace('      for (const [name, blob] of files) {', '      for (const [name, blob] of [...files, ...(blogSources ?? [])]) {');
replace([
    "      const builder = path.join(__dirname, 'build-site.mjs');",
    "      const checkedBuilder = (await git(['hash-object', '--no-filters', builder])).stdout.trim();",
    '      if (checkedBuilder !== APPROVED_BUILDER) throw Error("The installed Pages builder does not match its approved revision");',
].join('\n'), [
    "      const bundle = path.join(__dirname, 'step28-build');",
    "      const builder = blogSources ? path.join(bundle, BUILDER) : path.join(__dirname, 'build-site.mjs');",
    '      const program = blogSources ? approvedBlogBundle : [[null, APPROVED_BUILDER]];',
    '      for (const [name, expected] of program) {',
    "        const checked = (await git(['hash-object', '--no-filters', name ? path.join(bundle, name) : builder])).stdout.trim();",
    '        if (checked !== expected) throw Error("The installed Pages builder does not match its approved revision");',
    '      }',
]);
replace("      return await fs.readFile(path.join(outputFolder, 'index.html'), 'utf8');", [
    "      const names = ['index.html'];",
    "      if (blogSources) names.push('sitemap.xml', 'blog/index.html', 'blog/blog.css', 'blog/blog.js');",
    '      if (blogSources) {',
    "        const entries = await fs.readdir(path.join(outputFolder, 'blog'), { withFileTypes: true });",
    '        for (const entry of entries) {',
    "          const name = 'blog/' + entry.name + '/index.html';",
    '          if (entry.isDirectory() && blogPath.test(name)) names.push(name);',
    '        }',
    '        for (const name of files.keys()) {',
    "          if (name.startsWith('assets/blog/') && !(await fs.stat(path.join(outputFolder, name)).catch(() => null))) files.delete(name);",
    '        }',
    '      }',
    '      return new Map(await Promise.all(names.map(async name => [name, await fs.readFile(path.join(outputFolder, name))])));',
]);
replace('generated: Boolean(current?.homepage)', "generated: Boolean(current?.outputs.has('index.html'))");
replace([
    "    if (pathname === '/admin') {",
    "      response.writeHead(308, { Location: '/admin/' }).end();",
    '      return;',
    '    }',
    "    const name = pathname === '/' ? 'index.html' : pathname === '/admin/' ? 'admin/index.html' : pathname.slice(1);",
    '    const blob = current.files.get(name);',
    "    if (!blob) return reply(404, 'Not found');",
    "    const stdout = name === 'index.html' && current.homepage",
    "      ? Buffer.from(current.homepage)",
    "      : (await git(['cat-file', 'blob', blob], { encoding: 'buffer' })).stdout;",
    "    const page = name === 'index.html'",
].join('\n'), [
    "    if (pathname === '/admin' || (!pathname.endsWith('/') && current.outputs.has(pathname.slice(1) + '/index.html'))) {",
    "      response.writeHead(308, { Location: pathname + '/' }).end();",
    '      return;',
    '    }',
    "    const name = pathname.endsWith('/') ? pathname.slice(1) + 'index.html' : pathname.slice(1);",
    '    const blob = current.files.get(name);',
    '    const generated = current.outputs.get(name);',
    "    if (!blob && !generated) return reply(404, 'Not found');",
    "    const stdout = generated ?? (await git(['cat-file', 'blob', blob], { encoding: 'buffer' })).stdout;",
    "    const page = name === 'index.html' || (name.startsWith('blog/') && name.endsWith('/index.html'))",
]);
await writeFile(path.join(staging, 'sync.cjs'), service);
console.log('Prepared Step 28 sync update in ' + staging);
