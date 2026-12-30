// Browser hints are coarse and optional. Missing values keep full quality.
let lightRendering =
  navigator.deviceMemory <= 2 ||
  (navigator.hardwareConcurrency <= 2 && navigator.deviceMemory <= 4);

function particleRatio(ratio) {
  return lightRendering ? Math.min(2, Math.max(1.5, ratio)) : Math.max(2, Math.min(3, ratio));
}

function drawDust(context, dot, x, y, size, px, py, blend, progress) {
  if (progress < 1) {
    if (progress <= 0) return false;
    const travel = (1 - progress) ** 2;
    x += (dot.force - 1) * 54 * travel;
    y -= 42 * travel;
    size *= Math.min(1, progress * 2);
  }
  const dx = x - px,
    dy = y - py;
  const distanceSquared = dx * dx + dy * dy;
  let push = 0;
  if (distanceSquared < 48 * 48) {
    const distance = Math.max(0.1, Math.sqrt(distanceSquared));
    push = (23 * dot.force * (1 - distance / 48) ** 2) / distance;
  }
  const shiftX = dx * push - dot.dx,
    shiftY = dy * push - dot.dy;
  const moving = Math.abs(shiftX) + Math.abs(shiftY) > 0.025;
  if (moving) {
    dot.dx += shiftX * blend;
    dot.dy += shiftY * blend;
  } else {
    dot.dx = dx * push;
    dot.dy = dy * push;
  }
  context.fillRect(x + dot.dx - size / 2, y + dot.dy - size / 2, size, size);
  return moving;
}

