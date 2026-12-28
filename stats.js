(() => {
  const button = document.querySelector(".sync-button");
  const status = document.querySelector("#sync-status");
  const platforms = {
    leetcode: "LeetCode",
    codechef: "CodeChef",
    codeforces: "Codeforces",
    geeksforgeeks: "GeeksforGeeks",
    hackerrank: "HackerRank",
    code360: "Code360",
    cses: "CSES",
  };
  const extraSolved = 80;
  const profiles = { ...profileSnapshot };
  const storageKey = "portfolio-coding-stats-v3";
  const localFile = location.protocol === "file:";
  const endpoint = localFile ? "http://127.0.0.1:4173/api/stats" : "/api/stats";
  const number = new Intl.NumberFormat("en-US");
  const date = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  function merge(data) {
    const unavailable = [];
    for (const [key, name] of Object.entries(platforms)) {
      const next = data?.[key];
      const valid =
        Number.isFinite(Date.parse(next?.fetchedAt)) &&
        (!profileSnapshot[key].history ||
          (Array.isArray(next.history) &&
            next.history.every(
              (point) =>
                typeof point?.title === "string" &&
                Number.isFinite(Date.parse(point.date)) &&
                Number.isSafeInteger(point.rating) &&
                point.rating > 0 &&
                Number.isSafeInteger(point.rank) &&
                point.rank > 0,
            ))) &&
        (!profileSnapshot[key].breakdown ||
          (next.breakdown &&
            ["easy", "medium", "hard"].every(
              (level) =>
                Number.isSafeInteger(next.breakdown[level]) &&
                next.breakdown[level] >= 0,
            ))) &&
        Object.entries(profileSnapshot[key]).every(([field, value]) =>
          typeof value === "number"
            ? Number.isFinite(next[field]) && next[field] >= 0
            : typeof next[field] === typeof value,
        );
      if (
        !valid ||
        Date.parse(next.fetchedAt) < Date.parse(profiles[key].fetchedAt)
      ) {
        unavailable.push(name);
        continue;
      }
      profiles[key] = next;
      if (next.stale) unavailable.push(name);
    }
    return unavailable;
  }

  const cards = [...document.querySelectorAll(".snapshot-item")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const visibleCards = new Set();
  const renderedCards = new Set();
  const animations = new Map();
  const targets = new Map();
  const fields = new Map(
    cards.map((card) => [card, [...card.querySelectorAll("[data-stat]")]]),
  );

  const statKeys = new Set(
    [...fields.values()].flat().map((element) => element.dataset.stat),
  );

  function formatStat(key, value) {
    if (typeof value === "string") return value;
    return (key.endsWith("Rank") ? "#" : "") + number.format(value);
  }

  function writeCard(card, progress = 1) {
    for (const element of fields.get(card)) {
      const key = element.dataset.stat;
      const value = targets.get(key);
      const display =
        typeof value === "number" ? Math.round(value * progress) : value;
      const text = formatStat(key, display);
      if (element.textContent !== text) element.textContent = text;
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

  const contestDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  function setupHistory(card) {
    const key = card.dataset.statCard;
    const chart = card.querySelector(".rating-chart");
    chart.append(
      document.querySelector("#rating-template").content.cloneNode(true),
    );
    const plot = chart.querySelector(".rating-plot");
    const slider = chart.querySelector("input");
    const readout = chart.querySelector("output");
    const dates = chart.querySelectorAll(".rating-dates span");
    slider.setAttribute("aria-label", platforms[key] + " rating by contest");
    let points = [];

    function select(index) {
      const point = points[index];
      if (!point) return;
      slider.value = index;
      const label = point.date + " · " + number.format(point.rating);
      readout.textContent =
        index === points.length - 1 && points.length > 1
          ? number.format(point.rating)
          : label;
      slider.setAttribute("aria-valuetext", point.title + ", " + label);
      plot.style.setProperty("--point-x", point.x + "%");
      plot.style.setProperty("--point-y", point.y + "%");
    }

    slider.addEventListener("focus", () => {
      for (const animation of plot.getAnimations()) animation.finish();
    });
    slider.addEventListener("input", () => select(slider.valueAsNumber));
    plot.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const rect = plot.getBoundingClientRect();
      const position = Math.max(
        0,
        Math.min(1, (event.clientX - rect.left) / rect.width),
      );
      const index = Math.round(position * (points.length - 1));
      if (index !== slider.valueAsNumber) select(index);
    });
    plot.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && !slider.matches(":focus-visible"))
        select(points.length - 1);
    });

    return () => {
      const history = profiles[key].history;
      chart.hidden = !history.length;
      if (!history.length) return;
      const ratings = history.map((contest) => contest.rating);
      const low = Math.min(...ratings);
      const high = Math.max(...ratings);
      // Space points by rated contest, leaving room for the marker at both extremes.
      points = history.map((contest, index) => ({
        ...contest,
        date: contestDate.format(new Date(contest.date)),
        x: history.length === 1 ? 50 : (index * 100) / (history.length - 1),
        y:
          high === low ? 50 : 84 - (68 * (contest.rating - low)) / (high - low),
      }));
      const line = points.map((point) => point.x + "," + point.y).join(" ");
      plot.querySelector("polyline").setAttribute("points", line);
      plot
        .querySelector("path")
        .setAttribute("d", points.length > 1 ? "M" + line + " V100 H0 Z" : "");
      // Round caps on zero-length segments stay circular as the chart stretches.
      const dots = points
        .map((point) => "M" + point.x + "," + point.y + "h0")
        .join(" ");
      plot.querySelector(".contest-dots").setAttribute("d", dots);
      dates[0].textContent = points.length > 1 ? points[0].date : "";
      dates[1].textContent = points.length > 1 ? points.at(-1).date : "";
      slider.max = points.length - 1;
      slider.disabled = points.length === 1;
      select(points.length - 1);
    };
  }

  const updateCharts = cards
    .filter((card) => card.querySelector(".rating-chart"))
    .map(setupHistory);

  function render(replay = false) {
    for (const update of updateCharts) update();
    const { leetcode, codechef } = profiles;
    const values = {
      total: Object.keys(platforms).reduce(
        (sum, key) => sum + (profiles[key].solved ?? 0),
        extraSolved,
      ),
      "total.platforms": Object.keys(platforms).length,
      "total.contests": leetcode.contests + codechef.contests + codechef.dsaContests,
      "leetcode.detail": [leetcode.badge, "Top " + leetcode.top + "%"]
        .filter(Boolean)
        .join(" · "),
      "leetcode.easy": leetcode.breakdown.easy,
      "leetcode.medium": leetcode.breakdown.medium,
      "leetcode.hard": leetcode.breakdown.hard,
      "codechef.detail": codechef.stars + "★ · Division " + codechef.division,
    };
    for (const key of ["leetcode", "codechef"]) {
      const { history } = profiles[key];
      values[key + ".peak"] = history.length
        ? Math.max(...history.map((contest) => contest.rating))
        : "—";
    }
    for (const key of statKeys) {
      const [platform, field] = key.split(".");
      targets.set(key, values[key] ?? profiles[platform][field]);
    }
    for (const card of cards) {
      if (replay && visibleCards.has(card)) {
        renderedCards.add(card);
        countUp(card);
      } else if (!animations.has(card)) writeCard(card);
    }
  }

  function watchCards() {
    if (!("IntersectionObserver" in window)) {
      for (const card of cards) {
        visibleCards.add(card);
        renderedCards.add(card);
      }
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const {
          target: card,
          isIntersecting,
          intersectionRatio,
        } of entries) {
          if (!isIntersecting) {
            visibleCards.delete(card);
            stopCount(card);
          } else if (intersectionRatio >= 0.25 && !visibleCards.has(card)) {
            visibleCards.add(card);
            if (!renderedCards.has(card)) {
              renderedCards.add(card);
              countUp(card);
            }
          }
        }
      },
      { threshold: [0, 0.25] },
    );
    cards.forEach((card) => observer.observe(card));
  }

  motion.addEventListener("change", () => {
    if (motion.matches) cards.forEach(stopCount);
  });

  function report(saved, manual = false) {
    const times = Object.entries(platforms).map(([key, name]) => {
      const time = date.format(new Date(profiles[key].fetchedAt));
      return { name, time };
    });
    status.title = times
      .map(({ name, time }) => name + " · " + time)
      .join("\n");
    if (!saved.length) {
      status.textContent =
        (manual ? "Synced · " : "Updated · ") + times[0].time;
    } else if (saved.length === 1) {
      const old = times.find((item) => saved.includes(item.name));
      status.textContent = old.name + " unavailable · Saved " + old.time;
    } else if (saved.length < times.length) {
      status.textContent = saved.length + " profiles using saved data";
    } else {
      const oldest = Math.min(
        ...Object.values(profiles).map((profile) => Date.parse(profile.fetchedAt)),
      );
      status.textContent =
        (manual ? "Sync unavailable · " : "") + "Saved · Oldest " + date.format(oldest);
      if (manual && localFile)
        status.textContent += " · Start node server.mjs to sync";
    }
  }

  async function refresh(manual = false) {
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    status.textContent = "Syncing profiles…";
    try {
      const response = await fetch(endpoint + (manual ? "?refresh=1" : ""), {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error("Sync unavailable");
      const saved = merge(await response.json());
      render(manual);
      report(saved, manual);
      try {
        localStorage.setItem(storageKey, JSON.stringify(profiles));
      } catch {
        /* Optional offline cache. */
      }
    } catch {
      report(Object.values(platforms), manual);
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  try {
    merge(JSON.parse(localStorage.getItem(storageKey)));
  } catch {
    /* Use the bundled snapshot. */
  }
  render();
  watchCards();
  button.disabled = false;
  button.addEventListener("click", () => refresh(true));
  refresh();
  setInterval(
    () => {
      if (!document.hidden) refresh();
    },
    15 * 60 * 1000,
  );
})();
