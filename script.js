const root = document.documentElement;
const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
const picker = document.querySelector(".palette-picker");
const paletteToggle = picker.querySelector(".palette-toggle");
const palettePanel = picker.querySelector("#palette-panel");
const modeToggle = document.querySelector(".mode-toggle");
const resetPalette = picker.querySelector(".palette-reset");
const themeColor = document.querySelector('meta[name="theme-color"]');

const landscape = document.querySelector(".hero-hills");
const previewVillage = setupVillage(landscape);
const turbine = landscape.querySelector(".wind-turbine");
const houseSwitches = document.querySelectorAll(".house-switch");
for (const house of houseSwitches) {
  const toggle = () => {
    if (house.getAttribute("aria-disabled") === "true") return;
    house.setAttribute("aria-pressed", String(house.getAttribute("aria-pressed") !== "true"));
  };
  house.addEventListener("click", toggle);
  house.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) toggle();
  });
}

turbine.addEventListener("click", () => {
  const outage = landscape.classList.toggle("power-out");
  turbine.setAttribute("aria-pressed", String(!outage));
  turbine.title = outage ? "Restore village power" : "Switch off village power";
  for (const house of houseSwitches) {
    house.setAttribute("aria-disabled", String(outage));
  }
});

new IntersectionObserver(([entry]) => {
  landscape.classList.toggle("offscreen", !entry.isIntersecting);
}, { rootMargin: "80px" }).observe(landscape);

const boat = document.querySelector(".river-boat");
const boatMotion = matchMedia("(prefers-reduced-motion: reduce)");
let voyage;
function updateBoatLabel() {
  const action = voyage || boatMotion.matches ? "Sink the sailboat" : "Launch the sailboat";
  boat.setAttribute("aria-label", action);
  boat.title = action;
}
boatMotion.addEventListener("change", () => {
  voyage?.cancel();
  updateBoatLabel();
});
updateBoatLabel();
boat.addEventListener("click", () => {
  if (boat.classList.contains("sinking")) return;
  if (!voyage && !boatMotion.matches) {
    voyage = boat.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-230%)" }],
      { duration: 6500, easing: "ease-in-out", iterations: 2, direction: "alternate" },
    );
    updateBoatLabel();
    const dock = () => {
      voyage = null;
      updateBoatLabel();
    };
    voyage.finished.then(dock, dock);
    return;
  }
  voyage?.pause();
  boat.classList.add("sinking");
  const dive = boat.querySelector(".sailboat").getAnimations()[0];
  const restore = () => {
    boat.classList.remove("sinking");
    voyage?.play();
  };
  if (dive) dive.finished.then(restore, restore);
  else setTimeout(restore, 1200);
});

let villageMode;
function syncThemeColor() {
  themeColor.content = getComputedStyle(root)
    .getPropertyValue("--paper")
    .trim();
}

// The initial computed colour can still be the previous palette during a transition.
root.addEventListener("transitionend", (event) => {
  if (event.target === root && event.propertyName === "--paper")
    syncThemeColor();
});

function syncAppearance() {
  const dark = root.dataset.mode === "dark";
  if (villageMode !== dark) {
    villageMode = dark;
    for (const house of houseSwitches) house.setAttribute("aria-pressed", String(dark));
  }
  modeToggle.setAttribute("aria-pressed", String(dark));
  modeToggle.title = dark ? "Switch to light mode" : "Switch to dark mode";
  for (const button of themeButtons) {
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.themeChoice === root.dataset.theme),
    );
  }
  paletteToggle.title = "Colour palettes · " + root.dataset.theme;
  syncThemeColor();
  resetPalette.disabled = root.dataset.theme === "violet";
}

function saveAppearance(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Changes still apply to the current page if storage is disabled.
  }
}

syncAppearance();
// Sticky header controls can scroll to their original position when focused.
for (const control of [
  paletteToggle,
  modeToggle,
  resetPalette,
  ...themeButtons,
]) {
  control.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    control.focus({ preventScroll: true });
  });
}
resetPalette.addEventListener("click", () => {
  root.dataset.theme = "violet";
  saveAppearance("portfolio-palette", root.dataset.theme);
  syncAppearance();
  closePalette(true);
});
systemMode.addEventListener("change", (event) => {
  if (modeOverride) return;
  root.dataset.mode = event.matches ? "dark" : "light";
  syncAppearance();
});
modeToggle.addEventListener("click", () => {
  root.dataset.mode = root.dataset.mode === "dark" ? "light" : "dark";
  syncAppearance();
  modeOverride = root.dataset.mode;
  saveAppearance("portfolio-mode", modeOverride);
});
for (const button of themeButtons) {
  button.addEventListener("click", () => {
    root.dataset.theme = button.dataset.themeChoice;
    syncAppearance();
    saveAppearance("portfolio-palette", root.dataset.theme);
    if (!palettePanel.hidden) closePalette(true);
  });
}

