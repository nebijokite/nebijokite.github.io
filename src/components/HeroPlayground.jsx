import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

/*
  Падающие элементы первого экрана.
  Лёгкая собственная физика (капсулы и круги, столкновения, трение, бросок мышью).
  d: показывать на десктопе, m: показывать и на телефоне.
*/
const ITEMS = [
  { k: "chip", tone: "ink", text: "Figma", m: 1 },
  { k: "chip", tone: "cobalt", text: "Продакт", m: 1 },
  { k: "orb", m: 1 },
  { k: "chip", tone: "lilac", text: "Маркетинг", m: 1 },
  { k: "chip", tone: "glass", text: "UX/UI", m: 1 },
  { k: "ring" },
  { k: "chip", tone: "mint", text: "Метрики", m: 1 },
  { k: "chip", tone: "peach", text: "4+ года" },
  { k: "dot", m: 1 },
  { k: "chip", tone: "rose", text: "Графика" },
  { k: "bar" },
];

const G = 1800;        // гравитация, px/с²
const REST = 0.32;     // упругость
const FRICTION = 0.45;
const STEP = 1 / 60;
const ITER = 5;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function segSeg(ax, ay, bx, by, cx, cy, dx, dy, out) {
  const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy;
  const rx = ax - cx, ry = ay - cy;
  const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y;
  const f = d2x * rx + d2y * ry;
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = 0; t = 0; }
  else if (a <= 1e-9) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = d1x * rx + d1y * ry;
    if (e <= 1e-9) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = d1x * d2x + d1y * d2y;
      const den = a * e - b * b;
      s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  out[0] = ax + d1x * s; out[1] = ay + d1y * s;
  out[2] = cx + d2x * t; out[3] = cy + d2y * t;
}

// капсула симметрична, поэтому текст можно не переворачивать: угол сводим к ±90°
function visAngle(b) {
  if (!b.text) return b.a;
  const t = Math.PI * 2;
  let a = ((((b.a + Math.PI) % t) + t) % t) - Math.PI;
  if (a > Math.PI / 2) a -= Math.PI;
  else if (a < -Math.PI / 2) a += Math.PI;
  return a;
}

function measure(b) {
  const w = b.el.offsetWidth, h = b.el.offsetHeight;
  b.hidden = w === 0;
  if (b.hidden) return;
  b.r = Math.min(w, h) / 2;
  b.L = Math.max(0, (Math.max(w, h) - 2 * b.r) / 2);
  b.horizontal = w >= h;
  const m = (4 * b.L * b.r + Math.PI * b.r * b.r) / 1000;
  const I = (m * ((2 * b.L + 2 * b.r) ** 2 + (2 * b.r) ** 2)) / 12;
  b.im = 1 / m; b.ii = 1 / I; b.w0 = w; b.h0 = h;
}

function ends(b, out) {
  const c = Math.cos(b.a) * b.L, s = Math.sin(b.a) * b.L;
  out[0] = b.x - c; out[1] = b.y - s; out[2] = b.x + c; out[3] = b.y + s;
}

// n направлена от A к B; B === null — неподвижная стена
function solve(A, B, nx, ny, px, py, pen) {
  const ima = A.im, imb = B ? B.im : 0, iia = A.ii, iib = B ? B.ii : 0;
  const corr = (Math.max(pen - 0.5, 0) * 0.85) / (ima + imb);
  A.x -= nx * corr * ima; A.y -= ny * corr * ima;
  if (B) { B.x += nx * corr * imb; B.y += ny * corr * imb; }

  const rax = px - A.x, ray = py - A.y;
  const rbx = B ? px - B.x : 0, rby = B ? py - B.y : 0;
  const vax = A.vx - A.w * ray, vay = A.vy + A.w * rax;
  const vbx = B ? B.vx - B.w * rby : 0, vby = B ? B.vy + B.w * rbx : 0;
  const rvx = vbx - vax, rvy = vby - vay;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return;

  const raN = rax * ny - ray * nx, rbN = B ? rbx * ny - rby * nx : 0;
  const k = ima + imb + raN * raN * iia + rbN * rbN * iib;
  const e = -vn > 110 ? REST : 0;
  const j = (-(1 + e) * vn) / k;
  A.vx -= j * nx * ima; A.vy -= j * ny * ima; A.w -= j * raN * iia;
  if (B) { B.vx += j * nx * imb; B.vy += j * ny * imb; B.w += j * rbN * iib; }

  const tx = -ny, ty = nx;
  const vt = rvx * tx + rvy * ty;
  const raT = rax * ty - ray * tx, rbT = B ? rbx * ty - rby * tx : 0;
  const kt = ima + imb + raT * raT * iia + rbT * rbT * iib;
  const jt = clamp(-vt / kt, -FRICTION * j, FRICTION * j);
  A.vx -= jt * tx * ima; A.vy -= jt * ty * ima; A.w -= jt * raT * iia;
  if (B) { B.vx += jt * tx * imb; B.vy += jt * ty * imb; B.w += jt * rbT * iib; }
}

