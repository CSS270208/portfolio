function villageTime(now) {
  const minutes = now.getMinutes();
  return {
    hour: (now.getHours() % 12) * 30 + minutes / 2,
    minute: minutes * 6,
  };
}

function setupVillage(scene) {
  const tower = scene.querySelector('[data-home="tower"]');
  const timeFormat = new Intl.DateTimeFormat(undefined, {hour:"numeric", minute:"2-digit"});
  const simple = lightRendering || navigator.connection?.saveData;
  let timer;
  let visible = true;
  function update() {
    clearTimeout(timer);
    if (document.hidden || !visible) return;
    const now = new Date();
    timer = setTimeout(update, 60000 - now.getTime() % 60000);
    const time = villageTime(now);
    for (const hand of ["hour", "minute"]) {
      tower.querySelector("." + hand).setAttribute("transform", "rotate(" + time[hand] + " 13 -52)");
    }
    const label = "Clock tower lights · " + timeFormat.format(now);
    tower.setAttribute("aria-label", label);
    tower.querySelector("title").textContent = label;
  }
  scene.classList.toggle("simple-sky", !!simple);
  document.addEventListener("visibilitychange", update);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(scene);
  }
  update();
}

if (typeof module !== "undefined") module.exports = { villageTime };
