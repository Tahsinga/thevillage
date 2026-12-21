// Daily sales and Products sold open each other without reloading: only the page's own part is
// fetched and swapped. Anything unexpected (signed out, no connection, a new version of the site)
// falls back to opening the page the normal way.
(() => {
  const PAGES = ['/sales/', '/sales/products/'];
  const scrolls = new Map();
  let shownPath = location.pathname;
  let latest = 0;
  history.scrollRestoration = 'manual';

  const version = root => root.querySelector('link[href*="/mobile."]')?.getAttribute('href');

  async function open(url, {back = false} = {}) {
    const id = ++latest;
    scrolls.set(shownPath, scrollY);
    window.TheVillagePage?.leave();
    document.querySelector('.tv-sheet[open]')?.close();
    let next;
    try {
      const response = await fetch(url.href, {cache:'no-store'});
      if (response.redirected || !response.ok) throw new Error('Open it the normal way');
      next = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (version(next) !== version(document) || !next.querySelector('.shell + script')) throw new Error('New version');
    } catch {
      if (id !== latest) return;
      if (back) location.reload(); else location.href = url.href;
      return;
    }
    if (id !== latest) return;

    if (!back) history.pushState(null, '', url.pathname + url.search);
    shownPath = url.pathname;
    document.title = next.title;
    document.head.querySelector('style').textContent = next.head.querySelector('style').textContent;
    // Read before the swap: moving the page part out leaves the script without its neighbour.
    const code = next.querySelector('.shell + script').textContent;
    document.querySelector('.shell').replaceWith(document.adoptNode(next.querySelector('.shell')));
    document.querySelectorAll('.tv-sheet a').forEach(link => {
      if (link.getAttribute('href') === shownPath) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    // A parsed script does not run by itself; a new one with the same text does.
    const script = document.createElement('script');
    script.textContent = code;
    document.querySelector('.shell + script').replaceWith(script);

    const title = document.querySelector('.shell h1');
    title.tabIndex = -1;
    title.style.outline = 'none';
    title.focus({preventScroll:true});
    scrollTo(0, 0);
    if (back && scrolls.get(shownPath)) {
      // Back returns to the same place, once the figures have made the page long enough.
      const place = scrolls.get(shownPath);
      const sales = document.getElementById('sales');
      const restore = () => {
        if (sales.getAttribute('aria-busy') !== 'false') return false;
        if (scrollY === 0) scrollTo(0, place);
        return true;
      };
      const watch = new MutationObserver(() => { if (restore()) watch.disconnect(); });
      if (!restore()) watch.observe(sales, {attributes:true, attributeFilter:['aria-busy']});
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.target || link.origin !== location.origin || !PAGES.includes(link.pathname)) return;
    event.preventDefault();
    open(new URL(link.href));
  });
  addEventListener('popstate', () => { if (PAGES.includes(location.pathname)) open(new URL(location.href), {back:true}); });
})();
