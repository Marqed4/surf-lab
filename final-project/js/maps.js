// Extra maps for the game: a spray control range and a surf course.
// Both live far away from the room in the same scene, and take over the
// player while they are active. js/game.js calls update() every frame.

(() => {
  const game = window.roomGame;
  if (!game) return;
  const { scene, camera, player, held, hint, noise } = game;
  const info = document.getElementById("hud-info");
  const RAD = Math.PI / 180;

  function box(w, h, d, x, y, z, color, parent = scene) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  // Lines drawn on big flat surfaces, so you can judge distance and slope
  const gridInk = new THREE.LineBasicMaterial({ color: 0x1c1d16, transparent: true, opacity: 0.35 });
  function lines(points, parent) {
    const shape = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
    parent.add(new THREE.LineSegments(shape, gridInk));
  }
  function floorGrid(x1, x2, z1, z2, y, step, parent) {
    const points = [];
    for (let x = x1; x <= x2 + 0.001; x += step) points.push([x, y + 0.02, z1], [x, y + 0.02, z2]);
    for (let z = z1; z <= z2 + 0.001; z += step) points.push([x1, y + 0.02, z], [x2, y + 0.02, z]);
    lines(points, parent);
  }

  // ----- sound, made in code -----

  function tone(from, to, seconds, volume, type = "triangle", delay = 0) {
    const audio = game.audio();
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(game.output());
    osc.start(t);
    osc.stop(t + seconds);
  }
  const click = (delay, pitch = 2400) => tone(pitch, pitch / 3, 0.035, 0.07, "square", delay);
  // a shrine bell, for going through a portal
  function bell() {
    window.access?.heard("bell");
    tone(392, 390, 1.8, 0.09, "sine");
    tone(1078, 1072, 1.1, 0.035, "sine");
    tone(2117, 2105, 0.5, 0.015, "sine");
  }

  // ----- guns -----
  // Patterns are where each bullet goes relative to your aim, in degrees [right, up].
  // They are approximations of the 1.6 sprays, made for practice.

  const WEAPONS = {
    ak: {
      name: "AK-47", size: 30, delay: 0.1, auto: true, reload: 2.45,
      pattern: [[0,0],[0,.35],[-.05,.9],[-.1,1.65],[-.1,2.55],[0,3.5],[.15,4.4],[.3,5.2],[.2,5.8],[-.35,6.15],[-1.05,6.35],[-1.8,6.45],[-2.5,6.55],[-3,6.7],[-3.25,6.8],[-2.9,6.95],[-2.1,7],[-1.1,7.05],[0,7.1],[1.1,7.1],[2.05,7.15],[2.75,7.2],[3.1,7.25],[2.95,7.3],[2.3,7.3],[1.4,7.35],[.4,7.4],[-.6,7.4],[-1.4,7.45],[-1.9,7.45]],
      shot() { noise(0.28, 2600, 0.3); tone(190, 45, 0.16, 0.22); },
      body: 0x7a4a1e, length: 0.62,
    },
    m4: {
      name: "M4A1", size: 30, delay: 0.09, auto: true, reload: 3.05,
      pattern: [[0,0],[0,.25],[0,.65],[.05,1.2],[.05,1.9],[0,2.6],[-.1,3.3],[-.2,3.95],[-.15,4.45],[.2,4.75],[.7,4.9],[1.25,5],[1.75,5.1],[2.1,5.2],[2.25,5.25],[2,5.35],[1.4,5.4],[.65,5.45],[-.15,5.5],[-.95,5.5],[-1.6,5.55],[-2.05,5.6],[-2.25,5.6],[-2.1,5.65],[-1.6,5.65],[-.9,5.7],[-.1,5.7],[.6,5.75],[1.15,5.75],[1.45,5.8]],
      shot() { noise(0.22, 3600, 0.25); tone(260, 70, 0.11, 0.16); },
      body: 0x22252a, length: 0.58,
    },
    deagle: {
      name: "Desert Eagle", size: 7, delay: 0.27, auto: false, reload: 2.2,
      pattern: [[0,0],[.15,2.6],[-.25,4.6],[.35,6.1],[-.4,7.2],[.45,8],[-.3,8.6]],
      shot() {
        noise(0.05, 7500, 0.42); // crack
        noise(0.55, 1300, 0.34); // boom and tail
        tone(150, 32, 0.32, 0.34, "sine"); // thump
        tone(3100, 900, 0.09, 0.05, "square", 0.02); // metallic ring
        click(0.11, 1900); // slide back
        click(0.19, 2700); // slide forward
      },
      body: 0xb9bec6, length: 0.28,
    },
  };

  Object.assign(WEAPONS.ak, { name: "AK-74", model: "ak" });
  Object.assign(WEAPONS.deagle, { model: "deagle" });
  WEAPONS.m4a4 = { ...WEAPONS.m4, name: "M4A4", model: "m4a4" };
  Object.assign(WEAPONS.m4, {
    name: "M4A1", model: "m4", size: 25,
    pattern: WEAPONS.m4.pattern.slice(0, 25).map(([x, y]) => [x * 0.8, y * 0.8]),
    shot() { noise(0.13, 900, 0.16); tone(140, 60, 0.07, 0.06); }, // suppressed
  });
  for (const [kind, name] of [["karambit", "Karambit"], ["bayonet", "Bayonet"], ["butterfly", "Butterfly knife"]]) {
    WEAPONS[kind] = {
      name, model: "knife", knife: kind, melee: true, size: 1, delay: 0.45, auto: true, reload: 0, pattern: [[0, 0]],
      shot() { noise(0.16, 3200, 0.1); },
    };
  }

  // Recorded sounds over the synthesized ones, which stay as the fallback
  const LOUD = { ak: 0.5, m4a4: 0.45, m4: 0.5, deagle: 0.55, knife: 0.5 };
  for (const w of Object.values(WEAPONS)) {
    const synth = w.shot;
    w.shot = () => game.sample(w.model, LOUD[w.model]) || synth();
  }

  // ----- spray range -----

  const RANGE = { x: 100, wall: -12 };
  const range = new THREE.Group();
  scene.add(range);
  const skinned = (mesh, name, x, y, shade = 0xffffff) => {
    mesh.material.color.set(shade);
    mesh.material.map = window.csTex.get(name, x, y);
    return mesh;
  };
  skinned(box(14, 0.2, 22, RANGE.x, -0.1, -3, 0, range), "sand", 7, 11);
  skinned(box(14, 6, 0.3, RANGE.x, 3, RANGE.wall - 0.15, 0, range), "sandstone", 5, 2);
  skinned(box(0.3, 6, 22, RANGE.x - 7, 3, -3, 0, range), "sandstone", 8, 2, 0xd8c8a8);
  skinned(box(0.3, 6, 22, RANGE.x + 7, 3, -3, 0, range), "sandstone", 8, 2, 0xd8c8a8);
  skinned(box(14, 6, 0.3, RANGE.x, 3, 8, 0, range), "sandstone", 5, 2, 0xd8c8a8);
  skinned(box(14, 0.2, 22, RANGE.x, 6.1, -3, 0, range), "beams", 4, 7);
  floorGrid(RANGE.x - 7, RANGE.x + 7, -12, 8, 0, 1, range);
  skinned(box(1.2, 1.2, 1.2, RANGE.x - 4.5, 0.6, -6, 0, range), "crate", 1, 1);
  skinned(box(1.2, 1.2, 1.2, RANGE.x + 4.8, 0.6, -8.5, 0, range), "crate", 1, 1);
  const TARGET = { x: RANGE.x, y: 1.6, r: 0.3 };
  [[0.3, 0xd8342c], [0.2, 0xf2ead8], [0.1, 0xd8342c]].forEach(([r, color], i) => {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshBasicMaterial({ color }));
    ring.position.set(TARGET.x, TARGET.y, RANGE.wall + 0.005 + i * 0.002);
    range.add(ring);
  });
  const guide = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 12), new THREE.MeshBasicMaterial({ color: 0x4dff88, depthTest: false }));
  guide.renderOrder = 2;
  range.add(guide);
  range.visible = false;

  const holes = [];
  const holeShape = new THREE.PlaneGeometry(0.07, 0.07);
  const holePaint = new THREE.MeshBasicMaterial({ color: 0x14100a });
  function addHole(point) {
    const hole = new THREE.Mesh(holeShape, holePaint);
    hole.position.set(point.x, point.y, RANGE.wall + 0.012);
    range.add(hole);
    holes.push(hole);
    if (holes.length > 300) range.remove(holes.shift());
  }
  function clearHoles() {
    holes.splice(0).forEach((hole) => range.remove(hole));
  }

  // ----- tracers -----
  // A streak that flies from the muzzle to wherever the bullet lands, and a spark where it does.

  const TRACERS = {
    ak: { color: 0xffb13b, width: 0.026, glow: 1 },
    m4a4: { color: 0xffd36a, width: 0.022, glow: 1 },
    m4: { color: 0xffe3a0, width: 0.016, glow: 0.45 }, // suppressed, so fainter
    deagle: { color: 0xff8a2a, width: 0.034, glow: 1 },
  };
  const streakShape = new THREE.CylinderGeometry(1, 0.25, 1, 6, 1, true).translate(0, 0.5, 0); // tail at 0, head at 1
  const sparkShape = new THREE.OctahedronGeometry(1);
  const flights = [];
  const fx = new THREE.Group();
  fx.visible = false;
  scene.add(fx);
  const ALONG = new THREE.Vector3(0, 1, 0);
  function light(shape, color) {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    fx.add(mesh);
    return mesh;
  }
  function tracer(dir, reach) {
    if (!window.KNIVES.options.tracers) return;
    const look = TRACERS[weapon.model];
    // How far the bullet gets before it meets a wall, the floor or the ceiling
    const eye = [player.x, player.y + player.eye, player.z], way = [dir.x, dir.y, dir.z];
    const low = [RANGE.x - 6.85, 0, RANGE.wall], high = [RANGE.x + 6.85, 6, 7.85];
    let far = 60;
    if (reach) far = reach;
    else for (let i = 0; i < 3; i++) if (way[i]) far = Math.min(far, ((way[i] > 0 ? high[i] : low[i]) - eye[i]) / way[i]);
    const to = new THREE.Vector3(eye[0] + dir.x * far, eye[1] + dir.y * far, eye[2] + dir.z * far);
    camera.updateMatrixWorld(true);
    const from = flash.getWorldPosition(new THREE.Vector3());
    const path = to.clone().sub(from), length = path.length();
    if (length < 0.5) return;
    path.normalize();
    const streak = light(streakShape, look.color);
    streak.quaternion.setFromUnitVectors(ALONG, path);
    flights.push({ streak, spark: light(sparkShape, look.color), from, path, length, to, look, age: 0 });
  }
  function fly(delta) {
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i], speed = 85, tail = 2.6, arrive = f.length / speed, fade = 0.16;
      f.age += delta;
      const head = Math.min(f.length, 0.6 + f.age * speed), back = Math.min(f.length, Math.max(0, f.age * speed + 0.6 - tail));
      f.streak.visible = head - back > 0.02;
      f.streak.position.copy(f.from).addScaledVector(f.path, back);
      f.streak.scale.set(f.look.width, Math.max(0.001, head - back), f.look.width);
      f.streak.material.opacity = 0.9 * f.look.glow;
      const hit = (f.age - arrive) / fade;
      f.spark.visible = hit >= 0 && hit < 1;
      if (f.spark.visible) {
        f.spark.position.copy(f.to);
        f.spark.rotation.set(f.age * 9, f.age * 7, 0);
        f.spark.scale.setScalar(0.03 + 0.11 * Math.sqrt(hit));
        f.spark.material.opacity = (1 - hit) ** 2 * f.look.glow;
      }
      if (f.age > arrive + tail / speed + fade) land(i);
    }
  }
  function land(i) {
    const [f] = flights.splice(i, 1);
    for (const mesh of [f.streak, f.spark]) {
      fx.remove(mesh);
      mesh.material.dispose();
    }
  }

  // ----- gun feel -----
  // Casings, dust where bullets land, barrel smoke, the muzzle flash, the crosshair and the hit marker.

  const bits = [];
  const casingShape = new THREE.CylinderGeometry(0.006, 0.007, 0.03, 6);
  const dustShape = new THREE.IcosahedronGeometry(1, 0);
  const calmly = () => Boolean(window.access?.get("lessMotion"));
  function bit(shape, color, at, v, o) {
    const material = o.solid ? new THREE.MeshLambertMaterial({ color }) : new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.copy(at);
    mesh.scale.setScalar(o.size);
    fx.add(mesh);
    bits.push({ mesh, v, age: 0, gravity: 0, drag: 0, grow: 0, spin: 0, opacity: 1, bounces: 0, ...o });
    if (bits.length > 220) drop(0);
  }
  function drop(i) {
    const [b] = bits.splice(i, 1);
    fx.remove(b.mesh);
    b.mesh.material.dispose();
  }
  function settle(delta) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i], p = b.mesh.position;
      b.age += delta;
      if (b.age > b.life) { drop(i); continue; }
      b.v.y -= b.gravity * delta;
      b.v.multiplyScalar(Math.exp(-b.drag * delta));
      p.addScaledVector(b.v, delta);
      b.mesh.rotation.x += b.spin * delta;
      b.mesh.rotation.z += b.spin * 0.7 * delta;
      if (b.solid && p.y < 0.008) {
        p.y = 0.008;
        if (b.v.y < -0.7 && b.bounces < 3) {
          if (!b.bounces) tone(5200 + Math.random() * 1500, 3400, 0.06, 0.018, "sine");
          b.bounces++;
          b.v.set(b.v.x * 0.5, -b.v.y * 0.34, b.v.z * 0.5);
          b.spin *= 0.5;
        } else {
          b.v.set(0, 0, 0);
          b.spin = 0;
          b.mesh.rotation.set(TURN, 0, b.mesh.rotation.z);
        }
      }
      if (b.solid) continue;
      b.mesh.scale.setScalar(b.size + b.grow * b.age);
      b.mesh.material.opacity = b.opacity * (1 - b.age / b.life) ** 1.5;
    }
  }
  function eject() {
    camera.updateMatrixWorld(true);
    const at = rig.body.localToWorld(new THREE.Vector3(0.035, 0.035, -0.07));
    const side = (window.KNIVES.options.left ? -1 : 1) * (1.5 + Math.random() * 0.8);
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw), back = 0.2 + Math.random() * 0.5;
    const v = new THREE.Vector3(cos * side + sin * back + player.vx, 1.5 + Math.random() * 0.7, -sin * side + cos * back + player.vz);
    bit(casingShape, 0xc9a23a, at, v, { solid: true, size: 1, life: 2.6, gravity: 9.8, spin: 14 + Math.random() * 10 });
  }
  function dust(point) {
    if (calmly()) return;
    const at = new THREE.Vector3(point.x, point.y, RANGE.wall + 0.04);
    for (let i = 0; i < 6; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.2) * 1.5, 0.5 + Math.random() * 1.3);
      bit(dustShape, i % 2 ? 0xcbb388 : 0xa98f66, at, v, { size: 0.018, grow: 0.16, life: 0.35 + Math.random() * 0.25, gravity: 2.5, drag: 4, opacity: 0.8 });
    }
  }
  function smoke() {
    if (calmly()) return;
    camera.updateMatrixWorld(true);
    const at = flash.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < 7; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 0.12, 0.12 + Math.random() * 0.22, (Math.random() - 0.5) * 0.12);
      bit(dustShape, 0xd9d6cc, at, v, { size: 0.012, grow: 0.045 + Math.random() * 0.03, life: 0.7 + Math.random() * 0.7, drag: 1.2, opacity: 0.22 });
    }
  }

  function flashArt() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.translate(64, 64);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 62);
    glow.addColorStop(0, "rgba(255,250,220,1)");
    glow.addColorStop(0.22, "rgba(255,196,80,0.85)");
    glow.addColorStop(1, "rgba(255,120,20,0)");
    g.fillStyle = glow;
    for (let i = 0; i < 7; i++) {
      const reach = i % 2 ? 42 : 62, a = (i / 7) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a - 0.3) * 13, Math.sin(a - 0.3) * 13);
      g.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
      g.lineTo(Math.cos(a + 0.3) * 13, Math.sin(a + 0.3) * 13);
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fill();
    return new THREE.CanvasTexture(c);
  }
  function makeFlash() {
    const paint = new THREE.MeshBasicMaterial({ map: flashArt(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const group = new THREE.Group();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), paint);
    group.add(front);
    for (const roll of [0, Math.PI / 2]) {
      const turned = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), paint);
      blade.rotation.y = Math.PI / 2;
      blade.position.z = -0.09;
      turned.rotation.z = roll;
      turned.add(blade);
      group.add(turned);
    }
    group.traverse((o) => {
      o.frustumCulled = false;
      o.userData.flash = true;
    });
    return group;
  }

  // How far off a bullet can go because you are not standing still, in degrees.
  // Under about a third of running speed it is zero, which is what counter-strafing gets you.
  function looseness() {
    const over = Math.min(1, Math.max(0, (Math.hypot(player.vx, player.vz) - 1.3) / 2.5));
    return over * over * (weapon.auto ? 3.2 : 4.2) + (player.ground ? 0 : 5);
  }

  const xhair = document.getElementById("hud-xhair"), plus = document.getElementById("hud-cross"), marker = document.getElementById("hud-hit");
  let bloom = 0, gap = 5, marked = 0;
  function hitMark(bull) {
    marked = 1;
    marker.classList.toggle("bull", bull);
    tone(bull ? 2650 : 1750, bull ? 2500 : 1500, bull ? 0.22 : 0.08, bull ? 0.06 : 0.035, "sine");
  }
  function drawCross(delta) {
    xhair.hidden = weapon.melee;
    plus.style.display = weapon.melee ? "" : "none";
    bloom *= Math.exp(-7 * delta);
    const spread = (Math.tan(looseness() * RAD) / Math.tan(camera.fov * RAD / 2)) * window.innerHeight / 2;
    gap += (5 + bloom + spread - gap) * (1 - Math.exp(-18 * delta));
    xhair.style.setProperty("--gap", `${gap.toFixed(1)}px`);
    marked = Math.max(0, marked - delta / 0.22);
    marker.style.opacity = marked.toFixed(2);
  }

  // ----- weapon models -----
  // Original low-poly models, built from boxes and cylinders. Each part is either
  //   ["b", width, height, depth, x, y, z, color, tilt]  a box, tilted around x
  //   ["c", radius, length, x, y, z, color]              a round part along the barrel
  // The grip is at 0, 0, 0 and the barrel points toward -z.

  const STEEL = 0x2a2d31, DARK = 0x17191c, WOOD = 0x8a4f1d, PLUM = 0x4a2630, POLY = 0x202226, CHROME = 0xb9bec6;
  const rail = (from, count, y, color) => Array.from({ length: count }, (_, i) => ["b", 0.03, 0.009, 0.012, 0, y, from - i * 0.026, color]);
  const ar15 = (muzzle) => [
    ["b", 0.042, 0.06, 0.24, 0, 0.01, -0.06, POLY], // receiver
    ["b", 0.03, 0.018, 0.23, 0, 0.049, -0.06, DARK], ...rail(0.035, 9, 0.062, DARK),
    ["b", 0.05, 0.056, 0.2, 0, 0.012, -0.28, POLY], ...rail(-0.2, 7, 0.046, DARK), // handguard
    ["b", 0.054, 0.012, 0.18, 0, -0.004, -0.28, DARK],
    ["c", 0.011, 0.13, 0, 0.014, -0.445, STEEL], // barrel
    ["b", 0.016, 0.07, 0.022, 0, 0.055, -0.39, DARK], // front sight
    ["b", 0.026, 0.04, 0.022, 0, 0.075, 0.035, DARK], // rear sight
    ["b", 0.034, 0.1, 0.058, 0, -0.068, -0.12, STEEL, -0.12], // magazine, two parts for the curve
    ["b", 0.034, 0.105, 0.058, 0, -0.145, -0.137, STEEL, -0.3],
    ["b", 0.034, 0.115, 0.05, 0, -0.075, 0.03, DARK, 0.32], // grip
    ["b", 0.012, 0.012, 0.075, 0, -0.04, -0.04, DARK], // trigger guard
    ["c", 0.017, 0.17, 0, 0.012, 0.14, DARK], // buffer tube
    ["b", 0.04, 0.1, 0.12, 0, -0.012, 0.21, POLY], // stock
    ["b", 0.043, 0.115, 0.02, 0, -0.017, 0.275, DARK],
    ["b", 0.008, 0.02, 0.05, 0.025, 0.02, -0.05, STEEL], // ejection port cover
    ...muzzle,
  ];
  const MODELS = {
    ak: [
      ["b", 0.04, 0.055, 0.27, 0, 0.008, -0.07, STEEL], // receiver
      ["b", 0.036, 0.026, 0.21, 0, 0.047, -0.04, DARK], // dust cover
      ["b", 0.05, 0.052, 0.17, 0, 0.004, -0.29, WOOD], // lower handguard
      ["b", 0.038, 0.03, 0.14, 0, 0.042, -0.285, WOOD], // upper handguard
      ["c", 0.012, 0.21, 0, 0.012, -0.47, STEEL], // barrel
      ["c", 0.009, 0.1, 0, 0.044, -0.405, STEEL], // gas tube
      ["b", 0.018, 0.075, 0.028, 0, 0.045, -0.525, DARK], // front sight
      ["b", 0.028, 0.03, 0.03, 0, 0.062, -0.185, DARK], // rear sight
      ["c", 0.021, 0.085, 0, 0.012, -0.617, DARK], // the long AK-74 muzzle brake
      ["c", 0.024, 0.012, 0, 0.012, -0.595, STEEL], ["c", 0.024, 0.012, 0, 0.012, -0.64, STEEL],
      ["b", 0.034, 0.115, 0.06, 0, -0.068, -0.14, PLUM, -0.2], // plum magazine, curved in three parts
      ["b", 0.034, 0.11, 0.06, 0, -0.14, -0.167, PLUM, -0.48],
      ["b", 0.034, 0.1, 0.06, 0, -0.2, -0.206, PLUM, -0.78],
      ["b", 0.034, 0.12, 0.048, 0, -0.078, 0.04, DARK, 0.35], // grip
      ["b", 0.012, 0.012, 0.08, 0, -0.038, -0.035, DARK], // trigger guard
      ["b", 0.038, 0.06, 0.14, 0, -0.008, 0.13, WOOD, -0.12], // stock
      ["b", 0.04, 0.1, 0.14, 0, -0.038, 0.26, WOOD, -0.08],
      ["b", 0.043, 0.115, 0.018, 0, -0.045, 0.34, DARK], // butt plate
      ["b", 0.03, 0.012, 0.03, 0.034, 0.028, -0.075, CHROME], // charging handle
    ],
    m4a4: ar15([["c", 0.017, 0.055, 0, 0.014, -0.535, DARK]]),
    m4: ar15([
      ["c", 0.028, 0.27, 0, 0.014, -0.645, 0x2e3135], // suppressor
      ["c", 0.03, 0.018, 0, 0.014, -0.525, DARK], ["c", 0.03, 0.018, 0, 0.014, -0.77, DARK],
    ]),
    deagle: [
      ["b", 0.036, 0.052, 0.27, 0, 0.038, -0.105, CHROME], // slide
      ["b", 0.022, 0.016, 0.25, 0, 0.071, -0.115, 0x989da5], // top rib
      ["b", 0.038, 0.034, 0.21, 0, -0.004, -0.075, 0x8d929a], // frame
      ["c", 0.009, 0.012, 0, 0.038, -0.244, DARK], // bore
      ["b", 0.01, 0.022, 0.018, 0, 0.088, -0.225, DARK], // front sight
      ["b", 0.028, 0.022, 0.02, 0, 0.088, 0.015, DARK], // rear sight
      ...[0, 1, 2, 3].map((i) => ["b", 0.04, 0.038, 0.006, 0, 0.04, 0.022 - i * 0.014, 0x70757d]), // serrations
      ["b", 0.016, 0.03, 0.02, 0, 0.055, 0.042, DARK, -0.5], // hammer
      ["b", 0.035, 0.135, 0.058, 0, -0.084, 0.018, DARK, 0.24], // grip
      ["b", 0.042, 0.105, 0.04, 0, -0.087, 0.018, 0x32261c, 0.24], // grip panels
      ["b", 0.037, 0.016, 0.066, 0, -0.156, 0.036, CHROME, 0.24], // magazine base
      ["b", 0.012, 0.01, 0.09, 0, -0.058, -0.06, 0x8d929a], // trigger guard
      ["b", 0.012, 0.045, 0.01, 0, -0.038, -0.105, 0x8d929a],
      ["b", 0.008, 0.035, 0.012, 0, -0.032, -0.052, DARK, 0.3], // trigger
    ],
  };

  scene.add(camera);
  const view = new THREE.Group();
  const feel = window.KNIVES.feel(player);
  camera.add(feel.root);
  feel.mount.add(view);
  view.visible = false;
  view.scale.setScalar(0.88);
  const flash = makeFlash();
  // Always in the scene and usually at zero: adding and removing a light makes three.js rebuild its shaders
  const muzzleLight = new THREE.PointLight(0xffb347, 0, 11, 1.6);
  muzzleLight.position.set(0.2, -0.05, -1.1);
  camera.add(muzzleLight);
  // How each downloaded model is turned, sized and held. "back" is how far along the model the hand
  // sits (from the rear), "down" is how far below its top. The box models above are the fallback.
  const TURN = Math.PI / 2;
  const FIT = {
    ak: { length: 0.92, rotate: [0, TURN, 0], back: 0.26, down: 0.25 },
    m4a4: { length: 0.84, rotate: [0, TURN, 0], back: 0.28, down: 0.33 },
    m4: { length: 0.8, rotate: [0, TURN, 0], back: 0.24, down: 0.42, suppressor: true },
    deagle: { length: 0.3, rotate: [0, 0, 0], back: 0.24, down: 0.45 },
  };
  const loaded = {};
  if (THREE.GLTFLoader && window.WEAPON_GLB) {
    for (const [name, data] of Object.entries(window.WEAPON_GLB)) {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
      new THREE.GLTFLoader().parse(bytes, "", (gltf) => {
        const fit = FIT[name];
        const turned = new THREE.Group();
        turned.add(gltf.scene);
        turned.rotation.set(...fit.rotate);
        const root = new THREE.Group();
        root.add(turned);
        let bounds = new THREE.Box3().setFromObject(root);
        root.scale.setScalar(fit.length / bounds.getSize(new THREE.Vector3()).z);
        bounds = new THREE.Box3().setFromObject(root);
        const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
        root.position.set(-center.x, -(bounds.max.y - fit.down * size.y), -(bounds.max.z - fit.back * size.z));
        root.traverse((o) => {
          if (!o.isMesh) return;
          o.frustumCulled = false;
          const flat = (m) => new THREE.MeshLambertMaterial({ color: m.color.clone().convertLinearToSRGB(), map: m.map });
          o.material = Array.isArray(o.material) ? o.material.map(flat) : flat(o.material);
        });
        loaded[name] = { root, tip: -(1 - fit.back) * fit.length };
        if (weapon.model === name) buildGun(weapon);
      }, (error) => console.warn("weapon model", name, error));
    }
  }
  let rig = null, rigMode = "idle", rigTime = 0; // what is in hand, and what it is doing
  const LASTS = { draw: 0.65, inspect: 3 };
  function buildGun(w) {
    view.clear();
    rigMode = "draw";
    rigTime = 0;
    if (w.knife) {
      rig = window.KNIVES.make(w.knife, { hand: true });
      rig.pose(rigMode, 0);
      view.add(rig.root);
      game.outline(view);
      return;
    }
    let tip = 0;
    const model = new THREE.Group();
    const real = loaded[w.model];
    if (real) {
      model.add(real.root);
      tip = real.tip;
      if (FIT[w.model].suppressor) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.25, 10), new THREE.MeshLambertMaterial({ color: 0x2e3135, flatShading: true }));
        can.rotation.x = TURN;
        can.position.set(0, 0.012, tip - 0.11);
        model.add(can);
        tip -= 0.235;
      }
    }
    for (const part of real ? [] : MODELS[w.model]) {
      if (part[0] === "b") {
        const [, width, height, depth, x, y, z, color, tilt = 0] = part;
        box(width, height, depth, x, y, z, color, model).rotation.x = tilt;
        tip = Math.min(tip, z - depth / 2);
      } else {
        const [, radius, length, x, y, z, color] = part;
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), new THREE.MeshLambertMaterial({ color, flatShading: true }));
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(x, y, z);
        model.add(mesh);
        tip = Math.min(tip, z - length / 2);
      }
    }
    game.outline(model);
    rig = window.KNIVES.gun(w.model, model);
    rig.pose(rigMode, 0, 0);
    flash.position.set(0, 0.015, tip - 0.04);
    rig.body.add(flash);
    view.add(rig.root);
  }

  let weapon = WEAPONS.ak;
  let ammo = weapon.size, index = 0, cooldown = 0, reloading = 0, trigger = false, fresh = false, idle = 1;
  let shots = 0, hits = 0, kick = 0, showGuide = true, backhand = false;
  let punchRight = 0, punchUp = 0, burst = 0;

  function pick(key) {
    weapon = WEAPONS[key];
    ammo = weapon.size;
    index = shots = hits = burst = 0;
    reloading = 0;
    clearHoles();
    buildGun(weapon);
    game.sample("magin", 0.4) || click(0, 1500);
  }
  function reload() {
    if (reloading || ammo === weapon.size) return;
    reloading = weapon.reload;
    rigMode = "reload";
    rigTime = 0;
    if (!game.sample("magout", 0.6, 0.15)) click(0.15, 1200);
    if (!game.sample("magin", 0.6, weapon.reload * 0.55)) click(weapon.reload * 0.55, 1600);
    if (!game.sample("magout", 0.5, weapon.reload - 0.2, 1.3)) click(weapon.reload - 0.2, 2500);
  }
  function knifeBots(damage) {
    const found = whoIsAt({ x: -Math.sin(player.yaw) * Math.cos(player.pitch), y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * Math.cos(player.pitch) }, 2.4);
    if (found) hurt({ ...found, part: "body" }, damage);
  }
  function fire() {
    if (weapon.melee) {
      if (botMode) knifeBots(55);
      rigMode = backhand ? "backslash" : "slash";
      feel.punch(backhand ? -1.3 : 1.3, -0.5);
      backhand = !backhand;
      rigTime = 0;
      idle = 0;
      cooldown = weapon.delay;
      weapon.shot();
      return;
    }
    let [right, up] = weapon.pattern[Math.min(index, weapon.pattern.length - 1)];
    const loose = looseness();
    if (loose > 0) {
      const far = loose * Math.sqrt(Math.random()), way = Math.random() * Math.PI * 2;
      right += far * Math.cos(way);
      up += far * Math.sin(way);
    }
    if (index === 0 && !botMode) {
      clearHoles();
      shots = hits = 0;
    }
    const yaw = player.yaw - right * RAD;
    const pitch = player.pitch + up * RAD;
    const dir = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    let reach = 0;
    if (botMode) {
      const found = whoIsAt(dir, 70), button = tileAt(dir);
      if (button && (!found || button.distance < found.distance)) {
        // one change per pull of the trigger, however long you hold it
        reach = button.distance;
        if (!tileLatch) pressTile(button.tile);
        tileLatch = true;
      } else {
        fired++;
        reach = found ? found.distance : ARENA.radius;
        if (found) hurt(found, DAMAGE[weapon.model]);
      }
    } else if (dir.z < -0.01) {
      const t = (RANGE.wall - player.z) / dir.z;
      const point = { x: player.x + dir.x * t, y: player.y + player.eye + dir.y * t };
      if (Math.abs(point.x - RANGE.x) < 7 && point.y > 0 && point.y < 6) {
        addHole(point);
        dust(point);
        const off = Math.hypot(point.x - TARGET.x, point.y - TARGET.y);
        if (off < TARGET.r) {
          hits++;
          hitMark(off < 0.1);
        }
      }
    }
    tracer(dir, reach);
    eject();
    bloom = Math.min(26, bloom + (weapon.auto ? 5 : 16));
    burst++;
    shots++;
    ammo--;
    index++;
    idle = 0;
    cooldown = weapon.delay;
    kick = weapon.auto ? 0.03 : 0.075;
    if (rigMode === "inspect" || rigMode === "draw") rigMode = "idle";
    rig.kick(weapon.auto ? 0.45 : 1);
    flash.rotation.z = Math.random() * Math.PI;
    flash.scale.setScalar(0.8 + Math.random() * 0.6);
    weapon.shot();
  }

  // ----- buy menu, B in the range -----
  // Keys work like 1.6: a number for the category, a number for the gun, 0 to go back. The rows can be clicked too.

  const SHOP = [
    ["Pistols", [["deagle", "Desert Eagle", 650]]],
    ["Rifles", [["ak", "AK-74", 2500], ["m4a4", "M4A4", 3100], ["m4", "M4A1", 3100]]],
    ["Knives", [["karambit", "Karambit", 0], ["bayonet", "Bayonet", 0], ["butterfly", "Butterfly knife", 0]]],
  ];
  const buyMenu = document.createElement("section");
  buyMenu.id = "hud-buy";
  buyMenu.hidden = true;
  buyMenu.setAttribute("aria-label", "Buy menu");
  document.getElementById("game").appendChild(buyMenu);
  let aisle = null;
  function drawShop() {
    const rows = aisle === null
      ? SHOP.map(([title]) => [title, ""])
      : SHOP[aisle][1].map(([, name, price]) => [name, price ? `$${price}` : "free"]);
    buyMenu.innerHTML = `<h2>${aisle === null ? "Buy menu" : SHOP[aisle][0]}<span>$16000</span></h2>`;
    rows.forEach(([label, price], i) => {
      const row = document.createElement("button");
      row.type = "button";
      row.innerHTML = `<kbd>${i + 1}</kbd><b>${label}</b><small>${price}</small>`;
      row.addEventListener("click", () => {
        row.blur();
        buyChoose(i + 1);
      });
      buyMenu.appendChild(row);
    });
    const out = document.createElement("button");
    out.type = "button";
    out.innerHTML = `<kbd>0</kbd><b>${aisle === null ? "Cancel" : "Back"}</b><small></small>`;
    out.addEventListener("click", () => {
      out.blur();
      buyChoose(0);
    });
    buyMenu.appendChild(out);
  }
  function shop(open) {
    buyMenu.hidden = !open;
    aisle = null;
    if (!open) return;
    trigger = false;
    drawShop();
  }
  function buyChoose(n) {
    if (n === 0 && aisle === null) return shop(false);
    if (n === 0) aisle = null;
    else if (aisle === null) {
      if (!SHOP[n - 1]) return;
      aisle = n - 1;
    } else {
      const item = SHOP[aisle][1][n - 1];
      if (!item) return;
      shop(false);
      return pick(item[0]);
    }
    drawShop();
  }

  // ----- aim bots -----
  // A round arena with targets all around you, after uLLeticaL's Aim Botz. V opens the settings.

  const ARENA = { x: 220, radius: 26 };
  let botMode = false;
  const arena = new THREE.Group();
  arena.visible = false;
  scene.add(arena);
  {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA.radius, 48), new THREE.MeshLambertMaterial({ map: window.csTex.get("sand", 26, 26) }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(ARENA.x, 0, 0);
    const stone = window.csTex.get("sandstone", 40, 2);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(ARENA.radius, ARENA.radius, 7, 48, 1, true), new THREE.MeshLambertMaterial({ map: stone, side: THREE.BackSide }));
    wall.position.set(ARENA.x, 3.5, 0);
    arena.add(floor, wall);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.45, 4.6, 48), new THREE.MeshBasicMaterial({ color: 0xc4b550 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ARENA.x, 0.015, 0);
    arena.add(ring);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      skinned(box(1.4, 1.4, 1.4, ARENA.x + Math.sin(a) * (ARENA.radius - 1.6), 0.7, Math.cos(a) * (ARENA.radius - 1.6), 0, arena), "crate", 1, 1).rotation.y = a;
    }
  }

  const CHOICES = [
    ["count", "Bots", [["4", 4], ["8", 8], ["12", 12], ["20", 20]]],
    ["speed", "Movement", [["standing still", 0], ["slow", 1.4], ["running", 3.8], ["fast", 6]]],
    ["crouch", "Crouching", [["never", 0], ["sometimes", 0.35], ["always", 1]]],
    ["distance", "Distance", [["close", 7], ["medium", 12], ["long", 19], ["mixed", 0]]],
    ["health", "Health", [["100, body shots count", 100], ["headshots only", 0]]],
  ];
  const BOT = { count: 1, speed: 2, crouch: 1, distance: 3, health: 0 }; // index into each list
  try {
    const saved = JSON.parse(localStorage.getItem("aimbots") || "{}");
    for (const [key, , options] of CHOICES) if (Number.isInteger(saved[key]) && options[saved[key]]) BOT[key] = saved[key];
  } catch {}
  const setting = (key) => CHOICES.find((c) => c[0] === key)[2][BOT[key]][1];
  const DAMAGE = { ak: 36, m4a4: 33, m4: 32, deagle: 54 };
  const HEADSHOT = { ak: 100, m4a4: 55, m4: 55, deagle: 100 }; // the 5.56 rifles need two

  const bots = [];
  let kills = 0, heads = 0, fired = 0, landedShots = 0, since = 0;
  function makeBot() {
    const root = new THREE.Group(), tip = new THREE.Group();
    const body = window.CHARS.make({ rifle: true });
    root.add(tip);
    tip.add(body.root);
    arena.add(root);
    return { root, tip, body, hp: 100, dead: 0, angle: 0, radius: 12, way: 1, turn: 0, low: 0, wantLow: 0, duck: 0, phase: Math.random() * 9 };
  }
  function place(bot) {
    const far = setting("distance") || 6 + Math.random() * 16;
    Object.assign(bot, {
      hp: 100, dead: 0, radius: far, angle: Math.random() * Math.PI * 2,
      way: Math.random() < 0.5 ? -1 : 1, turn: 0.4 + Math.random() * 1.2, duck: 0, grown: 0,
    });
    bot.tip.rotation.x = 0;
  }
  function fillArena() {
    const want = setting("count");
    while (bots.length > want) arena.remove(bots.pop().root);
    while (bots.length < want) bots.push(makeBot());
    bots.forEach((bot, i) => {
      place(bot);
      bot.angle = (i / want) * Math.PI * 2 + Math.random() * 0.3;
    });
    kills = heads = fired = landedShots = since = 0;
    challenge = verdictFor = 0;
  }
  function moveBots(delta) {
    since += delta;
    const speed = setting("speed"), crouch = setting("crouch");
    for (const bot of bots) {
      if (bot.dead) {
        bot.dead += delta;
        bot.tip.rotation.x = -Math.min(1, (bot.dead / 0.38) ** 2) * (Math.PI / 2);
        if (bot.dead > 1.3) place(bot);
        continue;
      }
      bot.turn -= delta;
      if (bot.turn <= 0) {
        bot.turn = 0.35 + Math.random() * 1.3;
        if (Math.random() < 0.75) bot.way *= -1;
      }
      bot.angle += (bot.way * speed * delta) / bot.radius;
      bot.duck -= delta;
      if (bot.duck <= 0) {
        bot.duck = 0.5 + Math.random() * 1.5;
        bot.wantLow = Math.random() < crouch ? 1 : 0;
      }
      if (crouch === 1) bot.wantLow = 1;
      if (!crouch) bot.wantLow = 0;
      bot.low += (bot.wantLow - bot.low) * (1 - Math.exp(-12 * delta));
      bot.phase += delta * (2 + speed * 2.4);
      bot.body.pose({ phase: bot.phase, stride: Math.min(1, speed / 3), crouch: bot.low });
      bot.root.position.set(ARENA.x + Math.sin(bot.angle) * bot.radius, 0, Math.cos(bot.angle) * bot.radius);
      bot.root.rotation.y = bot.angle + Math.PI;
      bot.grown = Math.min(1, (bot.grown || 0) + delta * 5);
      bot.root.scale.setScalar(bot.grown);
    }
  }
  const sight = new THREE.Raycaster();
  function whoIsAt(dir, far) {
    arena.updateMatrixWorld(true);
    sight.set(new THREE.Vector3(player.x, player.y + player.eye, player.z), new THREE.Vector3(dir.x, dir.y, dir.z).normalize());
    sight.far = far;
    const alive = bots.filter((b) => !b.dead).map((b) => b.root);
    const found = sight.intersectObjects(alive, true)[0];
    if (!found) return null;
    let root = found.object;
    while (root.parent !== arena) root = root.parent;
    return { bot: bots.find((b) => b.root === root), part: found.object.userData.part, point: found.point, distance: found.distance };
  }
  function hurt(found, damage) {
    landedShots++;
    const head = found.part === "head";
    const onlyHeads = setting("health") === 0;
    if (head) found.bot.hp -= HEADSHOT[weapon.model] ?? 100;
    else if (!onlyHeads) found.bot.hp -= damage * (found.part === "legs" ? 0.75 : 1);
    if (!calmly()) for (let i = 0; i < 5; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 1.2, (Math.random() - 0.5) * 1.6);
      bit(dustShape, head ? 0xd42b20 : 0x9c1f18, found.point, v, { size: 0.025, grow: 0.12, life: 0.3 + Math.random() * 0.25, gravity: 4, drag: 3, opacity: 0.9 });
    }
    hitMark(head);
    if (found.bot.hp > 0) return;
    found.bot.dead = 0.001;
    kills++;
    if (head) heads++;
  }
  function botReport() {
    if (challenge) return `challenge ${Math.ceil(challenge)}s   ${kills} kills\nshoot the bots`;
    if (verdictFor) return `${verdict}\nshoot CHALLENGE to go again`;
    const per = since > 3 ? Math.round((kills * 60) / since) : 0;
    const hs = kills ? Math.round((100 * heads) / kills) : 0, acc = fired ? Math.round((100 * landedShots) / fired) : 0;
    return `${kills} kills   ${per} / min\nheadshots ${hs}%   accuracy ${acc}%`;
  }

  const botMenu = document.createElement("section");
  botMenu.id = "hud-bots";
  botMenu.className = "hud-list";
  botMenu.hidden = true;
  botMenu.setAttribute("aria-label", "Aim bot settings");
  document.getElementById("game").appendChild(botMenu);
  function drawBotMenu() {
    botMenu.innerHTML = "<h2>Aim bots</h2>";
    const row = (key, label, value) => {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = `<kbd>${key}</kbd><b>${label}</b><small>${value}</small>`;
      button.addEventListener("click", () => {
        button.blur();
        botChoose(key);
      });
      botMenu.appendChild(button);
    };
    CHOICES.forEach(([key, label, options], i) => row(i + 1, label, options[BOT[key]][0]));
    row(6, "Reset score", "");
    row(0, "Close", "");
  }
  function botChoose(n) {
    if (n === 0) return void (botMenu.hidden = true);
    if (n === 6) return fillArena();
    const choice = CHOICES[n - 1];
    if (!choice) return;
    BOT[choice[0]] = (BOT[choice[0]] + 1) % choice[2].length;
    localStorage.setItem("aimbots", JSON.stringify(BOT));
    fillArena();
    drawTiles();
    drawBotMenu();
  }
  function botSettings(open) {
    botMenu.hidden = !open;
    if (!open) return;
    trigger = false;
    shop(false);
    drawBotMenu();
  }

  // Settings painted on the floor around you. Shoot one to change it, like the buttons in Aim Botz.
  const CHALLENGE_SECONDS = 30;
  let challenge = 0, verdict = "", verdictFor = 0, tileLatch = false;
  const TILES = [
    { title: "BOTS", key: "count" },
    { title: "STRAFING", key: "speed" },
    { title: "CROUCH", key: "crouch" },
    { title: "DISTANCE", key: "distance" },
    { title: "HEALTH", key: "health" },
    { title: "CHALLENGE", run: startChallenge },
    { title: "RESET", run: fillArena },
  ];
  TILES.forEach((tile, i) => {
    tile.canvas = document.createElement("canvas");
    tile.canvas.width = 320;
    tile.canvas.height = 220;
    tile.texture = new THREE.CanvasTexture(tile.canvas);
    tile.texture.anisotropy = 4;
    tile.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1), new THREE.MeshBasicMaterial({ map: tile.texture, fog: false }));
    const a = (i / TILES.length) * Math.PI * 2;
    tile.mesh.rotation.order = "YXZ";
    tile.mesh.rotation.set(-Math.PI / 2, a, 0);
    tile.mesh.position.set(ARENA.x - Math.sin(a) * 2.7, 0.02, -Math.cos(a) * 2.7);
    arena.add(tile.mesh);
  });
  function drawTiles() {
    for (const tile of TILES) {
      const g = tile.canvas.getContext("2d");
      const live = tile.title === "CHALLENGE" && challenge > 0;
      let value = tile.title === "RESET" ? "score to zero" : live ? "shoot to cancel" : `${CHALLENGE_SECONDS} seconds`;
      if (tile.key) value = CHOICES.find((c) => c[0] === tile.key)[2][BOT[tile.key]][0];
      if (tile.key === "health") value = setting("health") ? "body + head" : "headshots only";
      g.fillStyle = live ? "#5c2a12" : "#262a1e";
      g.fillRect(0, 0, 320, 220);
      g.strokeStyle = "#c4b550";
      g.lineWidth = 8;
      g.strokeRect(4, 4, 312, 212);
      g.textAlign = "center";
      g.fillStyle = "#ffb000";
      g.font = "bold 46px Verdana, sans-serif";
      g.fillText(tile.title, 160, 92, 290);
      g.fillStyle = "#f1e9c4";
      g.font = "bold 34px Verdana, sans-serif";
      g.fillText(value, 160, 160, 290);
      tile.texture.needsUpdate = true;
    }
  }
  function tileAt(dir) {
    arena.updateMatrixWorld(true);
    sight.set(new THREE.Vector3(player.x, player.y + player.eye, player.z), new THREE.Vector3(dir.x, dir.y, dir.z).normalize());
    sight.far = 12;
    const found = sight.intersectObjects(TILES.map((t) => t.mesh))[0];
    return found ? { tile: TILES.find((t) => t.mesh === found.object), distance: found.distance, point: found.point } : null;
  }
  function pressTile(tile) {
    if (tile.run) tile.run();
    else {
      const choice = CHOICES.find((c) => c[0] === tile.key);
      BOT[tile.key] = (BOT[tile.key] + 1) % choice[2].length;
      localStorage.setItem("aimbots", JSON.stringify(BOT));
      fillArena();
    }
    drawTiles();
    tone(880, 1320, 0.12, 0.05, "sine");
    if (!botMenu.hidden) drawBotMenu();
  }
  function startChallenge() {
    const running = challenge > 0;
    fillArena();
    if (running) {
      verdict = "challenge cancelled";
      verdictFor = 3;
    } else challenge = CHALLENGE_SECONDS;
  }
  function runChallenge(delta) {
    verdictFor = Math.max(0, verdictFor - delta);
    if (!challenge) return;
    challenge = Math.max(0, challenge - delta);
    if (challenge) return;
    const slot = "aimbots-best:" + CHOICES.map(([key]) => BOT[key]).join("");
    const best = Math.max(kills, Number(localStorage.getItem(slot)) || 0);
    localStorage.setItem(slot, best);
    verdict = `time! ${kills} kills (best ${best})`;
    verdictFor = 8;
    drawTiles();
  }
  function lightTiles() {
    const aimedAt = tileAt({ x: -Math.sin(player.yaw) * Math.cos(player.pitch), y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * Math.cos(player.pitch) });
    for (const tile of TILES) tile.mesh.material.color.setScalar(aimedAt?.tile === tile ? 1 : 0.72);
  }

  const spray = {
    enter() {
      Object.assign(player, { x: botMode ? ARENA.x : RANGE.x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 });
      if (botMode) game.look3d("#a99a74", 34, 75);
      else game.look3d("#8d7a55", 14, 40);
      view.visible = fx.visible = true;
      range.visible = !botMode;
      arena.visible = botMode;
      if (botMode) {
        fillArena();
        drawTiles();
      }
      pick("ak");
    },
    exit() {
      view.visible = range.visible = arena.visible = fx.visible = false;
      botMenu.hidden = true;
      challenge = verdictFor = 0;
      muzzleLight.intensity = 0;
      trigger = false;
      shop(false);
      while (flights.length) land(0);
      while (bits.length) drop(0);
      xhair.hidden = true;
      plus.style.display = "";
      marker.style.opacity = 0;
      punchRight = punchUp = bloom = marked = burst = 0;
    },
    key(code) {
      if (code === "KeyB") {
        botMenu.hidden = true;
        return shop(buyMenu.hidden);
      }
      if (botMode && code === "KeyV") return botSettings(botMenu.hidden);
      if (!botMenu.hidden) {
        const n = /^Digit(\d)$/.exec(code);
        if (n) return botChoose(Number(n[1]));
      }
      if (!buyMenu.hidden) {
        const n = /^Digit(\d)$/.exec(code);
        if (n) return buyChoose(Number(n[1]));
      }
      if (code === "Digit1") pick("ak");
      if (code === "Digit2") pick("m4a4");
      if (code === "Digit3") pick("m4");
      if (code === "Digit4") pick("deagle");
      if (code === "Digit5") pick("karambit");
      if (code === "Digit6") pick("bayonet");
      if (code === "Digit7") pick("butterfly");
      if (code === "KeyF" && rig && rigMode === "idle" && !reloading) {
        rigMode = weapon.melee && flipNext ? "flip" : "inspect";
        if (weapon.melee) flipNext = !flipNext;
        rigTime = 0;
      }
      if (code === "KeyR") reload();
      if (code === "KeyG") showGuide = !showGuide;
    },
    fire(down) {
      if (down && !(buyMenu.hidden && botMenu.hidden)) return;
      if (down) tileLatch = false;
      trigger = down;
      fresh = down;
    },
    alt() {
      if (!weapon.melee || cooldown > 0 || !buyMenu.hidden || !botMenu.hidden) return;
      if (botMode) knifeBots(100);
      rigMode = "stab";
      rigTime = idle = 0;
      cooldown = window.KNIVES.duration.stab;
      game.sample("knife", 0.6, 0.16, 0.78);
    },
    update(delta) {
      game.walk(delta, botMode ? (x, z) => Math.hypot(x - ARENA.x, z) > 4.5 : (x, z) => Math.abs(x - RANGE.x) > 6.6 || z < -2 || z > 7.6);
      if (botMode) {
        moveBots(delta);
        runChallenge(delta);
        lightTiles();
      }
      cooldown -= delta;
      idle += delta;
      if (reloading) {
        reloading = Math.max(0, reloading - delta);
        if (!reloading) {
          ammo = weapon.size;
          index = 0;
        }
      }
      if (trigger && cooldown <= 0 && !reloading && (weapon.auto || fresh)) {
        fresh = false;
        if (ammo > 0) fire();
        else reload();
      }
      if ((!trigger || !weapon.auto) && idle > (weapon.auto ? 0.4 : 0.55)) index = 0;

      kick *= Math.exp(-12 * delta);
      // The view follows the spray quickly and comes back down more slowly
      const punch = index ? weapon.pattern[Math.min(index - 1, weapon.pattern.length - 1)] : [0, 0];
      const follow = 1 - Math.exp(-(index ? 20 : 7) * delta);
      punchRight += (punch[0] - punchRight) * follow;
      punchUp += (punch[1] - punchUp) * follow;
      const shake = calmly() ? 0 : 1;
      camera.rotation.x += (kick * (weapon.auto ? 0.15 : 0.5) + punchUp * 0.1 * RAD) * shake;
      camera.rotation.y -= punchRight * 0.12 * RAD * shake;
      feel.update(delta);
      fly(delta);
      settle(delta);
      drawCross(delta);
      if (!document.getElementById("hud-menu").hidden) {
        if (!buyMenu.hidden) shop(false);
        botMenu.hidden = true;
      }
      if (burst && idle > 0.22) {
        if (burst >= 6 || !weapon.auto) smoke();
        burst = 0;
      }
      // and the gun leans into it
      const lean = weapon.melee ? 0 : shake;
      view.position.set(0.17, -0.15 + punchUp * 0.0022 * lean, -0.4 + punchUp * 0.004 * lean);
      view.rotation.set(punchUp * 0.006 * lean, weapon.melee ? 0 : 0.06 - punchRight * 0.009 * lean, punchRight * 0.008 * lean);
      rigTime += delta;
      const lasts = weapon.melee ? window.KNIVES.duration[rigMode] : rigMode === "reload" ? weapon.reload : LASTS[rigMode];
      if (rigMode !== "idle" && rigTime > lasts) rigMode = "idle";
      if (weapon.melee) rig.pose(rigMode, rigTime);
      else rig.pose(rigMode, rigTime, delta, weapon.reload);
      flash.visible = !weapon.melee && weapon.model !== "m4" && idle < 0.045;
      muzzleLight.intensity = weapon.melee || window.access?.get("lessMotion") ? 0 : (weapon.model === "m4" ? 0.5 : 2.4) * Math.exp(-28 * idle);

      // Where to hold the crosshair so the next bullet lands on the target
      const next = weapon.pattern[Math.min(index, weapon.pattern.length - 1)];
      const distance = player.z - RANGE.wall;
      guide.visible = showGuide && !weapon.melee && !botMode;
      guide.position.set(TARGET.x - Math.tan(next[0] * RAD) * distance, TARGET.y - Math.tan(next[1] * RAD) * distance, RANGE.wall + 0.02);

      const k = window.keys.label;
      hint.textContent = weapon.melee ? `B buy  1-4 guns  5 Karambit  6 Bayonet  7 Butterfly  ${k("KeyF")} inspect  Click slash  Right click stab` : `B buy  1 AK-74  2 M4A4  3 M4A1  4 Deagle  5-7 knives  ${k("KeyR")} reload  ${k("KeyF")} inspect  ${k("KeyG")} guide`;
      if (botMode) hint.textContent = `Shoot the floor tiles for settings (or V)  B buy  1-4 guns  5-7 knives  ${k("KeyR")} reload`;
      const accuracy = shots ? Math.round((100 * hits) / shots) : 0;
      const loose = looseness() > 0.25 ? (player.ground ? "moving: inaccurate" : "in the air: inaccurate") : "standing: accurate";
      info.textContent = weapon.melee ? weapon.name : `${weapon.name}   ${reloading ? "reloading" : `${ammo} / ${weapon.size}`}\n${botMode ? botReport() : `${hits}/${shots} on target (${accuracy}%)`}\n${loose}`;
    },
  };

  // ----- surf -----
  // A level is a list of stages. A stage is a start platform, some ramps, and a landing platform with a portal on it.
  // You have to land, then walk through the portal to get to the next stage.
  // A ramp is a ridge running toward -z, too steep to stand on. It can curve, and it can have just one side.

  const SURF = { x: -400 };
  const SLOPE = Math.tan(50 * RAD);

  // bend: x of the ridge at s, where s goes from 0 at the start of the ramp to 1 at the end
  const straight = (x) => () => x;
  const ease = (from, to) => (s) => from + (to - from) * (1 - Math.cos(Math.PI * s)) / 2;
  const wave = (x, size) => (s) => x + size * (1 - Math.cos(2 * Math.PI * s)) / 2;
  const ramp = (z0, z1, top0, top1, bend = straight(0), side = 0, half = 7) => ({ z0, z1, top0, top1, bend, side, half });

  // Ramps listed as moves, one after another. Each has a length and a drop, and can have:
  //   gap / fall  distance to jump before it, and how much lower it starts
  //   jog         shifted sideways from the last one        ease  curves over to a new line
  //   wave        swings out and back                       fork  a second, separate ramp this far to the side
  //   side, half  one-sided, and how wide                   squeeze  red blocks to thread between
  function path(top, moves) {
    let z = -8, x = 0;
    const ramps = [];
    for (const move of moves) {
      if (move.gap) {
        z -= move.gap;
        top -= move.fall ?? move.gap * 0.4;
      }
      x += move.jog ?? 0;
      const bend = move.ease ? ease(x, x + move.ease) : move.wave ? wave(x, move.wave) : straight(x);
      const main = ramp(z, z - move.len, top, top - move.drop, bend, move.side || 0, move.half || 7);
      main.squeeze = move.squeeze;
      ramps.push(main);
      if (move.fork) ramps.splice(ramps.length, 0, { ...ramp(z, z - move.len, top, top - move.drop, straight(x + move.fork), 0, 6), fork: true });
      z -= move.len;
      top -= move.drop;
      x += move.ease ?? 0;
    }
    return ramps;
  }

  // Red blocks on a ramp: one over the ridge and one low on each face, so the clean line is in between
  function blocksFor(ramps) {
    const blocks = [];
    for (const r of ramps) {
      if (!r.squeeze) continue;
      const s = 0.6, x = r.bend(s), z = r.z0 + (r.z1 - r.z0) * s, top = r.top0 + (r.top1 - r.top0) * s;
      const add = (x1, x2, y1, y2) => blocks.push({ x1, x2, y1, y2, z1: z - 1, z2: z + 1 });
      add(x - 0.6, x + 0.6, top - 0.3, top + 4);
      for (const side of r.side ? [r.side] : [-1, 1]) {
        const a = x + side * (r.half - 1.2), b = x + side * (r.half + 0.8), low = top - r.half * SLOPE;
        add(Math.min(a, b), Math.max(a, b), low - 1, low + 4.5);
      }
    }
    return blocks;
  }

  function stage(ramps) {
    const first = ramps[0], last = ramps[ramps.length - 1];
    const x = first.bend(0) + (first.side || 1) * 3.2, endX = last.bend(1);
    const floor = last.top1 - last.half * SLOPE - 5;
    return {
      ramps,
      spawn: { x, y: first.top0, z: first.z0 + 14 },
      flats: [{ x1: x - 7, x2: x + 7, z1: first.z0 + 2, z2: first.z0 + 18, y: first.top0 }, { x1: endX - 26, x2: endX + 26, z1: last.z1 - 84, z2: last.z1 + 4, y: floor, landing: true }],
      gate: { x: endX, y: floor, z: last.z1 - 66, size: 10 },
      killY: last.top1 - 70,
      blocks: blocksFor(ramps),
    };
  }

  const basics = {
    ramps: [ramp(-8, -78, 60, 49), ramp(-88, -158, 45, 33), ramp(-168, -243, 29, 16)],
    spawn: { x: 3.2, y: 60, z: 6 },
    flats: [{ x1: -3, x2: 11, z1: -6, z2: 10, y: 60 }, { x1: -18, x2: 22, z1: -330, z2: -253, y: 0, landing: true }],
    gate: { x: 2, y: 0, z: -312, size: 10 },
    killY: -15,
  };

  const LEVELS = {
    basics: {
      name: "surf_basics", best: "surf-best", sky: "#3a4038",
      paint: [0x97704a, 0x566b72, 0x6e5c70], edge: 0xffffff,
      stages: [
        basics,
        stage(path(65, [{ len: 80, drop: 12 }, { gap: 12, len: 90, drop: 14 }])),
        stage(path(70, [{ len: 110, drop: 17, ease: 6 }, { gap: 12, len: 90, drop: 14 }])),
        stage(path(72, [{ len: 80, drop: 13, side: 1 }, { gap: 10, len: 80, drop: 13, side: 1 }, { gap: 10, len: 80, drop: 13, side: 1 }])),
      ],
    },
    sakura: {
      name: "surf_sakura", best: "surf-best-sakura", sky: "#e7b9c2", theme: { petals: 0xf7a8bd, trees: 0xf19ab2 },
      paint: [0xe9dfcf, 0xd9c7b8, 0xc9b2a8], edge: 0xb23a2e,
      stages: [
        stage([ramp(-8, -88, 70, 57), ramp(-98, -183, 53, 39)]),
        stage([ramp(-8, -118, 70, 53, ease(0, 5)), ramp(-128, -208, 49, 36, straight(5))]),
        stage([ramp(-8, -78, 70, 59), ramp(-88, -163, 55, 43, ease(0, -4)), ramp(-173, -258, 39, 25, straight(-4))]),
        stage(path(78, [{ len: 100, drop: 16, wave: 5 }, { gap: 14, len: 90, drop: 15, ease: -7 }, { gap: 14, len: 90, drop: 15 }])),
      ],
    },
    torii: {
      name: "surf_torii", best: "surf-best-torii", sky: "#d8895a", theme: { tunnel: true, trees: 0x5f7a3f },
      paint: [0x4e5258, 0x5d6168, 0x6c6f75], edge: 0xe0512f,
      stages: [
        stage([ramp(-8, -93, 75, 61, straight(0), 1), ramp(-103, -193, 57, 42, straight(0), 1)]),
        stage([ramp(-8, -93, 75, 61, straight(0), 1), ramp(-103, -198, 57, 42, straight(6), -1)]),
        stage([ramp(-8, -88, 80, 67, straight(0), 1), ramp(-98, -183, 63, 49, straight(6), -1), ramp(-193, -283, 45, 30, straight(0), 1)]),
        stage(path(85, [{ len: 90, drop: 15 }, { gap: 12, len: 110, drop: 18, fork: -16 }, { gap: 14, len: 100, drop: 16 }])),
      ],
    },
    yozakura: {
      name: "surf_yozakura", best: "surf-best-yozakura", sky: "#0d0b1e", theme: { petals: 0xff8fb3, trees: 0xc4607f, night: true },
      paint: [0x2b2750, 0x35305f, 0x3f396e], edge: 0xff6f9c,
      stages: [
        stage([ramp(-8, -143, 80, 59, wave(0, 4), 0, 6.5), ramp(-154, -234, 55, 41, straight(0), 0, 6)]),
        stage(path(80, [{ len: 65, drop: 11, half: 6 }, { gap: 12, fall: 5, len: 90, drop: 15, half: 6.5, squeeze: true }, { gap: 12, fall: 5, len: 75, drop: 13, half: 5.5 }])),
        stage([ramp(-8, -118, 85, 67, ease(0, 5), 1, 6.5), ramp(-129, -224, 63, 47, straight(11), -1, 6.5)]),
        stage([ramp(-8, -108, 95, 78, ease(0, -5), 0, 6), ramp(-119, -214, 73, 57, ease(-5, 0), 0, 6), ramp(-226, -316, 52, 36, wave(0, -3), 0, 6)]),
      ],
    },
    fuji: {
      name: "surf_fuji", best: "surf-best-fuji", sky: "#aebfd0", theme: { petals: 0xffffff, trees: 0x3f5a4a },
      paint: [0xdfe7ee, 0xc3d0dc, 0xa9bccd], edge: 0x2c4a6b,
      stages: [
        stage(path(100, [{ len: 90, drop: 16, half: 6 }, { gap: 18, len: 100, drop: 17, half: 6.5, squeeze: true }, { gap: 20, len: 100, drop: 17, half: 5.5 }])),
        stage(path(110, [{ len: 120, drop: 22, wave: 7, half: 6 }, { gap: 18, len: 90, drop: 15, side: 1, ease: 6 }, { gap: 16, len: 90, drop: 15, side: -1, jog: 6 }, { gap: 18, len: 90, drop: 16, half: 6 }])),
        stage(path(125, [{ len: 90, drop: 17, half: 5.5 }, { gap: 24, fall: 12, len: 110, drop: 19, ease: -10, half: 6 }, { gap: 22, len: 120, drop: 20, fork: 16, half: 6.5, squeeze: true }, { gap: 20, len: 90, drop: 15, half: 5.5 }])),
        stage(path(150, [{ len: 110, drop: 20, wave: -6, half: 6 }, { gap: 20, len: 90, drop: 16, ease: 9, half: 5.5 }, { gap: 22, len: 100, drop: 17, half: 6.5, squeeze: true }, { gap: 20, len: 110, drop: 19, ease: -9, half: 6 }, { gap: 24, fall: 12, len: 110, drop: 18, half: 6.5, squeeze: true }])),
      ],
    },
  };

  const course = new THREE.Group();
  course.position.x = SURF.x;
  scene.add(course);
  const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const basic = (color) => new THREE.MeshBasicMaterial({ color });
  function part(geometry, material, x, y, z, parent) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const RED = lambert(0xc23b22), DARK_WOOD = lambert(0x2b1d18), TRUNK = lambert(0x4a3126), STONE = lambert(0x8d8a80);

  function torii(x, y, z, size, parent) {
    const gate = new THREE.Group();
    for (const side of [-1, 1]) part(new THREE.CylinderGeometry(0.045, 0.055, 1, 8), RED, side * 0.42, 0.5, 0, gate);
    part(new THREE.BoxGeometry(1.02, 0.065, 0.07), RED, 0, 0.78, 0, gate);
    part(new THREE.BoxGeometry(0.07, 0.15, 0.06), RED, 0, 0.88, 0, gate);
    part(new THREE.BoxGeometry(1.16, 0.075, 0.11), RED, 0, 0.99, 0, gate);
    part(new THREE.BoxGeometry(1.26, 0.055, 0.14), DARK_WOOD, 0, 1.055, 0, gate);
    for (const side of [-1, 1]) part(new THREE.BoxGeometry(0.22, 0.055, 0.14), DARK_WOOD, side * 0.7, 1.085, 0, gate).rotation.z = side * 0.3;
    gate.scale.setScalar(size);
    gate.position.set(x, y, z);
    parent.add(gate);
  }
  function tree(x, y, z, size, color, parent) {
    part(new THREE.CylinderGeometry(0.12 * size, 0.2 * size, 2.4 * size, 6), TRUNK, x, y + 1.2 * size, z, parent);
    const leaves = lambert(color);
    for (const [dx, dy, dz, r] of [[0, 3.1, 0, 1.5], [1.1, 2.5, 0.3, 1], [-1, 2.6, -0.4, 1.1], [0.2, 4.1, 0.2, 0.9]])
      part(new THREE.IcosahedronGeometry(r * size, 0), leaves, x + dx * size, y + dy * size, z + dz * size, parent);
  }
  function lantern(x, y, z, parent) {
    part(new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6), STONE, x, y + 0.7, z, parent);
    part(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 6), basic(0xffc46b), x, y + 1.7, z, parent);
    part(new THREE.ConeGeometry(0.85, 0.6, 6), STONE, x, y + 2.3, z, parent);
  }

  function buildRamp(r, color, edge, group) {
    const steps = 28, v = [], faces = [], points = [];
    const at = (s, side, down) => [r.bend(s) + side * r.half * down, r.top0 + (r.top1 - r.top0) * s - r.half * SLOPE * down, r.z0 + (r.z1 - r.z0) * s];
    const left = r.side === 1 ? 0 : -1, right = r.side === -1 ? 0 : 1; // a one-sided ramp has a sheer back
    for (let i = 0; i <= steps; i++) {
      const s = i / steps, low = at(s, 1, 1)[1];
      v.push(left ? at(s, -1, 1) : [r.bend(s), low, at(s, 0, 0)[2]], at(s, 0, 0), right ? at(s, 1, 1) : [r.bend(s), low, at(s, 0, 0)[2]]);
      if (i < steps) {
        const n = i * 3;
        for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) faces.push([n + p, n + q, n + 3 + q], [n + p, n + 3 + q, n + 3 + p]);
      }
    }
    faces.push([0, 2, 1], [steps * 3, steps * 3 + 1, steps * 3 + 2]);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(faces.flatMap((f) => f.flatMap((n) => v[n])), 3));
    shape.computeVertexNormals();
    group.add(new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide })));
    const lift = (p) => [p[0], p[1] + 0.06, p[2]];
    for (const side of r.side ? [r.side] : [-1, 1]) {
      for (let k = 0; k <= 14; k++) points.push(lift(at(k / 14, side, 0)), lift(at(k / 14, side, 1)));
      for (const down of [0, 0.25, 0.5, 0.75, 1])
        for (let i = 0; i < steps; i++) points.push(lift(at(i / steps, side, down)), lift(at((i + 1) / steps, side, down)));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
    group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: edge })));
  }

  // What is written over a gate: where it takes you, as map-stage
  function label(text, x, y, z, size, parent) {
    const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 128 });
    const pen = canvas.getContext("2d");
    pen.font = "bold 92px Verdana, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.lineJoin = "round";
    pen.lineWidth = 12;
    pen.strokeStyle = "#15110c";
    pen.fillStyle = "#ffb000";
    pen.strokeText(text, 128, 68, 244);
    pen.fillText(text, 128, 68, 244);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), fog: false }));
    sprite.material.alphaTest = 0.3;
    sprite.scale.set(size, size / 2, 1);
    sprite.position.set(x, y, z);
    sprite.userData.text = text;
    parent.add(sprite);
  }
  const ORDER = Object.keys(LEVELS);

  for (const [number, level] of Object.values(LEVELS).entries()) {
    for (const [index, st] of level.stages.entries()) {
      const group = (st.group = new THREE.Group());
      group.visible = false;
      course.add(group);
      st.ramps.forEach((r, i) => buildRamp(r, r.fork ? 0xc4b550 : level.paint[i % level.paint.length], level.edge, group));
      for (const b of st.blocks || []) box(b.x2 - b.x1, b.y2 - b.y1, b.z2 - b.z1, (b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, (b.z1 + b.z2) / 2, 0xd0342c, group);
      st.flats.forEach((flat, i) => {
        floorGrid(flat.x1, flat.x2, flat.z1, flat.z2, flat.y, 2, group);
        box(flat.x2 - flat.x1, 1, flat.z2 - flat.z1, (flat.x1 + flat.x2) / 2, flat.y - 0.5, (flat.z1 + flat.z2) / 2, i ? 0x66754f : 0xa39255, group);
      });
      const { x, y, z, size } = st.gate;
      torii(x, y, z, size, group);
      part(new THREE.PlaneGeometry(size * 0.78, size * 0.75), new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }), x, y + size * 0.375, z, group);
      const land = st.flats.find((flat) => flat.landing);
      box(land.x2 - land.x1, 12, 1, (land.x1 + land.x2) / 2, land.y + 6, land.z1 + 1, level.paint[0], group); // stops you overshooting
      st.next = index + 1 < level.stages.length ? `${number + 1}-${index + 2}` : number + 1 < ORDER.length ? `${number + 2}-1` : "END";
      const theme = level.theme;
      if (!theme) {
        label(st.next, x, y + size * 1.4, z, size * 0.8, group);
        continue;
      }
      const flat = st.flats[0], first = st.ramps[0], last = st.ramps[st.ramps.length - 1];
      torii(st.spawn.x, flat.y, flat.z1 + 1.5, 7, group);
      for (const side of [-1, 1]) {
        lantern(st.spawn.x + side * 6, flat.y, flat.z2 - 2, group);
        tree(st.spawn.x + side * 6, flat.y, flat.z1 + 8, 1.1, theme.trees, group);
      }
      for (let z = first.z0 - 25, k = 0; z > last.z1; z -= 38, k++) {
        const along = (first.top0 - last.top1) * (z - first.z0) / (last.z1 - first.z0);
        const side = k % 2 ? 1 : -1, x = side * (24 + (k % 3) * 5), y = first.top0 - along - 12;
        part(new THREE.CylinderGeometry(4.5, 2.2, 4, 7), STONE, x, y - 2, z, group);
        tree(x, y, z, 2.1, theme.trees, group);
      }
      if (theme.tunnel) {
        for (const r of st.ramps) {
          for (let s = 0.08; s < 1; s += 0.14) {
            torii(r.bend(s) + r.side * 3.5, r.top0 + (r.top1 - r.top0) * s - 11, r.z0 + (r.z1 - r.z0) * s, 19, group);
          }
        }
      }
      // A snowy peak on the horizon, and the sun or the moon beside it
      const far = last.z1 - 260;
      const peak = part(new THREE.ConeGeometry(190, 170, 9), basic(theme.night ? 0x1d1a3a : 0x8d7fa0), 40, 40, far, group);
      part(new THREE.ConeGeometry(62, 56, 9), basic(theme.night ? 0xb9b4d8 : 0xfdf6f2), 0, 57.5, 0, peak);
      part(new THREE.SphereGeometry(34, 16, 12), basic(theme.night ? 0xf4f0d8 : 0xffd9a0), -170, 210, far, group);
      label(st.next, x, y + size * 1.4, z, size * 0.8, group);
      group.traverse((o) => {
        if (o.isSprite) return;
        if (o.material) [].concat(o.material).forEach((material) => (material.fog = !(o === peak || o.parent === peak || o.geometry?.type === "SphereGeometry")));
      });
    }
  }

  // Falling petals, kept around the player
  const petals = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.22, color: 0xf7a8bd }));
  const drift = new Float32Array(350 * 3).map((_, i) => Math.random() * (i % 3 === 1 ? 30 : 70));
  petals.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(drift.length), 3));
  petals.frustumCulled = false;
  petals.visible = false;
  scene.add(petals);
  function blow(time) {
    const out = petals.geometry.attributes.position.array;
    for (let i = 0; i < drift.length; i += 3) {
      out[i] = player.x + ((drift[i] + time * 2.5) % 70) - 35;
      out[i + 1] = player.y + 20 - ((drift[i + 1] + time * 1.6) % 30);
      out[i + 2] = player.z + drift[i + 2] - 50;
    }
    petals.geometry.attributes.position.needsUpdate = true;
  }

  let level = LEVELS.basics, stageIndex = 0, current = level.stages[0];
  let timer = 0, running = false, finished = false, landed = false, skipped = false, best = 0, notice = "", noticeLeft = 0;

  function toStage(index) {
    current.group.visible = false;
    stageIndex = index;
    landed = false;
    current = level.stages[index];
    current.group.visible = true;
    Object.assign(player, { x: SURF.x + current.spawn.x, y: current.spawn.y, z: current.spawn.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.15, ground: true });
  }
  function respawn() {
    toStage(0);
    timer = 0;
    running = finished = skipped = false;
  }
  function choose(id) {
    current.group.visible = false;
    level = LEVELS[id] || LEVELS.basics;
    current = level.stages[0];
    best = Number(localStorage.getItem(level.best)) || 0;
    petals.visible = false;
    respawn();
  }
  function show() {
    game.look3d(level.sky, level.theme ? 90 : 120, 520);
    petals.visible = Boolean(level.theme?.petals);
    if (petals.visible) petals.material.color.set(level.theme.petals);
  }

  let groundTime = 1; // seconds since you touched down on a platform
  let rampTime = 0; // above zero while you are on, or have just left, a ramp
  function surfStep(dt, forward, side, jump) {
    rampTime -= dt;
    groundTime = player.ground ? groundTime + dt : 0;
    const free = !player.ground && rampTime <= 0;
    if (free && game.countering(side)) forward = 0;
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    let wx = -sin * forward + cos * side, wz = -cos * forward - sin * side;
    const length = Math.hypot(wx, wz);
    if (length) {
      wx /= length;
      wz /= length;
    }
    const accelerate = (speed, amount) => {
      const add = speed - (player.vx * wx + player.vz * wz);
      if (add <= 0) return;
      const push = Math.min(add, amount * 6.35 * dt);
      player.vx += push * wx;
      player.vz += push * wz;
    };
    if (player.ground) {
      const speed = Math.hypot(player.vx, player.vz);
      if (speed > 0 && !jump && (groundTime > 0.15 || speed < 7)) {
        const keep = Math.max(0, speed - Math.max(speed, 1.9) * 4 * dt) / speed;
        player.vx *= keep;
        player.vz *= keep;
      }
      if (length) accelerate(6.35, 6);
      if (jump) {
        game.jumped();
        player.vy = 6.5;
        player.ground = false;
        if (length) game.hop(wx, wz, 0.9, 16, 6.35);
      }
    } else if (length) {
      // Source air acceleration, as on surf servers. Off the ramps, pushing against your momentum brakes more gently.
      const against = free && player.vx * wx + player.vz * wz < -0.5 * Math.hypot(player.vx, player.vz);
      accelerate(0.76, against ? 12 : 150);
    }
    player.vy -= 20.3 * dt;
    const wasZ = player.z;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.z += player.vz * dt;
    player.ground = false;

    const lx = player.x - SURF.x;
    for (const flat of current.flats) {
      if (lx > flat.x1 && lx < flat.x2 && player.z > flat.z1 && player.z < flat.z2 && player.y <= flat.y && player.y > flat.y - 3 && player.vy <= 0) {
        player.y = flat.y;
        player.vy = 0;
        player.ground = true;
        if (flat.landing) landed = true;
      }
      if (!flat.landing) continue;
      // the wall behind the portal, and once you are down, the edges of the platform
      if (landed) {
        player.x = SURF.x + Math.min(flat.x2 - 0.4, Math.max(flat.x1 + 0.4, player.x - SURF.x));
        player.z = Math.min(flat.z2 - 0.4, player.z);
      }
      if (player.x - SURF.x > flat.x1 && player.x - SURF.x < flat.x2 && player.y > flat.y - 3 && player.z < flat.z1 + 2) {
        player.z = flat.z1 + 2;
        player.vz = Math.max(0, player.vz);
      }
    }
    for (const r of current.ramps) {
      if (player.z > r.z0 || player.z < r.z1) continue;
      const length = r.z1 - r.z0, s = (player.z - r.z0) / length;
      const lean = (r.bend(Math.min(1, s + 0.005)) - r.bend(Math.max(0, s - 0.005))) / ((Math.min(1, s + 0.005) - Math.max(0, s - 0.005)) * length);
      const stretch = Math.hypot(1, lean), across = (lx - r.bend(s)) / stretch;
      if (Math.abs(across) > r.half || (r.side && across * r.side < 0)) continue;
      const grade = (r.top1 - r.top0) / length;
      const height = r.top0 + (r.top1 - r.top0) * s - Math.abs(across) * SLOPE;
      if (player.y >= height || player.y < height - 2.5) continue;
      player.y = height;
      rampTime = 0.15;
      const face = (r.side || (across < 0 ? -1 : 1)) * SLOPE / stretch;
      let nx = face, ny = 1, nz = -grade - face * lean;
      const n = Math.hypot(nx, ny, nz);
      nx /= n; ny /= n; nz /= n;
      const into = player.vx * nx + player.vy * ny + player.vz * nz;
      if (into < 0) {
        player.vx -= into * nx;
        player.vy -= into * ny;
        player.vz -= into * nz;
      }
    }
    for (const b of current.blocks || []) {
      const x = player.x - SURF.x;
      if (x > b.x1 - 0.3 && x < b.x2 + 0.3 && player.z > b.z1 - 0.3 && player.z < b.z2 + 0.3 && player.y + 1.7 > b.y1 && player.y < b.y2) return toStage(stageIndex);
    }
    if (!running && !finished && stageIndex === 0 && player.z < current.flats[0].z1) running = true;
    if (running && !landed) timer += dt;
    // Counts once you have touched down on the platform: walking, jumping or bhopping through all work
    const gate = current.gate;
    if (!finished && landed && player.y < gate.y + gate.size * 0.75 && Math.abs(lx - gate.x) < gate.size * 0.39 && player.z !== wasZ && (wasZ - gate.z) * (player.z - gate.z) <= 0) {
      bell();
      split(stageIndex);
      if (stageIndex + 1 < level.stages.length) return toStage(stageIndex + 1);
      running = false;
      finished = true;
      if (!skipped && (!best || timer < best)) localStorage.setItem(level.best, (best = timer));
      const next = ORDER[Object.values(LEVELS).indexOf(level) + 1];
      notice = `${level.name} cleared in ${timer.toFixed(2)}s` + (next ? "" : ". That was the last one, back to the start.");
      noticeLeft = next ? 4 : 6;
      choose(next || ORDER[0]); // the END portal loops round to the first map
      return show();
    }
    if (player.y < current.killY) {
      if (finished) respawn();
      else toStage(stageIndex);
    }
  }

  choose("basics");

  const hand = new THREE.Group();
  hand.position.set(0.17, -0.15, -0.4);
  hand.scale.setScalar(0.88);
  hand.visible = false;
  const handFeel = window.KNIVES.feel(player);
  camera.add(handFeel.root);
  handFeel.mount.add(hand);
  let knife = null, knifeKind = null, knifeMode = "idle", knifeTime = 0, knifeBack = false;
  function equip(kind) {
    hand.clear();
    knife = null;
    knifeKind = kind;
    if (!kind) return;
    knife = window.KNIVES.make(kind, { hand: true });
    knifeMode = "draw";
    knifeTime = 0;
    knife.pose(knifeMode, 0);
    hand.add(knife.root);
    game.outline(hand);
  }

  // Speed under the crosshair and the keys you are holding, like on a surf server
  const dash = document.createElement("div");
  dash.id = "hud-surf";
  dash.hidden = true;
  dash.setAttribute("aria-hidden", "true");
  dash.innerHTML = `<b>0</b><small>u/s</small><div>${[["KeyW", "W"], ["KeyA", "A"], ["KeyS", "S"], ["KeyD", "D"], ["Space", "JUMP"]].map(([code, text]) => `<i data-k="${code}">${text}</i>`).join("")}</div>`;
  document.getElementById("game").appendChild(dash);
  const dashSpeed = dash.querySelector("b"), dashKeys = [...dash.querySelectorAll("i")];
  let shownSpeed = 0;
  function drawDash(delta) {
    const speed = Math.hypot(player.vx, player.vz) * 39.37;
    dashSpeed.textContent = Math.round(speed);
    if (Math.abs(speed - shownSpeed) > 2) dashSpeed.className = speed > shownSpeed ? "up" : "down";
    shownSpeed += (speed - shownSpeed) * Math.min(1, delta * 8);
    for (const key of dashKeys) key.classList.toggle("on", key.dataset.k === "Space" ? game.jumping() : held.has(key.dataset.k));
  }

  // Z remembers where you are and how fast you are going, X puts you back there, to drill one jump
  let saved = null;
  function saveSpot() {
    const { x, y, z, vx, vy, vz, yaw, pitch } = player;
    saved = { level: level.name, stage: stageIndex, at: { x, y, z, vx, vy, vz, yaw, pitch } };
    notice = "Location saved. X to go back to it.";
    noticeLeft = 2;
  }
  function loadSpot() {
    if (!saved || saved.level !== level.name || saved.stage !== stageIndex) {
      notice = "No saved location in this level. Z saves one.";
      noticeLeft = 2;
      return;
    }
    Object.assign(player, saved.at, { ground: false });
    landed = false;
    skipped = true; // a run that used a saved location does not set a best time
  }
  function split(index) {
    if (skipped || !running) return;
    const slot = `surf-split:${level.name}:${index}`, before = Number(localStorage.getItem(slot)) || 0;
    const gap = before ? `   ${timer < before ? "-" : "+"}${Math.abs(timer - before).toFixed(2)}` : "";
    notice = `Level ${index + 1} done   ${timer.toFixed(2)}s${gap}`;
    noticeLeft = 3;
    if (!before || timer < before) localStorage.setItem(slot, timer);
  }

  let carry = 0, flipNext = false;
  const surf = {
    enter() {
      respawn();
      show();
      equip("karambit");
      hand.visible = true;
      dash.hidden = false;
    },
    exit() {
      petals.visible = hand.visible = false;
      dash.hidden = true;
      camera.fov = 75;
      camera.updateProjectionMatrix();
    },
    key(code) {
      if (code === "KeyR") respawn();
      if (code === "KeyT" && !finished) toStage(stageIndex);
      if (code === "KeyZ") saveSpot();
      if (code === "KeyX") loadSpot();
      const blade = { Digit5: "karambit", Digit6: "bayonet", Digit7: "butterfly" }[code];
      if (blade) equip(blade === knifeKind ? null : blade);
      if (code === "KeyF" && knife && knifeMode === "idle") {
        knifeMode = flipNext ? "flip" : "inspect";
        flipNext = !flipNext;
        knifeTime = 0;
      }
      const pickLevel = { Digit1: "basics", Digit2: "sakura", Digit3: "torii", Digit4: "yozakura", Digit8: "fuji" }[code];
      if (pickLevel && (!running || finished)) {
        choose(pickLevel);
        show();
      }
    },
    fire(down) {
      if (!down || !knife || (knifeMode.endsWith("slash") && knifeTime < 0.4) || (knifeMode === "stab" && knifeTime < 0.8)) return;
      knifeMode = knifeBack ? "backslash" : "slash";
      knifeBack = !knifeBack;
      knifeTime = 0;
      handFeel.punch(knifeBack ? -1.3 : 1.3, -0.5);
      game.sample("knife", 0.5);
    },
    alt() {
      if (!knife || (knifeMode.endsWith("slash") && knifeTime < 0.4) || (knifeMode === "stab" && knifeTime < 0.8)) return;
      knifeMode = "stab";
      knifeTime = 0;
      handFeel.punch(0, 1.6);
      game.sample("knife", 0.6, 0.16, 0.78);
    },
    choose,
    // Go straight to one stage, for practice. A run that skipped ahead does not set a best time.
    goto(number) {
      toStage(Math.min(level.stages.length, Math.max(1, number)) - 1);
      skipped = stageIndex > 0;
      running = finished = false;
      timer = 0;
    },
    step: surfStep,
    levels: LEVELS,
    status: () => ({ name: level.name, stage: stageIndex, stages: level.stages.length, finished, landed, running, timer }),
    update(delta) {
      const down = (code) => (held.has(code) ? 1 : 0);
      carry += delta;
      while (carry >= 1 / 128) {
        carry -= 1 / 128;
        surfStep(1 / 128, down("KeyW") - down("KeyS"), game.side(), game.jumping());
      }
      handFeel.update(delta);
      drawDash(delta);
      if (knife) {
        knifeTime += delta;
        if (knifeMode !== "idle" && knifeTime > window.KNIVES.duration[knifeMode]) knifeMode = "idle";
        knife.pose(knifeMode, knifeTime);
      }
      noticeLeft -= delta;
      if (petals.visible) blow(window.access?.get("lessMotion") ? 0 : performance.now() / 1000);
      // Physics runs in fixed steps; draw the player where they are between two of them
      camera.position.set(player.x + player.vx * carry, player.y + (player.ground ? 0 : player.vy * carry) + 1.6, player.z + player.vz * carry);
      camera.rotation.set(player.pitch, player.yaw, 0);
      const wide = window.access?.get("lessMotion") ? 75 : 75 + Math.min(17, Math.max(0, Math.hypot(player.vx, player.vz) - 8) * 0.65);
      camera.fov += (wide - camera.fov) * Math.min(1, delta * 5);
      camera.updateProjectionMatrix();
      const first = current.ramps[0];
      const k = window.keys.label, key = k(first.side === -1 ? "KeyD" : "KeyA");
      hint.textContent = (noticeLeft > 0
        ? notice
        : finished
        ? `Finished. ${k("KeyR")} to run it again.`
        : landed
        ? "Walk through the portal"
        : stageIndex > 0 || timer > 4
          ? ""
          : player.ground
            ? `Run off the front, then hold ${key}`
            : `Hold ${k("KeyA")} or ${k("KeyD")} toward the ramp. Let go of ${k("KeyW")}.`);
      hint.style.whiteSpace = "pre-line";
      const speed = Math.round(Math.hypot(player.vx, player.vz) * 39.37);
      const all = Object.values(LEVELS), before = all.slice(0, all.indexOf(level)).reduce((n, l) => n + l.stages.length, 0);
      const stages = `   level ${before + stageIndex + 1}/${all.reduce((n, l) => n + l.stages.length, 0)}`;
      info.textContent = `${level.name}${stages}\n${speed} u/s   ${timer.toFixed(2)}s${best ? `   best ${best.toFixed(2)}s` : ""}`;
    },
  };

  // Aim bots is the same guns in a different room
  const botz = {
    ...spray,
    enter() {
      botMode = true;
      spray.enter();
    },
    exit() {
      spray.exit();
      botMode = false;
    },
    bots: () => bots,
    score: () => ({ kills, heads, fired, landed: landedShots }),
  };

  game.register({ spray, surf, botz });
})();