(() => {
  const button = document.querySelector(".badge");
  const canvas = button.querySelector("canvas");
  const view = canvas.getContext("2d");
  const toggle = document.querySelector(".motion-switch");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { sin, cos, abs, PI } = Math;
  let scale, dark, colors, limit;
  let swing = 0.21,
    velocity = 0,
    twist = 0,
    back = false;
  let turn = 0,
    turnTime = 0;
  let pointer,
    drag,
    moved,
    visible,
    frame,
    last = 0,
    clock = 0;
  let paused = reduced.matches;
  let resting = false;
  const rest = -0.095;

  // Each mask pixel supplies the coverage and colour of one printed square.
  const height = 430;
  const suspension = 76;
  const pitch = 1.25;
  let entrance = reduced.matches ? 1 : 0;
  let entranceStart;
  const entranceDelay = 160;
  const entranceDuration = 1100;
  const landscape = document.querySelector(".hero-hills");
  const revealLandscape = () => landscape.classList.remove("awaiting-badge");
  // A restored scroll position can leave the badge canvas outside the viewport.
  if (reduced.matches) revealLandscape();
  else setTimeout(revealLandscape, entranceDelay + entranceDuration + 700);
  const mask = document.createElement("canvas");
  mask.width = 200;
  mask.height = 280;
  const ctx = mask.getContext("2d", { willReadFrequently: true });
  // Rasterize the grid before rotating it to keep spacing even on small screens.
  const face = document.createElement("canvas");
  face.width = 624;
  face.height = 824;
  const surface = face.getContext("2d");
  surface.setTransform(2, 0, 0, 2, 312, 152);
  let redrawFace = true;
  let lastPointerX, lastPointerY;
  const ink = "#000",
    paper = "#fff",
    orange = "#f00";
  // Keep large squares in the portrait and finer ones for small type.
  const dots = [];
  for (let row = 0; row < mask.height; row++) {
    for (let col = 0; col < mask.width; col++) {
      const portrait = row >= 68 && row < 176 && col >= 12 && col < 188;
      if (portrait && (row % 4 || col % 4)) continue;
      const step = portrait ? 4 : 1;
      const center = Math.floor(step / 2);
      dots.push({
        sample: ((row + center) * mask.width + col + center) * 4,
        x: (col + step / 2) * pitch - 125,
        y: (row + step / 2) * pitch - 30,
        spacing: pitch * step,
        dx: 0,
        dy: 0,
        size: 0,
        color: 0,
        force: 0.52 + Math.random(),
      });
    }
  }
  const straps = [-1, 1].map((side) => ({
    side,
    dots: Array.from({ length: 23 * 7 }, () => ({
      dx: 0,
      dy: 0,
      force: 0.52 + Math.random(),
    })),
  }));
  let previousMask = "";

  function rect(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color;
    if (!radius) return ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }

  function label(text, x, y, font, color = paper) {
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, 198);
  }

  const action = document.querySelector(".badge-action");
  const pink = "#f0f";
  let lookX = 0,
    lookY = 0,
    aim;
  let elapsed = null,
    pressedAction = false;
  const ramp = (t, start, end) =>
    Math.max(0, Math.min(1, (t - start) / (end - start)));

  function treat(t, lift, bite) {
    // Move the tip to the mouth, then advance the root through a bite mask.
    ctx.save();
    ctx.translate(35 - 51 * lift, 184 - 53 * lift);
    ctx.rotate(0.62 * lift);
    const remaining = 1 - bite / 4;
    if (t > 1.95) {
      const grow = ramp(t, 1.95, 2.3);
      ctx.scale(grow, grow);
    }
    ctx.beginPath();
    ctx.rect(0, -46, 80, 55);
    ctx.clip();
    ctx.translate(-35 - 70 * (1 - remaining), -184);
    const leaf = "#00f";
    rect(78, 166, 18, 7, leaf);
    rect(86, 156, 7, 12, leaf);
    rect(91, 152, 6, 9, leaf);
    rect(93, 162, 12, 6, leaf);
    rect(94, 173, 10, 6, leaf);
    rect(35, 179, 23, 6, orange);
    rect(47, 174, 26, 11, orange);
    rect(58, 168, 22, 17, orange);
    rect(68, 161, 18, 24, orange, 5);
    rect(66, 166, 5, 9, ink);
    rect(76, 179, 5, 6, ink);
    ctx.restore();

    if (t > 1.48 && t < 2.18) {
      const y = 98 - 33 * ramp(t, 1.48, 2.18);
      rect(31, y, 10, 10, pink);
      rect(46, y, 10, 10, pink);
      rect(31, y + 6, 25, 7, pink);
      rect(36, y + 12, 15, 6, pink);
      rect(41, y + 18, 5, 5, pink);
    }
  }

  function bunnyHead(x, y, gaze, nod, blink, twitch) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.74, 1);
    ctx.rotate(gaze * 0.13);
    ctx.translate(gaze * 5, nod * 3);

    // One ear stands up, the other tips outwards.
    ctx.save();
    ctx.translate(-18, -44);
    ctx.rotate(-twitch * 0.25);
    rect(-11, -44, 23, 54, paper, 11);
    rect(-4, -36, 10, 35, pink, 5);
    ctx.restore();
    ctx.save();
    ctx.translate(17, -46);
    ctx.rotate(0.42 + twitch * 0.32);
    rect(-12, -38, 24, 48, paper, 12);
    rect(-5, -30, 10, 27, pink, 5);
    ctx.restore();

    rect(-45, -54, 90, 59, paper, 29);
    rect(-50, -34, 100, 36, paper, 18);
    ctx.translate(gaze * 6, nod * 2);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      if (blink) {
        rect(14, -24, 14, 5, ink);
      } else {
        rect(14, -35, 15, 16, ink, 5);
        rect(15, -35, 6, 6, paper);
      }
      rect(30, -18, 10, 6, pink);
      rect(0, -23, 5, 5, pink);
      rect(0, -18, 3, 6, ink);
      rect(2, -14, 7, 4, ink);
      rect(8, -17, 4, 5, ink);
      ctx.restore();
    }
    ctx.restore();
  }

  function mascot(gaze, nod, blink, twitch) {
    const t = elapsed ?? 0;
    const feeding = t > 0;
    const lift = feeding ? ramp(t, 0.12, 0.66) * (1 - ramp(t, 1.55, 1.88)) : 0;
    const bite = feeding && t < 1.95 ? Math.floor(ramp(t, 0.65, 1.5) * 4) : 0;
    const chew = feeding && t > 0.64 && t < 1.55 ? sin((t - 0.64) * PI * 9) : 0;
    if (feeding) {
      gaze = 0.65 * (1 - lift);
      nod = 0.8 - 0.7 * lift;
    }
    bunnyHead(-20, 145 + 3 * chew, gaze, nod, blink || chew > 0.45, twitch);

    ctx.save();
    rect(-48, 142, 56, 21, paper, 9);
    ctx.translate(-20, 81);
    ctx.scale(4.95, 5.55);
    rect(-8.6, 11.5, 17.2, 7, ink);
    rect(-7.5, 12.8, 15, 4.9, paper);
    rect(-9, 18, 18, 1, paper);
    rect(-2, 13.8, 1, 1, ink);
    rect(-1, 14.8, 1, 1, ink);
    rect(-2, 15.8, 1, 1, ink);
    rect(0.5, 15.8, 2, 1, ink);
    ctx.restore();
    drawScarf(-20, 148, 0);
    treat(t, lift, bite);
    const reach = 43;
    for (const side of [-1, 1]) {
      const reachOut = feeding
        ? ramp(t, 0, 0.15) * (1 - ramp(t, 0.15, 0.65))
        : 0;
      const paw =
        -20 + side * reach + (side === 1 ? 37 * reachOut - 9 * lift : 0);
      const y = 167 - (side === 1 ? 25 * lift : 0);
      rect(paw - 10, y - 13, 20, 26, ink, 10);
      rect(paw - 6, y - 8, 12, 16, paper, 6);
    }
  }

  function printFace(reverse, gaze, nod, blink) {
    const phase = clock % 5.6;
    const twitch = paused
      ? 0
      : Math.round(6 * sin(PI * ramp(phase, 1.2, 1.8)) * sin(phase * 16)) / 6;
    const flutter =
      paused || !reverse ? 0 : Math.round(3 * sin(clock * 3)) / 20;
    const key = [
      dark,
      reverse,
      gaze,
      nod,
      blink,
      twitch,
      scarf?.dataset.scarf,
      flutter,
      Math.floor((elapsed ?? 0) * 30),
    ].join("/");
    if (key === previousMask) return;
    previousMask = key;
    redrawFace = true;
    ctx.setTransform(1 / pitch, 0, 0, 1 / pitch, mask.width / 2, 30 / pitch);
    ctx.clearRect(-125, -30, 250, 352);
    rect(-122, 0, 244, 316, ink, 19);
    rect(-113, 9, 226, 298, paper, 13);
    rect(-110, 12, 220, 292, ink, 10);
    rect(-26, 8, 52, 13, paper, 5);
    rect(-16, -20, 32, 40, ink, 6);
    rect(-12, -16, 24, 30, paper, 4);
    rect(-9, -13, 18, 23, ink, 2);
    rect(-14, -25, 28, 18, ink, 3);
    rect(-10, -21, 20, 2, paper);
    if (reverse) {
      label("CSS.", -79, 44, '400 30px "Instrument Serif", serif');
      label("27", 88, 42, 'bold 20px "Portfolio Mono", monospace');
      ctx.save();
      ctx.translate(0, 190);
      ctx.scale(1.14, 1);
      ctx.translate(0, -190);
      rect(-29, 144, 58, 42, paper, 18);
      rect(-38, 173, 30, 13, paper, 6);
      rect(8, 173, 30, 13, paper, 6);
      bunnyHead(0, 145, gaze, nod, blink, twitch);
      drawScarf(0, 150, flutter);
      ctx.restore();
      rect(-110, 190, 220, 114, paper, 10);
      rect(-110, 190, 220, 12, paper);
      label(
        "Bunny wardrobe",
        0,
        224,
        '400 29px "Instrument Serif", serif',
        ink,
      );
      choices.forEach((choice, index) => {
        const x = -75 + index * 50;
        if (choice === scarf) {
          rect(x - 20, 238, 40, 50, ink, 7);
          rect(x - 18, 240, 36, 46, paper, 5);
        }
        if (index === 3) {
          for (let i = 0; i < 5; i++) {
            rect(x - 10 + i * 4, 253 + i * 4, 4, 4, ink);
            rect(x + 6 - i * 4, 253 + i * 4, 4, 4, ink);
          }
        } else {
          const cloth = ["#ff0", "#0ff", "#0f0"][index];
          rect(x - 12, 250, 24, 8, cloth, 3);
          rect(x - 11, 258, 8, 18, cloth);
          rect(x - 11, 270, 8, 2, paper);
        }
      });
    } else {
      label("CSS.", -79, 44, '400 30px "Instrument Serif", serif');
      label("DEV", 51, 42, 'bold 17px "Portfolio Mono", monospace');
      label("27", 88, 42, 'bold 20px "Portfolio Mono", monospace');
      mascot(gaze, nod, blink, twitch);

      rect(-110, 190, 220, 114, paper, 10);
      rect(-110, 190, 220, 12, paper);
      label(
        "Chandra Shekhar Singhal",
        0,
        225,
        '400 26px "Instrument Serif", serif',
        ink,
      );
      label("DEVELOPER  ·  IIIT NAGPUR", 0, 249, 'bold 13px "Portfolio Mono", monospace', ink);
      // Decorative bars with a repeating rhythm derived from the profile handle.
      let x = -92;
      for (const digit of "270208270208270208270208270208270208") {
        const width = 1.5 + Number(digit) * 0.5;
        rect(x, 265, width, 26, ink);
        x += width + 2;
      }
    }
    const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data;
    dots.forEach((dot) => {
      const i = dot.sample;
      const red = pixels[i],
        green = pixels[i + 1];
      // Light areas still carry small particles so the whole face deforms.
      const coverage = dot.spacing > pitch ? 0.86 : 1;
      dot.size =
        dot.spacing *
        coverage *
        Math.sqrt(((1 - (0.988 * green) / 255) * pixels[i + 3]) / 255);
      const blue = pixels[i + 2];
      if (green > 180 && red < 80) {
        dot.color = blue > 120 ? 5 : 6;
        dot.size = dot.spacing * coverage;
      } else if (red > 200 && green > 200 && blue < 80) {
        dot.color = reverse && dot.y > 230 ? 7 : 4;
        dot.size = dot.spacing * coverage;
      } else if (blue - green > 80) dot.color = red > 80 ? 3 : 2;
      else dot.color = red - green > 80 ? 1 : 0;
    });
  }

  // Displacements stay attached to their own samples as the badge moves.
  let settling = false;
  function particle(context, dot, x, y, size, px, py, blend) {
    const row = context === surface ? y + suspension : y;
    const progress =
      entrance === 1 ? 1 : (entrance * 552 - row - dot.force * 30) / 110;
    if (drawDust(context, dot, x, y, size, px, py, blend, progress))
      settling = true;
  }

  function ribbons(pivot, top, px, py, blend) {
    view.fillStyle = colors[0];
    for (const { side, dots } of straps) {
      const start = side * 108;
      const bend = side * 12 + pivot * 0.24;
      for (let row = 0; row < 23; row++) {
        const t = row / 22;
        const x = start * (1 - t) + pivot * t + bend * sin(t * PI);
        const y = t * (top - 12);
        for (let col = 0; col < 7; col++) {
          const size = col === 3 ? 1.1 : 2.8;
          particle(
            view,
            dots[row * 7 + col],
            x + (col - 3) * 3.35,
            y,
            size * Math.min(1, t * 4),
            px,
            py,
            blend,
          );
        }
      }
    }
  }

  const controls = document.querySelector(".wardrobe");
  const choices = [...controls.querySelectorAll("[data-scarf]")];
  let scarf = null;
  // Discover scarves through the badge and the village. Keep the original four hit zones.
  const prizes = [
    ["berry", "#bd4ea6", action],
    ["sky", "#4885eb", document.querySelector(".wind-turbine")],
  ];
  for (const [name, color, trigger] of prizes) {
    const key = "portfolio-scarf-" + name;
    function unlock() {
      const item = document.createElement("button");
      item.type = "button";
      item.dataset.scarf = name;
      item.style.setProperty("--scarf", color);
      item.title = name + " scarf";
      item.setAttribute("aria-label", item.title);
      item.setAttribute("aria-pressed", "false");
      item.onclick = () => chooseScarf(item);
      controls.insertBefore(item, controls.querySelector(".wardrobe-exit"));
    }
    let earned = false;
    try { earned = localStorage.getItem(key) === "1"; } catch {}
    if (earned) unlock();
    else trigger.addEventListener("click", () => {
      unlock();
      document.querySelector(".wardrobe-open").textContent = "Wardrobe ✦";
      try { localStorage.setItem(key, "1"); } catch {}
    }, {once:true});
  }
  const fabric = choices
    .slice(0, 3)
    .map((choice) => getComputedStyle(choice).getPropertyValue("--scarf"));
  function chooseScarf(choice) {
    scarf = choice;
    colors[4] = choice.style.getPropertyValue("--scarf") || fabric[choices.indexOf(choice)];
    for (const item of controls.querySelectorAll("[data-scarf]"))
      item.setAttribute("aria-pressed", String(item === choice));
    requestDraw();
  }
  for (const choice of choices) choice.onclick = () => chooseScarf(choice);
  controls.querySelector(".wardrobe-exit").onclick = flip;
  document.querySelector(".wardrobe-open").onclick = flip;
  button.closest(".hero-art").addEventListener("keydown", (e) => {
    if (back && e.key === "Escape") flip();
  });

  function drawScarf(x, y, flutter) {
    if (!scarf || scarf.dataset.scarf === "none") return;
    const cloth = "#ff0";
    ctx.save();
    ctx.translate(x, y);
    rect(-30, -5, 60, 12, cloth, 5);
    rect(-20, 5, 40, 6, cloth, 3);
    ctx.translate(-23, 3);
    ctx.rotate(0.35 + flutter);
    rect(-7, 0, 14, 27, cloth, 3);
    rect(-7, 18, 14, 4, paper);
    rect(-7, 27, 5, 5, cloth);
    rect(2, 27, 5, 5, cloth);
    ctx.restore();
  }

  function requestDraw() {
    if (visible && !document.hidden && !frame)
      frame = requestAnimationFrame(draw);
  }
  // Ignore startup, short stalls and time spent in background tabs.
  let samples = 0, slowFrames = 0, previousFrame = 0;
  function sampleFrame(time) {
    const interval = time - previousFrame;
    previousFrame = time;
    if (interval > 250 || paused || entrance < 1) {
      samples = slowFrames = 0;
      return;
    }
    if (interval > 40) slowFrames++;
    if (++samples === 60) {
      if (slowFrames >= 45) {
        lightRendering = true;
        landscape.classList.add("simple-sky");
        refresh();
      }
      samples = slowFrames = 0;
    }
  }

  function draw(time) {
    frame = 0;
    if (!visible) return;
    if (!lightRendering) sampleFrame(time);
    // Cap idle motion only. Dragging, flipping and particle interactions stay responsive.
    if (!paused && !drag && !pointer && !settling && !colourUntil &&
        entrance === 1 && elapsed === null && twist === (back ? PI : 0) &&
        time - last < (lightRendering ? 32 : 15)) {
      requestDraw();
      return;
    }
    const dt = Math.min(0.035, (time - last) / 1000);
    // Keep the last sample pending while offscreen, even if the transition ends.
    if (colourUntil) {
      colors[0] = getComputedStyle(document.documentElement).getPropertyValue(
        "--accent",
      );
      redrawFace = true;
      if (time >= colourUntil) colourUntil = 0;
    }
    last = time;
    if (entrance < 1) {
      // Keep the reveal on time even when the first frames are slow.
      entranceStart ??= time;
      const revealTime = time - entranceStart - entranceDelay;
      entrance =
        paused || drag || back || elapsed !== null
          ? 1
          : Math.max(0, Math.min(1, revealTime / entranceDuration));
      if (entrance >= 0.75 && landscape.classList.contains("awaiting-badge")) revealLandscape();
      redrawFace = true;
    }
    if (!paused) clock += dt;
    if (elapsed !== null) {
      elapsed += dt;
      if (elapsed >= 2.35) elapsed = null;
    }
    if (back) {
      velocity = 0;
      swing *= reduced.matches ? 0 : Math.exp(-12 * dt);
      if (abs(swing) < 0.001) swing = 0;
      resting = swing === 0;
    } else if (!drag && !resting) {
      // A damped pendulum after release, with a much lighter idle sway.
      const breeze = paused
        ? 0
        : 0.046 * sin(clock * 1.84) + 0.014 * sin(clock * 2.73);
      velocity -= (24 * sin(swing - rest - breeze) + 3.2 * velocity) * dt;
      swing += velocity * dt;
      if (abs(swing) > limit) {
        swing = Math.sign(swing) * limit;
        velocity *= -0.15;
      }
      if (
        paused &&
        (reduced.matches ||
          (abs(velocity) < 0.005 && abs(swing - rest) < 0.003))
      ) {
        swing = rest;
        velocity = 0;
        resting = true;
      }
    }
    const goal = back ? PI : 0;
    if (twist !== goal) {
      // Reverse the same eased path from the current frame.
      const step = Math.max(0, time - turnTime) / 550;
      turn = reduced.matches
        ? Number(back)
        : Math.max(0, Math.min(1, turn + (back ? step : -step)));
      turnTime = time;
      twist = (PI * (1 - cos(PI * turn))) / 2;
    }
    view.resetTransform();
    view.clearRect(0, 0, canvas.width, canvas.height);
    view.setTransform(scale, 0, 0, scale, canvas.width / 2, 0);
    const pivot = -84 * sin(swing);
    const top = suspension - 84 * (1 - cos(swing));
    view.globalAlpha = 0.25 * Math.max(0, (entrance - 0.8) * 5);
    view.fillStyle = colors[0];
    for (let i = -26; i <= 26; i++) {
      for (let j = -3; j <= 3; j++) {
        const radius = 3.4 * Math.max(0, 1 - (i / 27) ** 2 - (j / 3.5) ** 2);
        view.fillRect(pivot * 1.65 + i * 5, 413 + j * 3, radius, radius);
      }
    }
    view.globalAlpha = 1;
    settling = false;
    const blend = 1 - Math.exp(-(pointer ? 26 : 13) * dt);
    const active =
      !back &&
      pointer &&
      !reduced.matches &&
      elapsed === null &&
      !overAction(pointer);
    const cursorX = active ? pointer.x : -1000;
    const cursorY = active ? pointer.y : -1000;
    ribbons(pivot, top, cursorX, cursorY, blend);
    view.translate(pivot, top);
    view.rotate(swing);
    const squeeze = Math.max(0.025, abs(cos(twist)));
    view.scale(squeeze, 1);
    const dx = cursorX - pivot,
      dy = cursorY - top;
    const px = (dx * cos(swing) + dy * sin(swing)) / squeeze;
    const py = dy * cos(swing) - dx * sin(swing);
    const target = reduced.matches ? null : pointer || aim;
    const clamp = (value) => Math.max(-1, Math.min(1, value));
    const horizontal = target ? clamp((target.x - pivot + 12) / 145) : 0;
    const vertical = target ? clamp((target.y - top - 125) / 110) : 0;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-14 * dt);
    lookX += (horizontal - lookX) * ease;
    lookY += (vertical - lookY) * ease;
    if (abs(horizontal - lookX) + abs(vertical - lookY) > 0.01) settling = true;
    printFace(
      twist > PI / 2,
      Math.round(lookX * 12) / 12,
      Math.round(lookY * 8) / 8,
      !paused && (clock % 4.7 > 4.52 || abs((clock % 9.4) - 4.95) < 0.075),
    );
    // Reuse the raster while the local pointer and the printed face are unchanged.
    const localX = active ? px : null;
    const localY = active ? py : null;
    if (redrawFace || localX !== lastPointerX || localY !== lastPointerY) {
      lastPointerX = localX;
      lastPointerY = localY;
      surface.clearRect(-156, -76, 312, 412);
      let color = 0;
      surface.fillStyle = colors[0];
      for (const dot of dots) {
        // Samples are ordered by row. Skip the unrevealed rows during assembly.
        if (entrance < 1 && dot.y + suspension >= entrance * 552) break;
        if (!dot.size) continue;
        if (dot.color !== color) {
          color = dot.color;
          surface.fillStyle = colors[color];
        }
        particle(surface, dot, dot.x, dot.y, dot.size, px, py, blend);
      }
      redrawFace = settling;
    }
    view.imageSmoothingQuality = "high";
    view.drawImage(face, -156, -76, 312, 412);
    if (
      time < colourUntil ||
      elapsed !== null ||
      !paused ||
      twist !== goal ||
      (!drag && !resting) ||
      settling
    )
      requestDraw();
  }

  let colourUntil = 0;
  function refresh() {
    const ratio = particleRatio(devicePixelRatio);
    const width = Math.round(canvas.clientWidth * ratio);
    const pixelHeight = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    scale = canvas.height / height;
    limit = Math.min(0.36, (canvas.width / scale / 2 - 126) / 400);
    const style = getComputedStyle(document.documentElement);
    dark = document.documentElement.dataset.mode === "dark";
    redrawFace = true;
    colors = [
      style.getPropertyValue("--accent"),
      "#ff851b",
      dark ? "#35652e" : "#b4e76a",
      dark ? "#ffae87" : "#ffb3a2",
      scarf ? scarf.style.getPropertyValue("--scarf") || fabric[choices.indexOf(scarf)] : "",
      fabric[1],
      fabric[2],
      fabric[0],
    ];
    requestDraw();
  }
  function pause(value) {
    resting = false;
    paused = value;
    toggle.textContent = paused ? "▶" : "Ⅱ";
    toggle.setAttribute("aria-label", paused ? "Start motion" : "Pause motion");
    requestDraw();
  }
  function point(e) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left - box.width / 2) * height) / box.height,
      y: ((e.clientY - box.top) * height) / box.height,
    };
  }
  const hero = button.closest(".hero");
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || reduced.matches) return;
    aim = point(e);
    requestDraw();
  });
  hero.addEventListener("pointerleave", () => {
    aim = null;
    requestDraw();
  });
  // Invert the badge transform so the targets follow the swing at every size.
  function overAction(point) {
    const dx = point.x + 84 * sin(swing);
    const dy = point.y - suspension + 84 * (1 - cos(swing));
    const x =
      (dx * cos(swing) + dy * sin(swing)) / Math.max(0.025, abs(cos(twist)));
    const y = dy * cos(swing) - dx * sin(swing);
    return abs(x - 70) < 40 && abs(y - 170) < 27;
  }
  function interact() {
    if (elapsed !== null) return;
    elapsed = reduced.matches ? 1.58 : 0;
    requestDraw();
  }
  action.onclick = interact;
  button.onpointerdown = (e) => {
    if (back || !e.isPrimary || e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    drag = { ...point(e), angle: swing, time: e.timeStamp };
    pressedAction = overAction(drag);
    resting = false;
    moved = false;
    velocity = 0;
  };
  button.onpointermove = (e) => {
    if (back || !e.isPrimary || (e.pointerType === "touch" && !drag)) return;
    pointer = point(e);
    button.style.cursor = drag
      ? "grabbing"
      : overAction(pointer)
        ? "pointer"
        : "grab";
    if (drag) {
      const dx = pointer.x - drag.x;
      if (Math.hypot(dx, pointer.y - drag.y) > 6) moved = true;
      const next = Math.max(-limit, Math.min(limit, drag.angle - dx / 285));
      const elapsed = Math.max(8, e.timeStamp - drag.time);
      const speed = ((next - swing) * 1000) / elapsed;
      velocity = 0.45 * velocity + 0.55 * Math.max(-1.2, Math.min(1.2, speed));
      drag.time = e.timeStamp;
      swing = next;
    }
    requestDraw();
  };
  button.onlostpointercapture = (e) => {
    if (drag && e.timeStamp - drag.time > 80) velocity = 0;
    drag = pointer = null;
    requestDraw();
  };
  button.onpointerleave = () => {
    pointer = null;
    requestDraw();
  };
  button.onclick = (e) => {
    if (back) {
      if (e.detail) {
        const pos = point(e);
        const index = Math.round((pos.x + 75) / 50);
        if (
          pos.y > suspension + 232 &&
          pos.y < suspension + 296 &&
          choices[index]
        ) {
          chooseScarf(choices[index]);
          return;
        }
      }
      return flip();
    }
    if (e.detail && moved) return;
    if (e.detail && pressedAction) {
      interact();
      return;
    }
    flip();
  };
  function flip() {
    elapsed = pointer = drag = null;
    back = !back;
    turnTime = performance.now();
    button.style.cursor = "";
    document.querySelector("#badge-help").hidden = toggle.hidden = back;
    controls.hidden = !back;
    if (back) {
      if (!scarf) chooseScarf(choices[0]);
      button.removeAttribute("aria-describedby");
      button.setAttribute(
        "aria-label",
        "Bunny wardrobe. Flip back to developer ID",
      );
    } else {
      button.setAttribute("aria-describedby", "badge-help");
      button.setAttribute(
        "aria-label",
        "Chandra Shekhar Singhal, developer at IIIT Nagpur. Flip to bunny wardrobe",
      );
    }
    button.focus({ preventScroll: true });
    resting = false;
    if (!reduced.matches) velocity = -0.75;
    requestDraw();
  }
  button.onkeydown = (e) => {
    if (back) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    resting = false;
    velocity = e.key === "ArrowLeft" ? 1.6 : -1.6;
    requestDraw();
  };
  toggle.onclick = () => pause(!paused);
  reduced.onchange = () => pause(reduced.matches);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestDraw();
  }).observe(canvas);
  new ResizeObserver(refresh).observe(canvas);
  new MutationObserver(() => {
    colourUntil = reduced.matches ? 0 : performance.now() + 550;
    refresh();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-mode"],
  });
  // Canvas lettering needs an explicit load even when the code sample is offscreen.
  Promise.all([
    document.fonts.load('400 26px "Instrument Serif"'),
    document.fonts.load('700 15px "Portfolio Mono"'),
  ]).then(() => {
    previousMask = "";
    requestDraw();
  });
  document.addEventListener("visibilitychange", requestDraw);
  pause(paused);
  refresh();
})();

