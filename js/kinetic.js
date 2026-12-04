'use strict';

const kineticCanvas = document.querySelector('[data-kinetic]');
const kineticContext = kineticCanvas?.getContext('2d');

if (kineticContext) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const goldenRatio = (1 + Math.sqrt(5)) / 2;
  const normalize = function ([x, y, z]) {
    const length = Math.hypot(x, y, z);
    return [x / length, y / length, z / length];
  };
  const points = [
    [-1, goldenRatio, 0], [1, goldenRatio, 0], [-1, -goldenRatio, 0], [1, -goldenRatio, 0],
    [0, -1, goldenRatio], [0, 1, goldenRatio], [0, -1, -goldenRatio], [0, 1, -goldenRatio],
    [goldenRatio, 0, -1], [goldenRatio, 0, 1], [-goldenRatio, 0, -1], [-goldenRatio, 0, 1]
  ].map(normalize);
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  function edgesFromFaces(meshFaces) {
    const edges = new Map();
    function add(a, b) {
      const key = a < b ? a + ':' + b : b + ':' + a;
      edges.set(key, [a, b]);
    }
    meshFaces.forEach(([a, b, c]) => {
      add(a, b);
      add(b, c);
      add(c, a);
    });
    return Array.from(edges.values());
  }

  function subdivide() {
    const vertices = points.slice();
    const midpoints = new Map();
    function midpoint(a, b) {
      const key = a < b ? a + ':' + b : b + ':' + a;
      if (!midpoints.has(key)) {
        const center = points[a].map((coordinate, i) => coordinate + points[b][i]);
        midpoints.set(key, vertices.push(normalize(center)) - 1);
      }
      return midpoints.get(key);
    }

    const triangles = faces.flatMap(([a, b, c]) => {
      const ab = midpoint(a, b);
      const bc = midpoint(b, c);
      const ca = midpoint(c, a);
      return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]];
    });
    return { vertices, edges: edgesFromFaces(triangles) };
  }

  const outer = subdivide();
  const inner = { vertices: points, edges: edgesFromFaces(faces) };
  const stars = Array.from({ length: 93 }, (_, i) => ({
    x: ((i * 137.508 + 23) % 257) / 257,
    y: ((i * 47.132 + 89) % 233) / 233,
    size: i % 19 === 0 ? 2.5 : i % 9 === 0 ? 1.2 : 0.45,
    alpha: i % 19 === 0 ? .49 : .18
  }));

  const ctx = kineticContext;
  let width = 0;
  let height = 0;
  let visible = true;
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function sizeCanvas() {
    const box = kineticCanvas.getBoundingClientRect();
    const density = Math.min(window.devicePixelRatio || 1, 2);
    width = box.width;
    height = box.height;
    kineticCanvas.width = Math.round(width * density);
    kineticCanvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    draw(0);
  }

  function mesh(model, spin, pitch, radius, near, far, brightPoints = false) {
    const sinSpin = Math.sin(spin);
    const cosSpin = Math.cos(spin);
    const sinPitch = Math.sin(pitch);
    const cosPitch = Math.cos(pitch);

    const projected = model.vertices.map(([x, y, z]) => {
      const across = x * cosSpin + z * sinSpin;
      const depth = -x * sinSpin + z * cosSpin;
      const up = y * cosPitch - depth * sinPitch;
      const towards = y * sinPitch + depth * cosPitch;
      const perspective = 1 + towards * .075;
      return {
        x: width * .51 + across * radius * perspective,
        y: height * .5 + up * radius * perspective,
        z: towards
      };
    });

    for (const [start, end] of model.edges) {
      const a = projected[start];
      const b = projected[end];
      const isNear = a.z + b.z > .2;
      ctx.strokeStyle = isNear ? near : far;
      ctx.lineWidth = isNear ? 1 : .72;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    if (!brightPoints) return;
    projected.forEach((point, i) => {
      if (point.z < -.1 || i % 2 === 1) return;
      ctx.fillStyle = i % 5 === 0 ? '#f5f3f6' : '#fb6572';
      ctx.beginPath();
      ctx.arc(point.x, point.y, i % 5 === 0 ? 1.6 : 1.05, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function draw(seconds) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    tiltX += (pointerX - tiltX) * .055;
    tiltY += (pointerY - tiltY) * .055;

    for (const star of stars) {
      ctx.fillStyle = 'rgba(91, 81, 227, ' + star.alpha + ')';
      ctx.fillRect(star.x * width, star.y * height, star.size, star.size);
    }

    const radius = Math.min(width, height) * .445;
    mesh(inner, -.5 - seconds * .23 + tiltX, .21 + tiltY, radius * .43, '#8986928c', '#5a58616e');
    mesh(outer, .29 + seconds * .21 + tiltX, -.23 + tiltY, radius, '#e42c3da8', '#cc243952', true);
  }

  function animate(time) {
    frame = 0;
    draw(time / 1000);
    schedule();
  }

  function schedule() {
    if (visible && !document.hidden && !reducedMotion.matches && !frame) {
      frame = requestAnimationFrame(animate);
    }
  }

  kineticCanvas.addEventListener('pointermove', (event) => {
    if (reducedMotion.matches || event.pointerType !== 'mouse') return;
    const box = kineticCanvas.getBoundingClientRect();
    pointerX = ((event.clientX - box.left) / box.width - .5) * .85;
    pointerY = ((event.clientY - box.top) / box.height - .5) * .6;
  });
  kineticCanvas.addEventListener('pointerleave', () => {
    pointerX = 0;
    pointerY = 0;
  });

  new ResizeObserver(sizeCanvas).observe(kineticCanvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(kineticCanvas);
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      draw(0);
    } else {
      schedule();
    }
  });
  sizeCanvas();
  schedule();
}
