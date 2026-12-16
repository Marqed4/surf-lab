// First-person hands, knives and weapon animation, all modeled and animated in code.
//
// KNIVES.make(kind) is just the knife: blade toward -z, for the wall display.
// KNIVES.make(kind, { hand: true }) adds a gloved hand and forearm, for the first-person view.
//   Both return { root, pose(mode, t) }. mode is "idle", "draw", "inspect", "slash" or "backslash", t is seconds into it.
// KNIVES.gun(kind, model) puts two hands on a gun model and animates the lot.
//   It returns { root, body, kick(strength), pose(mode, t, delta, length) }. mode is "idle", "draw", "inspect" or "reload".
// KNIVES.feel(player) is the layer that makes whatever is held lag, bob and bounce, and applies the viewmodel options.
//   It returns { root, mount, update(delta) }. Put root on the camera and the weapon inside mount.
window.KNIVES = (() => {
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (t, low = 0, high = 1) => Math.min(high, Math.max(low, t));
  const smooth = (t) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
  const between = (t, a, b) => smooth((t - a) / (b - a));
  // Keyframes [[time, value], ...] joined by a monotone cubic: speed carries through a key instead of
  // stopping at it, equal neighbours hold still, and nothing overshoots unless a key says so.
  function track(t, keys) {
    const last = keys.length - 1;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[last][0]) return keys[last][1];
    let i = 1;
    while (t >= keys[i][0]) i++;
    const slope = (k) => (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0]);
    const tangent = (k) => {
      if (k === 0 || k === last) return 0;
      const a = slope(k - 1), b = slope(k);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
    const h = t1 - t0, s = (t - t0) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * tangent(i - 1) + (3 * s2 - 2 * s3) * v1 + (s3 - s2) * h * tangent(i);
  }
  function spring(stiffness, damping) {
    return {
      x: 0, v: 0,
      step(target, delta) {
        for (let left = Math.min(delta, 0.05); left > 0; left -= 1 / 240) {
          const dt = Math.min(left, 1 / 240);
          this.v += ((target - this.x) * stiffness - this.v * damping) * dt;
          this.x += this.v * dt;
        }
        return this.x;
      },
    };
  }
  const calm = () => Boolean(window.access?.get?.("lessMotion"));

  const metal = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, shininess: 60, specular: 0x777777 });
  const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const FLAT = 0x59616c, SPINE = 0x363d46, GRIND = 0x9ba5b0, EDGE = 0xeaeff4;

  // Joins a series of cross-sections into one solid. colors[j] paints the strip that starts at point j.
  function loft(rings, colors, material = metal) {
    const position = [], color = [], c = new THREE.Color();
    const put = (p, hex) => {
      position.push(...p);
      c.set(hex);
      color.push(c.r, c.g, c.b);
    };
    const n = rings[0].length;
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < n; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % n], d = rings[i + 1][j], e = rings[i + 1][(j + 1) % n];
        for (const p of [a, b, e, a, e, d]) put(p, colors[j % colors.length]);
      }
    }
    for (const ring of [rings[0], rings[rings.length - 1]]) {
      for (let j = 1; j + 1 < n; j++) for (const p of [ring[0], ring[j], ring[j + 1]]) put(p, colors[0]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
  // One cross-section of a blade: dark spine, flats, a grind, and a bright edge. u runs toward the tip.
  function bladeAt(top, bottom, thick) {
    const h = thick / 2;
    const at = (x, k) => [x, top[1] + (bottom[1] - top[1]) * k, -(top[0] + (bottom[0] - top[0]) * k)];
    return [at(-h * 0.6, 0), at(h * 0.6, 0), at(h, 0.14), at(h, 0.55), at(h * 0.38, 0.86), at(0, 1), at(-h * 0.38, 0.86), at(-h, 0.55), at(-h, 0.14)];
  }
  const BLADE = [SPINE, SPINE, FLAT, GRIND, EDGE, EDGE, GRIND, FLAT, SPINE];
  const blade = (stations) => loft(stations.map(([u, top, bottom, thick]) => bladeAt([u, top], [u, bottom], thick)), BLADE);
  // A strip laid on both flats: fullers, slots, holes, grooves. path: [[u, v, half thickness there, height there], ...]
  function inlay(parent, path, color) {
    for (const s of [-1, 1]) {
      parent.add(loft(path.map(([u, v, x, h]) => [
        [s * (x - 0.0006), v + h / 2, -u], [s * (x + 0.0007), v + h / 2, -u], [s * (x + 0.0007), v - h / 2, -u], [s * (x - 0.0006), v - h / 2, -u],
      ]), [color], soft));
    }
  }
  const slot = (parent, from, to, v, x, height, color) =>
    inlay(parent, [0, 0.15, 0.5, 0.85, 1].map((k) => [from + (to - from) * k, v, x, height * [0.25, 0.85, 1, 0.85, 0.25][Math.round(k * 4)]]), color);
  // A twelve-sided cross-section of something turned, such as a bayonet grip
  const roundAt = (u, r) => Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU) * r * 0.82, Math.sin((i / 12) * TAU) * r, -u]);
  const turned = (stations, color) => loft(stations.map(([u, r]) => roundAt(u, r)), [color], soft);
  function screw(parent, u, v, radius, length) {
    parent.add(pin(u, v, radius, length, 0xc3cad2), pin(u, v, radius * 0.42, length + 0.0008, 0x14161a));
  }
  // One eight-sided cross-section of a handle.
  function gripAt(u, top, bottom, width) {
    const w = width / 2, c = (top - bottom) * 0.28, d = w * 0.5;
    return [[-d, top, -u], [d, top, -u], [w, top - c, -u], [w, bottom + c, -u], [d, bottom, -u], [-d, bottom, -u], [-w, bottom + c, -u], [-w, top - c, -u]];
  }
  const grip = (stations, color) => loft(stations.map((s) => gripAt(...s)), [color]);
  function block(width, height, length, u, v, color, x = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), flat(color));
    mesh.position.set(x, v, -u);
    return mesh;
  }
  function pin(u, v, radius, length, color) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), flat(color));
    mesh.rotation.z = PI / 2;
    mesh.position.set(0, v, -u);
    return mesh;
  }

  // ----- the knives -----

  function karambit() {
    const root = new THREE.Group(), spin = new THREE.Group(), body = new THREE.Group();
    const arc = (k) => {
      const a = k * 1.25;
      return { a, w: (0.042 * (1 - k) ** 0.52 + 0.001) / 2, u: 0.052 + Math.sin(a) * 0.128, v: -(1 - Math.cos(a)) * 0.128, t: 0.0065 * (1 - k) + 0.001 };
    };
    const rings = [], fuller = [];
    for (let i = 0; i <= 28; i++) {
      const { a, w, u, v, t } = arc(i / 28);
      rings.push(bladeAt([u + Math.sin(a) * w, v + Math.cos(a) * w], [u - Math.sin(a) * w, v - Math.cos(a) * w], t));
    }
    body.add(loft(rings, BLADE));
    for (let i = 0; i <= 14; i++) {
      const k = 0.07 + i * 0.04, { a, w, u, v, t } = arc(k);
      fuller.push([u + Math.sin(a) * w * 0.42, v + Math.cos(a) * w * 0.42, t / 2, 0.0042 * Math.sin(PI * (i + 0.6) / 15.2)]);
    }
    inlay(body, fuller, 0x1c2026);
    for (let i = 0; i < 6; i++) { // jimping, where the thumb sits
      const { a, w, u, v } = arc(0.015 + i * 0.026);
      const tooth = block(0.0062, 0.0042, 0.0036, u + Math.sin(a) * (w + 0.0012), v + Math.cos(a) * (w + 0.0012), 0x222830);
      tooth.rotation.x = -a;
      body.add(tooth);
    }
    // Full tang, with a scale screwed on each side
    const shape = [[-0.075, 0.015, -0.014], [-0.055, 0.017, -0.02], [-0.035, 0.019, -0.011], [-0.015, 0.02, -0.021], [0.005, 0.02, -0.011], [0.025, 0.02, -0.021], [0.042, 0.02, -0.013], [0.054, 0.019, -0.017]];
    body.add(grip(shape.map(([u, top, bottom]) => [u, top + 0.0016, bottom - 0.0016, 0.009]), 0x97a0ab));
    for (const side of [-1, 1]) {
      body.add(loft(shape.map(([u, top, bottom]) => gripAt(u, top - 0.001, bottom + 0.001, 0.009).map(([x, y, z]) => [x + side * 0.0086, y, z])), [0x23211e], soft));
    }
    for (let i = 0; i < 8; i++) inlay(body, [[-0.066 + i * 0.0145, -0.007, 0.0131, 0.0022], [-0.057 + i * 0.0145, 0.012, 0.0131, 0.0022]], 0x6e5a3a);
    for (const u of [-0.045, -0.005, 0.035]) screw(body, u, 0.003, 0.0044, 0.0285);
    body.add(grip([[0.049, 0.021, -0.018, 0.026], [0.063, 0.02, -0.018, 0.021]], 0x666f7a)); // bolster
    body.add(grip([[-0.082, 0.012, -0.011, 0.018], [-0.071, 0.016, -0.015, 0.023]], 0x666f7a)); // collar at the ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0065, 8, 28), new THREE.MeshPhongMaterial({ color: 0x8c96a1, flatShading: true, shininess: 70 }));
    ring.rotation.y = PI / 2;
    ring.position.z = 0.096;
    body.add(ring);
    // It was all laid out along a straight handle. Arch the handle a little, so it flows into the blade.
    const BEND = 0.42, FROM = 0.052;
    for (const mesh of body.children) {
      if (mesh === ring) continue;
      mesh.updateMatrix();
      mesh.geometry.applyMatrix4(mesh.matrix);
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = -p.getZ(i), v = p.getY(i);
        if (u >= FROM) continue;
        const a = (FROM - u) / BEND;
        p.setXYZ(i, p.getX(i), -BEND + (BEND + v) * Math.cos(a), -(FROM - (BEND + v) * Math.sin(a)));
      }
      mesh.geometry.computeVertexNormals();
    }
    const end = (FROM + 0.096) / BEND;
    ring.position.set(0, -BEND + BEND * Math.cos(end), -(FROM - BEND * Math.sin(end)));
    body.position.copy(ring.position).negate(); // everything turns around the middle of the finger ring
    spin.position.copy(ring.position);
    spin.add(body);
    root.add(spin);
    return {
      root,
      fit: { turn: [-0.13, PI, 0], at: [0, 0.006, -0.004] }, // reverse grip: ring by the index finger, blade out past the pinky
      arm: { at: [-0.01, 0.015, 0], turn: [0.15, 1.3, 2.1] },
      pose(mode, t, hand) {
        let angle = 0, out = 0;
        if (mode === "draw") {
          angle = track(t, [[0.03, -TAU * 2], [0.55, -TAU * 0.6], [0.9, 0.22], [1.05, 0]]);
          out = track(t, [[0, 1], [0.76, 1], [1.02, 0]]);
        } else if (mode === "inspect") {
          angle = track(t, [[0.28, 0], [0.42, -0.3], [1.35, TAU * 2.4], [2.3, TAU * 4 + 0.25], [2.55, TAU * 4]]);
          out = track(t, [[0, 0], [0.3, 1], [2.3, 1], [2.6, 0]]);
          hand.x -= 0.07 * out;
          hand.y += 0.05 * out + 0.008 * Math.sin(angle) * out;
          hand.rz += track(t, [[2.4, 0], [2.72, -0.7], [3.02, 0.08], [3.2, 0]]);
        }
        spin.rotation.x = angle;
        hand.knife.x -= 0.042 * out;
        hand.curl = [1, 1 - 0.85 * out, 1 - 0.85 * out, 1 - 0.85 * out];
        hand.thumb = 1 - 0.9 * out;
      },
    };
  }

  function bayonet() {
    const root = new THREE.Group(), body = new THREE.Group();
    body.add(blade([
      [0.062, 0.017, -0.017, 0.006], [0.075, 0.017, -0.019, 0.006], [0.12, 0.017, -0.02, 0.006], [0.165, 0.017, -0.02, 0.006], [0.185, 0.016, -0.02, 0.0055],
      [0.2, 0.01, -0.019, 0.005], [0.215, 0.0055, -0.016, 0.0042], [0.232, 0.0035, -0.01, 0.003], [0.246, 0.0035, -0.003, 0.002], [0.258, 0.006, 0.0045, 0.0008],
    ]));
    inlay(body, [[0.188, 0.0135, 0.0028, 0.0024], [0.2, 0.008, 0.0026, 0.0024], [0.215, 0.0038, 0.0022, 0.0021], [0.232, 0.002, 0.0016, 0.0017], [0.248, 0.0028, 0.001, 0.0011]], EDGE); // the clip is sharpened
    slot(body, 0.074, 0.176, 0.0065, 0.003, 0.0052, 0x1c2026); // fuller
    slot(body, 0.187, 0.215, -0.0035, 0.0024, 0.0068, 0x07080a); // wire cutter slot
    for (let i = 0; i < 10; i++) { // saw teeth along the spine
      const u = 0.07 + i * 0.0098;
      body.add(loft([-0.0027, 0.0027].map((x) => [[x, 0.0162, -u], [x, 0.0162, -(u + 0.0098)], [x, 0.0228, -(u + 0.0022)]]), [0x4a525d]));
    }
    body.add(block(0.024, 0.062, 0.013, 0.056, 0.004, 0x4b525c)); // crossguard
    body.add(block(0.02, 0.011, 0.024, 0.064, -0.031, 0x4b525c)); // lower hook
    screw(body, 0.056, -0.018, 0.0038, 0.0255);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0048, 6, 20), flat(0x4b525c));
    muzzle.position.set(0, 0.048, -0.056);
    body.add(muzzle);
    for (let i = 0; i < 11; i++) { // ribbed grip
      const u = -0.059 + i * 0.01;
      body.add(turned([[u, 0.0155], [u + 0.0014, 0.0174], [u + 0.0058, 0.0174], [u + 0.0072, 0.0155]], 0x4a5139));
      body.add(turned([[u + 0.0072, 0.0144], [u + 0.01, 0.0144]], 0x171a12));
    }
    body.add(turned([[-0.094, 0.012], [-0.09, 0.019], [-0.066, 0.0198], [-0.058, 0.017]], 0x4b525c)); // pommel
    body.add(block(0.01, 0.009, 0.015, -0.076, 0.022, 0x23272e)); // release catch
    body.add(pin(-0.082, -0.008, 0.0036, 0.034, 0x07080a)); // lanyard hole
    root.add(body);
    return {
      root,
      fit: { turn: [0, 0, 0], at: [0, 0, 0] },
      arm: { at: [0, 0, 0], turn: [0.85, 0.3, -0.8] },
      pose(mode, t, hand) {
        let flip = 0, roll = 0, lift = 0, open = 0;
        if (mode === "draw") {
          flip = track(t, [[0.08, -TAU], [0.82, 0.16], [1.02, 0]]);
          lift = 0.07 * Math.sin(PI * clamp((t - 0.1) / 0.75));
          open = track(t, [[0, 1], [0.68, 1], [0.88, 0]]);
        } else if (mode === "inspect") {
          roll = track(t, [[0, 0], [0.5, 1.25], [1.1, -0.95], [1.48, 0]]);
          const u = clamp((t - 1.58) / 0.95);
          flip = TAU * 2 * (u * 0.75 + smooth(u) * 0.25);
          lift = 4 * u * (1 - u) * 0.19;
          open = track(t, [[1.46, 0], [1.6, 1], [2.38, 1], [2.55, 0]]);
          hand.x -= track(t, [[0, 0], [0.4, 0.07], [2.7, 0.07], [3.2, 0]]);
          // The hand dips before the throw, follows it up, and gives a little on the catch
          hand.y += track(t, [[0, 0], [0.4, 0.04], [1.25, 0.04], [1.48, -0.025], [1.68, 0.075], [2.4, 0.04], [2.6, -0.018], [2.8, 0.01], [3.2, 0]]);
        }
        hand.rz += roll;
        body.rotation.x = flip;
        hand.lift = lift;
        // The pinky lets go first and closes first
        hand.curl = [0.7, 0.8, 0.9, 1].map((amount) => 1 - Math.min(1, open * amount * 1.25));
        hand.thumb = 1 - 0.9 * open;
      },
    };
  }

  function butterfly() {
    const root = new THREE.Group();
    const PIVOT = 0.062, GAP = 0.0105;
    function handle(color, latch) {
      const g = new THREE.Group();
      g.add(grip([[-0.135, 0.0098, -0.0098, 0.013], [-0.118, 0.0109, -0.0109, 0.0142], [-0.07, 0.0096, -0.0096, 0.0136], [-0.03, 0.0105, -0.0105, 0.0142], [0, 0.0102, -0.0102, 0.014]], color));
      g.add(grip([[-0.014, 0.0113, -0.0113, 0.0154], [0.0125, 0.009, -0.009, 0.0142]], 0x929ca8)); // bolster
      g.add(grip([[-0.147, 0.008, -0.008, 0.013], [-0.141, 0.011, -0.011, 0.0154], [-0.128, 0.0108, -0.0108, 0.015]], 0x929ca8)); // end cap
      for (const [from, to] of [[-0.124, -0.105], [-0.1, -0.078], [-0.073, -0.051], [-0.046, -0.02]]) slot(g, from, to, 0, 0.0069, 0.0088, 0x07080a);
      screw(g, 0, 0, 0.0058, 0.0176);
      screw(g, -0.135, 0, 0.0038, 0.0168);
      if (latch) g.add(block(0.006, 0.026, 0.007, -0.1515, 0, 0x929ca8));
      return g;
    }
    // The safe handle stays in the hand. The blade turns on its pin, and the other handle turns on the blade's second pin.
    const safe = handle(0x3a424c, false), bite = handle(0x58626f, true);
    safe.position.set(0, GAP, -PIVOT);
    const onSafe = new THREE.Group(), onBlade = new THREE.Group();
    onSafe.position.copy(safe.position);
    const steel = new THREE.Group();
    steel.add(blade([
      [-0.013, 0.0125, -0.0125, 0.0046], [0.004, 0.0155, -0.0135, 0.0046], [0.03, 0.0152, -0.0155, 0.0046], [0.075, 0.015, -0.017, 0.0044], [0.105, 0.0145, -0.0182, 0.004],
      [0.122, 0.0095, -0.0178, 0.0034], [0.138, 0.004, -0.0155, 0.0026], [0.153, 0.0005, -0.01, 0.0018], [0.166, -0.002, -0.0035, 0.0008],
    ]));
    slot(steel, 0.016, 0.098, 0.005, 0.0022, 0.0045, 0x1c2026);
    inlay(steel, [[0.108, 0.0117, 0.0019, 0.002], [0.122, 0.007, 0.0017, 0.0022], [0.138, 0.0022, 0.0013, 0.0019], [0.153, -0.0008, 0.0009, 0.0013]], EDGE);
    steel.position.y = -GAP;
    onBlade.position.y = -GAP * 2;
    onBlade.add(bite);
    onSafe.add(steel, onBlade);
    root.add(safe, onSafe);
    return {
      root,
      fit: { turn: [0, 0, 0], at: [0, -0.004, 0.004] },
      arm: { at: [0, 0, 0], turn: [0.8, 0.32, -0.8] },
      pose(mode, t, hand) {
        let bladeAngle = 0, biteAngle = 0, out = 0;
        if (mode === "draw") {
          bladeAngle = track(t, [[0, PI], [0.3, PI], [0.88, -0.14], [1.04, 0]]);
          biteAngle = track(t, [[0, 0], [0.42, PI], [0.93, TAU + 0.12], [1.05, TAU]]);
          out = track(t, [[0, 1], [0.82, 1], [1.04, 0]]);
        } else if (mode === "inspect") {
          bladeAngle = track(t, [[0.26, 0], [0.8, PI], [1.04, PI], [1.6, 0], [1.95, 0], [2.36, PI], [2.78, -0.1], [2.95, 0]]);
          biteAngle = track(t, [[0, 0], [0.34, PI], [0.78, TAU], [1.02, TAU], [1.32, PI * 3], [1.6, TAU * 2], [1.95, TAU * 2], [2.36, PI * 5], [2.78, TAU * 3 + 0.12], [2.98, TAU * 3]]);
          out = track(t, [[0, 0], [0.25, 1], [2.7, 1], [3.05, 0]]);
          hand.x -= 0.075 * out;
          hand.y += 0.055 * out + 0.006 * Math.sin(biteAngle) * out; // the hand rocks with the swinging handle
          hand.rz += track(t, [[0, 0], [0.4, 0.55], [0.85, -0.2], [1.35, 0.6], [1.75, 0], [2.05, 0], [2.45, 0.5], [2.95, -0.06], [3.15, 0]]);
          hand.rx += track(t, [[0, 0], [0.4, -0.25], [2.6, -0.25], [3.1, 0]]);
        }
        onSafe.rotation.x = bladeAngle;
        onBlade.rotation.x = biteAngle - bladeAngle;
        hand.knife.x -= 0.02 * out;
        hand.curl = [1, 1 - 0.25 * out, 1 - 0.75 * out, 1 - 0.8 * out];
        hand.thumb = 1 - 0.45 * out;
      },
    };
  }

  // ----- hands -----
  // A right hand closed around the z axis, index finger toward -z, in a fingerless glove.

  const GLOVE = flat(0x56624a), PAD = flat(0x2c3227), SKIN = flat(0xc58f6e), NAIL = flat(0xe0b8a2);
  const SLEEVE = flat(0x3e4637), CUFF = flat(0x2f3529);
  const soft = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  function add(parent, geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }
  // A tapered length of finger lying along +x, with a rounded joint at its root
  function bone(parent, length, from, to, material) {
    add(parent, new THREE.CylinderGeometry(to, from, length, 7), material, length / 2, 0, 0).rotation.z = -PI / 2;
    add(parent, new THREE.IcosahedronGeometry(from * 1.04, 1), material, 0, 0, 0);
  }
  const oval = (z, x, y, rx, ry) => Array.from({ length: 10 }, (_, i) => [x + Math.cos((i / 10) * TAU) * rx, y + Math.sin((i / 10) * TAU) * ry, z]);

  function makeHand() {
    const root = new THREE.Group();
    const palm = loft([
      oval(-0.047, 0.031, -0.006, 0.008, 0.026), oval(-0.038, 0.031, -0.006, 0.013, 0.034), oval(0, 0.032, -0.004, 0.015, 0.037),
      oval(0.04, 0.033, -0.006, 0.015, 0.033), oval(0.058, 0.034, -0.01, 0.016, 0.026),
    ], [0x56624a], soft);
    root.add(palm);
    add(root, new THREE.IcosahedronGeometry(1, 1), PAD, 0.044, 0.002, 0.002).scale.set(0.007, 0.026, 0.038); // back of the glove
    add(root, new THREE.CylinderGeometry(0.027, 0.029, 0.024, 10), PAD, 0.034, 0.041, 0.024); // wrist strap
    const fingers = [[-0.031, 1], [-0.009, 1.06], [0.013, 1], [0.034, 0.84]].map(([z, size]) => {
      add(root, new THREE.IcosahedronGeometry(0.0085, 1), PAD, 0.04, -0.027, z); // knuckle guard
      const joints = [];
      let parent = root;
      [[0.043, 0.0108, 0.0099, GLOVE], [0.032, 0.0096, 0.0087, SKIN], [0.022, 0.0086, 0.0074, SKIN]].forEach(([length, from, to, material]) => {
        const joint = new THREE.Group();
        if (parent === root) joint.position.set(0.027, -0.031, z);
        else joint.position.x = joints[joints.length - 1].userData.length;
        joint.userData.length = length * size;
        bone(joint, length * size, from * Math.sqrt(size), to * Math.sqrt(size), material);
        parent.add(joint);
        joints.push(joint);
        parent = joint;
      });
      const tip = joints[2];
      add(tip, new THREE.IcosahedronGeometry(0.0076 * Math.sqrt(size), 1), SKIN, tip.userData.length, 0, 0);
      add(tip, new THREE.BoxGeometry(0.011, 0.003, 0.010), NAIL, tip.userData.length * 0.72, 0.0078 * Math.sqrt(size), 0);
      return joints;
    });
    const thumb = new THREE.Group(), thumbTip = new THREE.Group();
    thumb.position.set(0.028, 0.029, -0.012);
    bone(thumb, 0.041, 0.0125, 0.0105, GLOVE);
    thumbTip.position.x = 0.04;
    bone(thumbTip, 0.03, 0.0101, 0.0083, SKIN);
    add(thumbTip, new THREE.IcosahedronGeometry(0.0085, 1), SKIN, 0.03, 0, 0);
    thumb.add(thumbTip);
    root.add(thumb);
    return {
      root,
      set(curls, grasp) {
        const now = calm() ? 0 : performance.now() / 1000;
        fingers.forEach((joints, i) => {
          const c = curls[i] - 0.025 * (0.5 + 0.5 * Math.sin(now * 0.9 + i * 1.3)); // fingers are never quite still
          joints[0].rotation.z = PI + (1 - c) * 0.75;
          joints[1].rotation.z = -1.5 * c - 0.1;
          joints[2].rotation.z = -1.45 * c - 0.05;
        });
        thumb.rotation.set(0, 2.15 - (1 - grasp) * 1.1, -0.15 + (1 - grasp) * 0.7);
        thumbTip.rotation.set(0, 0, -0.55 * grasp);
      },
    };
  }

  // A hand with a forearm that always runs from its wrist to the same elbow, off the screen
  const FORWARD = new THREE.Vector3(0, 0, 1);
  function limb(elbowAt, mirror = false) {
    const root = new THREE.Group(), arm = new THREE.Group(), side = new THREE.Group();
    const hand = makeHand();
    side.add(hand.root);
    if (mirror) side.scale.x = -1;
    arm.add(side);
    arm.scale.setScalar(1.2);
    arm.rotation.order = "YXZ";
    const forearm = new THREE.Group();
    add(forearm, new THREE.CylinderGeometry(0.05, 0.032, 0.42, 10), SLEEVE, 0, 0, 0.225).rotation.x = PI / 2;
    add(forearm, new THREE.CylinderGeometry(0.038, 0.035, 0.03, 10), CUFF, 0, 0, 0.026).rotation.x = PI / 2;
    root.add(arm, forearm);
    const elbow = new THREE.Vector3(...elbowAt), wrist = new THREE.Vector3(), way = new THREE.Vector3();
    return {
      root, arm, hand,
      update() {
        arm.updateMatrix();
        wrist.set(mirror ? -0.034 : 0.034, 0.05, 0.024).applyMatrix4(arm.matrix);
        forearm.position.copy(wrist);
        forearm.quaternion.setFromUnitVectors(FORWARD, way.copy(elbow).sub(wrist).normalize());
      },
    };
  }

  const kinds = { karambit, bayonet, butterfly };
  const duration = { draw: 1.05, inspect: 3.2, flip: 1.45, slash: 0.55, backslash: 0.55, stab: 0.9 };
  const UP = new THREE.Vector3(0, 1, 0);
  // Each swing winds up, cuts, carries past, and settles
  const SWINGS = {
    // right click: pull back, drive it in, hold it there, pull it out
    stab: {
      x: [[0, 0], [0.19, 0.05], [0.34, -0.15], [0.5, -0.15], [0.9, 0]],
      y: [[0, 0], [0.19, -0.035], [0.34, 0.075], [0.5, 0.065], [0.9, 0]],
      z: [[0, 0], [0.19, 0.11], [0.34, -0.23], [0.5, -0.215], [0.9, 0]],
      rx: [[0, 0], [0.19, 0.28], [0.34, -0.6], [0.5, -0.55], [0.9, 0]],
      ry: [[0, 0], [0.19, -0.18], [0.34, 0.22], [0.5, 0.2], [0.9, 0]],
    },
    slash: {
      x: [[0, 0], [0.1, 0.07], [0.23, -0.25], [0.31, -0.28], [0.55, 0]],
      y: [[0, 0], [0.1, 0.08], [0.23, -0.015], [0.31, -0.04], [0.55, 0]],
      z: [[0, 0], [0.1, 0.03], [0.22, -0.09], [0.55, 0]],
      ry: [[0, 0], [0.1, -0.32], [0.23, 0.72], [0.31, 0.85], [0.55, 0]],
      rz: [[0, 0], [0.1, -0.6], [0.23, 1.0], [0.31, 1.18], [0.55, 0]],
    },
    backslash: {
      x: [[0, 0], [0.1, -0.2], [0.23, 0.09], [0.31, 0.12], [0.55, 0]],
      y: [[0, 0], [0.1, 0.02], [0.23, 0.07], [0.31, 0.085], [0.55, 0]],
      z: [[0, 0], [0.1, -0.03], [0.22, -0.1], [0.55, 0]],
      ry: [[0, 0], [0.1, 0.65], [0.23, -0.35], [0.31, -0.45], [0.55, 0]],
      rz: [[0, 0], [0.1, 0.95], [0.23, -0.5], [0.31, -0.68], [0.55, 0]],
    },
  };

  function make(kind, options = {}) {
    const knife = kinds[kind]();
    const state = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, lift: 0, curl: [1, 1, 1, 1], thumb: 1, knife: { x: 0 } });
    if (!options.hand) {
      return {
        root: knife.root,
        pose(mode, t) {
          const s = state();
          knife.pose(mode, t, s);
          knife.root.position.y = s.lift;
        },
      };
    }
    const right = limb([0.23, -0.4, 0.3]), holder = new THREE.Group();
    holder.add(knife.root);
    knife.root.rotation.set(...knife.fit.turn);
    right.arm.add(holder);
    const up = new THREE.Vector3();
    // the streak a fast cut leaves behind it
    const trail = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.33, 28, 1, 0, 1.7), new THREE.MeshBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    trail.position.set(0.02, -0.06, -0.42);
    trail.userData.flash = true;
    trail.frustumCulled = false;
    right.root.add(trail);
    return {
      root: right.root,
      pose(mode, t) {
        const s = state();
        const swing = SWINGS[mode];
        const cut = mode === "slash" || mode === "backslash";
        trail.visible = cut;
        if (cut) {
          trail.material.opacity = track(t, [[0, 0], [0.09, 0], [0.17, 0.6], [0.4, 0], [0.55, 0]]);
          trail.rotation.z = mode === "slash" ? track(t, [[0, -0.9], [0.09, -0.6], [0.34, 1.7], [0.55, 2]]) : track(t, [[0, 2.3], [0.09, 2], [0.34, -0.3], [0.55, -0.6]]);
        }
        holder.rotation.x = 0;
        if (mode === "flip") {
          // toss it up, two turns in the air, and catch it
          s.lift += track(t, [[0, 0], [0.22, -0.035], [0.66, 0.25], [1.08, 0], [1.2, -0.03], [1.45, 0]]);
          s.y += track(t, [[0, 0], [0.22, -0.04], [0.38, 0.05], [1.08, 0.01], [1.2, -0.035], [1.45, 0]]);
          s.rx += track(t, [[0, 0], [0.22, -0.2], [0.38, 0.25], [1.08, 0.05], [1.22, -0.14], [1.45, 0]]);
          holder.rotation.x = track(t, [[0, 0], [0.3, 0], [1.05, PI * 4], [1.45, PI * 4]]);
          const open = track(t, [[0, 0], [0.28, 0], [0.42, 1], [0.95, 1], [1.08, 0], [1.45, 0]]);
          s.curl = s.curl.map((c) => c - 0.7 * open);
          s.thumb -= 0.75 * open;
        }
        if (mode === "draw") {
          s.y += track(t, [[0, -0.3], [0.36, 0.022], [0.58, 0]]);
          s.rx += track(t, [[0, -0.65], [0.36, 0.07], [0.6, 0]]);
        } else if (swing) {
          for (const key in swing) s[key] += track(t, swing[key]);
        }
        knife.pose(mode, t, s);
        const [ax, ay, az] = knife.arm.at, [rx, ry, rz] = knife.arm.turn;
        right.arm.position.set(ax + s.x, ay + s.y, az + s.z);
        right.arm.rotation.set(rx + s.rx, ry + s.ry, rz + s.rz);
        right.update();
        // A toss goes straight up on screen, whichever way the hand is turned
        up.copy(UP).applyQuaternion(right.arm.quaternion.clone().invert()).multiplyScalar(s.lift);
        holder.position.set(knife.fit.at[0] + s.knife.x + up.x, knife.fit.at[1] + up.y, knife.fit.at[2] + up.z);
        right.hand.set(s.curl, s.thumb);
      },
    };
  }

  // ----- guns -----
  // Where each hand goes on each gun. The gun's grip is near 0, 0, 0 and its barrel points toward -z.
  const HOLDS = {
    ak: { right: [-0.022, -0.082, 0.05], tilt: 0.35, left: [-0.004, -0.028, -0.25], well: [0, -0.13, -0.12], mag: [0.028, 0.14, 0.055, 0x4a2630] },
    m4a4: { right: [-0.022, -0.08, 0.04], tilt: 0.32, left: [-0.004, -0.03, -0.24], well: [0, -0.13, -0.11], mag: [0.028, 0.13, 0.055, 0x2a2d31] },
    m4: { right: [-0.022, -0.08, 0.04], tilt: 0.32, left: [-0.004, -0.03, -0.24], well: [0, -0.13, -0.11], mag: [0.028, 0.13, 0.055, 0x2a2d31] },
    deagle: { right: [-0.022, -0.083, 0.03], tilt: 0.24, cup: [0.012, -0.115, 0.012], well: [0, -0.2, 0.04], mag: [0.026, 0.11, 0.04, 0xb9bec6] },
  };

  function gun(kind, model) {
    const hold = HOLDS[kind], pistol = Boolean(hold.cup);
    const root = new THREE.Group(), body = new THREE.Group();
    root.add(body);
    body.add(model);
    const right = limb([0.2, -0.5, 0.42]), left = limb(pistol ? [-0.3, -0.5, 0.35] : [-0.36, -0.46, 0.16], true);
    body.add(right.root, left.root);
    const mag = add(left.arm, new THREE.BoxGeometry(...hold.mag.slice(0, 3)), flat(hold.mag[3]), 0, 0.01, -0.01);
    mag.rotation.x = PI / 2;
    mag.visible = false;
    const back = spring(520, 26), climb = spring(420, 22), twist = spring(380, 20);
    return {
      root, body,
      kick(strength) {
        back.v += strength * 2.2;
        climb.v += strength * 6.5;
        twist.v += (Math.random() - 0.5) * strength * 9;
      },
      pose(mode, t, delta, length = 1) {
        const s = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
        let away = 0, drop = 0, open = 0;
        mag.visible = false;
        if (mode === "draw") {
          s.y = track(t, [[0, -0.28], [0.36, 0.018], [0.6, 0]]);
          s.rx = track(t, [[0, -0.85], [0.36, 0.07], [0.6, 0]]);
          s.rz = track(t, [[0, -0.5], [0.4, 0.05], [0.65, 0]]);
        } else if (mode === "inspect") {
          s.x = track(t, [[0, 0], [0.55, -0.075], [2.45, -0.075], [3, 0]]);
          s.y = track(t, [[0, 0], [0.55, 0.045], [1.5, 0.03], [2.3, 0.05], [3, 0]]);
          s.ry = track(t, [[0, 0], [0.6, 0.62], [1.35, 0.72], [2.05, -0.12], [2.5, -0.18], [3, 0]]);
          s.rz = track(t, [[0, 0], [0.6, -0.55], [1.35, -0.66], [2.05, 0.6], [2.5, 0.66], [3, 0]]);
          s.rx = track(t, [[0, 0], [0.6, 0.16], [2.4, 0.2], [3, 0]]);
        } else if (mode === "reload") {
          const u = t / length;
          s.rz = track(u, [[0, 0], [0.14, pistol ? -0.25 : 0.38], [0.52, pistol ? -0.32 : 0.45], [0.62, pistol ? -0.2 : 0.3], [0.84, -0.09], [1, 0]]);
          s.rx = track(u, [[0, 0], [0.14, pistol ? 0.32 : 0.14], [0.5, pistol ? 0.38 : 0.2], [0.58, pistol ? 0.5 : 0.31], [0.66, 0.16], [0.9, -0.04], [1, 0]]);
          s.y = track(u, [[0, 0], [0.14, -0.022], [0.5, -0.04], [0.575, -0.008], [0.66, -0.03], [1, 0]]);
          s.x = track(u, [[0, 0], [0.16, -0.035], [0.75, -0.035], [1, 0]]);
          s.z = track(u, [[0, 0], [0.86, 0], [0.92, 0.022], [1, 0]]); // the last click
          away = track(u, [[0.03, 0], [0.16, 1], [0.66, 1], [0.86, 0]]);
          drop = track(u, [[0.19, 0], [0.31, 1], [0.41, 1], [0.54, 0]]);
          open = track(u, [[0.26, 0], [0.32, 1], [0.38, 1], [0.45, 0]]);
          mag.visible = (u > 0.13 && u < 0.3) || (u > 0.39 && u < 0.56);
        }
        const still = calm();
        const push = back.step(0, delta), lift = climb.step(0, delta), roll = twist.step(0, delta);
        body.position.set(s.x, s.y + lift * 0.12, s.z + push);
        body.rotation.set(s.rx + lift, s.ry, s.rz + (still ? 0 : roll));
        const [rx, ry, rz] = hold.right;
        right.arm.position.set(rx, ry, rz);
        right.arm.rotation.set(PI / 2 - hold.tilt, 0, 0);
        right.hand.set([mode === "inspect" || mode === "reload" ? 0.92 : 0.72, 1, 1, 1], 1); // trigger finger
        right.update();
        const home = pistol ? hold.cup : hold.left, well = hold.well;
        left.arm.position.set(
          home[0] + (well[0] - home[0]) * away - 0.09 * drop,
          home[1] + (well[1] - home[1]) * away - 0.34 * drop,
          home[2] + (well[2] - home[2]) * away + 0.14 * drop,
        );
        if (pistol) left.arm.rotation.set(PI / 2 - hold.tilt + 0.5 * drop, -0.35, -0.2);
        else left.arm.rotation.set(0.95 * away + 0.6 * drop, 0.12, 1.9 * (1 - away));
        left.update();
        const c = 1 - 0.75 * open;
        left.hand.set([c, c, c, c], 1 - 0.7 * open);
      },
    };
  }

  // ----- anything else in the hand -----

  // model is centered on itself and stands along +y. Put root on the camera.
  function carry(model) {
    const right = limb([0.3, -0.55, 0.3]), holder = new THREE.Group();
    holder.add(model);
    holder.scale.setScalar(1 / 1.2); // the arm is scaled up, the thing in it should not be
    holder.rotation.x = -PI / 2;
    holder.position.set(-0.014, -0.008, 0.004);
    right.arm.add(holder);
    right.arm.position.set(0.19, -0.15, -0.4);
    right.arm.rotation.set(0.95, 0.3, -0.75);
    right.update();
    right.hand.set([0.5, 0.52, 0.56, 0.6], 0.55);
    // raise: 0 below the screen, 1 held up. throwing: 0 to 1 through an overhand throw. full: still holding it.
    right.root.userData.pose = (raise, throwing, full) => {
      const low = (1 - raise * raise * (3 - 2 * raise)) * 0.32;
      const u = throwing;
      const up = track(u, [[0, 0], [0.16, 0.13], [0.38, 0.02], [1, -0.42]]);
      const out = track(u, [[0, 0], [0.16, 0.14], [0.38, -0.2], [1, -0.08]]);
      const turn = track(u, [[0, 0], [0.16, 0.75], [0.38, -0.7], [1, -1.05]]);
      right.arm.position.set(0.19 - 0.07 * Math.max(0, turn * -1), -0.15 - low + up, -0.4 + out);
      right.arm.rotation.set(0.95 + turn - low * 1.6, 0.3, -0.75);
      holder.visible = full;
      const grip = full ? 1 : 0.15;
      right.hand.set([0.5 * grip, 0.52 * grip, 0.56 * grip, 0.6 * grip], 0.55 * grip);
      right.update();
    };
    return right.root;
  }

  // ----- feel -----

  // Viewmodel options from the game menu: cl_righthand, r_drawviewmodel and how far out it is held
  const options = { show: true, left: false, tracers: true, away: 0 };
  try {
    Object.assign(options, JSON.parse(localStorage.getItem("viewmodel") || "{}"));
  } catch {}
  const form = { show: document.getElementById("vm-show"), left: document.getElementById("vm-left"), tracers: document.getElementById("vm-tracers"), away: document.getElementById("vm-away") };
  if (form.show) {
    form.show.checked = options.show;
    form.left.checked = options.left;
    form.tracers.checked = options.tracers;
    form.away.value = options.away;
    const save = () => {
      Object.assign(options, { show: form.show.checked, left: form.left.checked, tracers: form.tracers.checked, away: Number(form.away.value) || 0 });
      localStorage.setItem("viewmodel", JSON.stringify(options));
    };
    for (const input of Object.values(form)) {
      input.addEventListener("input", save);
      input.addEventListener("change", () => input.blur()); // give WASD back to the game
    }
  }

  function feel(player) {
    const root = new THREE.Group(), mount = new THREE.Group();
    root.add(mount);
    const yaw = spring(190, 17), pitch = spring(190, 17), drop = spring(150, 10.5), lean = spring(130, 14), push = spring(130, 15);
    let lastYaw = null, lastPitch = 0, phase = 0, stride = 0, time = 0;
    return {
      root, mount,
      // a shove, for a swing or a hit
      punch(x, y) {
        if (calm()) return;
        yaw.v += x;
        pitch.v += y;
      },
      update(delta) {
        mount.visible = options.show;
        mount.scale.x = options.left ? -1 : 1;
        mount.position.z = -options.away;
        if (calm() || delta <= 0) {
          root.position.set(0, 0, 0);
          root.rotation.set(0, 0, 0);
          lastYaw = null;
          return;
        }
        time += delta;
        let turn = 0, tip = 0;
        if (lastYaw !== null && Math.abs(player.yaw - lastYaw) < 0.8) {
          turn = (player.yaw - lastYaw) / delta;
          tip = (player.pitch - lastPitch) / delta;
        }
        lastYaw = player.yaw;
        lastPitch = player.pitch;
        const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
        const right = player.vx * cos - player.vz * sin, ahead = -player.vx * sin - player.vz * cos;
        const speed = Math.hypot(player.vx, player.vz);
        stride += ((player.ground ? Math.min(1, speed / 6) : 0) - stride) * Math.min(1, delta * 8);
        phase += delta * (5 + 5.5 * stride);
        const ry = yaw.step(clamp(-turn * 0.011, -0.085, 0.085), delta);
        const rx = pitch.step(clamp(-tip * 0.011, -0.07, 0.07), delta);
        const y = drop.step(clamp(-player.vy * 0.0055, -0.038, 0.045), delta);
        const rz = lean.step(clamp(-right * 0.008, -0.06, 0.06), delta);
        const z = push.step(clamp(ahead * 0.0022, -0.018, 0.022), delta);
        root.position.set(
          ry * 0.22 + Math.sin(phase) * 0.011 * stride,
          -rx * 0.18 + y - Math.abs(Math.cos(phase)) * 0.013 * stride + Math.sin(time * 1.6) * 0.0028,
          z,
        );
        root.rotation.set(rx + y * 0.5, ry, rz + Math.sin(time * 1.1) * 0.006 + Math.sin(phase) * 0.012 * stride);
      },
    };
  }

  return { make, gun, carry, feel, duration, options };
})();