// The real heading determines line breaks, including when the words wrap.
(() => {
  const heading = document.querySelector("#contact-heading");
  const canvas = heading.querySelector("canvas");
  const context = canvas.getContext("2d");
  if (!context || !window.IntersectionObserver || !window.ResizeObserver)
    return;

  const words = [heading.querySelector("span"), heading.querySelector("em")];
  const mask = document.createElement("canvas");
  const ink = mask.getContext("2d", { willReadFrequently: true });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const padding = parseFloat(
    getComputedStyle(heading).getPropertyValue("--dust-padding"),
  );
  let groups,
    pointer,
    frame,
    start,
    last,
    visible = false;
  let paletteUntil = 0;
  let revealed = reduced.matches;

  function sampleWord(word, pitch) {
    const style = getComputedStyle(word);
    const fontSize = parseFloat(style.fontSize);
    const text = word.textContent;
    mask.width = Math.ceil((word.offsetWidth + 12) / pitch);
    mask.height = Math.ceil((word.offsetHeight + 12) / pitch);
    ink.scale(1 / pitch, 1 / pitch);
    ink.font =
      style.fontStyle + " " + style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
    ink.letterSpacing = style.letterSpacing;
    ink.fillText(text, 4, 4 + fontSize * 0.82, word.offsetWidth);
    const pixels = ink.getImageData(0, 0, mask.width, mask.height).data;
    const left = word.offsetLeft - 4;
    const top = word.offsetTop - 4;
    const dots = [];
    for (let i = 0; i < pixels.length; i += 4) {
      const coverage = pixels[i + 3] / 255;
      if (!coverage) continue;
      dots.push({
        x: left + (((i / 4) % mask.width) + 0.5) * pitch,
        y: top + (Math.floor(i / 4 / mask.width) + 0.5) * pitch,
        size: pitch * 0.9 * Math.sqrt(coverage),
        force: 0.52 + Math.random(),
        dx: 0,
        dy: 0,
      });
    }
    return { style, dots };
  }

  function resize() {
    if (!visible || !heading.offsetWidth) return;
    // Keep adjacent squares aligned to the backing pixels on small screens.
    const ratio = particleRatio(Math.round(devicePixelRatio));
    const spacing = parseFloat(getComputedStyle(heading).fontSize) / 44;
    const pitch = Math.round(Math.max(1.25, spacing) * ratio) / ratio;
    canvas.width = Math.round((heading.offsetWidth + 2 * padding) * ratio);
    canvas.height = Math.round((heading.offsetHeight + 2 * padding) * ratio);
    context.setTransform(ratio, 0, 0, ratio, padding * ratio, padding * ratio);
    groups = words.map((word) => sampleWord(word, pitch));
    // Resizing clears the canvas. Repaint before the next browser frame.
    cancelAnimationFrame(frame);
    draw(performance.now());
    heading.classList.add("dust-ready");
  }

  function requestDraw() {
    if (visible && groups && !frame) frame = requestAnimationFrame(draw);
  }

  function draw(time) {
    frame = 0;
    if (!visible) return;
    start ??= time;
    const progress =
      revealed || reduced.matches ? 1 : Math.min(1, (time - start) / 1250);
    const dt = Math.max(0, Math.min(0.035, (time - (last ?? time)) / 1000));
    last = time;
    const blend = reduced.matches ? 1 : 1 - Math.exp(-(pointer ? 26 : 13) * dt);
    const wave = progress * (heading.offsetHeight + 110);
    context.clearRect(-padding, -padding, canvas.width, canvas.height);
    let moving = false;
    for (const { style, dots } of groups) {
      context.fillStyle = style.color;
      for (const dot of dots) {
        const arrival =
          progress === 1 ? 1 : (wave - dot.y - dot.force * 20) / 75;
        if (
          drawDust(
            context,
            dot,
            dot.x,
            dot.y,
            dot.size,
            pointer?.x ?? -1000,
            pointer?.y ?? -1000,
            blend,
            arrival,
          )
        )
          moving = true;
      }
    }
    revealed = progress === 1;
    if (!revealed || moving || time < paletteUntil) requestDraw();
  }

  let tapTimer;
  function scatter(event) {
    if (reduced.matches) return;
    clearTimeout(tapTimer);
    const rect = heading.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    requestDraw();
  }
  function release() {
    clearTimeout(tapTimer);
    pointer = null;
    requestDraw();
  }
  heading.addEventListener("pointermove", scatter);
  heading.addEventListener("pointerdown", scatter);
  heading.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") release();
  });
  heading.addEventListener("pointercancel", release);
  heading.addEventListener("pointerup", (event) => {
    // A quick tap may end before the browser paints the first displaced frame.
    if (event.pointerType === "touch") tapTimer = setTimeout(release, 140);
  });
  reduced.addEventListener("change", release);
  new MutationObserver(() => {
    paletteUntil = performance.now() + 1000;
    requestDraw();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-mode"],
  });
  new ResizeObserver(resize).observe(heading);
  document.fonts.ready.then(() => {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      pointer = null;
      if (visible) resize();
    }).observe(heading);
  });
})();

