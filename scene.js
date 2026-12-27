// Trois téléphones en 3D, pilotés par le défilement.
// La géométrie est construite ici, en millimètres ; seules les captures d'écran sont des images.
(() => {
  const root = document.documentElement;
  root.classList.remove('wait');         // les images fixes n'étaient masquées que le temps du chargement
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (calm.matches || !window.THREE) return;
  const canvas = document.getElementById('scene');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return; } // pas de WebGL : la version simple reste affichée
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 50, 2000);
  const TALL = 205;                       // hauteur visible au plan z = 0, en mm
  camera.position.z = TALL / 2 / Math.tan(THREE.MathUtils.degToRad(12));

  // ---------- Lumière : un petit studio photo, reflété par le métal ----------
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x59617c, side: THREE.BackSide })));
  const box = (x, y, z, w, h, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 1.03), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  };
  box(-26, 16, 18, 14, 30, 9); box(30, 4, 8, 6, 40, 8); box(0, 34, 0, 40, 12, 5); box(-20, -6, -28, 10, 34, 6); box(18, 12, -30, 16, 20, 4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, .02).texture;
  const key = new THREE.DirectionalLight(0xffffff, .7); key.position.set(-80, 120, 160); scene.add(key);

  // ---------- Le téléphone ----------
  const W = 71.5, H = 149.6, T = 8.2, R = 12.6, SW = 66.6, SH = 144.8, SR = 10.2;
  function rounded(w, h, r) {
    const x = w / 2, y = h / 2, k = r * .36, s = new THREE.Shape(); // k : angles un peu plus continus qu'un quart de cercle
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.bezierCurveTo(x - k, -y, x, -y + k, x, -y + r);
    s.lineTo(x, y - r); s.bezierCurveTo(x, y - k, x - k, y, x - r, y);
    s.lineTo(-x + r, y); s.bezierCurveTo(-x + k, y, -x, y - k, -x, y - r);
    s.lineTo(-x, -y + r); s.bezierCurveTo(-x, -y + k, -x + k, -y, -x + r, -y);
    return s;
  }
  const slab = (w, h, r, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(rounded(w - 2 * bevel, h - 2 * bevel, r - bevel), { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 20 });
    g.translate(0, 0, -(depth - 2 * bevel) / 2);
    return g;
  };
  const flat = (w, h, r) => new THREE.ShapeGeometry(rounded(w, h, r), 20);
  const G = {
    body: slab(W, H, R, T, 1.5), glass: flat(W - 2.4, H - 2.4, R - 1.2), screen: new THREE.PlaneGeometry(SW, SH),
    button: slab(1.4, 17, .7, 2.6, .5), short: slab(1.4, 10.5, .7, 2.6, .5), bump: slab(35, 36, 9, 3.4, .9),
    ring: new THREE.CylinderGeometry(7.2, 7.4, 2, 40).rotateX(Math.PI / 2), lens: new THREE.CylinderGeometry(5.9, 5.9, .4, 40).rotateX(Math.PI / 2), eye: new THREE.SphereGeometry(2.6, 24, 12).scale(1, 1, .35),
    flash: new THREE.CylinderGeometry(2.6, 2.6, .5, 24).rotateX(Math.PI / 2), shadow: new THREE.PlaneGeometry(150, 230),
  };
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bdc9, metalness: 1, roughness: .24, envMapIntensity: 1.1 });
  const black = new THREE.MeshStandardMaterial({ color: 0x050609, metalness: 0, roughness: .12, envMapIntensity: .35 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x05070f, metalness: .2, roughness: .06, clearcoat: 1 });
  const eye = new THREE.MeshPhysicalMaterial({ color: 0x1c2f72, metalness: .5, roughness: .08, clearcoat: 1 });
  const flash = new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: .5 });

  const blur = document.createElement('canvas'); blur.width = 150; blur.height = 230;
  { const c = blur.getContext('2d'); c.filter = 'blur(17px)'; c.fillStyle = '#1b2145'; c.beginPath(); c.rect(42, 44, 66, 142); c.fill(); }
  const shadowMap = new THREE.CanvasTexture(blur);

  let dirty = true;
  const maps = {};
  const loader = new THREE.TextureLoader();
  const load = name => maps[name] || (maps[name] = loader.load(`img/${name}.webp`, t => {
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; dirty = true; wake();
  }));

  function phone(backColor) {
    const g = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(G.body, metal);
    add(G.glass, black, 0, 0, T / 2 + .03);
    const back = new THREE.MeshPhysicalMaterial({ color: backColor, metalness: .25, roughness: .42, clearcoat: .3, clearcoatRoughness: .4, envMapIntensity: .8 });
    add(G.glass, back, 0, 0, -T / 2 - .03).rotation.y = Math.PI;
    add(G.button, metal, W / 2 + .2, 20); add(G.short, metal, -W / 2 - .2, 29); add(G.short, metal, -W / 2 - .2, 15); add(G.button, metal, -W / 2 - .2, 42).scale.y = .42;
    // Appareil photo : en haut à gauche quand on regarde le dos.
    add(G.bump, back, 15, 54, -T / 2 - .9);
    for (const [x, y] of [[23, 62], [23, 46], [7.4, 54]]) { add(G.ring, metal, x, y, -T / 2 - 3); add(G.lens, lens, x, y, -T / 2 - 4); add(G.eye, eye, x, y, -T / 2 - 4.1); }
    add(G.flash, flash, 7.4, 66, -T / 2 - 2.6);
    // Écran : deux captures fondues l'une dans l'autre, avec un reflet qui suit l'angle.
    const uniforms = { a: { value: null }, b: { value: null }, k: { value: 0 }, gloss: { value: 0 } };
    add(G.screen, new THREE.ShaderMaterial({
      uniforms, transparent: true,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D a, b; uniform float k, gloss; varying vec2 u;
        void main(){
          vec2 s = vec2(${SW.toFixed(1)}, ${SH.toFixed(1)}), q = abs((u - .5) * s) - s * .5 + ${SR.toFixed(1)};
          float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${SR.toFixed(1)};
          vec3 c = mix(texture2D(a, u).rgb, texture2D(b, u).rgb, k);
          float band = (u.x + u.y * .55) - gloss;
          c += .11 * smoothstep(.16, .0, abs(band)) + .05 * smoothstep(.05, .0, abs(band - .27));
          gl_FragColor = vec4(c, 1. - smoothstep(-fwidth(d), 0., d));
        }`,
      extensions: { derivatives: true },
    }), 0, 0, T / 2 + .12);
    const shadow = new THREE.Mesh(G.shadow, new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.renderOrder = -1;
    const holder = new THREE.Group(); holder.add(g); scene.add(holder, shadow);
    return { g, shadow, uniforms };
  }
  const phones = [phone(0x2c3562), phone(0xc9cfde), phone(0x5b6da8)];

  // ---------- Mise en scène ----------
  // Une pose par écran de texte : x, y, z en mm autour du point d'ancrage ; angles en radians.
  const PI = Math.PI, TURN = PI * 2;
  const out = (side, ry = 0) => ({ x: side * 330, y: 0, z: -60, rx: 0, ry, rz: 0 });
  const POSES = [
    [{ x: -41, y: 7, z: -38, rx: -.04, ry: .5, rz: .09 }, { x: 2, y: -3, z: 16, rx: -.03, ry: -.32, rz: -.05 }, { x: 47, y: 5, z: -46, rx: -.03, ry: -.62, rz: -.12 }],
    [{ x: 0, y: 0, z: 34, rx: .04, ry: -.42, rz: .035 }, out(1, -1.4), out(1, -1.4)],
    [{ x: 0, y: 0, z: 30, rx: -.03, ry: .4 - TURN, rz: -.04 }, out(1, -1.4), out(1, -1.4)],
    [out(-1, -TURN - 1), { x: 0, y: 0, z: 34, rx: .03, ry: .4 - TURN, rz: -.04 }, out(1, -1.4)],
    [out(-1, -TURN - 1), { x: 0, y: 2, z: 62, rx: -.2, ry: -.2 - TURN, rz: .06 }, out(1, -1.4)],
    [out(-1, -TURN - 1), { x: -35, y: 2, z: -20, rx: .02, ry: .42 - TURN, rz: .03 }, { x: 37, y: -2, z: -20, rx: .02, ry: -.42, rz: -.03 }],
    [out(-1, -TURN - 1), out(-1, -TURN - 1), { x: 0, y: 0, z: 34, rx: .03, ry: -.4 - TURN, rz: .04 }],
    [{ x: -44, y: 4, z: -52, rx: 0, ry: -PI * 3 + .42, rz: .05 }, { x: 0, y: 0, z: -14, rx: 0, ry: -PI * 3 + .3, rz: 0 }, { x: 45, y: 4, z: -52, rx: 0, ry: -PI * 3 + .16, rz: -.05 }],
    [{ x: -46, y: -4, z: -40, rx: -.62, ry: -TURN * 2 + .34, rz: .22 }, { x: 2, y: 4, z: -8, rx: -.62, ry: -TURN * 2, rz: .1 }, { x: 50, y: -6, z: -40, rx: -.62, ry: -TURN * 2 - .3, rz: 0 }],
  ];
  // Écran affiché par chaque téléphone, scène par scène.
  const SCREENS = [
    ['planning-semaine', 'planning-semaine', 'planning-jour', 'planning-jour', 'planning-jour', 'planning-jour', 'planning-jour', 'planning-semaine', 'planning-semaine'],
    ['harf-accueil', 'harf-accueil', 'harf-accueil', 'harf-accueil', 'harf-trace-1', 'harf-accueil', 'harf-accueil', 'harf-accueil', 'harf-accueil'],
    ['epargne', 'epargne', 'epargne', 'epargne', 'harf-apres', 'harf-apres', 'epargne', 'epargne', 'epargne'],
  ];
  const TRACE = 4, LAST = POSES.length - 1;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;

  const scenes = [...document.querySelectorAll('.scene')];
  const copies = scenes.map(s => s.querySelector('.copy'));
  let marks = [], vw = 0, vh = 0, narrow = false, at = 0, goal = 0, px = 0, py = 0, tx = 0, ty = 0, intro = 0, last = 0, running = false;

  function measure() {
    vw = innerWidth; vh = innerHeight; narrow = vw <= 720;
    renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.75 : 2));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    marks = scenes.map(s => s.offsetTop);
    dirty = true; read(); wake();
  }
  function read() {
    const y = scrollY; let i = 0;
    while (i < LAST && y >= marks[i + 1]) i++;
    goal = i === LAST ? LAST : i + clamp((y - marks[i]) / (marks[i + 1] - marks[i]));
  }

  function place(now) {
    const i = Math.min(LAST, Math.floor(at)), f = at - i, j = Math.min(LAST, i + 1);
    const go = ease(clamp((f - .28) / .72));         // la pose tient un moment, puis enchaîne
    const wide = TALL * camera.aspect;
    const low = narrow ? vh < 740 : vh < 480;          // écrans courts : téléphones plus petits, loin du texte et du menu
    const ax = narrow ? 0 : wide * .225, ay = narrow ? TALL * (low ? .19 : .165) : low ? TALL * -.05 : 0;
    const size = (narrow ? Math.min(.62, wide / 150) : Math.min(1, wide / 285)) * (low ? .82 : 1);
    const rise = ease(clamp(intro));
    phones.forEach((p, n) => {
      const A = POSES[i][n], B = POSES[j][n], v = {};
      for (const key of ['x', 'y', 'z', 'rx', 'ry', 'rz']) v[key] = mix(A[key], B[key], go);
      const enter = 1 - ease(clamp(intro * 1.5 - n * .22));
      p.g.scale.setScalar(size);
      p.g.position.set(ax + v.x * size, ay + (v.y - enter * 170) * size, v.z * size);
      p.g.rotation.set(v.rx - py * .07 + enter * .5, v.ry + px * .16 - enter * 2.6, v.rz, 'YXZ');
      p.g.visible = Math.abs(v.x) < 300;
      // Ombre portée sur le fond du studio.
      const s = p.shadow; s.visible = p.g.visible;
      s.position.set(p.g.position.x * 1.04 + 16 * size, p.g.position.y - 13 * size, -90);
      s.scale.set(size * mix(.45, 1.12, Math.abs(Math.cos(v.ry))), size * 1.08 * Math.cos(v.rx), 1);
      s.rotation.z = v.rz; s.material.opacity = .34 * rise * (1 - enter) * (1 - night(at));
      // Changement d'écran au moment où l'écran est de dos, sinon en fondu.
      const a = SCREENS[n][i], b = SCREENS[n][j], spin = Math.abs(A.ry - B.ry) > 4;
      let k = a === b ? 0 : spin ? +(go > .5) : clamp((go - .3) / .4), from = a, to = b;
      if (n === 1 && (i === TRACE || (i === TRACE - 1 && go >= 1))) { // la lettre se trace puis se valide
        const t = clamp(f / .5);
        if (f < .28 || go < .3) { from = t < .5 ? 'harf-trace-1' : 'harf-trace-2'; to = t < .5 ? 'harf-trace-2' : 'harf-trace-3'; k = clamp((t % .5) * 2 * 2.2 - .8); if (t >= 1) { from = to = 'harf-trace-3'; k = 1; } }
        else { from = 'harf-trace-3'; to = 'harf-accueil'; k = clamp((go - .3) / .4); }
      }
      p.uniforms.a.value = load(from); p.uniforms.b.value = load(to); p.uniforms.k.value = k;
      p.uniforms.gloss.value = .75 + Math.sin(p.g.rotation.y) * 1.5 + p.g.rotation.x;
    });
    // Texte : net pendant la pose, effacé pendant le mouvement.
    copies.forEach((c, n) => {
      const d = at - n;
      const show = n === LAST ? clamp((d + .3) / .25) : d >= 0 ? 1 - clamp((d - .3) / .2) : clamp((d + .22) / .2);
      c.style.setProperty('--show', show.toFixed(3));
      c.style.visibility = show < .01 && !c.contains(document.activeElement) ? 'hidden' : 'visible';
    });
    const dark = night(at);
    root.style.setProperty('--night', dark.toFixed(3));
    root.classList.toggle('is-night', dark > .4);
    renderer.toneMappingExposure = mix(1.05, .5, dark);
  }
  const night = s => ease(clamp((s - (LAST - .62)) / .5));

  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function frame(now) {
    const real = Math.max(0, (now - last) / 1000), dt = Math.min(.05, real); last = now;
    const follow = 1 - Math.exp(-dt * 7);
    if (intro < 1.3) { intro += Math.min(.25, real) / 1.5; dirty = true; }
    for (const [d, set] of [[goal - at, d => at += d * follow], [tx - px, d => px += d * follow], [ty - py, d => py += d * follow]])
      if (Math.abs(d) > .0004) { set(d); dirty = true; }
    if (!dirty) { running = false; return; }       // rien ne bouge : on ne dessine plus
    dirty = false;
    place(now); renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  root.classList.add('live');
  measure();
  addEventListener('resize', measure);
  addEventListener('scroll', () => { read(); wake(); }, { passive: true });
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { tx = e.clientX / vw * 2 - 1; ty = e.clientY / vh * 2 - 1; wake(); }, { passive: true });
  document.addEventListener('focusin', () => { dirty = true; wake(); });
  new Set(SCREENS.flat().concat('harf-trace-2', 'harf-trace-3')).forEach(load);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  // Contexte graphique perdu, ou mouvements réduits en cours de visite : retour à la version simple.
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('live', 'is-night'));
  calm.addEventListener('change', () => location.reload());
})();