const menuToggle = document.querySelector(".menu-toggle");
const mobileNav = document.querySelector("#mobile-nav");

function setMenu(open) {
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute(
    "aria-label",
    open ? "Close navigation" : "Open navigation",
  );
  mobileNav.hidden = !open;
}

menuToggle.addEventListener("click", () => setMenu(mobileNav.hidden));
for (const link of mobileNav.querySelectorAll("a")) {
  link.addEventListener("click", () => {
    setMenu(false);
    document.querySelector(link.hash)?.focus({ preventScroll: true });
  });
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !mobileNav.hidden) {
    setMenu(false);
    menuToggle.focus();
  }
});
for (const event of ["pointerdown", "focusin"]) {
  document.addEventListener(event, ({ target }) => {
    if (!mobileNav.hidden && !mobileNav.contains(target) && !menuToggle.contains(target))
      setMenu(false);
  });
}
const desktop = window.matchMedia("(min-width: 801px)");
function closePalette(restoreFocus = false) {
  palettePanel.hidden = true;
  paletteToggle.setAttribute("aria-expanded", "false");
  if (restoreFocus) paletteToggle.focus({ preventScroll: true });
}
paletteToggle.addEventListener("click", () => {
  if (!palettePanel.hidden) return closePalette();
  setMenu(false);
  closeSearch();
  palettePanel.hidden = false;
  paletteToggle.setAttribute("aria-expanded", "true");
  picker.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
});
for (const event of ["pointerdown", "focusin"]) {
  document.addEventListener(event, (e) => {
    if (!palettePanel.hidden && !picker.contains(e.target)) closePalette();
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !palettePanel.hidden) closePalette(true);
});
desktop.addEventListener("change", () => {
  setMenu(false);
  closePalette();
});

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const scrollLayers = [...document.querySelectorAll("[data-parallax]")];
let frame = 0;

function moveLayers() {
  frame = 0;
  // Read layout once before writing any of the offsets.
  const layers = scrollLayers.map((layer) => ({
    layer,
    bounds: layer.parentElement.getBoundingClientRect(),
  }));
  for (const { layer, bounds } of layers) {
    if (bounds.bottom < 0 || bounds.top > window.innerHeight) continue;
    const distance = window.innerHeight / 2 - (bounds.top + bounds.height / 2);
    const shift = Math.max(
      -110,
      Math.min(110, distance * Number(layer.dataset.parallax)),
    );
    layer.style.setProperty("--scroll-shift", shift + "px");
  }
}

function scheduleLayers() {
  if (!frame) frame = requestAnimationFrame(moveLayers);
}

function configureMotion() {
  if (reducedMotion.matches) {
    window.removeEventListener("scroll", scheduleLayers);
    window.removeEventListener("resize", scheduleLayers);
    cancelAnimationFrame(frame);
    frame = 0;
    return;
  }
  window.addEventListener("scroll", scheduleLayers, { passive: true });
  window.addEventListener("resize", scheduleLayers);
  scheduleLayers();
}

configureMotion();
reducedMotion.addEventListener("change", configureMotion);

// CSS owns the slow rotation. Adding a turn never resets its angle, even on repeat taps.
const shapes = document.querySelectorAll(".paper-shape");
for (const button of shapes) {
  const paper = button.firstElementChild;
  function spin() {
    if (reducedMotion.matches) return;
    paper.animate(
      [{ transform: "rotate(0turn)" }, { transform: "rotate(1turn)" }],
      {
        duration: 620,
        easing: "cubic-bezier(.22,.68,.22,1)",
        composite: "add",
      },
    );
  }
  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") spin();
  });
  button.addEventListener("click", spin);
}
reducedMotion.addEventListener("change", () => {
  if (!reducedMotion.matches) return;
  for (const button of shapes) {
    for (const effect of button.firstElementChild.getAnimations())
      effect.cancel();
  }
});

