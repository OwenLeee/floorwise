/**
 * Vercel's answer for a file under `/assets/` that does not exist. `vercel.json` marks that whole
 * folder to be kept for a year, found or not, and only a function's own `Cache-Control` replaces
 * that. Without this, a visitor could keep a missing file after a rollback.
 */
export default {
  fetch: () =>
    new Response('Not found\n', {
      status: 404,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    }),
};
