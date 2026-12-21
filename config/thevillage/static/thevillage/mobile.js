// Phone layout helpers. mobile.css only uses these at phone widths.
(() => {
  // Highlight the current page in the tab bar and the menu.
  document.querySelectorAll('.tv-tabs a, .tv-sheet a').forEach(link => {
    const href = link.getAttribute('href');
    // A page opened from Daily sales keeps the Sales tab marked.
    if (href === location.pathname || (href === '/sales/' && link.closest('.tv-tabs') && location.pathname.startsWith('/sales/'))) link.setAttribute('aria-current', 'page');
  });

  const sheet = document.querySelector('.tv-sheet');
  document.querySelector('[data-tv-more]')?.addEventListener('click', () => sheet.showModal());
  sheet?.addEventListener('click', event => {
    if (event.target === sheet || event.target.closest('[data-tv-close]')) sheet.close();
  });

  // Tables become cards on a phone. The column names go in one style rule per kind of table
  // rather than on every cell, so a list of thousands of products stays fast.
  const labelStyle = document.head.appendChild(document.createElement('style'));
  const known = new Map();
  function prepareTable(table) {
    if (table.dataset.tvReady || table.matches('[data-tv-keep]')) return;
    const heads = table.tHead?.rows;
    // Few columns fit as they are; two header rows cannot be named one by one.
    if (!heads || heads.length !== 1 || heads[0].cells.length < 4) return;
    table.dataset.tvReady = '1';
    const labels = [...heads[0].cells].map(cell => cell.innerHTML.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
    const key = labels.join('|');
    if (!known.has(key)) {
      const name = `tv-cols-${known.size + 1}`;
      known.set(key, name);
      labelStyle.append(`@media (max-width:760px){${labels.map((label, index) => index && label
        ? `.${name} > tbody > tr > td:nth-child(${index + 1})::before{content:${JSON.stringify(label)}}` : '').join('\n')}}`);
      // Product names need the full width when they are not already the card's title.
      const product = labels.indexOf('Product');
      if (product > 0) labelStyle.append(`@media (max-width:760px){.${name} > tbody > tr > td:nth-child(${product + 1}){grid-column:1/-1}}`);
    }
    table.classList.add('tv-cards', known.get(key));
  }
  const prepareAll = () => document.querySelectorAll('table').forEach(prepareTable);
  prepareAll();
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; prepareAll(); });
  }).observe(document.body, {childList:true, subtree:true});

  // A button that shows or hides the tools after it.
  document.querySelectorAll('[data-tv-tools]').forEach(button => button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', String(button.nextElementSibling.classList.toggle('tv-open')));
  }));

  // For page scripts that jump to a field inside a folded section.
  window.TheVillagePhone = {
    unfold: element => {
      const section = element.closest('[data-tv-fold]');
      section?.classList.add('tv-open');
      section?.querySelector('h2[role=button]')?.setAttribute('aria-expanded', 'true');
    },
  };

  // Sections marked data-tv-fold open and close by their heading on a phone.
  const phone = matchMedia('(max-width:760px)');
  document.querySelectorAll('[data-tv-fold]').forEach(section => {
    const heading = section.querySelector('h2');
    if (!heading) return;
    const setOpen = open => {
      section.classList.toggle('tv-open', open);
      heading.setAttribute('aria-expanded', String(open));
    };
    const syncRole = () => {
      if (phone.matches) {
        heading.setAttribute('role', 'button');
        heading.tabIndex = 0;
        setOpen(section.classList.contains('tv-open'));
      } else {
        ['role', 'tabindex', 'aria-expanded'].forEach(name => heading.removeAttribute(name));
      }
    };
    const toggle = () => { if (phone.matches) setOpen(!section.classList.contains('tv-open')); };
    phone.addEventListener('change', syncRole);
    syncRole();
    heading.addEventListener('click', toggle);
    heading.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(); }
    });
  });
})();