const sectionLinks = [...document.querySelectorAll(".site-header nav a")];
const sections = [
  ...new Set(sectionLinks.map((link) => document.querySelector(link.hash))),
];
let currentSection;
function highlightSection() {
  const marker = Math.max(100, innerHeight * 0.33);
  const active = sections.find((section) => {
    const rect = section.getBoundingClientRect();
    return rect.top <= marker && rect.bottom > marker;
  });
  if (currentSection === active) return;
  currentSection = active;
  for (const link of sectionLinks) {
    if (active && link.hash === "#" + active.id)
      link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
highlightSection();
window.addEventListener("scroll", highlightSection, { passive: true });
window.addEventListener("resize", highlightSection);

const revealElements = [...document.querySelectorAll(".reveal")];
let revealObserver;

function configureReveals() {
  revealObserver?.disconnect();
  for (const element of revealElements) {
    element.classList.remove("is-pending");
  }
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;

  revealObserver = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("is-pending");
        entry.target.dataset.revealed = "true";
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -6% 0px" },
  );

  for (const element of revealElements) {
    if (element.dataset.revealed) continue;
    const siblings = [...element.parentElement.children].filter((child) =>
      child.matches(".reveal"),
    );
    const delay = Math.min(siblings.indexOf(element), 3) * 85;
    element.style.setProperty("--reveal-delay", delay + "ms");
    element.classList.add("is-pending");
    revealObserver.observe(element);
  }
}

document.addEventListener("focusin", (event) => {
  const element = event.target.closest(".reveal");
  if (!element) return;
  element.classList.remove("is-pending");
  element.dataset.revealed = "true";
  revealObserver?.unobserve(element);
});

configureReveals();
reducedMotion.addEventListener("change", configureReveals);

// Start after the critical page assets, or earlier for direct section visits.
const gallery = document.querySelector(".photo-gallery");
const resumeStack = document.querySelector(".resume-stack");
function prepareArtwork() {
  window.removeEventListener("load", prepareArtwork);
  artworkObserver.disconnect();
  const photos = new Image();
  photos.fetchPriority = location.hash === "#gallery" ? "high" : "low";
  photos.src = "assets/study-photos.webp";
  const preview = resumeStack.querySelector("img");
  preview.fetchPriority = location.hash === "#resume" ? "high" : "low";
  preview.loading = "eager";
  for (const [element, image] of [[gallery, photos], [resumeStack, preview]]) {
    image.decode().then(() => element.classList.add("art-ready")).catch(() => {
      // Keep the layout stable and the direct PDF link available on failure.
      if (image.naturalWidth) element.classList.add("art-ready");
    });
  }
}
const artworkObserver = new IntersectionObserver((entries) => {
  if (entries.some(entry => entry.isIntersecting)) prepareArtwork();
}, { rootMargin: "1600px" });
artworkObserver.observe(gallery);
artworkObserver.observe(resumeStack);
window.addEventListener("load", prepareArtwork, { once: true });
setupPhotoWheel(gallery, reducedMotion);

// A shallow tilt and surface shine follow the pointer.
for (const card of document.querySelectorAll(
  ".project, .snapshot-item, .card-target, .resume-stack",
)) {
  let shineTimer;
  const highlights = card.matches(".snapshot-item")
    ? card.querySelectorAll(
        ".flip-front h3, .flip-front .snapshot-value, .flip-front .stat-distinction, .flip-front .milestone-art",
      )
    : [];
  const clearPointer = () => {
    card.style.removeProperty("--pitch");
    card.style.removeProperty("--yaw");
    card.removeAttribute("data-pointer-shine");
    for (const element of highlights)
      element.style.removeProperty("--highlight");
    clearTimeout(shineTimer);
    // Retain the last position while the surface fades out.
    shineTimer = setTimeout(() => {
      card.style.removeProperty("--spot-x");
      card.style.removeProperty("--spot-y");
    }, 300);
  };
  card.addEventListener("pointerleave", clearPointer);
  card.addEventListener("pointercancel", clearPointer);
  function followCardPointer(event) {
    if (reducedMotion.matches || event.pointerType !== "mouse") return;
    const bounds = card.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    clearTimeout(shineTimer);
    card.style.setProperty("--spot-x", (x + 0.5) * 100 + "%");
    card.style.setProperty("--spot-y", (y + 0.5) * 100 + "%");
    const tiltRange = card.matches(".resume-stack") ? 6 : 6.48;
    card.style.setProperty("--pitch", -y * tiltRange + "deg");
    card.style.setProperty("--yaw", x * tiltRange + "deg");
    if (!card.classList.contains("project"))
      card.setAttribute("data-pointer-shine", "");
    for (const element of highlights) {
      const rect = element.getBoundingClientRect();
      const distance = Math.hypot(
        event.clientX - (rect.left + rect.width / 2),
        event.clientY - (rect.top + rect.height / 2),
      );
      element.style.setProperty(
        "--highlight",
        Math.max(0, 1 - distance / 180).toFixed(2),
      );
    }
  }
  card.addEventListener("pointerenter", followCardPointer);
  card.addEventListener("pointermove", followCardPointer);
  reducedMotion.addEventListener("change", clearPointer);
}

const projects = document.querySelector(".project-grid");
const projectCards = [...projects.querySelectorAll("[data-project-card]")];
const projectRow = matchMedia("(min-width: 991px)");
let activeProject = 0;
const projectSwipe = matchMedia("(max-width: 800px)");
const projectPages = document.querySelector(".project-pages");
// The fill animation is the clock, so a pause preserves the exact time left.
const projectTimer = document
  .querySelector(".project-progress span")
  .animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
    duration: 8000,
    fill: "both",
  });
