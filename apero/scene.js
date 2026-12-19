const spritzScene = (() => {
  const box = document.createElement('div'),
    canvas = document.createElement('canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  box.className = 'scene';
  box.innerHTML =
    '<button type="button" class="clinkButton" title="Gläser anstossen" aria-label="Gläser anstossen"><span class="clink"></span>Anstossen</button><button type="button" class="soundButton" aria-label="Ton beim Anstossen"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M11 4 5.5 9H2v6h3.5l5.5 5Z"/><path class="off" d="m16 9 6 6m-6 0 6-6"/><path class="on" d="M15 8q4 4 0 8m3.4-11.5q7.6 7.5 0 15"/></svg></button>';
  const button = box.firstElementChild,
    speaker = box.lastElementChild;
  canvas.setAttribute('aria-hidden', 'true');
  box.prepend(canvas);
  let gl,
    program,
    ready = false,
    started = false,
    visible = false,
    hero = null;
  let frame,
    last = 0,
    time = 0,
    lastClink = -10,
    pointer = null,
    targetX = 0,
    targetY = 0,
    x = 0,
    y = 0,
    vx = 0,
    vy = 0,
    drag = 0,
    oldX,
    slow = false;
  // Seconds from pickup through impact to set-down.
  const impactTime = 1.25,
    duration = 4.2;
  function smooth(a, b, t) {
    const f = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return f * f * (3 - 2 * f);
  }
  function shot(t) {
    const hit = Math.max(t - impactTime, 0);
    const setDown = Math.max(t - 3.215, 0);
    // Accelerate to contact, recoil, stop the rebound short of a second strike.
    const arrive = 1 - Math.cos(1.5707963 * Math.pow(Math.max(0, Math.min(1, (t - 0.32) / 0.93)), 1.5));
    const recoil = Math.max(0, hit - 0.046);
    const contact =
      (arrive -
        0.42 * (1 - Math.exp(-5.85 * recoil)) -
        0.136 * Math.sin(9.7 * recoil) * Math.exp(-2.42 * recoil)) *
      (1 - smooth(1.87, 3.14, t));
    const surge =
      -0.16 * Math.sin(5.3 * (t - 0.36)) * smooth(0.36, 0.8, t) * (1 - smooth(0.95, 1.31, t));
    const wave =
      surge +
      1.09 * Math.sin(10.58 * hit) * Math.exp(-1.62 * hit) -
      0.32 * Math.sin(17.5 * setDown) * Math.exp(-4.41 * setDown);
    return [contact, wave];
  }
  // Software renderers use the same shader sampled along an orbit, and a
  // continuous shot rendered at 30 fps. Leave film data off the initial path.
  let atlas,
    ctx,
    previousFrame = -1,
    draggingLift = 0,
    slowFrames = 0;
  const portrait = matchMedia('(max-aspect-ratio: 5/6)');
  const format = () => (portrait.matches ? 'port' : 'land');
  portrait.addEventListener('change', () => {
    if (!atlas) return;
    stopShot();
    film.removeAttribute('src');
    film.load();
    loadOrbit();
  });
  function loadOrbit() {
    box.classList.remove('moving', 'baked');
    const image = new Image();
    atlas = image;
    image.onload = () => {
      if (atlas !== image) return;
      ctx.canvas.width = image.naturalWidth / 5;
      ctx.canvas.height = image.naturalHeight / 5;
      previousFrame = -1;
      run();
    };
    image.src = 'assets/turn-' + format() + '.webp';
  }
  const film = document.createElement('video');
  film.playsInline = true;
  film.muted = true;
  film.preload = 'none';
  film.setAttribute('aria-hidden', 'true');
  film.disablePictureInPicture = true;
  film.className = 'cinema';
  const sound = new Audio();
  sound.preload = 'none';
  let audible = false,
    waiting = false;
  const setSound = (on) => {
    audible = on;
    film.muted = !on;
    sound.muted = !on;
    speaker.setAttribute('aria-pressed', String(on));
    speaker.title = on ? 'Ton ausschalten' : 'Mit Ton anstossen';
  };
  setSound(false);
  const finished = () => {
    waiting = false;
    film.classList.remove('rolling');
    box.classList.remove('toasting');
    lastClink = -10;
    run();
  };
  film.onplaying = () => {
    waiting = false;
    film.classList.add('rolling');
    box.classList.add('toasting');
    run();
  };
  film.onended = finished;
  film.onerror = finished;
  film.onpause = () => {
    if (!film.ended && !waiting && film.isConnected && film.paused) finished();
  };
  function startFilm(offset = 0) {
    if (!film.src || film.error) film.src = 'assets/cheers-' + format() + '.mp4';
    waiting = true;
    film.currentTime = offset;
    film.play().catch(() => {
      if (!waiting) return;
      if (!film.muted) {
        setSound(false);
        film.play().catch(finished);
      } else finished();
    });
  }
  function useFrames() {
    if (atlas) return;
    ready = false;
    box.classList.remove('playing');
    const layer = document.createElement('canvas');
    layer.className = 'precomputed';
    layer.setAttribute('aria-hidden', 'true');
    ctx = layer.getContext('2d', { alpha: false });
    box.prepend(layer);
    canvas.before(film);
    loadOrbit();
    if (time - lastClink < duration) {
      sound.pause();
      startFilm(Math.max(0, time - lastClink));
    }
    run();
  }
  function previewFrames(a) {
    if (!atlas.complete || !atlas.naturalWidth || ctx.canvas.width * 5 !== atlas.naturalWidth) return;
    const direction = clamp(x - 0.14 * y);
    // Let the high-resolution render show at rest. Do not interpolate two
    // neighbouring camera angles indefinitely on software rasterizers.
    const offset = 12 * direction;
    const away = a < 0.17 ? 1 - smooth(0, 0.17, a) : smooth(3.94, 4.2, a);
    const blend = Math.round((12 + offset * away) * 16) / 16;
    if (previousFrame === blend) return;
    previousFrame = blend;
    const idx = Math.floor(blend);
    const { width: w, height: h } = ctx.canvas;
    const tile = (n) => ctx.drawImage(atlas, (n % 5) * w, Math.floor(n / 5) * h, w, h, 0, 0, w, h);
    tile(idx);
    if (blend > idx) {
      ctx.globalAlpha = blend - idx;
      tile(idx + 1);
      ctx.globalAlpha = 1;
    }
    box.classList.add('baked');
    box.classList.toggle('moving', Math.abs(blend - 12) > 0.05);
  }
  const uni = {};
  const clamp = (a) => Math.min(1, Math.max(-1, a));
  function shader(type, text) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text.trim());
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  async function texture(src, i, name) {
    const img = new Image();
    img.src = 'assets/' + src + '.webp';
    await img.decode();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i === 4 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, i === 4 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, name), i);
  }
  async function setup() {
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) return useFrames();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (
      info &&
      /SwiftShader|llvmpipe|Software Rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    )
      return useFrames();
    program = gl.createProgram();
    shader(
      gl.VERTEX_SHADER,
      `#version 300 es
    void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`,
    );
    shader(gl.FRAGMENT_SHADER, spritzShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    for (const k of ['size', 'tilt', 'seconds', 'toast', 'wave', 'lift', 'cue'])
      uni[k] = gl.getUniformLocation(program, k);
    await Promise.all([
      texture('lugano', 0, 'lake'),
      texture('orange', 1, 'fruit'),
      texture('spritz-ice', 2, 'liqueur'),
      texture('dew', 3, 'dew'),
      texture('lago', 4, 'ripples'),
      texture('vertical', 5, 'vertical'),
    ]);
    if (atlas) return;
    ready = true;
    resize();
  }
  function resize() {
    if (!ready || !box.clientWidth) return;
    const ratio = Math.min(
      slow ? 1 : 2.25,
      (slow ? 900 : 1900) / Math.max(box.clientWidth, box.clientHeight),
      Math.max(1.65, devicePixelRatio),
    );
    canvas.width = Math.round(box.clientWidth * ratio);
    canvas.height = Math.round(box.clientHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uni.size, canvas.width, canvas.height);
    run();
  }
  function draw(now) {
    frame = null;
    if (!visible || !hero || document.hidden) return;
    const elapsed = now - last;
    const interacting =
      pointer !== null ||
      Math.abs(x - targetX) + Math.abs(y - targetY) > 0.012 ||
      time - lastClink < duration;
    if (!reduce.matches && elapsed < (atlas || !interacting ? 30 : 15)) {
      run();
      return;
    }
    if (ready && !reduce.matches && last) {
      slowFrames = elapsed > 65 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 6) {
        if (!slow) {
          slow = true;
          slowFrames = 0;
          resize();
        } else useFrames();
      }
    }
    const dt = Math.max(0, Math.min(0.085, elapsed * 0.001));
    last = now;
    time += dt;
    const a = waiting ? 0 : atlas && !film.paused ? film.currentTime : time - lastClink;
    const response = 1 - Math.exp(-dt * 8);
    vx += (targetX - x) * response;
    vy += (targetY - y) * response;
    vx *= Math.exp(-dt * 14);
    vy *= Math.exp(-dt * 14);
    x += (targetX - x) * response + vx * dt * 6;
    y += (targetY - y) * response + vy * dt * 6;
    if (atlas) previewFrames(a);
    else if (ready) {
      const sync = audible && !sound.paused && sound.readyState >= 2 ? sound.currentTime : a;
      const cue = sync < duration ? sync : 0;
      box.classList.toggle('toasting', cue > 0 && cue < 3.04);
      const [toast, surge] = shot(cue);
      const wave = surge + clamp(vx * 1.25) * 0.6 * (1 - smooth(0, 0.76, cue));
      gl.uniform1f(uni.cue, cue);
      gl.uniform2f(uni.tilt, clamp(x + (reduce.matches ? 0 : 0.105 * Math.sin(time * 0.65))), clamp(y));
      gl.uniform1f(uni.seconds, reduce.matches ? 0.36 + cue : time + 0.36);
      gl.uniform1f(uni.toast, toast);
      gl.uniform1f(uni.wave, wave);
      draggingLift += ((pointer !== null ? 1 : 0) - draggingLift) * response;
      gl.uniform1f(uni.lift, draggingLift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      box.classList.add('playing');
    }
    if (
      (!reduce.matches && !atlas) ||
      !sound.paused ||
      a < duration ||
      Math.abs(x - targetX) + Math.abs(y - targetY) > 0.005
    )
      run();
  }
  function run() {
    if (!frame && visible && !document.hidden && hero) frame = requestAnimationFrame(draw);
  }
  function cheers() {
    if (!hero || waiting || time - lastClink < duration || !film.paused) return;
    lastClink = time;
    last = performance.now();
    if (atlas) startFilm();
    else if (audible) {
      if (!sound.src) sound.src = 'assets/cin-cin.mp3';
      sound.currentTime = 0;
      sound.play().catch(() => setSound(false));
    }
    run();
  }
  button.onclick = cheers;
  speaker.onclick = () => {
    setSound(!audible);
    if (!audible) return;
    if (time - lastClink >= duration) cheers();
    else if (!atlas) {
      if (!sound.src) sound.src = 'assets/cin-cin.mp3';
      sound.currentTime = time - lastClink;
      sound.play().catch(() => setSound(false));
    }
  };
  function stopShot() {
    if (time - lastClink < duration || !film.paused || waiting) {
      sound.pause();
      film.pause();
      finished();
    }
  }
  function move(e) {
    if (e.target.closest('button')) {
      leave();
      return;
    }
    const r = box.getBoundingClientRect();
    targetX = clamp(((e.clientX - r.left) / r.width - 0.5) * 2.85);
    targetY = clamp(0.99 - ((e.clientY - r.top) / r.height) * 2);
    if (pointer !== null) drag = Math.max(drag, Math.abs(e.clientX - oldX));
    run();
  }
  function leave() {
    if (pointer === null) {
      targetX = targetY = 0;
      run();
    }
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    oldX = e.clientX;
    drag = 0;
    canvas.setPointerCapture(pointer);
    move(e);
  };
  canvas.onpointerup = (e) => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (drag < 12) cheers();
    if (e.pointerType !== 'mouse' || !canvas.matches(':hover')) leave();
    run();
  };
  canvas.onpointercancel = () => {
    pointer = null;
    leave();
  };
  const io = new IntersectionObserver((items) => {
    visible = items.at(-1).isIntersecting;
    if (!visible) stopShot();
    run();
  });
  io.observe(box);
  new ResizeObserver(resize).observe(box);
  document.addEventListener('visibilitychange', () => (document.hidden ? stopShot() : run()));
  reduce.addEventListener('change', run);
  canvas.onwebglcontextlost = (e) => {
    e.preventDefault();
    useFrames();
  };
  function mount(el) {
    hero = el;
    if (!el) {
      stopShot();
      pointer = null;
      leave();
      return;
    }
    el.prepend(box);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    if (!started) {
      started = true;
      setup().catch((e) => {
        console.warn(e);
        useFrames();
      });
    } else {
      run();
    }
  }
  return { mount, cheers };
})();