// Smaller pixel illustrations share the badge palette and only animate on demand.
(() => {
  const sprites = {
    gamepad: [
      "           ####         ",
      "          ##  ##        ",
      "          ##            ",
      "    ################    ",
      "   ##..............##   ",
      "  ##....########....##  ",
      "  #..##..........oo..#  ",
      " ##..##..........oo..## ",
      " #.######......oo.....# ",
      " #.######......oo.....# ",
      " #...##...####........# ",
      "##...##............#..##",
      "#......############....#",
      "#.....##          ##...#",
      "##...##            ##.##",
      " #####              ### ",
    ],
    letter: [
      "          ##          ",
      "        ######        ",
      "      ####..####      ",
      "    ####......####    ",
      "  ####..........####  ",
      "###...ooo....ooo...###",
      "####.oooooooooooo.####",
      "##.###oooooooooo###.##",
      "##...###oooooo###...##",
      "##.....###oo###.....##",
      "##.......####.......##",
      "##.....###..###.....##",
      "##...###......###...##",
      "##.###..........###.##",
      "####..............####",
      "######################",
    ],
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  for (const canvas of document.querySelectorAll("[data-art]")) {
    const host = canvas.parentElement;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const rows = sprites[canvas.dataset.art];
    const dots = [];
    rows.forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        if (pixel === " ") return;
        for (let i = 0; i < 4; i++) {
          dots.push({
            x: (x - row.length / 2) * 10 + (i % 2) * 5,
            y: (y - rows.length / 2) * 10 + Math.floor(i / 2) * 5,
            pixel,
            phase: Math.random() * Math.PI * 2,
          });
        }
      });
    });
    let frame, start, palette;
    function draw(time) {
      const progress =
        reduced.matches || !start ? 1 : Math.min(1, (time - start) / 760);
      const lift = progress === 1 ? 0 : Math.sin(progress * Math.PI);
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.translate(160, 112 - 17 * lift);
      ctx.rotate(
        (canvas.dataset.art === "letter" ? 0.12 : -0.12) + lift * 0.22,
      );
      for (const dot of dots) {
        const scatter = lift * lift * (dot.pixel === "o" ? 17 : 5);
        ctx.fillStyle = palette[dot.pixel];
        ctx.fillRect(
          dot.x + Math.cos(dot.phase) * scatter,
          dot.y + Math.sin(dot.phase) * scatter,
          4.3,
          4.3,
        );
      }
      if (progress < 1) frame = requestAnimationFrame(draw);
      else start = 0;
    }
    function refresh() {
      const style = getComputedStyle(host);
      palette = {
        "#": style.getPropertyValue("--accent"),
        ".": style.getPropertyValue("--paper"),
        o: style.getPropertyValue("--stamp"),
      };
      cancelAnimationFrame(frame);
      draw(performance.now());
    }
    function play() {
      if (start || reduced.matches) return;
      start = performance.now();
      frame = requestAnimationFrame(draw);
    }
    host.addEventListener("pointerenter", play);
    host.addEventListener("click", play);
    host.addEventListener("focus", play);
    const root = document.documentElement;
    new MutationObserver(refresh).observe(root, {
      attributes: true,
      attributeFilter: ["data-theme", "data-mode"],
    });
    // An attribute change can still read the previous colours during a CSS transition.
    root.addEventListener("transitionend", (event) => {
      if (
        event.target === root &&
        ["--accent", "--paper", "--stamp"].includes(event.propertyName)
      )
        refresh();
    });
    refresh();
  }
})();

