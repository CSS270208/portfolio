# Education circuit animation

Experimental decoration, removed from the site. The code below is the last local version. Restore only in Education. The hero uses its own interactive rabbit badge.

## Design intent

Use a few accent-coloured pixel traces entering from all four edges, with generous space around the heading and cards. The reference used branching circuit paths with square ends. Aim for a snake-like pulse travelling inward, staggered speeds and subtle scroll parallax. Keep the squares separated by 1px. Avoid a dense frame, overlapping paths, large moving heads and lines through content.

The last version generates random bends on resize and repeats pulses on those paths. For fresh routes on each pass, regenerate a lane when its tail clears the endpoint. Keep each lane within its own space. The earlier full mesh, crowded crossings and flickering trails were rejected.

## Restore

Insert this canvas immediately inside the Education section in index.html, before the heading.

```html
      <canvas class="network-border" aria-hidden="true"></canvas>
```

Append this CSS to styles.css. The existing section positioning, isolation and main overflow clipping keep the full-width canvas behind the content.

```css
/* Education traces reach the edges of the viewport. */
.network-border {
  position: absolute;
  inset: 0 auto auto 50%;
  transform: translateX(-50%);
  width: 100vw;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}
```

Insert this block in script.js immediately before the comment about CSS owning slow rotation. It uses the existing root and reducedMotion variables, the --accent theme token and the Education heading and card layout. No extra assets or dependencies.

```js
// Give each trace its own lane. The corner lanes bend towards the centre
// while the vertical traces enter through the gaps between them.
for (const canvas of document.querySelectorAll('.network-border')) {
  const ctx = canvas.getContext('2d');
  const section = canvas.parentElement;
  const cards = section.querySelector('.education-cards');
  const heading = section.querySelector('.section-heading');
  let width, height, accent, visible = false, animation = 0;
  let trails = [], lastTime = 0;
  const random = (min,max) => min + Math.random()*(max-min);

  function resizeBorder() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(2,devicePixelRatio);
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const cell = width < 680 ? 5 : 7;
    const gutter = (width-section.clientWidth)/2;
    const stacked = heading.offsetTop < cards.offsetTop && heading.offsetLeft === cards.offsetLeft;
    const top = Math.min(heading.offsetTop,cards.offsetTop);
    const bottom = height-cards.offsetTop-cards.offsetHeight;
    trails = [];

    function route(sx,sy,vertical,origin,depth,reach,start=0) {
      const points = [];
      const branches = [];
      const length = Math.floor(reach/cell);
      const room = Math.max(0,Math.min(4,Math.floor(depth/cell)-1));
      let offset = 0;
      const turn = Math.floor(length*random(.28,.5));
      for (let i=0;i<=length;i++) {
        if (i===turn) {
          const next = room;
          const direction = Math.sign(next-offset);
          if (room>=2 && i+6<length) {
            branches.push({start:points.length, length:Math.min(length-i,Math.floor(random(4,10)))});
          }
          while (offset!==next) {
            offset += direction;
            points.push([i,offset]);
          }

        }
        points.push([i,offset]);
      }
      const tail = Math.max(9,points.length*.42);
      trails.push({sx,sy,vertical,origin,cell,points,branches,tail,start,
        head:random(0,points.length),speed:random(5,9)});
    }

    for (const sx of [1,-1]) {
      for (const sy of [1,-1]) {
        const padding = sy===1 ? top : bottom;
        const band = Math.max(cell, padding-2*cell);
        const reach = width*(sx===1 ? .43 : .38);
        route(sx,sy,false,cell,band,reach);
        // Side lanes stay in the gutter and end before reaching the heading.
        route(sx,sy,true,cell,Math.max(cell,gutter-2*cell),height*.32);
        if (!stacked && sx===1) {
          const free = sy===1 ? heading.offsetTop : height-heading.offsetTop-heading.offsetHeight;
          const span = gutter+cards.offsetLeft;
          if (free>padding+cell*5) {
            route(sx,sy,true,span*.23,span*.22,free-cell*3);
          }
        }
      }
    }
    drawBorder();
  }

  function drawBorder(time = performance.now()) {
    animation = 0;
    if (!width || !height) return;
    const dt = Math.max(0,Math.min(.04,(time-lastTime)/1000));
    lastTime = time;
    const bounds = section.getBoundingClientRect();
    const scroll = reducedMotion.matches ? 0 : innerHeight/2-bounds.top-bounds.height/2;
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = accent;
    for (const trail of trails) {
      const {sx,sy,vertical,origin,cell,points,branches,tail,start} = trail;
      if (!reducedMotion.matches) trail.head = (trail.head+dt*trail.speed)%(points.length+tail);
      const parallax = Math.sin(scroll*.004)*(vertical ? .12 : .07);
      function pixel(along,across,age,opacity) {
        const u = start+along*cell;
        const v = origin+across*cell;
        const x = vertical ? v : u;
        const y = vertical ? u : v;
        const fade = Math.min(1,Math.max(0,(tail-age)/(tail*.33)));
        ctx.globalAlpha = opacity*(.13+fade*.65);
        ctx.fillRect(sx===1 ? x : width-x-cell+1,sy===1 ? y : height-y-cell+1,cell-1,cell-1);
      }
      const head = trail.head+parallax*tail;
      const [tipX,tipY] = points.at(-1);
      const endpoint = origin+tipY*cell;
      const distance = start+tipX*cell;
      const x = vertical ? endpoint : distance;
      const y = vertical ? distance : endpoint;
      ctx.globalAlpha = .55;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect((sx===1 ? x : width-x-cell+1)-1,(sy===1 ? y : height-y-cell+1)-1,cell+1,cell+1);
      points.forEach(([along,across],i) => {
        pixel(along,across,i<=head ? head-i : tail,1);
      });
      for (const branch of branches) {
        const [along,across] = points[branch.start];
        for (let i=1;i<=branch.length;i++) {
          const age = head-branch.start-i;
          pixel(along+i,across,age>=0 ? age : tail,.65);
        }
      }
    }
    ctx.globalAlpha = 1;
    if (visible && !document.hidden && !reducedMotion.matches) animation = requestAnimationFrame(drawBorder);
  }

  function refreshBorder() {
    cancelAnimationFrame(animation);
    const style = getComputedStyle(root);
    accent = style.getPropertyValue('--accent');
    drawBorder();
  }
  refreshBorder();
  const borderResize = new ResizeObserver(() => {
    cancelAnimationFrame(animation);
    resizeBorder();
  });
  borderResize.observe(canvas);
  borderResize.observe(heading);
  borderResize.observe(cards);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refreshBorder();
  }).observe(canvas);
  new MutationObserver(refreshBorder).observe(root, {attributes:true, attributeFilter:['data-theme','data-mode']});
  root.addEventListener('transitionend', e => {
    if (e.propertyName === '--accent') refreshBorder();
  });
  reducedMotion.addEventListener('change', refreshBorder);
  document.addEventListener('visibilitychange', refreshBorder);
}

```

## Verify

Run node server.mjs and open http://127.0.0.1:4173/#education. Check 320, 390, 768 and 1280px widths, both modes, palette switches and scroll. Confirm the cards remain clickable, no horizontal overflow appears, motion pauses offscreen and reduced motion stays static. Run node --test tests/*.test.mjs and git diff --check.
.
