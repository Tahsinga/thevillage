// The loading circle: shown while another page opens, and while data a tap asked for is on its way.
// Loaded in the head, before the page scripts, so it also sees their first requests.
(() => {
  const PAGE_DELAY = 80;      // long enough that an instant page does not flash
  const DATA_DELAY = 300;
  const GIVE_UP = 30000;      // never leave it turning for ever
  const TAP_WINDOW = 1000;    // requests this soon after a tap (or the page opening) belong to it
  // Its own timers: pages.js stops those of a page that is left.
  const {setTimeout, clearTimeout} = window;
  let circle = null;
  let leaving = false;
  let waiting = 0;
  let showTimer = 0;
  let stopTimer = 0;
  let lastTap = performance.now();

  function show() {
    // A page part that already shows its own circle does not need a second one.
    if (!leaving && [...document.querySelectorAll('.loading-spinner, .branch-data-card.is-loading')].some(item => {
      const box = item.getBoundingClientRect();
      const middle = box.top + box.height / 2;
      return box.height && middle > 0 && middle < innerHeight;
    })) return;
    if (!circle) {
      circle = document.createElement('div');
      circle.className = 'tv-loading';
      circle.setAttribute('role', 'status');
      circle.innerHTML = '<span aria-hidden="true"></span><b>Loading</b>';
      // A popover also shows above an open menu or dialog.
      if (circle.showPopover) circle.setAttribute('popover', 'manual');
    }
    if (!circle.isConnected) (document.body || document.documentElement).append(circle);
    if (circle.showPopover) {
      if (circle.matches(':popover-open')) circle.hidePopover();
      circle.showPopover();
    }
    circle.classList.add('on');
  }

  function hide() {
    clearTimeout(showTimer);
    clearTimeout(stopTimer);
    showTimer = 0;
    if (!circle) return;
    circle.classList.remove('on');
    if (circle.showPopover && circle.matches(':popover-open')) circle.hidePopover();
  }

  function begin(delay) {
    clearTimeout(showTimer);
    clearTimeout(stopTimer);
    if (!circle?.classList.contains('on')) showTimer = setTimeout(show, delay);
    stopTimer = setTimeout(() => { leaving = false; hide(); }, GIVE_UP);
  }

  function leave() {
    leaving = true;
    begin(PAGE_DELAY);
  }

  // pages.js: the next page is here, and its first requests belong to the tap that opened it.
  window.TheVillageLoading = {arrived: () => { leaving = false; hide(); lastTap = performance.now(); }};

  // Noted on the way down, before the page's own handlers send their requests.
  ['click', 'change', 'submit'].forEach(type => addEventListener(type, event => { if (event.isTrusted) lastTap = performance.now(); }, true));

  addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.hasAttribute('download') || (link.target && link.target !== '_self') || link.origin !== location.origin) return;
    if (/\.\w+$/.test(link.pathname)) return;  // a file to save: this page stays
    if (link.hash && link.pathname === location.pathname && link.search === location.search) return;
    leave();
  });
  addEventListener('submit', event => {
    if (!event.defaultPrevented && event.target.method !== 'dialog' && (!event.target.target || event.target.target === '_self')) leave();
  });
  // Coming back with the phone's Back button can restore the page as it was left.
  addEventListener('pageshow', event => { if (event.persisted) { leaving = false; waiting = 0; hide(); } });

  const realFetch = window.fetch;
  window.fetch = function (...args) {
    const request = realFetch.apply(this, args);
    // Pages refresh themselves in the background; only what the user is waiting for counts.
    if (performance.now() - lastTap > TAP_WINDOW) return request;
    waiting += 1;
    if (!leaving) begin(DATA_DELAY);
    const done = () => {
      waiting = Math.max(0, waiting - 1);
      if (!waiting && !leaving) hide();
    };
    request.then(done, done);
    return request;
  };
})();