projectTimer.pause();
projectTimer.onfinish = () =>
  expandProject((activeProject + 1) % projectCards.length);
let projectsVisible = false;
let hoveredProject = null;

function scheduleProject() {
  const waiting =
    !projectRow.matches ||
    !projectsVisible ||
    document.hidden ||
    reducedMotion.matches ||
    hoveredProject ||
    projects.contains(document.activeElement) ||
    projects.querySelector(".is-flipped");
  if (waiting) projectTimer.pause();
  else projectTimer.play();
}

function expandProject(index) {
  if (index !== activeProject) projectTimer.currentTime = 0;
  activeProject = index;
  projects.dataset.active = index;
  projectCards.forEach((card, i) => {
    if (
      projectRow.matches &&
      i !== index &&
      card.classList.contains("is-flipped")
    ) {
      setCardFace(card, false);
    }
    card.classList.toggle("expanded", i === index);
  });
  scheduleProject();
}

function markProjectPage(index) {
  for (const [i, page] of Array.from(projectPages.children).entries()) {
    page.setAttribute("aria-current", String(i === index));
  }
}

projectCards.forEach((card, index) => {
  const page = document.createElement("button");
  page.type = "button";
  page.setAttribute(
    "aria-label",
    "Show " + card.querySelector(".flip-front h3").textContent,
  );
  page.addEventListener("click", () => {
    projects.scrollTo({
      left: card.offsetLeft - projectCards[0].offsetLeft,
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  });
  projectPages.append(page);
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse" || !projectRow.matches) return;
    hoveredProject = card;
    if (projects.querySelector(":focus-visible")) scheduleProject();
    else expandProject(index);
  });
  card.addEventListener("pointerleave", () => {
    if (hoveredProject === card) hoveredProject = null;
    scheduleProject();
  });
  card.addEventListener("focusin", () => expandProject(index));
});
function syncProjectPage() {
  if (!projectSwipe.matches) return;
  const stride = projectCards[1].offsetLeft - projectCards[0].offsetLeft;
  const index = Math.round(projects.scrollLeft / stride);
  if (index !== activeProject && projectCards[index]) expandProject(index);
  markProjectPage(activeProject);
}
projects.addEventListener("scroll", syncProjectPage, { passive: true });
projectSwipe.addEventListener("change", syncProjectPage);
syncProjectPage();
projects.addEventListener("focusout", () => queueMicrotask(scheduleProject));
new IntersectionObserver(
  ([entry]) => {
    projectsVisible = entry.intersectionRatio >= 0.25;
    scheduleProject();
  },
  { threshold: 0.25 },
).observe(projects);
projectRow.addEventListener("change", () => {
  hoveredProject = null;
  const flipped = projectCards.findIndex((card) =>
    card.classList.contains("is-flipped"),
  );
  expandProject(flipped < 0 ? activeProject : flipped);
});
document.addEventListener("visibilitychange", scheduleProject);
reducedMotion.addEventListener("change", scheduleProject);
expandProject(0);

// Both coding and project cards use the same keyboard-accessible flip behavior.
function setCardFace(card, flipped, focus = false) {
  const front = card.querySelector(".flip-front");
  const back = card.querySelector(".flip-back");
  const next = flipped ? back : front;
  const previous = flipped ? front : back;
  card.classList.toggle("is-flipped", flipped);
  next.inert = false;
  next.removeAttribute("aria-hidden");
  if (focus) next.querySelector(".flip-toggle").focus({ preventScroll: true });
  previous.inert = true;
  previous.setAttribute("aria-hidden", "true");
}

for (const card of document.querySelectorAll(
  "[data-stat-card], [data-project-card]",
)) {
  card.addEventListener("click", (event) => {
    if (event.target.closest("a")) return;
    if (card.hasAttribute("data-project-card")) {
      const wasCompact =
        projectRow.matches && !card.classList.contains("expanded");
      expandProject(projectCards.indexOf(card));
      if (wasCompact && !event.target.closest(".flip-toggle")) return;
    }
    const focus =
      card.contains(document.activeElement) ||
      event.target.closest(".flip-toggle");
    setCardFace(card, !card.classList.contains("is-flipped"), focus);
    if (card.hasAttribute("data-project-card")) scheduleProject();
  });
}

