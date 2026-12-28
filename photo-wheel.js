// Each whole phase brings one print to the front. All four cards use the
// same CSS transform-origin, including during a drag or a reversed turn.
function wrapPhoto(value, count) {
  return ((value % count) + count) % count;
}

function photoPose(index, phase, count) {
  const slot = wrapPhoto(index - phase, count);
  const position = wrapPhoto(index - Math.round(phase), count);
  const spacing = 6;
  let angle = slot * spacing;
  if (slot > count - 1) {
    // The departing print swings down, passes behind the offscreen axle
    // and returns above the stack. Speed up only around the far side.
    const t = count - slot;
    const u = Math.max(0, Math.min(1, (t - 0.38) / 0.24));
    const hiddenArc = 360 - spacing * (count - 1) - 110;
    angle = -110 * t - hiddenArc * u * u * (3 - 2 * u);
  }
  return { position, transform: "rotate(" + angle + "deg)" };
}

function photoStop(start, delta) {
  const nearest = Math.round(start + delta);
  const step = Math.abs(delta) > 0.1 && nearest === Math.round(start);
  return step ? nearest + Math.sign(delta) : nearest;
}

function setupPhotoWheel(gallery, reducedMotion) {
  const photoCards = [...gallery.querySelectorAll(".photo-slot")];
  const pauseButton = gallery.querySelector(".photo-pause");
  const photoCount = gallery.querySelector(".photo-count");
  const photoTurn = gallery.querySelector(".photo-turn");
  const count = photoCards.length;
  let phase = 0;
  let target = 0;
  let animation;
  let photoTimer;
  let drag;
  let galleryVisible = false;
  let galleryPaused = false;

  function drawWheel(value) {
    phase = value;
    const selected = Math.round(phase);
    for (const [index, card] of photoCards.entries()) {
      const { transform, position } = photoPose(index, phase, count);
      card.style.transform = transform;
      if (
        card.dataset.position !== String(position) ||
        !card.hasAttribute("aria-hidden")
      ) {
        card.dataset.position = position;
        card.setAttribute("aria-hidden", String(position !== 0));
      }
    }
    const label = [wrapPhoto(selected, count) + 1, count]
      .map((n) => String(n).padStart(2, "0"))
      .join(" / ");
    if (photoCount.textContent !== label) photoCount.textContent = label;
  }

  function schedulePhotos() {
    clearTimeout(photoTimer);
    if (
      galleryVisible &&
      !galleryPaused &&
      !reducedMotion.matches &&
      !document.hidden &&
      !drag &&
      !animation
    ) {
      photoTimer = setTimeout(() => turnTo(target + 1), 5500);
    }
  }

  function turnTo(next) {
    cancelAnimationFrame(animation);
    clearTimeout(photoTimer);
    target = next;
    const start = phase;
    const distance = target - start;
    const duration = reducedMotion.matches
      ? 0
      : 2350 * Math.sqrt(Math.abs(distance));
    const began = performance.now();
    function tick(now) {
      const t = duration
        ? Math.min(1, Math.max(0, (now - began) / duration))
        : 1;
      if (t < 1) {
        drawWheel(start + distance * (0.5 - 0.5 * Math.cos(Math.PI * t)));
        animation = requestAnimationFrame(tick);
      } else {
        animation = null;
        target = wrapPhoto(next, count);
        drawWheel(target);
        schedulePhotos();
      }
    }
    tick(began);
  }

  gallery
    .querySelector(".photo-prev")
    .addEventListener("click", () => turnTo(target - 1));
  gallery
    .querySelector(".photo-next")
    .addEventListener("click", () => turnTo(target + 1));

  let suppressClick = false;
  photoTurn.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    clearTimeout(photoTimer);
    cancelAnimationFrame(animation);
    animation = null;
    suppressClick = false;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: phase,
      travel: photoTurn.clientHeight,
    };
    photoTurn.setPointerCapture(event.pointerId);
    photoTurn.classList.add("dragging");
  });

  photoTurn.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = drag.x - event.clientX;
    const dy = event.clientY - drag.y;
    if (!drag.axis && Math.hypot(dx, dy) < 5) return;
    drag.axis ??= Math.abs(dy) >= Math.abs(dx) ? "y" : "x";
    drag.delta = (drag.axis === "y" ? dy : dx) / drag.travel;
    if (!reducedMotion.matches) drawWheel(drag.start + drag.delta);
  });

  function releaseWheel(event) {
    if (event.pointerId !== drag?.id) return;
    const { start, delta = 0, axis } = drag;
    drag = null;
    photoTurn.classList.remove("dragging");
    suppressClick = !!axis;
    if (event.type !== "pointerup" || !axis) {
      turnTo(target);
      return;
    }
    // A short intentional pull advances one photo. Longer pulls can cross
    // several stops. A small movement settles back to the nearest stop.
    turnTo(photoStop(start, delta));
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    photoTurn.addEventListener(type, releaseWheel);
  }
  photoTurn.addEventListener("click", (event) => {
    if (!suppressClick || event.detail === 0) turnTo(target + 1);
    suppressClick = false;
  });
  gallery.addEventListener("keydown", (event) => {
    if (
      !["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(
        event.key,
      ) ||
      drag
    )
      return;
    event.preventDefault();
    turnTo(target + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1));
  });
  pauseButton.addEventListener("click", () => {
    galleryPaused = !galleryPaused;
    pauseButton.setAttribute("aria-pressed", String(galleryPaused));
    pauseButton.setAttribute(
      "aria-label",
      galleryPaused ? "Resume photo rotation" : "Pause photo rotation",
    );
    pauseButton.textContent = galleryPaused ? "▶" : "Ⅱ";
    schedulePhotos();
  });

  function updatePhotoMotion() {
    pauseButton.hidden = reducedMotion.matches;
    if (reducedMotion.matches) turnTo(target);
    else schedulePhotos();
  }
  if ("IntersectionObserver" in window) {
    const loadPhotos = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      gallery.classList.add("photos-ready");
      observer.disconnect();
    }, { rootMargin: "600px" });
    loadPhotos.observe(gallery);
    new IntersectionObserver(
      ([entry]) => {
        galleryVisible = entry.intersectionRatio >= 0.25;
        schedulePhotos();
      },
      { threshold: 0.25 },
    ).observe(gallery);
  } else {
    gallery.classList.add("photos-ready");
    galleryVisible = true;
  }
  document.addEventListener("visibilitychange", schedulePhotos);
  reducedMotion.addEventListener("change", updatePhotoMotion);
  drawWheel(0);
  updatePhotoMotion();
}

// Keep the classic script usable from file:// as well as in Node tests.
if (typeof module !== "undefined") module.exports = { photoPose, photoStop };
