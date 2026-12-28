// node tools/site/job-photo.mjs <photo file> <short-id>
// Writes assets/img/job-<id>-{480,800}.{avif,webp} at 4:3, turned upright, with GPS and camera data removed.
// Needs ImageMagick (`convert`) with AVIF and WebP support. Look at the photo first: no faces, plates or house numbers.
import { execFileSync } from 'node:child_process';
import { photoFiles } from './jobs.mjs';

const [source, id] = process.argv.slice(2);
if (!source || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id || '')) {
  console.error('usage: node tools/site/job-photo.mjs <photo file> <short-id, lower-case words and dashes>');
  process.exit(1);
}
for (const out of photoFiles(id)) {
  const width = Number(out.match(/-(\d+)\.\w+$/)[1]);
  execFileSync('convert', [source, '-auto-orient', '-resize', `${width}x${width * 3 / 4}^`, '-gravity', 'center', '-extent', `${width}x${width * 3 / 4}`,
    '-strip', '-quality', out.endsWith('.avif') ? '52' : '62', out], { stdio: 'inherit' });
  console.log(`wrote ${out}`);
}