// Search reuses the page's real links and buttons, including current toggle states.
const searchDialog = document.querySelector("#search-dialog");
const searchInput = document.querySelector("#search-input");
const suggestions = document.querySelector("#suggestions");
const caption = searchDialog.querySelector(".search-caption");
const searchBar = document.querySelector(".open-search");
const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
let searchItems = [];
let featuredItems = [];
let results = [];
let activeIndex = 0;

function visit(element) {
  if (element.id && location.hash !== "#" + element.id)
    location.hash = element.id;
  else element.scrollIntoView({ block: element.id ? "start" : "center" });
  element.focus({ preventScroll: true });
}

function collectSearchItems() {
  const items = [];
  function add(title, type, keywords, run) {
    items.push({ title, type, keywords: normalize(keywords), run });
  }
  function section(title, id, keywords = "") {
    const element = document.getElementById(id);
    add(title, "Section", keywords, () => visit(element));
  }
  function link(title, selector, keywords = "", type = "Open") {
    const element = document.querySelector(selector);
    add(title, type, keywords, () => element.click());
  }
  function interactive(title, button, keywords) {
    add(title, "Try it", keywords, () => {
      button.scrollIntoView({ block: "center", behavior: "instant" });
      button.focus({ preventScroll: true });
      button.click();
    });
  }
  section("Coding stats", "stats", "problems solved rating rank contests competitive programming");
  section("Selected projects", "work", "work portfolio");
  const wardrobeClosed = document.querySelector(".wardrobe").hidden;
  interactive(
    wardrobeClosed ? "Dress the bunny" : "Close bunny wardrobe",
    document.querySelector(wardrobeClosed ? ".wardrobe-open" : ".wardrobe-exit"),
    "badge scarf wardrobe outfit",
  );
  interactive(turbine.title, turbine, "windmill turbine lights town");
  interactive(boat.title, boat, "river boat ship");
  section("Experience & activities", "experience", "community roles jobs volunteering mentoring campus");
  section("Résumé", "resume", "cv resume pdf");
  section(
    "Contact",
    "contact",
    "connect social links internship collaboration",
  );
  interactive("Spin the photo wheel", document.querySelector(".photo-next"), "gallery carousel photos");
  add("Explore village weather", "Try it", "weather seasons", () => openConsole("weather "));
  featuredItems = items.slice();
  for (const [kind, values] of Object.entries({
    season: ["spring", "summer", "autumn", "winter", "auto"],
    weather: ["clear", "clouds", "rain", "storm", "snow", "auto"],
  })) {
    for (const value of values) {
      add(kind + " " + value, "Village", "village " + kind + "s " + value, () => {
        previewVillage(kind, value === "auto" ? null : value);
        landscape.scrollIntoView({block: "center"});
      });
    }
  }
  add("time", "Village", "clock local time", () => {
    const tower = landscape.querySelector('[data-home="tower"]');
    tower.scrollIntoView({block: "center"});
    tower.focus({preventScroll: true});
  });

  link(
    "Monkeytype typing speed",
    ".typing-best",
    "wpm words per minute accuracy typing personal best",
    "Profile",
  );
  section(
    "Education",
    "education",
    document.querySelector(".education").textContent +
      " school 10th 12th college hci",
  );
  section("About me", "about", "bio kanpur");
  section(
    "Technical skills",
    "skills",
    [...document.querySelectorAll(".skills-grid li")]
      .map((li) => li.textContent)
      .join(" ") + " languages tools",
  );
  section("Photo wheel", "gallery", "gallery images carousel drag rotate");
  section("Home", "top", "back to top Chandra Shekhar Singhal");
  link(
    "Email Chandra",
    ".email-link",
    document.querySelector(".email-link").textContent + " contact mail",
    "Email",
  );
  link("Preview résumé PDF", ".view-resume", "cv read");
  link("Download résumé", ".download-resume", "cv pdf save", "Download");
  link(
    "GitHub profile",
    '.contact-links a[href*="github"]',
    "social CSS270208",
  );
  link(
    "LinkedIn profile",
    '.contact-links a[href*="linkedin"]',
    "social css270208",
  );
  link("All GitHub repositories", ".all-work", "code projects");
  link(
    "IIIT Nagpur",
    ".education-cards a.card-target",
    "college institute education",
  );
  for (const card of document.querySelectorAll("[data-project-card]")) {
    const title = card.querySelector(".flip-front h3").textContent.trim();
    add(title, "Project", [...card.querySelectorAll(".project-stack li, .project-features li")]
      .map((li) => li.textContent).join(" ") + " project code", () => {
      card.scrollIntoView({ block: "center" });
      if (!card.classList.contains("is-flipped"))
        card.querySelector(".flip-front .flip-toggle").click();
      else
        card
          .querySelector(".flip-back .flip-toggle")
          .focus({ preventScroll: true });
    });
    add(title + " GitHub", "GitHub", title + " repository source code", () =>
      card.querySelector(".project-github").click(),
    );
  }
  for (const card of document.querySelectorAll("[data-stat-card]")) {
    const title = card
      .querySelector(".flip-front h3")
      .firstChild.textContent.trim();
    add(
      title + " achievements",
      "Stats",
      card.textContent + " rating history graph rank contests difficulty",
      () => {
        card.scrollIntoView({ block: "center" });
        if (!card.classList.contains("is-flipped"))
          card.querySelector(".flip-front .flip-toggle").click();
        else
          card
            .querySelector(".flip-back .flip-toggle")
            .focus({ preventScroll: true });
      },
    );
    const profile = card.querySelector(".stat-profile-link");
    if (profile)
      add(title + " profile", "Profile", title + " coding profile", () =>
        profile.click(),
      );
  }
  for (const role of document.querySelectorAll(".timeline details")) {
    const title = role.querySelector(".role-name").textContent;
    add(
      title,
      "Experience",
      role.textContent + " " + (role.dataset.alias || ""),
      () => {
        role.open = true;
        visit(role.querySelector("summary"));
      },
    );
  }
  add(
    "Sync coding stats",
    "Action",
    "refresh update ratings leetcode codechef",
    () => {
      visit(document.querySelector("#stats"));
      document.querySelector(".sync-button").click();
    },
  );
  add(
    root.dataset.mode === "dark" ? "Use light mode" : "Use dark mode",
    "Theme",
    "toggle dark light theme appearance",
    () => modeToggle.click(),
  );
  add(
    "Reset to default",
    "Theme",
    "violet colour palette appearance",
    () => resetPalette.click(),
  );
  for (const swatch of themeButtons) {
    add(
      swatch.getAttribute("aria-label"),
      "Theme",
      "color colour theme appearance",
      () => swatch.click(),
    );
  }
  return items;
}

