/** Minimal hash router; hash routing works on GitHub Pages without a 404 fallback. */
function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || 'collection', params: parts.slice(1), query: new URLSearchParams(query) };
}

export const route = $state(parse());

window.addEventListener('hashchange', () => Object.assign(route, parse()));

export function go(path) {
  location.hash = '#/' + path;
}
