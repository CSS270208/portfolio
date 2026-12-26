(() => {
  const button = document.querySelector('.badge');
  const canvas = button.querySelector('canvas');
  const view = canvas.getContext('2d');
  const toggle = document.querySelector('.motion-switch');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos, abs, PI} = Math;
  let scale, dark, colors, limit;
  let swing = .21, velocity = 0, twist = 0, back = false;
  let pointer, drag, moved, visible, frame, last = 0, clock = 0;
  let paused = reduced.matches;
  let resting = false;
  const rest = -.095;

  // Each mask pixel supplies the coverage and colour of one printed square.
  const height = 430;
  const suspension = 76;
  const pitch = 1.25;
  let entrance = reduced.matches ? 1 : 0;
  let entranceStart;
  const mask = document.createElement('canvas');
  mask.width = 200;
  mask.height = 280;
  const ctx = mask.getContext('2d', {willReadFrequently:true});
  // Rasterize the grid before rotating it to keep spacing even on small screens.
  const face = document.createElement('canvas');
  face.width = 624;
  face.height = 824;
  const surface = face.getContext('2d');
  surface.setTransform(2,0,0,2,312,152);
  let redrawFace = true;
  const ink = '#000', paper = '#fff', orange = '#f00';
  // Keep large squares in the portrait and finer ones for small type.
  const dots = [];
  for (let row=0; row<mask.height; row++) {
    for (let col=0; col<mask.width; col++) {
      const portrait = row>=68 && row<176 && col>=12 && col<188;
      if (portrait && (row%4 || col%4)) continue;
      const step = portrait ? 4 : 1;
      const center = Math.floor(step/2);
      dots.push({
        sample: ((row+center)*mask.width+col+center)*4,
        x:(col+step/2)*pitch-125, y:(row+step/2)*pitch-30,
        spacing:pitch*step, dx:0, dy:0, size:0, color:0, force:.52+Math.random()
      });
    }
  }
  const straps = [-1,1].map(side => ({
    side, dots:Array.from({length:23*7}, () => ({dx:0,dy:0,force:.52+Math.random()}))
  }));
  let previousMask = '';

  function rect(x,y,w,h,color,radius=0) {
    ctx.fillStyle = color;
    if (!radius) return ctx.fillRect(x,y,w,h);
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,radius);
    ctx.fill();
  }

  function label(text,x,y,font,color=paper) {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(text,x,y,198);
  }

  const action = document.querySelector('.badge-action');
  const pink = '#f0f';
  let lookX = 0, lookY = 0, aim;
  let elapsed = null, pressedAction = false;
  const ramp = (t,start,end) => Math.max(0,Math.min(1,(t-start)/(end-start)));

  function treat(t, lift, bite) {
    // Move the tip to the mouth, then advance the root through a bite mask.
    ctx.save();
    ctx.translate(35-51*lift,184-53*lift);
    ctx.rotate(.62*lift);
    const remaining = 1-bite/4;
    if (t>1.95) {
      const grow = ramp(t,1.95,2.3);
      ctx.scale(grow,grow);
    }
    ctx.beginPath();
    ctx.rect(0,-46,80,55);
    ctx.clip();
    ctx.translate(-35-70*(1-remaining),-184);
    const leaf = '#00f';
    rect(78,166,18,7,leaf);
    rect(86,156,7,12,leaf);
    rect(91,152,6,9,leaf);
    rect(93,162,12,6,leaf);
    rect(94,173,10,6,leaf);
    rect(35,179,23,6,orange);
    rect(47,174,26,11,orange);
    rect(58,168,22,17,orange);
    rect(68,161,18,24,orange,5);
    rect(66,166,5,9,ink);
    rect(76,179,5,6,ink);
    ctx.restore();

    if (t>1.48 && t<2.18) {
      const y = 98-33*ramp(t,1.48,2.18);
      rect(31,y,10,10,pink);
      rect(46,y,10,10,pink);
      rect(31,y+6,25,7,pink);
      rect(36,y+12,15,6,pink);
      rect(41,y+18,5,5,pink);
    }
  }

  function bunnyHead(x,y,gaze,nod,blink,twitch) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(.74,1);
    ctx.rotate(gaze*.13);
    ctx.translate(gaze*5,nod*3);

    // One ear stands up, the other tips outwards.
    ctx.save();
    ctx.translate(-18,-44);
    ctx.rotate(-twitch*.25);
    rect(-11,-44,23,54,paper,11);
    rect(-4,-36,10,35,pink,5);
    ctx.restore();
    ctx.save();
    ctx.translate(17,-46);
    ctx.rotate(.42+twitch*.32);
    rect(-12,-38,24,48,paper,12);
    rect(-5,-30,10,27,pink,5);
    ctx.restore();

    rect(-45,-54,90,59,paper,29);
    rect(-50,-34,100,36,paper,18);
    ctx.translate(gaze*6,nod*2);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      if (blink) {
        rect(14,-24,14,5,ink);
      } else {
        rect(14,-35,15,16,ink,5);
        rect(15,-35,6,6,paper);
      }
      rect(30,-20,11,6,pink);
      rect(0,-24,5,6,pink);
      rect(0,-18,3,6,ink);
      rect(2,-14,8,5,ink);
      rect(9,-17,4,5,ink);
      ctx.restore();
    }
    ctx.restore();

  }

  function mascot(gaze, nod, blink, twitch) {
    const t = elapsed ?? 0;
    const feeding = t>0;
    const lift = feeding ? ramp(t,.12,.66)*(1-ramp(t,1.55,1.88)) : 0;
    const bite = feeding && t<1.95 ? Math.floor(ramp(t,.65,1.5)*4) : 0;
    const chew = feeding && t>.64 && t<1.55 ? sin((t-.64)*PI*9) : 0;
    if (feeding) {
      gaze = .65*(1-lift);
      nod = .8-.7*lift;
    }
    bunnyHead(-20,145+3*chew,gaze,nod,blink || chew>.45,twitch);

    ctx.save();
    rect(-48,142,56,21,paper,9);
    ctx.translate(-20,81);
    ctx.scale(4.95,5.55);
    rect(-8.6,11.5,17.2,7,ink);
    rect(-7.5,12.8,15,4.9,paper);
    rect(-9,18,18,1,paper);
    rect(-2,13.8,1,1,ink);
    rect(-1,14.8,1,1,ink);
    rect(-2,15.8,1,1,ink);
    rect(.5,15.8,2,1,ink);
    ctx.restore();
    treat(t,lift,bite);
    const reach = 43;
    for (const side of [-1,1]) {
      const reachOut = feeding ? ramp(t,0,.15)*(1-ramp(t,.15,.65)) : 0;
      const paw = -20+side*reach+(side===1 ? 37*reachOut-9*lift : 0);
      const y = 167-(side===1 ? 25*lift : 0);
      rect(paw-10,y-13,20,26,ink,10);
      rect(paw-6,y-8,12,16,paper,6);
    }
  }

  function printFace(reverse, gaze, nod, blink) {
    const phase = clock%5.6;
    const twitch = paused ? 0 : Math.round(6*sin(PI*ramp(phase,1.2,1.8))*sin(phase*16))/6;
    const key = reverse ? 'game' : [gaze,nod,blink,twitch,Math.floor((elapsed ?? 0)*30)].join('/');
    if (key === previousMask) return;
    previousMask = key;
    redrawFace = true;
    ctx.setTransform(1/pitch,0,0,1/pitch,mask.width/2,30/pitch);
    ctx.clearRect(-125,-30,250,352);
    rect(-122,0,244,316,ink,19);
    rect(-113,9,226,298,paper,13);
    rect(-110,12,220,292,ink,10);
    rect(-26,8,52,13,paper,5);
    rect(-16,-20,32,40,ink,6);
    rect(-12,-16,24,30,paper,4);
    rect(-9,-13,18,23,ink,2);
    rect(-14,-25,28,18,ink,3);
    rect(-10,-21,20,2,paper);
    if (reverse) {
      rect(-110,224,220,80,paper,10);
      rect(-110,224,220,12,paper);
    } else {
      label('CSS.',-79,44,'bold italic 30px "Instrument Serif", serif');
      label('DEV',51,42,'bold 17px monospace');
      label('27',88,42,'bold 20px monospace');
      mascot(gaze,nod,blink,twitch);

      rect(-110,190,220,114,paper,10);
      rect(-110,190,220,12,paper);
      label('Chandra Shekhar Singhal',0,225,
        'bold 27px "Instrument Serif", serif',ink);
      label('DEVELOPER  ·  IIIT NAGPUR',0,249,
        'bold 13px monospace',ink);
      // Decorative bars with a repeating rhythm derived from the profile handle.
      let x = -92;
      for (const digit of '270208270208270208270208270208270208') {
        const width = 1.5 + Number(digit)*.5;
        rect(x,265,width,26,ink);
        x += width + 2;
      }
    }
    const pixels = ctx.getImageData(0,0,mask.width,mask.height).data;
    dots.forEach(dot => {
      const i = dot.sample;
      const red = pixels[i], green = pixels[i+1];
      // Light areas still carry small particles so the whole face deforms.
      const coverage = dot.spacing > pitch ? .86 : 1;
      dot.size = dot.spacing*coverage*Math.sqrt((1-.988*green/255)*pixels[i+3]/255);
      const blue = pixels[i+2];
      if (blue-green>80) dot.color = red>80 ? 3 : 2;
      else dot.color = red-green>80 ? 1 : 0;
    });
  }

  // Displacements stay attached to their own samples as the badge moves.
  let settling = false;
  function particle(context,dot,x,y,size,px,py,blend) {
    if (entrance < 1) {
      const row = context === surface ? y+suspension : y;
      const progress = (entrance*552-row-dot.force*30)/110;
      if (progress <= 0) return;
      if (progress < 1) {
        const travel = (1-progress)**2;
        x += (dot.force-1)*54*travel;
        y -= 42*travel;
        size *= Math.min(1,progress*2);
      }
    }
    const dx = x-px, dy = y-py;
    const distanceSquared = dx*dx+dy*dy;
    let push = 0;
    if (distanceSquared < 48*48) {
      const distance = Math.max(.1,Math.sqrt(distanceSquared));
      push = 23*dot.force*(1-distance/48)**2/distance;
    }
    const shiftX = dx*push-dot.dx, shiftY = dy*push-dot.dy;
    if (abs(shiftX)+abs(shiftY)>.025) {
      dot.dx += shiftX*blend;
      dot.dy += shiftY*blend;
      settling = true;
    } else {
      dot.dx = dx*push;
      dot.dy = dy*push;
    }
    context.fillRect(x+dot.dx-size/2,y+dot.dy-size/2,size,size);
  }

  function ribbons(pivot,top,px,py,blend) {
    view.fillStyle = colors[0];
    for (const {side,dots} of straps) {
      const start = side*108;
      const bend = side*12 + pivot*.24;
      for (let row=0;row<23;row++) {
        const t = row/22;
        const x = start*(1-t)+pivot*t+bend*sin(t*PI);
        const y = t*(top-12);
        for (let col=0;col<7;col++) {
          const size = col===3 ? 1.1 : 2.8;
          particle(view,dots[row*7+col],x+(col-3)*3.35,y,size*Math.min(1,t*4),px,py,blend);
        }
      }
    }
  }

  const controls = document.querySelector('.run-controls');
  const runToggle = controls.querySelector('.run-toggle');
  const runStatus = document.querySelector('.run-status');
  const recordKey = 'portfolio-carrot-run-best';
  let high = 0;
  function loadHigh() {
    try {
      const value = Number(localStorage.getItem(recordKey));
      if (Number.isSafeInteger(value)) high = Math.max(high,value);
    } catch { /* Storage can be disabled in private browsing. */ }
  }
  let runState = 'ready', score, distance, jumpTime, obstacles, flash;
  const playerX = -62;
  const floor = 205;
  const airTime = .82;
  function jumpHeight() {
    const phase = jumpTime/airTime;
    return 4*82*phase*(1-phase);
  }
  function resetRun() {
    loadHigh();
    score = distance = jumpTime = flash = 0;
    obstacles = [{x:84, carrots:[0], spikes:1}];
  }
  function setRunState(state) {
    runState = state;
    const labels = {ready:'Start',running:'Pause',paused:'Resume',over:'Retry'};
    runToggle.textContent = labels[state];
    button.setAttribute('aria-label','Carrot Run. '+(state==='running'?'Jump':labels[state]));
    runStatus.textContent = (state==='over'?'Game over. ':'')+'Score '+score+'. High score '+high+'.';
    requestDraw();
  }
  function playRun() {
    if (runState==='running') {
      if (!jumpTime) jumpTime = .001;
    } else {
      if (runState==='over') resetRun();
      setRunState('running');
    }
  }
  runToggle.onclick = () => {
    if (runState==='running') setRunState('paused');
    else playRun();
    button.focus({preventScroll:true});
  };
  controls.querySelector('.run-exit').onclick = () => {
    flip();
    button.focus({preventScroll:true});
  };
  button.closest('.hero-art').addEventListener('keydown',e => {
    if (back && e.key==='Escape') {
      flip();
      button.focus({preventScroll:true});
    }
  });

  function advanceRun(dt) {
    const travel = Math.min(185,112+distance*.024)*dt;
    distance += travel;
    if (jumpTime) {
      jumpTime += dt;
      if (jumpTime>=airTime) jumpTime = 0;
    }
    flash = Math.max(0,flash-dt);
    const lift = jumpHeight();
    for (const obstacle of obstacles) {
      obstacle.x -= travel;
      const gap = abs(obstacle.x-playerX);
      for (let i=obstacle.carrots.length-1;i>=0;i--) {
        const offset = obstacle.carrots[i];
        if (lift<=55 || abs(obstacle.x+offset-playerX)>=22) continue;
        obstacle.carrots.splice(i,1);
        flash = .42;
        score++;
        if (score>high) {
          loadHigh();
          high = Math.max(score,high);
          try { localStorage.setItem(recordKey,String(high)); } catch { /* In-memory best. */ }
        }
        runStatus.textContent = 'Score '+score+'. High score '+high+'.';
      }
      if (gap < (obstacle.spikes===2 ? 22 : 14) && lift<18) {
        setRunState('over');
        return;
      }
    }
    const lastObstacle = obstacles[obstacles.length-1];
    if (lastObstacle.x<0) {
      // Even at peak speed, leave enough room to land before the next jump.
      const double = distance>600 && Math.random()<.45;
      obstacles.push({
        x:lastObstacle.x+202+Math.random()*58,
        carrots:double || Math.random()<.3 ? [-17,17] : [0],
        spikes:double ? 2 : 1
      });
    }
    if (obstacles[0].x < -135) obstacles.shift();
  }

  // Use the badge's pixel mask for both portraits and running frames.
  function drawRunner() {
    const phase = distance*.16;
    const jumping = jumpTime>0;
    const stride = jumping ? -1 : sin(phase);
    const bounce = jumping ? 0 : abs(stride)*3;
    const jump = jumpTime/airTime;
    const y = floor-jumpHeight();
    const earTilt = jumping ? .9*cos(PI*jump) : stride*.38;
    ctx.setTransform(.2,0,0,.2,10,20);
    ctx.clearRect(-50,-100,100,110);
    bunnyHead(0,0,.55,jumping ? .7-jump : 0,false,earTilt);
    const pixels = ctx.getImageData(0,0,20,21).data;
    view.save();
    view.translate(playerX,y-bounce);
    view.rotate(jumping ? (jump-.5)*.32 : .06);
    view.fillStyle = colors[0];
    view.fillRect(-10,-17,20,13);
    view.fillRect(-16,-12,7,7);
    view.fillRect(-10+stride*6,-6,10,6);
    view.fillRect(2-stride*6,-6,10,6);
    view.fillRect(9+stride*2,-16,6,6);
    for (let i=0;i<pixels.length;i+=4) {
      if (pixels[i+3]<100 || pixels[i]<110) continue;
      view.fillStyle = pixels[i+1]<110 ? colors[3] : colors[0];
      view.fillRect((i/4%20)*2-20,Math.floor(i/80)*2-53,2,2);
    }
    view.restore();
  }
  const carrot = ['   gg g','    gg ','  ooogg',' ooooo ',' oo o  ','ooo    ','o      '];
  function sprite(rows,x,y,unit) {
    const palette = {'#':colors[0],p:colors[3],o:colors[1],g:colors[2],'.':colors[4]};
    rows.forEach((row,j) => {
      for (let i=0;i<row.length;i++) {
        if (row[i]===' ') continue;
        view.fillStyle = palette[row[i]];
        view.fillRect(x+i*unit,y+j*unit,unit-.35,unit-.35);
      }
    });
  }
  function runLabel(text,x,y,size,color=colors[0]) {
    view.fillStyle = color;
    view.textAlign = 'center';
    view.font = 'bold '+size+'px monospace';
    view.fillText(text,x,y,196);
  }
  function drawRun() {
    const [accent,,,,paperColor] = colors;
    view.save();
    view.beginPath();
    view.rect(-110,26,220,274);
    view.clip();
    view.fillStyle = paperColor;
    view.fillRect(-110,28,220,196);
    runLabel('CARROT RUN',0,49,19);
    view.fillStyle = accent;
    if (!reduced.matches && runState==='running') {
      view.globalAlpha = .18;
      for (let i=0;i<3;i++) {
        const x = 130-((distance*.19+i*102)%306);
        const y = 65+i*33;
        view.fillRect(x,y,36,5);
        view.fillRect(x+6,y-5,24,5);
        view.fillRect(x+12,y-10,9,5);
      }
      view.globalAlpha = 1;
    }
    view.fillRect(-110,floor,220,3);
    for (let i=0;i<17;i++) {
      view.fillRect(-110+(i*14-distance%14),floor+7,7,3);
    }
    for (const obstacle of obstacles) {
      if (runState==='running') {
        for (const offset of obstacle.carrots) sprite(carrot,obstacle.x+offset-14,95,4);
      }
      view.fillStyle = accent;
      for (let i=0;i<obstacle.spikes;i++) {
        const center = obstacle.x+(i-(obstacle.spikes-1)/2)*20;
        for (let row=0;row<5;row++) {
          view.fillRect(center-2-row*2,floor-20+row*4,4+row*4,4);
        }
      }
    }
    drawRunner();
    if (flash>0 && runState==='running') runLabel('+1',playerX+28,65+flash*35,16);
    if (runState!=='running') {
      const prompt = {ready:'Tap to start',paused:'Tap to resume',over:'Tap to retry'};
      view.fillStyle = accent;
      view.fillRect(-96,63,192,63);
      runLabel(runState==='over'?'GAME OVER':runState==='paused'?'PAUSED':'JUMP THE SPIKES',0,88,17,paperColor);
      runLabel(prompt[runState],0,113,17,paperColor);
      sprite(carrot,18,137,4);
    }
    runLabel('SCORE',-54,248,15);
    runLabel('BEST',54,248,15);
    runLabel(String(score),-54,283,30);
    runLabel(String(high),54,283,30);
    view.restore();
  }

  function requestDraw() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }
  function draw(time) {
    frame = 0;
    if (!visible) return;
    const dt = Math.min(.035,(time-last)/1000);
    last = time;
    if (entrance < 1) {
      // Keep the reveal on time even when the first frames are slow.
      entranceStart ??= time;
      entrance = paused || drag || back ? 1 : Math.min(1,(time-entranceStart)/950);
      redrawFace = true;
    }
    if (!paused) clock += dt;
    if (elapsed !== null) {
      elapsed += dt;
      if (elapsed >= 2.35) elapsed = null;
    }
    if (back) {
      velocity = 0;
      swing *= reduced.matches ? 0 : Math.exp(-12*dt);
      if (abs(swing)<.001) swing = 0;
      resting = swing === 0;
      if (runState === 'running') advanceRun(dt);
    } else if (!drag && !resting) {
      // A damped pendulum after release, with a much lighter idle sway.
      const breeze = paused ? 0 : .046*sin(clock*1.84)+.014*sin(clock*2.73);
      velocity -= (24*sin(swing-rest-breeze)+3.2*velocity)*dt;
      swing += velocity*dt;
      if (abs(swing)>limit) {
        swing = Math.sign(swing)*limit;
        velocity *= -.15;
      }
      if (paused && (reduced.matches || (abs(velocity)<.005 && abs(swing-rest)<.003))) {
        swing = rest;
        velocity = 0;
        resting = true;
      }
    }
    const goal = back ? PI : 0;
    twist += (goal-twist)*(reduced.matches ? 1 : 1-Math.exp(-11*dt));
    if (abs(goal-twist)<.002) twist = goal;
    view.resetTransform();
    view.clearRect(0,0,canvas.width,canvas.height);
    view.setTransform(scale,0,0,scale,canvas.width/2,0);
    const pivot = -84*sin(swing);
    const top = suspension-84*(1-cos(swing));
    view.globalAlpha = .25*Math.max(0,(entrance-.8)*5);
    view.fillStyle = colors[0];
    for (let i=-26;i<=26;i++) {
      for (let j=-3;j<=3;j++) {
        const radius = 3.4*Math.max(0,1-(i/27)**2-(j/3.5)**2);
        view.fillRect(pivot*1.65+i*5,413+j*3,radius,radius);
      }
    }
    view.globalAlpha = 1;
    settling = false;
    const blend = 1-Math.exp(-(pointer?26:13)*dt);
    const active = !back && pointer && !reduced.matches && elapsed === null && !overAction(pointer);
    const cursorX = active ? pointer.x : -1000;
    const cursorY = active ? pointer.y : -1000;
    ribbons(pivot,top,cursorX,cursorY,blend);
    view.translate(pivot,top);
    view.rotate(swing);
    const squeeze = Math.max(.025,abs(cos(twist)));
    view.scale(squeeze,1);
    const dx = cursorX-pivot, dy = cursorY-top;
    const px = (dx*cos(swing)+dy*sin(swing))/squeeze;
    const py = dy*cos(swing)-dx*sin(swing);
    const target = reduced.matches || back ? null : pointer || aim;
    const clamp = value => Math.max(-1,Math.min(1,value));
    const horizontal = target ? clamp((target.x-pivot+12)/145) : 0;
    const vertical = target ? clamp((target.y-top-125)/110) : 0;
    const ease = reduced.matches ? 1 : 1-Math.exp(-14*dt);
    lookX += (horizontal-lookX)*ease;
    lookY += (vertical-lookY)*ease;
    if (abs(horizontal-lookX)+abs(vertical-lookY)>.01) settling = true;
    printFace(twist>PI/2,Math.round(lookX*12)/12,Math.round(lookY*8)/8,
      !paused && (clock%4.7>4.52 || abs(clock%9.4-4.95)<.075));
    if (redrawFace || active) {
      surface.clearRect(-156,-76,312,412);
      let color = 0;
      surface.fillStyle = colors[0];
      for (const dot of dots) {
        if (!dot.size) continue;
        if (dot.color!==color) {
          color = dot.color;
          surface.fillStyle = colors[color];
        }
        particle(surface,dot,dot.x,dot.y,dot.size,px,py,blend);
      }
      redrawFace = settling || active;
    }
    view.imageSmoothingQuality = 'high';
    view.drawImage(face,-156,-76,312,412);
    if (twist>PI/2) drawRun();
    if (runState==='running' || elapsed !== null || (!back && !paused) ||
        twist!==goal || (!drag && !resting) || settling) requestDraw();
  }

  function refresh() {
    const ratio = Math.max(2,Math.min(3,devicePixelRatio));
    canvas.width = Math.round(canvas.clientWidth*ratio);
    canvas.height = Math.round(canvas.clientHeight*ratio);
    scale = canvas.height/height;
    limit = Math.min(.36, (canvas.width/scale/2-126)/400);
    const style = getComputedStyle(document.documentElement);
    dark = document.documentElement.dataset.mode === 'dark';
    redrawFace = true;
    colors = [style.getPropertyValue('--accent'), '#ff851b', dark ? '#35652e' : '#b4e76a', dark ? '#ffae87' : '#ffb3a2', style.getPropertyValue('--paper')];
    requestDraw();
  }
  function pause(value) {
    resting = false;
    paused = value;
    toggle.textContent = paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label',paused?'Start motion':'Pause motion');
    requestDraw();
  }
  function point(e) {
    const box = canvas.getBoundingClientRect();
    return {x:(e.clientX-box.left-box.width/2)*height/box.height,y:(e.clientY-box.top)*height/box.height};
  }
  const hero = button.closest('.hero');
  hero.addEventListener('pointermove', e => {
    if (back || e.pointerType !== 'mouse' || reduced.matches) return;
    aim = point(e);
    requestDraw();
  });
  hero.addEventListener('pointerleave', () => {
    aim = null;
    requestDraw();
  });
  // Invert the badge transform so the targets follow the swing at every size.
  function overAction(point) {
    const dx = point.x+84*sin(swing);
    const dy = point.y-suspension+84*(1-cos(swing));
    const x = (dx*cos(swing)+dy*sin(swing))/Math.max(.025,abs(cos(twist)));
    const y = dy*cos(swing)-dx*sin(swing);
    return abs(x-70)<40 && abs(y-170)<27;
  }
  function interact() {
    if (elapsed !== null) return;
    elapsed = reduced.matches ? 1.58 : 0;
    requestDraw();
  }
  action.onclick = interact;
  button.onpointerdown = e => {
    if (back || !e.isPrimary || e.button!==0) return;
    button.setPointerCapture(e.pointerId);
    drag = {...point(e),angle:swing,time:e.timeStamp};
    pressedAction = overAction(drag);
    resting = false;
    moved = false;
    velocity = 0;
  };
  button.onpointermove = e => {
    if (back || !e.isPrimary || (e.pointerType==='touch' && !drag)) return;
    pointer = point(e);
    button.style.cursor = drag ? "grabbing" : overAction(pointer) ? "pointer" : "grab";
    if (drag) {
      const dx = pointer.x-drag.x;
      if (Math.hypot(dx,pointer.y-drag.y)>6) moved = true;
      const next = Math.max(-limit,Math.min(limit,drag.angle-dx/285));
      const elapsed = Math.max(8,e.timeStamp-drag.time);
      const speed = (next-swing)*1000/elapsed;
      velocity = .45*velocity+.55*Math.max(-1.2,Math.min(1.2,speed));
      drag.time = e.timeStamp;
      swing = next;
    }
    requestDraw();
  };
  button.onlostpointercapture = e => {
    if (drag && e.timeStamp-drag.time>80) velocity = 0;
    drag = pointer = null;
    requestDraw();
  };
  button.onpointerleave = () => {
    pointer = null;
    requestDraw();
  };
  button.onclick = e => {
    if (back) {
      playRun();
      return;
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
    button.style.cursor = '';
    button.classList.toggle('is-game',back);
    document.querySelector('#badge-help').hidden = toggle.hidden = back;
    controls.hidden = !back;
    button.setAttribute('aria-describedby',back?'run-help':'badge-help');
    if (back) {
      aim = null;
      resetRun();
      setRunState('ready');
    } else {
      if (runState==='running') setRunState('paused');
      button.setAttribute('aria-label','Chandra Shekhar Singhal, developer at IIIT Nagpur. Flip to Carrot Run');
    }
    resting = false;
    if (!reduced.matches) velocity = -.75;
    requestDraw();
  }
  button.onkeydown = e => {
    if (back) {
      if (['ArrowUp',' ','Enter'].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) playRun();
      }
      return;
    }
    if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
    e.preventDefault();
    resting = false;
    velocity = e.key==='ArrowLeft'?1.6:-1.6;
    requestDraw();
  };
  toggle.onclick = () => pause(!paused);
  reduced.onchange = () => pause(reduced.matches);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && runState==='running') setRunState('paused');
    requestDraw();
  }).observe(canvas);
  new ResizeObserver(refresh).observe(canvas);
  new MutationObserver(refresh).observe(document.documentElement,
    {attributes:true,attributeFilter:['data-theme','data-mode']});
  document.fonts.ready.then(() => {
    previousMask = '';
    requestDraw();
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden && runState==='running') setRunState('paused');
    requestDraw();
  });
  pause(paused);
  refresh();
})();