function highlightResult(index) {
  if (!results.length) return;
  suggestions.children[activeIndex]?.setAttribute("aria-selected", "false");
  activeIndex = (index + results.length) % results.length;
  const option = suggestions.children[activeIndex];
  option.setAttribute("aria-selected", "true");
  searchInput.setAttribute("aria-activedescendant", option.id);
  option.scrollIntoView({ block: "nearest" });
}

function suggest() {
  const terminal = searchInput.value.startsWith(">");
  searchDialog.classList.toggle("terminal", terminal);
  const query = normalize(searchInput.value.replace(/^>/, ""));
  const words = query.split(/\s+/);
  const score = (item) => {
    const title = normalize(item.title);
    if (title === query) return 4;
    if (title.startsWith(query)) return 3;
    const tokens = (title + " " + item.keywords).split(/[\s,·/()]+/);
    if (query.length >= 3 && title.includes(query)) return 2;
    return words.every((word) =>
      tokens.some((token) =>
        /^css_?\d/.test(token) ? token === word : token.startsWith(word),
      ),
    )
      ? 1
      : 0;
  };
  const commands = terminal ? searchItems.filter(item => item.type === "Village") : searchItems;
  results = query
    ? commands
        .map((item) => ({ item, rank: score(item) }))
        .filter((result) => result.rank > 0)
        .sort((a, b) => b.rank - a.rank)
        .map((result) => result.item)
    : terminal ? commands : featuredItems;
  caption.textContent = results.length
    ? query
      ? results.length + (results.length === 1 ? " match" : " matches")
      : "Suggestions"
    : "No matches. Try “skills”, “email” or “theme”.";
  if (terminal) caption.textContent = results.length
    ? "Village console · " + landscape.dataset.season + " / " + landscape.dataset.weather
    : "Try season winter or weather rain";
  suggestions.replaceChildren();
  searchInput.removeAttribute("aria-activedescendant");
  results.forEach(({ title, type }, index) => {
    const option = document.createElement("div");
    option.id = "result-" + index;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    const hint = document.createElement("small");
    hint.textContent = type;
    option.append(title, hint);
    option.addEventListener("click", () => choose(index));
    suggestions.append(option);
  });
  highlightResult(0);
}

function choose(index) {
  if (!results[index]) return;
  closeSearch();
  results[index].run();
}

