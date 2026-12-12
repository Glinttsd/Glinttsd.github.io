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
