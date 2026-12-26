(() => {
  const button = document.querySelector('.sync-button');
  const status = document.querySelector('#sync-status');
  const platforms = { leetcode: 'LeetCode', codechef: 'CodeChef', codeforces: 'Codeforces', geeksforgeeks: 'GeeksforGeeks', hackerrank: 'HackerRank', code360: 'Code360' };
  const extraSolved = 80;
  const profiles = { ...profileSnapshot };
  const storageKey = 'portfolio-coding-stats-v3';
  const localFile = location.protocol === 'file:';
  const endpoint = localFile ? 'http://127.0.0.1:4173/api/stats' : '/api/stats';
  const number = new Intl.NumberFormat('en-US');
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  function merge(data) {
    const unavailable = [];
    for (const [key, name] of Object.entries(platforms)) {
      const next = data?.[key];
      const valid = Number.isFinite(Date.parse(next?.fetchedAt)) &&
        (!profileSnapshot[key].history || Array.isArray(next.history) && next.history.every(point =>
          typeof point.title === 'string' && Number.isFinite(Date.parse(point.date)) &&
          Number.isSafeInteger(point.rating) && point.rating > 0 && Number.isSafeInteger(point.rank) && point.rank > 0)) &&
        (!profileSnapshot[key].breakdown || next.breakdown && ['easy', 'medium', 'hard'].every(level => Number.isSafeInteger(next.breakdown[level]) && next.breakdown[level] >= 0)) &&
        Object.entries(profileSnapshot[key]).every(([field, value]) =>
          typeof value === 'number' ? Number.isFinite(next[field]) && next[field] >= 0 :
            typeof next[field] === typeof value);
      if (valid && Date.parse(next.fetchedAt) >= Date.parse(profiles[key].fetchedAt)) profiles[key] = next;
      if (!valid || next.stale) unavailable.push(name);
    }
    return unavailable;
  }

  const cards = [...document.querySelectorAll('.snapshot-item')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visibleCards = new Set();
  const renderedCards = new Set();
  const animations = new Map();
  const targets = new Map();

  function formatStat(key, value) {
    if (typeof value === 'string') return value;
    return (key.endsWith('Rank') ? '#' : '') + number.format(value);
  }

  function writeCard(card, progress = 1) {
    for (const element of card.querySelectorAll('[data-stat]')) {
      const key = element.dataset.stat;
      const value = targets.get(key);
      const display = typeof value === 'number' ? Math.round(value * progress) : value;
      element.textContent = formatStat(key, display);
    }
  }

  function stopCount(card) {
    cancelAnimationFrame(animations.get(card));
    animations.delete(card);
    writeCard(card);
  }

  function countUp(card) {
    cancelAnimationFrame(animations.get(card));
    if (motion.matches) {
      stopCount(card);
      return;
    }
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - start) / 1150);
      writeCard(card, 1 - (1 - progress) ** 3);
      if (progress < 1) animations.set(card, requestAnimationFrame(tick));
      else animations.delete(card);
    }
    writeCard(card, 0);
    animations.set(card, requestAnimationFrame(tick));
  }

  function render(replay = false) {
    const { leetcode, codechef } = profiles;
    const values = {
      total: Object.keys(platforms).reduce((sum, key) => sum + profiles[key].solved, extraSolved),
      'total.contests': leetcode.contests + codechef.contests,
      'leetcode.detail': [leetcode.badge, 'Top ' + leetcode.top + '%'].filter(Boolean).join(' · '),
      'leetcode.easy': leetcode.breakdown.easy,
      'leetcode.medium': leetcode.breakdown.medium,
      'leetcode.hard': leetcode.breakdown.hard,
      'codechef.detail': codechef.stars + '★ · Division ' + codechef.division
    };
    for (const element of document.querySelectorAll('[data-stat]')) {
      const key = element.dataset.stat;
      const [platform, field] = key.split('.');
      targets.set(key, values[key] ?? profiles[platform][field]);
    }
    for (const card of cards) {
      if (replay && visibleCards.has(card)) { renderedCards.add(card); countUp(card); }
      else if (!animations.has(card)) writeCard(card);
    }
  }

  function watchCards() {
    if (!('IntersectionObserver' in window)) {
      for (const card of cards) { visibleCards.add(card); renderedCards.add(card); }
      return;
    }
    const observer = new IntersectionObserver(entries => {
      for (const { target: card, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting) {
          visibleCards.delete(card);
          stopCount(card);
        } else if (intersectionRatio >= .25 && !visibleCards.has(card)) {
          visibleCards.add(card);
          if (!renderedCards.has(card)) {
            renderedCards.add(card);
            countUp(card);
          }
        }
      }
    }, { threshold: [0, .25] });
    cards.forEach(card => observer.observe(card));
  }

  motion.addEventListener('change', () => {
    if (motion.matches) cards.forEach(stopCount);
  });

  function report(saved, manual = false) {
    const times = Object.entries(platforms).map(([key, name]) => {
      const time = date.format(new Date(profiles[key].fetchedAt));
      return { name, time };
    });
    status.title = times.map(({ name, time }) => name + ' · ' + time).join('\n');
    if (!saved.length) {
      status.textContent = (manual ? 'Synced · ' : 'Updated · ') + times[0].time;
    } else if (saved.length === 1) {
      const old = times.find(item => saved.includes(item.name));
      status.textContent = old.name + ' unavailable · Saved ' + old.time;
    } else {
      const stamp = times[0].time;
      status.textContent = (manual ? 'Sync unavailable · ' : '') + 'Saved ' + stamp;
      if (manual && localFile) status.textContent += ' · Start node server.mjs to sync';
    }
  }

  async function refresh(manual = false) {
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    status.textContent = 'Syncing profiles…';
    try {
      const response = await fetch(endpoint + (manual ? '?refresh=1' : ''), {
        cache: 'no-store', signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error('Sync unavailable');
      const saved = merge(await response.json());
      render(manual);
      report(saved, manual);
      try { localStorage.setItem(storageKey, JSON.stringify(profiles)); } catch { /* Optional offline cache. */ }
    } catch {
      report(Object.values(platforms), manual);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }

  try { merge(JSON.parse(localStorage.getItem(storageKey))); } catch { /* Use the bundled snapshot. */ }
  render();
  watchCards();
  button.disabled = false;
  button.addEventListener('click', () => refresh(true));
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 15 * 60 * 1000);
})();