function closeSearch() {
  searchDialog.hidden = true;
  searchInput.setAttribute("aria-expanded", "false");
  searchInput.removeAttribute("aria-activedescendant");
  searchInput.value = "";
  searchInput.blur();
}

function openSearch() {
  closePalette();
  if (!searchDialog.hidden) return;
  setMenu(false);
  searchItems = collectSearchItems();
  searchDialog.hidden = false;
  searchInput.setAttribute("aria-expanded", "true");
  searchInput.focus({ preventScroll: true });
  suggest();
}

function openConsole(prefix = "") {
  openSearch();
  searchInput.value = ">" + prefix;
  suggest();
}
searchInput.addEventListener("focus", openSearch);
searchBar.querySelector(".search-field").addEventListener("click", openSearch);
for (const event of ["pointerdown", "focusin"]) {
  document.addEventListener(event, (e) => {
    if (!searchDialog.hidden && !searchBar.contains(e.target)) closeSearch();
  });
}
searchInput.addEventListener("input", suggest);
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeSearch();
  }
  if (event.key === "Enter") {
    event.preventDefault();
    choose(activeIndex);
  } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
    event.preventDefault();
    highlightResult(activeIndex + (event.key === "ArrowDown" ? 1 : -1));
  }
});
document.addEventListener("keydown", (event) => {
  if (
    !searchDialog.hidden ||
    document.querySelector("#resume-dialog").open ||
    event.isComposing ||
    event.target.matches?.("input, textarea, [contenteditable]")
  )
    return;
  if (event.key === "`" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    openConsole();
    return;
  }
  if (
    event.key === "/" ||
    ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")
  ) {
    event.preventDefault();
    openSearch();
  }
});

// The name keeps its full layout and accessible label during its one-time reveal.
const heading = document.querySelector("#hero-heading");
const typewriter = document.querySelector(".typewriter");
const roles = [
  "Competitive Programmer.",
  "Software Developer.",
  "Open Source Contributor.",
  "Computer Science Undergraduate.",
];
let typingTimer;
let nameTimer;
let nameComplete = false;
const characters = [];
for (const element of heading.querySelectorAll(".name-text")) {
  const letters = [...element.textContent];
  element.replaceChildren(
    ...letters.map((letter) => {
      const span = document.createElement("span");
      span.className = "name-char";
      span.textContent = letter;
      characters.push(span);
      return span;
    }),
  );
}

function startRoles() {
  clearTimeout(typingTimer);
  if (reducedMotion.matches) {
    typewriter.textContent = roles[0];
    return;
  }
  let role = 0;
  let length = 0;
  let deleting = false;
  function tick() {
    if (reducedMotion.matches) return;
    if (deleting && length === 0) {
      role = (role + 1) % roles.length;
      deleting = false;
    }
    length += deleting ? -1 : 1;
    typewriter.textContent = roles[role].slice(0, length);
    let delay = deleting ? 42 : 78;
    if (!deleting && length === roles[role].length) {
      deleting = true;
      delay = 2300;
    }
    typingTimer = setTimeout(tick, delay);
  }
  typewriter.textContent = "";
  typingTimer = setTimeout(tick, 180);
}

function finishName() {
  clearTimeout(nameTimer);
  characters.forEach((character) => character.classList.add("is-typed"));
  heading.classList.remove("name-typing");
  nameComplete = true;
  startRoles();
}

function startName() {
  if (nameComplete || reducedMotion.matches) {
    finishName();
    return;
  }
  heading.classList.add("name-typing");
  typewriter.textContent = "";
  let index = 0;
  function step() {
    if (reducedMotion.matches || index === characters.length) {
      finishName();
      return;
    }
    characters[index++].classList.add("is-typed");
    nameTimer = setTimeout(step, 65);
  }
  nameTimer = setTimeout(step, 220);
}
startName();
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) finishName();
  else if (nameComplete) startRoles();
});

for (const link of document.querySelectorAll('a[href="#top"]')) {
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (location.hash !== "#top") history.pushState(null, "", "#top");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  });
}

// Each education card counts independently as it enters view.
const gradeCards = document.querySelectorAll(".degree, .school-card");
for (const card of gradeCards) {
  const grades = card.querySelectorAll("[data-grade]");
  let gradeFrame;
  let started = false;
  function showGrades(progress = 1) {
    for (const grade of grades) {
      const percentage = grade.dataset.suffix === "%";
      const value = (Number(grade.dataset.grade) * progress).toFixed(
        percentage ? 0 : 1,
      );
      grade.textContent = value + (percentage ? "%" : "/10");
    }
  }
  function stopGrades() {
    cancelAnimationFrame(gradeFrame);
    showGrades();
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry], observer) => {
        if (started || !entry.isIntersecting || entry.intersectionRatio < 0.25)
          return;
        started = true;
        observer.disconnect();
        if (reducedMotion.matches) return;
        const start = performance.now();
        showGrades(0);
        function tick(now) {
          const progress = Math.min(1, Math.max(0, (now - start) / 1150));
          showGrades(1 - (1 - progress) ** 3);
          if (progress < 1) gradeFrame = requestAnimationFrame(tick);
        }
        gradeFrame = requestAnimationFrame(tick);
      },
      { threshold: [0, 0.25] },
    ).observe(card);
  }
  reducedMotion.addEventListener("change", stopGrades);
}

