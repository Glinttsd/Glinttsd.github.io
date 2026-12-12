(() => {
  const map = document.querySelector('[data-visitor-map]');
  if (!map || !map.dataset.source) return;

  const locale = document.documentElement.lang;
  const names = new Intl.DisplayNames([locale], { type: 'region' });
  const numbers = new Intl.NumberFormat(locale);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const status = map.querySelector('[data-map-status]');

  function render(snapshot) {
    if (!snapshot?.countries || typeof snapshot.countries !== 'object' || Array.isArray(snapshot.countries)) {
      throw new Error('Invalid visitor statistics');
    }
    const entries = Object.entries(snapshot.countries)
      .filter(([code, count]) => /^[A-Z]{2}$/.test(code) && Number.isSafeInteger(count) && count > 0)
      .sort(([codeA, countA], [codeB, countB]) => countB - countA || codeA.localeCompare(codeB));

    const coverage = map.querySelector('[data-map-dates]');
    const dateLines = [
      [map.dataset.coverage, snapshot.since],
      [map.dataset.updated, snapshot.updated]
    ].filter(([, date]) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)));
    if (dateLines.length) {
      coverage.textContent = dateLines.map(([label, date]) => `${label} ${dates.format(new Date(date))}`).join(' · ');
      coverage.hidden = false;
    }
    if (!entries.length) return;

    const [first] = entries;
    const levels = new Map(entries.map(([code, count]) => [code, Math.max(1, Math.ceil(count / first[1] * 5))]));
    for (const shape of map.querySelectorAll('[data-region]')) {
      const code = shape.dataset.region;
      const amount = levels.get(code);
      if (!amount) continue;
      shape.dataset.amount = amount;
      shape.removeAttribute('hidden');
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      label.textContent = `${names.of(code)} · ${numbers.format(snapshot.countries[code])}`;
      shape.append(label);
    }

    const table = map.querySelector('[data-map-table]');
    const body = table.tBodies[0];
    for (const [code, count] of entries) {
      const row = body.insertRow();
      row.insertCell().textContent = names.of(code);
      row.insertCell().textContent = numbers.format(count);
    }
    table.hidden = false;
    map.querySelector('[data-map-legend]').hidden = false;
    status.hidden = true;
  }

  fetch(map.dataset.source, { credentials: 'omit' })
    .then(response => {
      if (response.status === 404) return { countries: {} };
      if (!response.ok) throw new Error('Visitor statistics unavailable');
      return response.json();
    })
    .then(render)
    .catch(() => {
      status.textContent = map.dataset.unavailable;
    });
})();
