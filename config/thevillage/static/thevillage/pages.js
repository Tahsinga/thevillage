// Every page opens without reloading the browser: the next page is fetched and takes this one's
// place. Loaded in the head after loading.js and before all other scripts, so it can note what a
// page starts (timers, listeners, observers, requests) and stop all of it when the page is left.
// Anything unexpected - signed out, no connection, a new version of the site - opens the page the
// normal way instead.
(() => {
  if (!window.fetch || !window.DOMParser || !window.AbortController) return;
  const realFetch = window.fetch;
  const realText = Response.prototype.text;
  const realTimeout = window.setTimeout;
  const realAdd = EventTarget.prototype.addEventListener;
  const listen = (type, handler, options) => realAdd.call(window, type, handler, options);
  const never = new Promise(() => {});
  const startPage = () => ({timers: new Set(), listeners: [], observers: new Set(), requests: new AbortController(), ready: null});
  let page = startPage();

  // ---- What the page shown now has started ----
  window.setTimeout = (handler, delay, ...args) => {
    const owner = page;
    const id = realTimeout(typeof handler !== 'function' ? handler : (...values) => { owner.timers.delete(id); handler(...values); }, delay, ...args);
    owner.timers.add(id);
    return id;
  };
  const realInterval = window.setInterval;
  window.setInterval = (...args) => {
    const id = realInterval(...args);
    page.timers.add(id);
    return id;
  };
  // Listeners on the page's own elements go away with them. The window, the document and the
  // screen size queries stay, so listeners on those are taken off by hand.
  EventTarget.prototype.addEventListener = function (type, handler, options) {
    const target = this ?? window;
    if (page.ready && (type === 'DOMContentLoaded' || type === 'load') && (target === window || target === document)) {
      page.ready.push(handler);
      return;
    }
    if (!(target instanceof Node) || target === document || target === document.documentElement) page.listeners.push([target, type, handler, options]);
    realAdd.call(target, type, handler, options);
  };
  ['MutationObserver', 'IntersectionObserver', 'ResizeObserver', 'PerformanceObserver'].forEach(name => {
    const Real = window[name];
    if (!Real) return;
    window[name] = class extends Real {
      constructor(...args) { super(...args); page.observers.add(this); }
    };
  });
  // An answer that arrives after its page was left is dropped, or it would be written into the
  // next page. Changes being saved still reach the server; only reading is cut short.
  const onlyFor = (owner, promise) => promise.then(
    value => owner === page ? value : never,
    error => { if (owner === page) throw error; return never; });
  window.fetch = (resource, options = {}) => {
    const reading = !(resource instanceof Request) && (options.method || 'GET').toUpperCase() === 'GET';
    return onlyFor(page, realFetch(resource, reading && !options.signal ? {...options, signal: page.requests.signal} : options));
  };
  ['json', 'text', 'blob'].forEach(name => {
    const real = Response.prototype[name];
    Response.prototype[name] = function () { return onlyFor(page, real.call(this)); };
  });

  function stopPage() {
    const old = page;
    page = startPage();
    old.timers.forEach(id => { clearTimeout(id); clearInterval(id); });
    old.listeners.forEach(([target, type, handler, options]) => target.removeEventListener(type, handler, options));
    old.observers.forEach(observer => observer.disconnect());
    old.requests.abort();
  }

  // ---- Showing the next page ----
  const scrolls = new Map();
  let shownPath = location.pathname;
  let latest = 0;

  const versions = root => [...root.querySelectorAll('head link[rel=stylesheet], head script[src]')].map(item => item.getAttribute('href') || item.getAttribute('src')).join(' ');

  function addScript(fill) {
    const script = document.createElement('script');
    script.async = false;
    fill(script);
    return new Promise(done => {
      if (!script.hasAttribute('src')) { document.body.append(script); script.remove(); done(); return; }
      script.onload = script.onerror = done;
      document.body.append(script);
    });
  }

  function putBack(place) {
    // Lists are still loading: keep going down as the page grows, until there or the user takes over.
    const owner = page;
    let tries = 75;
    let steady = 0;
    let stopped = false;
    // Without this the browser holds on to whatever is on screen while rows are added above it.
    document.documentElement.style.overflowAnchor = 'none';
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(type => window.addEventListener(type, () => { stopped = true; }, {passive:true, once:true}));
    const step = () => {
      if (!stopped && owner === page) {
        steady = Math.abs(scrollY - place) > 2 ? 0 : steady + 1;
        scrollTo(0, place);
        tries -= 1;
        if (steady < 4 && tries) { realTimeout(step, 80); return; }
      }
      document.documentElement.style.overflowAnchor = '';
    };
    step();
  }

  async function show(next, url, how) {
    const id = latest;
    if (how !== 'back') scrolls.set(shownPath, scrollY);
    stopPage();
    if (how === 'link') history.pushState(null, '', url.pathname + url.search);
    history.scrollRestoration = 'manual';
    shownPath = url.pathname;

    const inline = [...next.body.querySelectorAll('script:not([src])')].filter(script => !script.type || /javascript/.test(script.type)).map(script => script.textContent);
    const files = [...next.body.querySelectorAll('script[src]')].map(script => script.getAttribute('src'));
    window.TheVillageLoading?.arrived();
    document.title = next.title;
    document.head.querySelectorAll('style').forEach(style => style.remove());
    const sheet = document.head.querySelector('link[rel=stylesheet]');
    next.head.querySelectorAll('style').forEach(style => sheet.before(document.adoptNode(style)));
    document.body.replaceWith(document.adoptNode(next.body));
    scrollTo(0, 0);

    const target = document.querySelector('[autofocus]') || document.querySelector('h1');
    if (target) {
      if (target.matches('h1')) { target.tabIndex = -1; target.style.outline = 'none'; }
      target.focus({preventScroll:true});
    }

    // The page's own scripts share one scope, as they do on a normal page, but not with other pages.
    page.ready = [];
    const owner = page;
    await addScript(script => { script.textContent = `(() => {\n${inline.join('\n;\n')}\n})();\n//# sourceURL=${url.pathname}page.js`; });
    await Promise.all(files.map(src => addScript(script => { script.setAttribute('src', src); })));
    if (owner !== page || id !== latest) return;
    const ready = page.ready;
    page.ready = null;
    ready.forEach(handler => (handler.handleEvent || handler).call(handler.handleEvent ? handler : document, new Event('DOMContentLoaded')));
    if (how === 'back' && scrolls.get(shownPath)) putBack(scrolls.get(shownPath));
  }

  // how: 'link', 'back' (Back or Forward) or 'form'
  async function open(url, how, request) {
    const id = ++latest;
    // The address already belongs to the other page, so this one must stop touching it now.
    if (how === 'back') { scrolls.set(shownPath, scrollY); stopPage(); }
    let next;
    let final;
    try {
      const response = await realFetch(url.href, {cache:'no-store', credentials:'same-origin', headers:{Accept:'text/html'}, ...request});
      final = new URL(response.url || url.href);
      const html = (response.headers.get('content-type') || '').includes('text/html');
      if (!response.ok || !html || final.origin !== location.origin || final.pathname === '/login/') throw new Error('Open it the normal way');
      next = new DOMParser().parseFromString(await realText.call(response), 'text/html');
      if (versions(next) !== versions(document)) throw new Error('New version of the site');
    } catch {
      if (id !== latest) return;
      if (how === 'form') {
        // Sent once already, perhaps saved: never send it again by itself.
        window.TheVillageLoading?.arrived();
        if (final) location.href = final.href;
        else alert('No connection. Check your internet, then reload this page to see if the change was saved.');
      } else if (how === 'back') location.reload();
      else location.href = url.href;
      return;
    }
    if (id === latest) await show(next, final, how === 'form' && final.pathname !== location.pathname ? 'link' : how);
  }

  const isPage = url => url.origin === location.origin && !/\.\w+$/.test(url.pathname) && !/^\/(admin|api|login|logout|static|media)\//.test(url.pathname);

  // On the window, after the page's own handlers have had their say.
  listen('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.hasAttribute('download') || (link.target && link.target !== '_self') || !isPage(link)) return;
    if (link.hash) return;
    event.preventDefault();
    open(new URL(link.href), 'link');
  });
  listen('submit', event => {
    const form = event.target;
    const url = new URL(form.getAttribute('action') || location.href, location.href);
    if (event.defaultPrevented || form.getAttribute('method')?.toLowerCase() !== 'post' || !isPage(url)) return;
    event.preventDefault();
    let body;
    try { body = new FormData(form, event.submitter); } catch { body = new FormData(form); if (event.submitter?.name) body.append(event.submitter.name, event.submitter.value); }
    open(url, 'form', {method:'POST', body});
  });
  listen('popstate', () => {
    if (location.hash && location.pathname === shownPath) return;
    if (isPage(location)) open(new URL(location.href), 'back'); else location.reload();
  });
  // A normal reload keeps the place on the page.
  listen('pagehide', () => { history.scrollRestoration = 'auto'; });
})();
