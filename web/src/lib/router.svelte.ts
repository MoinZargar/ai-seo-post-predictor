// Tiny path router: "/" home + examples, "/accuracy" eval results, "/new" new test, "/last" latest test, "/tests/:id" result.
export type Route = { name: 'examples' } | { name: 'accuracy' } | { name: 'new' } | { name: 'last' } | { name: 'test'; id: string } | { name: 'notfound' };

function parse(path: string): Route {
  if (path === '/' || path === '') return { name: 'examples' };
  if (path === '/new') return { name: 'new' };
  if (path === '/last') return { name: 'last' };
  if (path === '/accuracy') return { name: 'accuracy' };
  const m = path.match(/^\/tests\/([0-9a-f-]{36})$/i);
  if (m) return { name: 'test', id: m[1]! };
  return { name: 'notfound' };
}

export const router = $state({ route: parse(location.pathname) });

export function navigate(path: string): void {
  history.pushState({}, '', path);
  router.route = parse(path);
  window.scrollTo(0, 0);
}

window.addEventListener('popstate', () => (router.route = parse(location.pathname)));

/** Use on <a> clicks so links work without a full page load. */
export function link(e: MouseEvent): void {
  const a = e.currentTarget as HTMLAnchorElement;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  navigate(a.getAttribute('href')!);
}