export default function HeroPlayground() {
  const layer = useRef(null);
  const probe = useRef(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const root = layer.current;
    if (!root) return;

    const bodies = [...root.querySelectorAll(".pg")].map((el) => ({
      el, x: 0, y: -999, vx: 0, vy: 0, a: 0, w: 0, r: 20, L: 0, im: 1, ii: 1,
      hidden: false, on: false, text: !!el.textContent,
    }));

    let W = root.clientWidth, H = root.clientHeight;
    let floor = H - 100;
    let drag = null;       // { b, rx, ry, tx, ty }
    let raf = 0, last = 0, acc = 0, idle = 0, visible = true;

    // пол = нижний край первого экрана (высота окна), а не всего блока
    const setFloor = () => {
      W = root.clientWidth; H = root.clientHeight;
      const screenH = probe.current?.offsetHeight || window.innerHeight;
      // у самого низа экрана; на телефоне оставляем место под подписи
      floor = Math.min(H, screenH) - (W < 640 ? 76 : 14);
    };

    const layout = () => {
      setFloor();
      bodies.forEach(measure);
      bodies.forEach((b) => {
        if (b.hidden) return;
        b.x = clamp(b.x, b.L + b.r, W - b.L - b.r);
        if (b.y > floor - b.r) b.y = floor - b.r;
      });
    };

    // начальное положение: над экраном, вразброс по ширине
    layout();
    const vis = bodies.filter((b) => !b.hidden);
    const slots = vis.map((_, i) => i).sort(() => Math.random() - 0.5);
    vis.forEach((b, i) => {
      const margin = b.L + b.r + 12;
      // на широком экране падаем правее, чтобы не закрывать текст слева
      const x0 = W > 900 ? W * 0.38 : 0;
      const x = x0 + margin + ((slots[i] + 0.5) / vis.length) * (W - x0 - 2 * margin);
      b.x = clamp(x + (Math.random() - 0.5) * 40, margin, W - margin);
      b.y = -70 - i * 110;
      b.a = (Math.random() - 0.5) * 1.2;
      b.vx = (Math.random() - 0.5) * 120;
      b.w = (Math.random() - 0.5) * 4;
    });

    const pA = [0, 0, 0, 0], pB = [0, 0, 0, 0], cp = [0, 0, 0, 0];

    const step = () => {
      for (const b of bodies) {
        if (b.hidden) continue;
        b.vy += G * STEP;
        b.vx *= 0.9992; b.vy *= 0.9992; b.w *= 0.995;
      }

      // «мышиная пружина» за захваченную точку
      if (drag) {
        const b = drag.b;
        const c = Math.cos(b.a), s = Math.sin(b.a);
        const rx = drag.lx * c - drag.ly * s, ry = drag.lx * s + drag.ly * c;
        const gx = b.x + rx, gy = b.y + ry;
        const dvx = (drag.tx - gx) * 22, dvy = (drag.ty - gy) * 22;
        const pvx = b.vx - b.w * ry, pvy = b.vy + b.w * rx;
        const jx = dvx - pvx, jy = dvy - pvy;
        const eff = b.im + (rx * rx + ry * ry) * b.ii;
        const f = 0.85 / eff;
        b.vx += jx * f * b.im; b.vy += jy * f * b.im;
        b.w += (rx * jy - ry * jx) * f * b.ii;
        b.w *= 0.9;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 3200) { b.vx *= 3200 / sp; b.vy *= 3200 / sp; }
      }

      for (const b of bodies) {
        if (b.hidden) continue;
        b.x += b.vx * STEP; b.y += b.vy * STEP; b.a += b.w * STEP;
      }

      for (let it = 0; it < ITER; it++) {
        for (let i = 0; i < bodies.length; i++) {
          const A = bodies[i];
          if (A.hidden) continue;

          // стены и пол — по концам капсулы
          ends(A, pA);
          const n = A.L > 0 ? 2 : 1;
          for (let k = 0; k < n; k++) {
            const ex = k ? pA[2] : pA[0], ey = k ? pA[3] : pA[1];
            let pen = ey + A.r - floor;
            if (pen > 0) solve(A, null, 0, 1, ex, ey + A.r, pen);
            pen = A.r - ex;
            if (pen > 0) solve(A, null, -1, 0, ex - A.r, ey, pen);
            pen = ex + A.r - W;
            if (pen > 0) solve(A, null, 1, 0, ex + A.r, ey, pen);
          }

          for (let j = i + 1; j < bodies.length; j++) {
            const B = bodies[j];
            if (B.hidden) continue;
            const reach = A.L + A.r + B.L + B.r;
            const dx0 = B.x - A.x, dy0 = B.y - A.y;
            if (dx0 * dx0 + dy0 * dy0 > reach * reach) continue;
            ends(A, pA); ends(B, pB);
            segSeg(pA[0], pA[1], pA[2], pA[3], pB[0], pB[1], pB[2], pB[3], cp);
            let nx = cp[2] - cp[0], ny = cp[3] - cp[1];
            const d = Math.hypot(nx, ny);
            const pen = A.r + B.r - d;
            if (pen <= 0) continue;
            if (d < 1e-5) { nx = 0; ny = 1; } else { nx /= d; ny /= d; }
            solve(A, B, nx, ny, cp[0] + nx * A.r, cp[1] + ny * A.r, pen);
          }
        }
      }

      // покой: гасим дрожание
      let moving = !!drag;
      for (const b of bodies) {
        if (b.hidden) continue;
        if (b.y > H + 300 || b.x < -300 || b.x > W + 300) { b.x = W / 2; b.y = -80; b.vx = 0; b.vy = 0; }
        if (b !== drag?.b && Math.abs(b.vx) < 14 && Math.abs(b.vy) < 22 && Math.abs(b.w) < 0.12 && b.y > -20) {
          b.vx = 0; b.vy = 0; b.w = 0;
        } else moving = true;
      }
      return moving;
    };

    const render = () => {
      for (const b of bodies) {
        if (b.hidden) continue;
        b.el.style.transform = `translate3d(${(b.x - b.w0 / 2).toFixed(2)}px,${(b.y - b.h0 / 2).toFixed(2)}px,0) rotate(${visAngle(b).toFixed(4)}rad)`;
        if (!b.on) { b.on = true; b.el.classList.add("is-on"); }
      }
    };

    const frame = (t) => {
      raf = 0;
      if (!visible) return;
      acc += Math.min((t - last) / 1000, 0.05);
      last = t;
      let moving = true, n = 0;
      while (acc >= STEP && n++ < 3) { moving = step(); acc -= STEP; }
      render();
      idle = moving ? 0 : idle + 1;
      if (idle < 30) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      idle = 0;
      if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };

    // без анимации: сразу раскладываем «упавшие» элементы
    if (reduce) {
      for (let i = 0; i < 520; i++) step();
      render();
    }

    /* ---------- перетаскивание ---------- */
    const toLocal = (e) => {
      const r = root.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    const onDown = (e) => {
      const el = e.target.closest(".pg");
      if (!el || e.button > 0) return;
      const b = bodies.find((x) => x.el === el);
      if (!b) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const [px, py] = toLocal(e);
      const c = Math.cos(-b.a), s = Math.sin(-b.a);
      const ox = px - b.x, oy = py - b.y;
      drag = { b, lx: ox * c - oy * s, ly: ox * s + oy * c, tx: px, ty: py, id: e.pointerId };
      el.classList.add("is-drag");
      wake();
    };
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      [drag.tx, drag.ty] = toLocal(e);
      wake();
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.b.el.classList.remove("is-drag");
      drag = null;
      wake();
    };

    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);

    /* ---------- размер и видимость ---------- */
    const ro = new ResizeObserver(() => { layout(); wake(); });
    ro.observe(root);

    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) wake();
    });
    io.observe(root);

    const start = setTimeout(wake, reduce ? 0 : 450);

    return () => {
      clearTimeout(start);
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
    };
  }, [reduce]);

  return (
    <div className="pg-layer" ref={layer} aria-hidden="true">
      <div className="pg-probe" ref={probe} />
      {ITEMS.map((it, i) => (
        <div
          key={i}
          className={`pg pg--${it.k} ${it.tone ? `pg--${it.tone}` : ""} ${it.m ? "" : "pg--desk"}`}
        >
          {it.text}
        </div>
      ))}
    </div>
  );
}
