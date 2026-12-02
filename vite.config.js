import { defineConfig } from 'vite';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, relative, join, posix } from 'node:path';
import { createHash } from 'node:crypto';
import coach from './src/coach-profile.js';
const version = process.env.OPENINGS_VERSION || JSON.parse(readFileSync('package.json', 'utf8')).version;
let outputDir;
function files(root, dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(root, path) : relative(root, path).replaceAll('\\', '/');
  });
}
// Emit just the selected profile's runtime files at the same relative URLs Vite serves in dev.
function coachAssets() {
  const assets = new Set([...Object.values(coach.stills || {}), ...Object.values(coach.recordings || {})]);
  const manifest = posix.join(coach.directory, coach.pack);
  if (existsSync(manifest)) {
    assets.add(coach.pack);
    const pack = JSON.parse(readFileSync(manifest, 'utf8'));
    const directory = posix.dirname(coach.pack);
    if (pack.artwork?.sheet) assets.add(posix.join(directory, pack.artwork.sheet));
    for (const clip of pack.clips || []) if (clip.audio) assets.add(posix.join(directory, clip.audio));
  }
  return [...assets].map(file => posix.join(coach.directory, file)).filter(file => existsSync(file));
}
const runtimeFiles = coachAssets();
const signature = createHash('sha256');
for (const path of ['index.html', 'vite.config.js', 'package-lock.json', 'scripts/service-worker.template.js',
  'coach-voice/connect.mjs', 'coach-voice/player.mjs', ...runtimeFiles,
  ...['src', 'public'].flatMap(dir => files(dir).map(file => join(dir, file))),
].sort()) signature.update(path.replaceAll('\\', '/')).update('\0').update(readFileSync(path)).update('\0');
signature.update(JSON.stringify(coach));
const build = signature.digest('hex').slice(0, 8);
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version), __BUILD_ID__: JSON.stringify(build) },
  plugins: [
    {
      name: 'offline-release',
      apply: 'build',
      generateBundle() {
        for (const fileName of runtimeFiles)
          this.emitFile({ type: 'asset', fileName, source: readFileSync(fileName) });
      },
      configResolved(config) {
        outputDir = resolve(config.root, config.build.outDir);
      },
      closeBundle() {
        const root = outputDir;
        const assets = files(root)
          .filter((path) => !['sw.js', 'release.json'].includes(path))
          .sort();
        const digests = Object.fromEntries(
          assets.map((path) => [
            path,
            createHash('sha256')
              .update(readFileSync(join(root, path)))
              .digest('hex'),
          ]),
        );
        const template = readFileSync('scripts/service-worker.template.js', 'utf8');
        writeFileSync(join(root, 'release.json'), JSON.stringify({ version, build }));
        writeFileSync(
          join(root, 'sw.js'),
          template.replace('__RELEASE__', JSON.stringify({ version, build, assets, digests })),
        );
      },
    },
  ],
});
