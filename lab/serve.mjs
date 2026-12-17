import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/lab.mjs', ['lab.mjs', 'text/javascript']],
  ['/gesture.mjs', ['gesture.mjs', 'text/javascript']],
  ['/hand-camera.mjs', ['hand-camera.mjs', 'text/javascript']],
  ['/hand-worker.mjs', ['hand-worker.mjs', 'text/javascript']],
  ['/rune-trail.mjs', ['rune-trail.mjs', 'text/javascript']],
  ['/arena/', ['../arena/index.html', 'text/html']],
  ['/arena/styles.css', ['../arena/styles.css', 'text/css']],
  ['/arena/arena.mjs', ['../arena/arena.mjs', 'text/javascript']],
  ['/arena/sound.mjs', ['../arena/sound.mjs', 'text/javascript']],
  ['/arena/pacing.mjs', ['../arena/pacing.mjs', 'text/javascript']],
  ['/arena/magic.mjs', ['../arena/magic.mjs', 'text/javascript']],
  ['/arena/field.mjs', ['../arena/field.mjs', 'text/javascript']],
  ['/arena/movement.mjs', ['../arena/movement.mjs', 'text/javascript']],
  ['/arena/swordsman.mjs', ['../arena/swordsman.mjs', 'text/javascript']],
  ['/arena/swordsman-model.mjs', ['../arena/swordsman-model.mjs', 'text/javascript']],
  ['/arena/fireball.mjs', ['../arena/fireball.mjs', 'text/javascript']],
  ['/arena/survival.mjs', ['../arena/survival.mjs', 'text/javascript']],
  ['/arena/run-history.mjs', ['../arena/run-history.mjs', 'text/javascript']],
]);
const port = Number(process.env.MAGIC_HAND_LAB_PORT || 4173);

createServer(async (request, response) => {
  if (request.url === '/arena' && (request.method === 'GET' || request.method === 'HEAD')) {
    response.writeHead(308, { Location: '/arena/' }).end();
    return;
  }
  const asset = files.get(request.url.split('?')[0]);
  if (!asset || (request.method !== 'GET' && request.method !== 'HEAD')) {
    response.writeHead(404).end('Not found');
    return;
  }
  const [filename, type] = asset;
  try {
    const body = await readFile(new URL(filename, import.meta.url));
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(500).end('Could not read the lab file.');
  }
}).listen(port, '127.0.0.1', () => {
  process.stdout.write('Gesture Lab: http://127.0.0.1:' + port + '/\n' +
    'Training Arena: http://127.0.0.1:' + port + '/arena/\n');
});
