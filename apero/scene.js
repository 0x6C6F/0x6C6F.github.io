const spritzScene = (() => {
  const box = document.createElement('div'),
    canvas = document.createElement('canvas');
  const frameCounts = [35, 20];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  box.className = 'scene';
  box.innerHTML =
    '<button type="button" class="clinkButton" title="Gläser anstossen" aria-label="Gläser anstossen"><span class="clink"></span>Anstossen</button><div class="sparkles" aria-hidden="true"></div>';
  const button = box.firstElementChild,
    sparks = box.lastElementChild;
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
    fired = true,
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
  // WebGL frames rendered ahead of time for software rasterizers and older phones.
  let atlas,
    ctx,
    previousFrame = -1,
    draggingLift = 0,
    slowFrames = 0;
  function useFrames() {
    if (atlas) return;
    ready = false;
    box.classList.remove('playing');
    const layer = document.createElement('canvas');
    layer.width = 768;
    layer.height = 384;
    layer.className = 'precomputed';
    layer.setAttribute('aria-hidden', 'true');
    ctx = layer.getContext('2d', { alpha: false });
    box.prepend(layer);
    atlas = [new Image(), new Image()];
    atlas.forEach((img, i) => {
      img.onload = () => {
        previousFrame = -1;
        run();
      };
      img.src = 'assets/' + (i ? 'toast' : 'orbit') + '.webp?v=3';
    });
    run();
  }
  // A glass accelerates into contact, then bounces back before settling.
  function toastPhase(age) {
    if (age <= 0) return 0;
    if (age < 0.36) return 1 - Math.cos(((Math.PI / 2) * age) / 0.36);
    if (age < 0.415) return 1;
    const t = (age - 0.415) / 0.71;
    if (t >= 1) return 0;
    return (1 - t) ** 2 * (0.93 + 0.07 * Math.cos(13 * t));
  }
  function previewFrames(a) {
    const direction = clamp(x - 0.14 * y);
    const idle = reduce.matches ? 0 : Math.sin(time * 1.03) * 0.122;
    const middle = (frameCounts[0] - 1) / 2;
    const offset = middle * clamp(direction + idle * (1 - Math.abs(direction)));
    const back = Math.min(1, Math.max(0, (a - 1.325) / 0.36));
    const away = a < 0.2 ? Math.cos(((a / 0.2) * Math.PI) / 2) ** 2 : back * back * (3 - 2 * back);
    const phase = toastPhase(a - 0.2);
    const sheet = phase > 0 ? 1 : 0;
    const img = atlas[sheet],
      cols = sheet ? 4 : 5;
    if (!img.complete || !img.naturalWidth) return;
    const pct = sheet ? (frameCounts[1] - 1) * phase : middle + offset * away;
    const blend = Math.round(pct * 12) / 12;
    const idx = Math.floor(blend);
    if (previousFrame === blend + sheet * frameCounts[0]) return;
    previousFrame = blend + sheet * frameCounts[0];
    ctx.drawImage(img, (idx % cols) * 768, Math.floor(idx / cols) * 384, 768, 384, 0, 0, 768, 384);
    if (blend > idx) {
      ctx.globalAlpha = blend - idx;
      ctx.drawImage(
        img,
        ((idx + 1) % cols) * 768,
        Math.floor((idx + 1) / cols) * 384,
        768,
        384,
        0,
        0,
        768,
        384,
      );
      ctx.globalAlpha = 1;
    }
    box.classList.add('baked');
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
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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
    for (const k of ['size', 'tilt', 'seconds', 'toast', 'wave', 'lift'])
      uni[k] = gl.getUniformLocation(program, k);
    await Promise.all([
      texture('lugano', 0, 'lake'),
      texture('orange', 1, 'fruit'),
      texture('spritz-ice', 2, 'liqueur'),
    ]);
    ready = true;
    resize();
  }
  function resize() {
    if (!ready || !box.clientWidth) return;
    const ratio = Math.min(
      slow ? 1 : 2.25,
      (slow ? 730 : 1600) / box.clientWidth,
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
      time - lastClink < 1.6;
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
    const dt = Math.min(0.085, elapsed * 0.001);
    last = now;
    time += dt;
    const a = time - lastClink;
    const toast = toastPhase(a);
    if (!fired && a >= (atlas ? 0.56 : 0.36)) {
      burst();
      fired = true;
    }
    const response = 1 - Math.exp(-dt * 8);
    vx += (targetX - x) * response;
    vy += (targetY - y) * response;
    vx *= Math.exp(-dt * 14);
    vy *= Math.exp(-dt * 14);
    x += (targetX - x) * response + vx * dt * 6;
    y += (targetY - y) * response + vy * dt * 6;
    const wave =
      (a > 0.36 ? Math.sin(14 * (a - 0.36)) * Math.exp(-2.75 * (a - 0.36)) : 0) + clamp(vx * 1.3) * 0.75;
    if (atlas) previewFrames(a);
    else if (ready) {
      gl.uniform2f(uni.tilt, clamp(x + (reduce.matches ? 0 : 0.105 * Math.sin(time * 0.65))), clamp(y));
      gl.uniform1f(uni.seconds, reduce.matches ? 0.36 : time + 0.36);
      gl.uniform1f(uni.toast, toast);
      gl.uniform1f(uni.wave, wave);
      draggingLift += ((pointer !== null ? 1 : 0) - draggingLift) * response;
      gl.uniform1f(uni.lift, draggingLift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      box.classList.add('playing');
    }
    if (!reduce.matches || a < 2.4 || Math.abs(x - targetX) + Math.abs(y - targetY) > 0.005) run();
  }
  function run() {
    if (!frame && visible && !document.hidden && hero) frame = requestAnimationFrame(draw);
  }
  function burst() {
    if (reduce.matches) return;
    const height = box.clientHeight;
    for (let i = 0; i < 19; i++) {
      const node = document.createElement('i');
      const speed = 0.13 + 0.2 * Math.random();
      const angle = ((i + 0.5) / 19) * Math.PI * 0.76 + Math.PI * 0.12;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const radius = (0.006 + 0.012 * Math.random()) * height;
      node.style.width = node.style.height = radius + 'px';
      sparks.append(node);
      const positions = Array.from({ length: 13 }, (_, n) => {
        const t = n / 12;
        const x = 2.04 * vx * t * height;
        const y = (1.05 * t * t - 3.1 * vy * t) * height;
        return {
          transform: 'translate(' + x + 'px,' + y + 'px)',
          opacity: Math.min(t * 14, 0.98, Math.max(0, 2.5 - 3.6 * t)),
        };
      });
      const animation = node.animate(positions, { duration: 760 + Math.random() * 170 });
      animation.onfinish = () => node.remove();
    }
  }
  function cheers() {
    if (!hero || time - lastClink < 0.64) return;
    lastClink = time;
    fired = false;
    run();
  }
  button.onclick = cheers;
  let prevSpark = 0;
  function glint(e) {
    if (reduce.matches || performance.now() - prevSpark < 38 || e.target !== canvas) return;
    prevSpark = performance.now();
    const node = document.createElement('i'),
      r = sparks.getBoundingClientRect();
    node.style.left = e.clientX - r.left + 'px';
    node.style.top = e.clientY - r.top + 'px';
    sparks.append(node);
    node.animate(
      [
        { opacity: 0, transform: 'scale(.24)' },
        { opacity: 0.95, offset: 0.25, transform: 'scale(.75)' },
        { opacity: 0, transform: 'translate(' + (Math.random() * 23 - 11) + 'px,-32px) scale(.1)' },
      ],
      { duration: 560 },
    ).onfinish = () => node.remove();
  }
  function move(e) {
    glint(e);
    if (e.target.closest('button')) {
      leave();
      return;
    }
    const r = box.getBoundingClientRect();
    targetX = clamp(((e.clientX - r.left) / r.width - 0.52) * 2.85);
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
    run();
  });
  io.observe(box);
  new ResizeObserver(resize).observe(box);
  document.addEventListener('visibilitychange', run);
  reduce.addEventListener('change', run);
  canvas.onwebglcontextlost = (e) => {
    e.preventDefault();
    useFrames();
  };
  function mount(el) {
    hero = el;
    if (!el) {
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
    } else run();
  }
  return { mount, cheers };
})();