// Smaller pixel illustrations share the badge palette and only animate on demand.
(() => {
  const sprites = {
    gamepad: [
      '           ####         ',
      '          ##  ##        ',
      '          ##            ',
      '    ################    ',
      '   ##..............##   ',
      '  ##....########....##  ',
      '  #..##..........oo..#  ',
      ' ##..##..........oo..## ',
      ' #.######......oo.....# ',
      ' #.######......oo.....# ',
      ' #...##...####........# ',
      '##...##............#..##',
      '#......############....#',
      '#.....##          ##...#',
      '##...##            ##.##',
      ' #####              ### '
    ],
    letter: [
      '          ##          ',
      '        ######        ',
      '      ####..####      ',
      '    ####......####    ',
      '  ####..........####  ',
      '###...ooo....ooo...###',
      '####.oooooooooooo.####',
      '##.###oooooooooo###.##',
      '##...###oooooo###...##',
      '##.....###oo###.....##',
      '##.......####.......##',
      '##.....###..###.....##',
      '##...###......###...##',
      '##.###..........###.##',
      '####..............####',
      '######################'
    ]
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const canvas of document.querySelectorAll('[data-art]')) {
    const host = canvas.parentElement;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    const rows = sprites[canvas.dataset.art];
    const dots = [];
    rows.forEach((row,y) => {
      [...row].forEach((pixel,x) => {
        if (pixel === ' ') return;
        for (let i=0;i<4;i++) {
          dots.push({
            x:(x-row.length/2)*10+(i%2)*5,
            y:(y-rows.length/2)*10+Math.floor(i/2)*5,
            pixel, phase:Math.random()*Math.PI*2
          });
        }
      });
    });
    let frame, start, palette;
    function draw(time) {
      const progress = reduced.matches || !start ? 1 : Math.min(1,(time-start)/760);
      const lift = progress === 1 ? 0 : Math.sin(progress*Math.PI);
      ctx.resetTransform();
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.translate(160,112-17*lift);
      ctx.rotate((canvas.dataset.art==='letter' ? .12 : -.12)+lift*.22);
      for (const dot of dots) {
        const scatter = lift*lift*(dot.pixel==='o'?17:5);
        ctx.fillStyle = palette[dot.pixel];
        ctx.fillRect(dot.x+Math.cos(dot.phase)*scatter,dot.y+Math.sin(dot.phase)*scatter,4.3,4.3);
      }
      if (progress<1) frame = requestAnimationFrame(draw);
      else start = 0;
    }
    function refresh() {
      const style = getComputedStyle(host);
      palette = {'#':style.getPropertyValue('--accent'), '.':style.getPropertyValue('--paper'), o:style.getPropertyValue('--stamp')};
      cancelAnimationFrame(frame);
      draw(performance.now());
    }
    function play() {
      if (start || reduced.matches) return;
      start = performance.now();
      frame = requestAnimationFrame(draw);
    }
    host.addEventListener('pointerenter',play);
    host.addEventListener('click',play);
    host.addEventListener('focus',play);
    new MutationObserver(refresh).observe(document.documentElement,
      {attributes:true,attributeFilter:['data-theme','data-mode']});
    refresh();
  }
})();
