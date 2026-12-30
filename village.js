// Local calendar and illustrated weather. No location or forecast request.
function villageTime(now) {
  const minutes = now.getMinutes();
  const seasons = ["winter", "spring", "summer", "autumn"];
  return {
    hour: (now.getHours() % 12) * 30 + minutes / 2,
    minute: minutes * 6,
    season: seasons[Math.floor(((now.getMonth() + 1) % 12) / 3)],
  };
}

function villageWeather(now, season) {
  const hour = now.getHours();
  const slot = (now.getDate() * 7 + hour * 3 + Math.floor(now.getMinutes() / 10)) % 8;
  if (slot === 0 || slot === 4) return season === "winter" ? "snow" : "rain";
  if (slot === 2 && season === "summer") return "storm";
  return slot % 2 ? "clouds" : "clear";
}

function setupVillage(scene) {
  const tower = scene.querySelector('[data-home="tower"]');
  const sky = scene.querySelector(".weather");
  const timeFormat = new Intl.DateTimeFormat(undefined, {hour:"numeric", minute:"2-digit"});
  const simple = lightRendering || navigator.connection?.saveData;
  let seasonChoice, weatherChoice, timer;
  let visible = true;
  function update() {
    clearTimeout(timer);
    if (document.hidden || !visible) return;
    const now = new Date();
    timer = setTimeout(update, 60000 - now.getTime() % 60000);
    const time = villageTime(now);
    const season = seasonChoice || time.season;
    const weather = weatherChoice || villageWeather(now, season);
    for (const hand of ["hour", "minute"]) {
      tower.querySelector("." + hand).setAttribute("transform", "rotate(" + time[hand] + " 13 -52)");
    }
    const label = "Clock tower lights · " + timeFormat.format(now);
    tower.setAttribute("aria-label", label);
    tower.querySelector("title").textContent = label;
    scene.dataset.season = season;
    scene.dataset.weather = weather;
    const effect = weather === "storm" ? "rain" :
      ["rain", "snow"].includes(weather) ? weather :
      season === "spring" ? "petals" : season === "autumn" ? "leaves" : "";
    if (sky.dataset.effect !== effect) {
      sky.dataset.effect = effect;
      sky.replaceChildren();
      if (effect && !simple) {
        const count = effect === "rain" ? 24 : 12;
        for (let i = 0; i < count; i++) {
          const particle = document.createElement("i");
          particle.style.left = (i * 37 % 96 + 2) + "%";
          particle.style.animationDelay = -(i * 0.873) + "s";
          particle.style.setProperty("--rest", (i * 17 % 72 + 8) + "%");
          sky.append(particle);
        }
      }
    }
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
  return (kind, value) => {
    if (kind === "season") seasonChoice = value;
    else weatherChoice = value;
    update();
  };
}

if (typeof module !== "undefined") module.exports = { villageTime, villageWeather };
