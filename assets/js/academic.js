(() => {
  const root = document.documentElement;
  const toggle = document.querySelector('[data-theme-toggle]');
  const preference = matchMedia('(prefers-color-scheme: dark)');

  const activeTheme = () => root.dataset.theme || (preference.matches ? 'dark' : 'light');

  function updateThemeControl() {
    const current = activeTheme();
    toggle.dataset.activeTheme = current;
    toggle.setAttribute('aria-label', current === 'dark' ? toggle.dataset.lightLabel : toggle.dataset.darkLabel);
  }

  if (toggle) {
    toggle.hidden = false;
    updateThemeControl();
    preference.addEventListener('change', updateThemeControl);
    toggle.addEventListener('click', () => {
      const theme = activeTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = theme;
      updateThemeControl();
      try {
        localStorage.setItem('academic-theme', theme);
      } catch (error) {
        // The theme still applies on this page when storage is unavailable.
      }
    });
  }

  function syncLanguageLinks() {
    for (const link of document.querySelectorAll('[data-language]')) {
      link.hash = window.location.hash;
    }
  }
  syncLanguageLinks();
  window.addEventListener('hashchange', syncLanguageLinks);

  const menu = document.querySelector('.menu-switch');
  const header = document.querySelector('.masthead');
  if (menu && header) {
    menu.hidden = false;
    const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
    const close = () => menu.setAttribute('aria-expanded', 'false');
    menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(!isOpen())));
    document.addEventListener('click', event => {
      if (!header.contains(event.target) || event.target.closest('a')) close();
    });
    header.addEventListener('keydown', event => {
      if (event.key === 'Escape' && isOpen()) {
        close();
        menu.focus();
      }
    });
    header.addEventListener('focusout', event => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) close();
    });
  }

  const yearFilter = document.querySelector('.year-filter');
  if (yearFilter) {
    const papers = document.querySelectorAll('.publication[data-year]');
    function applyYear() {
      for (const paper of papers) {
        paper.hidden = Boolean(yearFilter.value) && paper.dataset.year !== yearFilter.value;
      }
    }
    yearFilter.hidden = false;
    yearFilter.addEventListener('change', applyYear);

    // Links from highlights and news must still reach papers excluded by the filter.
    function resetYear() {
      yearFilter.value = '';
      applyYear();
    }
    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (!link || !yearFilter.value) return;
      const target = document.getElementById(link.hash.slice(1));
      if (link.hasAttribute('data-show-all') || target?.matches('.publication[hidden]')) resetYear();
    });
    window.addEventListener('hashchange', () => {
      const target = document.getElementById(location.hash.slice(1));
      if (target?.matches('.publication[hidden]')) {
        resetYear();
        target.scrollIntoView();
      }
    });
  }

  const scholar = document.querySelector('[data-scholar-src]');
  if (!scholar) return;

  const formatNumber = new Intl.NumberFormat(root.lang);
  fetch(scholar.dataset.scholarSrc, { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if (!data) return;
      const total = document.querySelector('[data-scholar-total]');
      if (total && Number.isFinite(data.citedby)) {
        total.querySelector('[data-scholar-count]').textContent = `${total.dataset.label} · ${formatNumber.format(data.citedby)}`;
        total.hidden = false;
      }
      for (const link of document.querySelectorAll('[data-citation]')) {
        const count = data.publications?.[link.dataset.citation]?.num_citations;
        if (Number.isFinite(count)) {
          link.textContent = `Google Scholar · ${link.dataset.label} ${formatNumber.format(count)}`;
        }
      }
    })
    .catch(() => {
      // Scholar links remain available when its citation feed is offline.
    });
})();
