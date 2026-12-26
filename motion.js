// Alphabet étirable : chaque lettre est redessinée à la largeur qu'on lui donne,
// avec un trait d'épaisseur constante. Une lettre qui grandit pousse les autres.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const canHover = matchMedia('(hover: hover)');
  const f = n => n.toFixed(1);

  // Ligne brisée dont les angles sont arrondis (r = 0 : angle vif).
  function line(points) {
    return points.map(([x, y, r = 0], i) => {
      const a = points[i - 1], b = points[i + 1];
      if (!a) return `M${f(x)} ${f(y)}`;
      if (!r || !b) return `L${f(x)} ${f(y)}`;
      const cut = ([px, py]) => {
        const d = Math.hypot(px - x, py - y) || 1, k = Math.min(r, d / 2) / d;
        return `${f(x + (px - x) * k)} ${f(y + (py - y) * k)}`;
      };
      return `L${cut(a)}Q${f(x)} ${f(y)} ${cut(b)}`;
    }).join('');
  }

  // w, h : la place disponible ; t : l'épaisseur du trait.
  const GLYPHS = {
    G: (w, h, t, a, b, c, d, m, r) => line([[b, h * .3], [b, c, r], [a, c, r], [a, d, r], [b, d, r], [b, m], [w * .5, m]]),
    O: (w, h, t, a, b, c, d, m, r) => line([[w / 2, c], [b, c, r], [b, d, r], [a, d, r], [a, c, r], [w / 2, c]]),
    D: (w, h, t, a, b, c, d, m, r) => line([[a, m], [a, c], [b, c, r * 1.8], [b, d, r * 1.8], [a, d], [a, m]]),
    F: (w, h, t, a, b, c, d, m) => line([[w, c], [a, c], [a, h]]) + line([[a, m], [w * .86, m]]),
    R: (w, h, t, a, b, c, d, m, r) => line([[a, h], [a, c], [b, c, r], [b, m, r], [a, m]]) + line([[a + (b - a) * .3, m], [b, h + t]]),
    I: (w, h, t, a, b, c, d) => line([[w / 2, 0], [w / 2, h]]) + line([[0, c], [w, c]]) + line([[0, d], [w, d]]),
    Y: (w, h, t, a, b, c, d, m, r) => line([[a, 0], [a, m, r], [b, m, r], [b, 0]]) + line([[w / 2, m], [w / 2, h]]),
    S: (w, h, t, a, b, c, d, m, r) => line([[w, c], [a, c, r], [a, m, r], [b, m, r], [b, d, r], [0, d]]),
    T: (w, h, t, a, b, c) => line([[0, c], [w, c]]) + line([[w / 2, c], [w / 2, h]]),
    A: (w, h, t, a, b, c, d, m, r) => line([[a, h], [a, c, r], [b, c, r], [b, h]]) + line([[a, h * .62], [b, h * .62]]),
    E: (w, h, t, a, b, c, d, m) => line([[w, c], [a, c], [a, d], [w, d]]) + line([[a, m], [w * .86, m]]),
    M: (w, h, t, a, b, c, d, m, r) => line([[a, h], [a, c], [b, c, r], [b, h]]) + line([[w / 2, c], [w / 2, h]]),
    P: (w, h, t, a, b, c, d, m, r) => line([[a, h], [a, c], [b, c, r], [b, h * .58, r], [a, h * .58]]),
    L: (w, h, t, a, b, c, d) => line([[a, 0], [a, d], [w, d]]),
  };
  const draw = (ch, w, h, t) => GLYPHS[ch](w, h, t, t / 2, w - t / 2, t / 2, h - t / 2, h / 2, Math.min(t * 1.15, w / 2));

  // Un M a trois jambes : il lui faut plus de place qu'aux autres.
  const ROOM = { M: 1.55 };
  let clips = 0;

  class Letters {
    constructor(el) {
      this.el = el;
      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svg.setAttribute('aria-hidden', 'true');
      this.rows = el.dataset.letters.split(' ').map(word => ({
        v: 0, w: 1, to: 1,
        letters: [...word].map(ch => {
          const path = this.svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
          const l = { ch, path, k: ROOM[ch] || 1, w: 1, v: 0, to: 1 };
          // La jambe oblique du R est coupée net sur la ligne de base.
          if (ch === 'R') {
            const clip = this.svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'clipPath'));
            clip.id = `ligne-${++clips}`;
            l.clip = clip.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'rect'));
            path.setAttribute('clip-path', `url(#${clip.id})`);
          }
          return l;
        }),
      }));
      this.all = this.rows.flatMap(r => r.letters);
      this.entered = still.matches;
      el.append(this.svg);
      el.classList.add('is-drawn');
      if (!this.entered) this.fold();

      new ResizeObserver(([e]) => {
        this.W = e.contentRect.width; this.H = e.contentRect.height;
        this.paint();
      }).observe(el);
      new IntersectionObserver(([e]) => {
        this.visible = e.isIntersecting;
        if (this.visible) { this.enter(); this.wake(); }
      }, { threshold: .15 }).observe(el);

      const at = e => { if (this.entered && !still.matches) this.point(e); };
      el.addEventListener('pointermove', at);
      el.addEventListener('pointerdown', at);
      el.addEventListener('pointerleave', () => this.focus(null));
    }

    // Avant l'entrée : la première lettre de chaque ligne occupe toute la largeur.
    fold() {
      this.rows.forEach(r => r.letters.forEach((l, i) => { l.w = l.to = i ? 0 : 1; }));
    }
    // Puis les autres se font une place, une par une.
    enter() {
      if (this.entered || this.entering) return;
      this.entering = true;
      this.rows.forEach((r, n) => r.letters.forEach((l, i) => {
        setTimeout(() => { l.to = 1; this.wake(); }, 260 + n * 160 + i * 80);
      }));
      setTimeout(() => { this.entered = true; }, 1000);
    }

    point(e) {
      const box = this.el.getBoundingClientRect();
      const x = e.clientX - box.left, y = e.clientY - box.top;
      const row = this.rows.find(r => y < r.y + r.h) || this.rows.at(-1);
      this.focus(row.letters.find(l => x < l.x + l.width) || row.letters.at(-1));
    }
    focus(letter) {
      if (letter === this.hot) return;
      this.hot = letter;
      this.rows.forEach(r => {
        const here = r.letters.indexOf(letter);
        r.to = !letter ? 1 : here < 0 ? .72 : 1.28;
        r.letters.forEach((l, i) => {
          const far = here < 0 ? 9 : Math.abs(i - here);
          l.to = far === 0 ? 3.4 : far === 1 ? 1.25 : 1;
          l.path.classList.toggle('is-hot', far === 0);
        });
      });
      this.wake();
    }

    wake() {
      if (this.running || !this.visible) return;
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame(t => this.frame(t));
    }
    // Ressort amorti ; la boucle s'arrête dès que tout est en place.
    frame(now) {
      let left = Math.min((now - this.last) / 1000, .05);
      this.last = now;
      let moving = false;
      while (left > 0) {
        const dt = Math.min(left, .008);
        left -= dt;
        for (const s of [...this.rows, ...this.all]) {
          s.v += ((s.to - s.w) * 130 - s.v * 17) * dt;
          s.w = Math.max(0, s.w + s.v * dt);
        }
      }
      for (const s of [...this.rows, ...this.all]) {
        if (Math.abs(s.to - s.w) + Math.abs(s.v) > .004) moving = true; else { s.w = s.to; s.v = 0; }
      }
      this.paint();
      if (moving && this.visible) requestAnimationFrame(t => this.frame(t));
      else this.running = false;
    }

    paint() {
      const { W, H, rows } = this;
      if (!W || !H) return;
      const most = Math.max(...rows.map(r => r.letters.length));
      const t = Math.min(W / most * .27, H / rows.length * .17);
      const gap = t * .42, floor = t * 1.75;
      const sum = rows.reduce((a, r) => a + r.w, 0);
      let y = 0;
      rows.forEach(r => {
        r.y = y; r.h = (H - gap * 1.4 * (rows.length - 1)) * r.w / sum;
        // Chaque lettre garde un minimum lisible, le reste se partage selon son poids.
        const shown = r.letters.map(l => Math.min(1, l.w));
        const fixed = r.letters.reduce((a, l, i) => a + shown[i] * (floor * l.k + (i ? gap : 0)), 0);
        const total = r.letters.reduce((a, l) => a + l.w * l.k, 0);
        let x = 0;
        r.letters.forEach((l, i) => {
          if (i) x += gap * shown[i];
          l.width = shown[i] * floor * l.k + (W - fixed) * l.w * l.k / total;
          l.x = x;
          x += l.width;
          const ok = l.width > t * 1.1;
          l.path.setAttribute('d', ok ? draw(l.ch, l.width, r.h, t) : '');
          if (l.clip) { l.clip.setAttribute('width', f(l.width + t)); l.clip.setAttribute('height', f(r.h)); }
          l.path.setAttribute('stroke-width', f(t));
          l.path.setAttribute('transform', `translate(${f(l.x)} ${f(r.y)})`);
        });
        y += r.h + gap * 1.4;
      });
    }
  }
  const blocks = [...document.querySelectorAll('[data-letters]')].map(el => new Letters(el));

  // Au doigt, il n'y a pas de survol : le défilement fait passer l'attention d'une lettre à l'autre.
  if (!canHover.matches) {
    addEventListener('scroll', () => {
      if (still.matches) return;
      for (const b of blocks) {
        if (!b.visible || !b.entered) continue;
        const box = b.el.getBoundingClientRect();
        const p = b === blocks[0] ? -box.top / box.height : 1 - box.top / (innerHeight * .8);
        b.focus(p <= .03 || p >= 1 ? null : b.all[Math.floor(p * b.all.length)]);
      }
    }, { passive: true });
  }

  // Projets : en ouvrir un referme les autres.
  const panels = document.querySelector('.panels');
  const items = [...panels.querySelectorAll('.panel')];
  items.forEach((item, n) => item.querySelector('button').addEventListener('click', () => {
    panels.dataset.open = n;
    items.forEach((other, i) => {
      other.classList.toggle('is-open', i === n);
      other.querySelector('button').setAttribute('aria-expanded', i === n);
    });
  }));
})();
