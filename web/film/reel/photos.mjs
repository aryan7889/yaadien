/** Takes the family's photos in the reel's own village: node film/reel/photos.mjs */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const folder = 'film/plates/reel/photos'; mkdirSync(folder, { recursive: true });
execFileSync(process.execPath, ['film/reel/render.mjs', folder, '100,101,102,103,104', '32'], { stdio: 'inherit' });
for (const [n, name] of [[100, 'family'], [101, 'kitchen'], [102, 'mangoes'], [103, 'home'], [104, 'papa']]) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${folder}/still-${n}.jpg`, '-vf', 'crop=1080:810:0:555', '-q:v', '2', `${folder}/${name}.jpg`]);
