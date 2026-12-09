import { build } from 'esbuild';
import path from 'node:path';

export async function bundleBrowser(source, output, entry, file) {
    await build({
        entryPoints: [path.join(source, entry)],
        outfile: path.join(output, file),
        bundle: true,
        minify: true,
        format: 'esm',
        jsx: 'automatic',
        target: 'es2022',
        define: { 'process.env.NODE_ENV': '"production"' },
        legalComments: 'eof',
    });
}