// The local image makes zoom available even on browsers without inline PDF support.
const resumeDialog = document.querySelector("#resume-dialog");
const resumePage = resumeDialog.querySelector(".resume-viewer-page");
const resumeScroller = resumeDialog.querySelector(".resume-viewer-scroll");
const resumeZoomLevel = resumeDialog.querySelector(".resume-zoom-level");
const resumeZoomButtons = [...resumeDialog.querySelectorAll("[data-zoom]")];
let resumeZoom = 100;
let resumeTrigger;
function updateResumeZoom() {
  resumePage.style.setProperty("--resume-zoom", resumeZoom + "%");
  resumeZoomLevel.value = resumeZoom + "%";
  for (const button of resumeZoomButtons) {
    button.disabled =
      Number(button.dataset.zoom) < 0 ? resumeZoom <= 75 : resumeZoom >= 250;
  }
}
for (const link of document.querySelectorAll(".view-resume, .resume-stack")) {
  link.addEventListener("click", (event) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !resumeStack.classList.contains("art-ready") ||
      !resumeDialog.showModal
    )
      return;
    event.preventDefault();
    resumeTrigger = link;
    resumeZoom = 100;
    updateResumeZoom();
    resumeDialog.showModal();
    resumeScroller.scrollTo(0, 0);
  });
}
resumeDialog
  .querySelector(".resume-close")
  .addEventListener("click", () => resumeDialog.close());
resumeDialog.addEventListener("click", (event) => {
  if (event.target === resumeDialog) resumeDialog.close();
});
resumeDialog.addEventListener("close", () =>
  resumeTrigger?.focus({ preventScroll: true }),
);
for (const button of resumeZoomButtons) {
  button.addEventListener("click", () => {
    resumeZoom = Math.min(
      250,
      Math.max(75, resumeZoom + 25 * Number(button.dataset.zoom)),
    );
    updateResumeZoom();
  });
}
const resumeFeedback = document.querySelector(".resume-feedback");
let resumeFeedbackTimer;
document.querySelector(".download-resume").addEventListener("click", () => {
  resumeFeedback.textContent = "Download requested.";
  clearTimeout(resumeFeedbackTimer);
  resumeFeedbackTimer = setTimeout(() => {
    resumeFeedback.textContent = "";
  }, 3500);
});

// Public activity is requested only when a visitor opens this section.
const activity = document.querySelector("#github-activity");
const activityStatus = activity.querySelector('[role="status"]');
let loadingActivity = false;
activity.addEventListener("toggle", async () => {
  if (!activity.open || loadingActivity || activityStatus.querySelector("ul")) return;
  loadingActivity = true;
  activityStatus.textContent = "Loading public activity…";
  try {
    const response = await fetch("https://api.github.com/users/CSS270208/events/public?per_page=30", {
      signal: AbortSignal.timeout(6500),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw new Error("GitHub unavailable");
    const events = await response.json();
    const actions = new Map([
      ["PushEvent", "Pushed to"], ["PullRequestEvent", "Pull request activity in"],
      ["IssuesEvent", "Issue activity in"], ["IssueCommentEvent", "Commented in"],
      ["PullRequestReviewEvent", "Reviewed a pull request in"],
    ]);
    const list = document.createElement("ul");
    const seen = new Set();
    for (const event of events) {
      const action = actions.get(event.type);
      const repo = event.repo?.name;
      if (!action || typeof repo !== "string" || !Number.isFinite(Date.parse(event.created_at))) continue;
      const stamp = new Date(event.created_at).toLocaleDateString(undefined, {dateStyle: "medium"});
      const text = stamp + " · " + action + " " + repo;
      if (seen.has(text)) continue;
      seen.add(text);
      const row = document.createElement("li");
      row.textContent = text;
      list.append(row);
      if (seen.size === 5) break;
    }
    activityStatus.replaceChildren(seen.size ? list : "No recent public contributions to show.");
  } catch {
    activityStatus.textContent = "Activity unavailable. View the full history on GitHub.";
  } finally {
    loadingActivity = false;
  }
});