// Replace the ink briefly with a travelling wave of the same letterforms.
(() => {
  const logo = document.querySelector(".monogram");
  const ink = logo.querySelector(".logo-ink");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function scatter(event) {
    if (lightRendering || navigator.connection?.saveData || reduced.matches ||
        logo.querySelector("canvas") || !document.fonts.check('32px "Instrument Serif"')) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const style = getComputedStyle(logo);
    const color = style.color;
    const accent = getComputedStyle(ink.firstElementChild).color;
    const width = logo.offsetWidth + 32;
    const height = logo.offsetHeight + 32;
    const ratio = 2;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    canvas.setAttribute("aria-hidden", "true");
    ctx.scale(ratio, ratio);
    ctx.font = style.fontSize + " " + style.fontFamily;
    ctx.letterSpacing = style.letterSpacing;
    const metrics = ctx.measureText("CSS");
    const baseline = height / 2 + metrics.actualBoundingBoxAscent / 2;
    const bounds = logo.getBoundingClientRect();
    const period = ink.firstElementChild.getBoundingClientRect().left - bounds.left + 16;
    ctx.fillText("CSS", 16, baseline, period - 16);
    ctx.fillText(".", period, baseline);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const dots = [];
    const reverse = event.clientX > bounds.left + bounds.width / 2;
    // Average a 3x3 block so even the hairline serifs contribute particles.
    for (let y = 0; y + 2 < canvas.height; y += 3) {
      for (let x = 0; x + 2 < canvas.width; x += 3) {
        let coverage = 0;
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++)
            coverage += pixels[((y + i) * canvas.width + x + j) * 4 + 3];
        if (!coverage) continue;
        const px = x / ratio, py = y / ratio;
        const fraction = (px - 16) / bounds.width;
        dots.push({
          x: px, y: py, size: 1.46 * Math.sqrt(coverage / 2295),
          delay: .36 * (reverse ? 1 - fraction : fraction) + Math.random() * .04,
          dx: (Math.random() - .5) * 5,
          dy: (Math.random() - .72) * 9,
          accent: px >= period - 1,
        });
      }
    }
    logo.append(canvas);
    const start = performance.now();
    function draw(now) {
      const t = Math.max(0, (now - start) / 1150);
      if (t >= 1 || reduced.matches || document.hidden || lightRendering) {
        canvas.remove();
        ink.style.removeProperty("opacity");
        return;
      }
      const blend = Math.min(1, t * 10, (1 - t) * 10);
      ink.style.opacity = 1 - blend;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = blend;
      for (const dot of dots) {
        const phase = Math.min(1, Math.max(0, (t - dot.delay) / .6));
        const lift = Math.sin(Math.PI * phase) ** 2;
        const curl = Math.sin(phase * Math.PI * 2) * lift * (reverse ? -2 : 2);
        ctx.fillStyle = dot.accent || lift > .5 ? accent : color;
        ctx.fillRect(dot.x + dot.dx * lift + curl, dot.y + dot.dy * lift, dot.size, dot.size);
      }
      requestAnimationFrame(draw);
    }
    draw(start);
  }
  logo.addEventListener("pointerenter", scatter);
  logo.parentElement.addEventListener("focus", event => {
    if (logo.parentElement.matches(":focus-visible")) scatter(event);
  });
})();
