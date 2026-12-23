import { mkdir, writeFile } from 'node:fs/promises';
// Dev server only: keep the last punch practice (hand points, no picture) so the detector can be tuned with it.
const practice = { name: 'practice', apply: 'serve', configureServer(s) {
  s.middlewares.use('/__practice', async (q, r) => {
    if (q.method !== 'POST' || (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host)) { r.statusCode = 403; return r.end(); }
    try { const parts = []; let n = 0; for await (const c of q) { if ((n += c.length) > 4e7) throw new Error('too large'); parts.push(c); } const body = Buffer.concat(parts).toString(); JSON.parse(body); await mkdir('practice', { recursive: true }); await writeFile('practice/hands.json', body); r.end('ok'); }
    catch (e) { r.statusCode = 400; r.end(e.message); }
  });
} };
export default { plugins: [practice], server: { watch: { ignored: ['**/practice/**', '**/assets-src/**', '**/blender/**'] } } };
