(() => {
  const { grid, menus, pageButtons, searchForm } = document.currentScript.dataset;
  const results = document.querySelector(grid);
  const pagination = [pageButtons, '.corviane-pagination button'].filter(Boolean).join(', ');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function showResults() {
    requestAnimationFrame(() => {
      if (!results.getClientRects().length) return;
      const top = window.scrollY + results.getBoundingClientRect().top - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button && !button.disabled && !button.hasAttribute('aria-expanded') &&
      (button.matches(pagination) || button.closest(menus))) showResults();

    const openedMenu = event.target.closest('summary')?.parentElement;
    for (const menu of document.querySelectorAll(menus)) {
      const outside = !menu.contains(event.target);
      const opensAnother = openedMenu?.matches('details:not([open])') && menu.contains(openedMenu);
      if (!outside && !opensAnother) continue;
      for (const open of menu.querySelectorAll('details[open]')) {
        if (outside || (!open.contains(openedMenu) && !openedMenu.contains(open))) open.open = false;
      }
    }
  }, true);

  if (searchForm) document.querySelector(searchForm).addEventListener('submit', showResults);
})();
