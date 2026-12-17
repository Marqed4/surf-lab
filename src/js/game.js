// The room: a low-poly first-person scene made with Three.js, drawn at a low
// resolution with pixel textures. Walk to the desk and press E, the camera moves
// into the monitor, and the desktop (js/desktop.js) opens.
// All models and textures are made in code, so there are no asset files to load.

(() => {
  const container = document.getElementById("game");
  const hint = document.getElementById("hud-hint");
  const fade = document.getElementById("hud-fade");
  const MUTED = ["#8a4f45", "#97704a", "#a39255", "#66754f", "#566b72", "#6e5c70"];
  const EYE = 1.6;
  // Movement, modelled on the Source engine: acceleration, friction, a weak air control
  const MOVE = { run: 3.8, walk: 1.9, crouch: 1.5, accelerate: 8, airAccelerate: 100, airCap: 0.7, airBrake: 10, airMax: 12, landGrace: 0.15, friction: 5.5, stop: 1.4, gravity: 11, jump: 4.9, step: 0.28 };
  const CROUCH_EYE = 1.05;
  const DESK = { x: 0, z: -3.05 };
  const SEAT = { x: 0, y: 1.22, z: -2.38, yaw: 0, pitch: 0, fov: 46 };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false });
  } catch {
    hint.textContent = "Your browser cannot show 3D. Opening the computer instead.";
    setTimeout(() => window.openDesktop?.(), 1200);
    return;
  }
  renderer.domElement.style.cssText = "width:100%;height:100%;image-rendering:pixelated";
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#08060f");
  scene.fog = new THREE.Fog("#08060f", 7, 16);
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 40);
  camera.rotation.order = "YXZ";

  // ----- textures -----

  function texture(width, height, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext("2d"));
    const map = new THREE.CanvasTexture(canvas);
    map.magFilter = map.minFilter = THREE.NearestFilter;
    map.generateMipmaps = false;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  }

  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function speckle(g, size, colors) {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        g.fillStyle = colors[Math.floor(random() * colors.length)];
        g.fillRect(x, y, 1, 1);
      }
  }

  const planks = texture(32, 32, (g) => {
    for (let row = 0; row < 4; row++) {
      g.fillStyle = ["#6b4a2e", "#5e4028", "#735033", "#64442b"][row];
      g.fillRect(0, row * 8, 32, 8);
      for (let i = 0; i < 24; i++) {
        g.fillStyle = random() > 0.5 ? "#523722" : "#805a3a";
        g.fillRect(Math.floor(random() * 32), row * 8 + Math.floor(random() * 7), 2 + random() * 4, 1);
      }
      g.fillStyle = "#35230f";
      g.fillRect(0, row * 8 + 7, 32, 1);
      g.fillRect((row * 13) % 32, row * 8, 1, 8);
    }
  });
  const plaster = texture(32, 32, (g) => speckle(g, 32, ["#6f7260", "#777a67", "#676a59", "#727563", "#7c7f6c"]));
  const tiles = texture(32, 32, (g) => {
    speckle(g, 32, ["#9b978c", "#a5a196", "#8f8b81"]);
    g.fillStyle = "#5c5952";
    g.fillRect(0, 31, 32, 1);
    g.fillRect(31, 0, 1, 32);
  });
  const crate = window.csTex.get("crate");
  // The runner on the floor: asphalt with "gl hf" painted on it
  const road = texture(96, 320, (g) => {
    speckle(g, 320, ["#2b2d28", "#30322c", "#272924"]);
    g.fillStyle = "#77755f";
    g.fillRect(3, 0, 2, 320);
    g.fillRect(91, 0, 2, 320);
    g.save();
    g.scale(1, 1.7); // stretched, so it reads right when seen at an angle from the floor
    g.font = "bold 40px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#c4b550";
    g.fillText("gl", 48, 72);
    g.fillText("hf", 48, 120);
    g.restore();
  });
  // The poster: a crosshair
  const poster = texture(64, 90, (g) => {
    g.fillStyle = "#2f352a";
    g.fillRect(0, 0, 64, 90);
    g.strokeStyle = "#20241c";
    g.lineWidth = 2;
    g.strokeRect(1, 1, 62, 88);
    g.fillStyle = "#c4b550";
    g.fillRect(30, 17, 4, 20);
    g.fillRect(30, 53, 4, 20);
    g.fillRect(4, 43, 20, 4);
    g.fillRect(40, 43, 20, 4);
    g.fillRect(30, 43, 4, 4);
  });
  const night = texture(64, 40, (g) => {
    g.fillStyle = "#0b0a2a";
    g.fillRect(0, 0, 64, 40);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = "#ffffff";
      g.fillRect(Math.floor(random() * 64), Math.floor(random() * 28), 1, 1);
    }
    g.fillStyle = "#fff4c2";
    g.fillRect(46, 6, 7, 7);
    for (let x = 0; x < 64; x += 8) {
      const h = 8 + Math.floor(random() * 14);
      g.fillStyle = "#04030c";
      g.fillRect(x, 40 - h, 7, h);
      g.fillStyle = "#ffd24d";
      g.fillRect(x + 2, 43 - h, 1, 2);
    }
  });
  const sign = texture(192, 32, (g) => {
    g.fillStyle = "#0b0818";
    g.fillRect(0, 0, 192, 32);
    g.font = "bold 18px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const text = "1.6  LAB";
    [...text].forEach((letter, i) => {
      g.fillStyle = "#c4b550";
      g.fillText(letter, 96 + (i - (text.length - 1) / 2) * 14, 17);
    });
  });
  // The monitor: a made-up ESEA profile, sitting in a lobby waiting for a tenth
  const screen = texture(512, 320, () => {});
  screen.magFilter = screen.minFilter = THREE.LinearFilter;
  function drawScreen(seconds) {
    const g = screen.image.getContext("2d");
    const rect = (color, x, y, w, h) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    const write = (text, x, y, size, color, align = "left") => {
      g.font = `bold ${size}px Verdana, sans-serif`;
      g.textAlign = align;
      g.fillStyle = color;
      g.fillText(text, x, y);
    };
    g.textBaseline = "middle";
    rect("#10161b", 0, 0, 512, 320);
    rect("#0a0e11", 0, 0, 512, 38);
    write("ESEA", 14, 20, 24, "#12b886");
    write("PLAY    LEAGUE    LADDER    FORUMS", 108, 20, 11, "#7d8b95");

    // the profile
    rect("#19222a", 10, 48, 168, 262);
    rect("#4c5844", 54, 64, 80, 80);
    write("λ", 94, 106, 58, "#c4b550", "center");
    write("gl_hf", 94, 168, 22, "#ffffff", "center");
    rect("#12b886", 58, 186, 72, 26);
    write("RANK B+", 94, 200, 12, "#06110d", "center");
    [["RWS", "11.64"], ["K/D", "1.21"], ["HS%", "47"], ["W - L", "212 - 148"]].forEach(([key, value], i) => {
      write(key, 24, 238 + i * 20, 11, "#7d8b95");
      write(value, 164, 238 + i * 20, 12, "#e6edf2", "right");
    });

    // the lobby
    rect("#19222a", 188, 48, 314, 262);
    write("PUG LOBBY", 202, 68, 14, "#ffffff");
    write("de_dust2", 488, 68, 12, "#c4b550", "right");
    const found = seconds % 12 > 8;
    const teams = [
      ["TERRORISTS", "#d9a441", ["gl_hf", "lambda", "eco_andy", "rush_b", "one_deag"]],
      ["COUNTER-TERRORISTS", "#5b9bd5", ["kitsune", "awp_dad", "dust2only", "nade_stack", found ? "lan_rat" : ""]],
    ];
    teams.forEach(([team, color, names], t) => {
      const top = 88 + t * 96;
      write(team, 202, top, 10, color);
      names.forEach((name, i) => {
        rect(name === "gl_hf" ? "#1d3a33" : "#121a20", 200, top + 10 + i * 16, 290, 14);
        write(name || "waiting" + ".".repeat(1 + Math.floor(seconds * 2) % 3), 210, top + 17 + i * 16, 10, name ? "#e6edf2" : "#5d6a73");
        if (name) write("ready", 482, top + 17 + i * 16, 9, "#12b886", "right");
      });
    });
    rect(found ? "#12b886" : "#26323c", 200, 282, 290, 22);
    write(found ? "MATCH READY" : "9 / 10  SEARCHING", 345, 294, 12, found ? "#06110d" : "#7d8b95", "center");
    screen.needsUpdate = true;
  }

  // ----- building blocks -----

  const solids = []; // things you cannot walk through, as floor rectangles
  const color = (value) => new THREE.MeshLambertMaterial({ color: value });
  const skin = (map, x = 1, y = 1, side = THREE.FrontSide) => {
    const copy = map.clone();
    copy.repeat.set(x, y);
    copy.needsUpdate = true;
    return new THREE.MeshLambertMaterial({ map: copy, side });
  };
  const glow = (options) => new THREE.MeshBasicMaterial(options);

  function box(w, h, d, x, y, z, material, solid = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    if (solid) solids.push({ x1: x - w / 2, x2: x + w / 2, y1: y - h / 2, y2: y + h / 2, z1: z - d / 2, z2: z + d / 2 });
    return mesh;
  }
  function panel(w, h, x, y, z, material, rx = 0, ry = 0) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    scene.add(mesh);
    return mesh;
  }

  // ----- the room: 8 m wide, 3 m tall, 7 m deep -----

  const back = THREE.BackSide;
  const room = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 7), [
    skin(plaster, 4, 1.5, back), skin(plaster, 4, 1.5, back),
    skin(tiles, 8, 7, back), skin(planks, 4, 3.5, back),
    skin(plaster, 4, 1.5, back), skin(plaster, 4, 1.5, back),
  ]);
  room.position.y = 1.5;
  scene.add(room);

  // Shadow gathered where the walls, floor and ceiling meet, which is what makes a box look like a room
  (() => {
    const fadeMap = texture(2, 64, (p) => {
      const ramp = p.createLinearGradient(0, 0, 0, 64);
      ramp.addColorStop(0, "rgba(0,0,0,0)");
      ramp.addColorStop(0.55, "rgba(0,0,0,0.3)");
      ramp.addColorStop(1, "rgba(0,0,0,0.82)");
      p.fillStyle = ramp;
      p.fillRect(0, 0, 2, 64);
    });
    fadeMap.magFilter = fadeMap.minFilter = THREE.LinearFilter;
    fadeMap.wrapS = fadeMap.wrapT = THREE.ClampToEdgeWrapping;
    const material = new THREE.MeshBasicMaterial({ map: fadeMap, transparent: true, depthWrite: false });
    const PI = Math.PI, gap = 0.006;
    // [width, x, z, facing] for each wall
    for (const [width, x, z, ry] of [[8, 0, -3.5, 0], [8, 0, 3.5, PI], [7, -4, 0, PI / 2], [7, 4, 0, -PI / 2]]) {
      const inX = Math.sin(ry), inZ = Math.cos(ry), alongX = Math.cos(ry), alongZ = -Math.sin(ry);
      const strip = (w, h, px, py, pz, spin) => {
        const mesh = panel(w, h, px, py, pz, material, 0, ry);
        mesh.rotation.z = spin;
        return mesh;
      };
      strip(width, 0.8, x + inX * gap, 0.4, z + inZ * gap, 0); // foot of the wall
      strip(width, 0.6, x + inX * gap, 2.7, z + inZ * gap, PI); // under the ceiling
      for (const end of [-1, 1]) { // the two upright corners
        const edge = end * (width / 2 - 0.35);
        strip(3, 0.7, x + alongX * edge + inX * gap, 1.5, z + alongZ * edge + inZ * gap, end * PI / 2);
      }
      const floor = panel(width, 0.8, x + inX * 0.4, gap, z + inZ * 0.3, material);
      floor.rotation.order = "YXZ";
      floor.rotation.set(-PI / 2, ry + PI, 0);
    }
  })();

  // Light from one side, so each face of a box is a different shade, plus soft shadows
  scene.add(new THREE.HemisphereLight(0xfff8e6, 0x3a3a30, 0.42));
  const sun = new THREE.DirectionalLight(0xfff2d6, 0.72);
  sun.position.set(-2.5, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 15 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.002;
  scene.add(sun);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Dark lines along the edges of every solid shape, so shapes read against each other
  const ink = new THREE.LineBasicMaterial({ color: 0x0e100c, transparent: true, opacity: 0.6 });
  function outline(root) {
    const meshes = [];
    root.traverse((o) => {
      if (o.isMesh && !o.userData.outlined && o.material.isMeshLambertMaterial && /Box|Cone/.test(o.geometry.type)) meshes.push(o);
    });
    for (const mesh of meshes) {
      mesh.userData.outlined = true;
      if (mesh === room) {
        mesh.receiveShadow = true;
        continue;
      }
      mesh.castShadow = mesh.receiveShadow = true;
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), ink);
      lines.raycast = () => {};
      mesh.add(lines);
    }
  }
  const top = new THREE.PointLight(0xfff1d0, 0.3, 12);
  top.position.set(0, 2.7, 0);
  scene.add(top);
  const monitorLight = new THREE.PointLight(0xd8ded3, 0.5, 3);
  monitorLight.position.set(0, 1.3, -2.6);
  scene.add(monitorLight);
  box(1.2, 0.06, 0.4, 0, 2.97, 0, glow({ color: 0xfff8e0 }));

  // The runner on the floor leads to the desk
  panel(1.5, 5, 0, 0.012, 0.2, glow({ map: road }), -Math.PI / 2);

  // Desk, monitor, keyboard, mug
  const wood = skin(planks);
  box(2, 0.08, 0.9, 0, 0.75, -3.05, wood);
  solids.push({ x1: -1, x2: 1, y1: 0, y2: 0.79, z1: -3.5, z2: -2.6 });
  [[-0.94, -3.42], [0.94, -3.42], [-0.94, -2.68], [0.94, -2.68]].forEach(([x, z]) => box(0.09, 0.72, 0.09, x, 0.36, z, color(0x3d2b1f)));
  const plastic = color(0x23202e);
  box(0.3, 0.03, 0.22, 0, 0.805, -3.15, plastic);
  box(0.07, 0.2, 0.06, 0, 0.9, -3.17, plastic);
  box(0.78, 0.52, 0.12, 0, 1.22, -3.14, plastic);
  panel(0.68, 0.425, 0, 1.22, -3.077, glow({ map: screen }));
  box(0.52, 0.035, 0.19, 0, 0.808, -2.8, color(0x34372f));
  box(0.09, 0.02, 0.13, 0.42, 0.8, -2.8, color(0x34372f));
  box(0.1, 0.13, 0.1, 0.72, 0.855, -2.9, color(0xe8e8e8));
  // The PC tower is in js/pc.js

  // Chair
  const fabric = color(0x3b4034);
  box(0.5, 0.08, 0.48, 0.62, 0.5, -2.2, fabric);
  box(0.5, 0.6, 0.08, 0.62, 0.84, -1.98, fabric);
  box(0.07, 0.46, 0.07, 0.62, 0.24, -2.2, plastic);
  box(0.5, 0.05, 0.07, 0.62, 0.04, -2.2, plastic);
  box(0.07, 0.05, 0.5, 0.62, 0.04, -2.2, plastic);
  solids.push({ x1: 0.37, x2: 0.87, y1: 0, y2: 0.54, z1: -2.44, z2: -1.95 });

  // Bookshelf on the right wall
  box(0.4, 2.2, 1.8, 3.78, 1.1, -2, color(0x3d2b1f), true);
  for (let row = 0; row < 4; row++) {
    for (let z = -2.78; z < -1.3; ) {
      const width = 0.07 + random() * 0.09;
      const height = 0.28 + random() * 0.12;
      box(0.06, height, width, 3.555, 0.2 + row * 0.5 + height / 2, z + width / 2, color(MUTED[Math.floor(random() * 6)]));
      z += width + 0.02;
    }
  }

  // Crates, because it would not be 1.6 without crates
  box(1, 1, 1, 3.3, 0.5, 2.8, skin(crate), true);
  box(1, 1, 1, 2.2, 0.5, 2.9, skin(crate), true);
  box(0.8, 0.8, 0.8, 2.9, 1.4, 2.9, skin(crate)).rotation.y = 0.35;

  // Window, sign, poster
  panel(2.2, 1.3, -3.985, 1.75, 0.2, glow({ map: night }), 0, Math.PI / 2);
  const trim = color(0x17131f);
  box(0.06, 0.08, 2.36, -3.97, 2.44, 0.2, trim);
  box(0.06, 0.08, 2.36, -3.97, 1.06, 0.2, trim);
  box(0.06, 1.46, 0.08, -3.97, 1.75, -0.94, trim);
  box(0.06, 1.46, 0.08, -3.97, 1.75, 1.34, trim);
  box(0.06, 1.3, 0.05, -3.97, 1.75, 0.2, trim);
  panel(3, 0.5, 0, 2.35, -3.485, glow({ map: sign }));
  panel(0.7, 1, -2.3, 1.75, -3.485, glow({ map: poster }));

  // Plant and floor lamp
  box(0.42, 0.45, 0.42, -3.5, 0.225, -3, color(0x8b4a2b), true);
  const leaf = new THREE.MeshLambertMaterial({ color: 0x2f9e5b, flatShading: true });
  [[0.5, 0.9, 0.85], [0.4, 0.75, 1.25], [0.27, 0.6, 1.6]].forEach(([r, h, y]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), leaf);
    cone.position.set(-3.5, y, -3);
    scene.add(cone);
  });
  box(0.06, 1.6, 0.06, -3.55, 0.8, 2.9, plastic);
  box(0.34, 0.06, 0.34, -3.55, 0.03, 2.9, plastic, true);
  box(0.42, 0.34, 0.42, -3.55, 1.72, 2.9, glow({ color: 0xffd98a }));
  const lampLight = new THREE.PointLight(0xffc46b, 0.9, 6);
  lampLight.position.set(-3.2, 1.7, 2.6);
  scene.add(lampLight);

  // ----- player -----

  const player = { x: 0, y: 0, z: 2.6, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.08, eye: EYE, ground: true };
  const held = new Set();
  // You start in front of the computer: a short look at the desk, then into the screen
  let state = "sitting"; // walking, sitting, desktop
  const INTRO = { x: 0, y: 1.36, z: -1.45, yaw: 0, pitch: -0.14, fov: 68 };
  let maps = {};
  let map = null; // the active extra map, or null for the room
  let tween = { start: performance.now() + 900, from: INTRO };
  let bob = 0;
  let stepped = 0;

  const overlaps = (s, x, z, r) => x + r > s.x1 && x - r < s.x2 && z + r > s.z1 && z - r < s.z2;

  let fence = null; // an extra map's own walls, used in place of the room's
  function blocked(x, z, feet) {
    if (fence) return fence(x, z);
    const r = 0.25;
    if (Math.abs(x) > 4 - r || Math.abs(z) > 3.5 - r) return true;
    return solids.some((s) => overlaps(s, x, z, r) && s.y2 > feet + MOVE.step && s.y1 < feet + 1.2);
  }

  // The height of the highest thing under the player that they can stand on
  function floorAt(x, z, feet) {
    let height = 0;
    if (fence) return height;
    for (const s of solids) if (overlaps(s, x, z, 0.2) && s.y2 <= feet + MOVE.step) height = Math.max(height, s.y2);
    return height;
  }

  function accelerate(wx, wz, speed, amount, delta) {
    const add = speed - (player.vx * wx + player.vz * wz);
    if (add <= 0) return;
    const push = Math.min(add, amount * MOVE.run * delta);
    player.vx += push * wx;
    player.vz += push * wz;
  }

  // Easy bhop: hold jump while moving and every hop adds speed, up to a cap, with no friction between hops
  const bhop = document.getElementById("hud-bhop");
  bhop.checked = localStorage.getItem("bhop") !== "0";
  bhop.addEventListener("change", () => {
    localStorage.setItem("bhop", bhop.checked ? "1" : "0");
    bhop.blur();
  });
  function hop(wx, wz, gain, cap, base) {
    if (!bhop.checked || !(wx || wz)) return;
    const speed = Math.hypot(player.vx, player.vz);
    if (speed < base) {
      player.vx = wx * base;
      player.vz = wz * base;
      return;
    }
    // Faster, but in the direction you are already going. Turning is what air strafing is for.
    const faster = Math.max(speed, Math.min(cap, speed + gain)) / speed;
    player.vx *= faster;
    player.vz *= faster;
  }
  // Of A and D, the one pressed last wins (a Set keeps insertion order), so a counter-strafe
  // still registers when the fingers overlap for a moment
  function sideKey() {
    let side = 0;
    for (const code of held) if (code === "KeyD") side = 1; else if (code === "KeyA") side = -1;
    return side;
  }
  // Are the strafe keys pushing against the way you are flying?
  function countering(side) {
    const speed = Math.hypot(player.vx, player.vz);
    return side !== 0 && speed > 1 && side * (player.vx * Math.cos(player.yaw) - player.vz * Math.sin(player.yaw)) < -0.5 * speed;
  }
  let crouchLocked = false; // StickyKeys: C switches crouching on and off
  // A tap of jump is remembered for a moment, so pressing it just before you land still counts.
  // The scroll wheel jumps too, the way bhoppers bind it.
  let jumpUntil = 0;
  const jumping = () => held.has("Space") || performance.now() < jumpUntil;
  const jumped = () => (jumpUntil = 0);
  let dip = 0, dipping = 0; // the view dropping as you land
  let groundTime = 1; // seconds since you touched down
  function move(delta) {
    const side = sideKey();
    const forward = !player.ground && countering(side) ? 0 : down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    let wx = -sin * forward + cos * side;
    let wz = -cos * forward - sin * side;
    const length = Math.hypot(wx, wz);
    if (length) {
      wx /= length;
      wz /= length;
    }
    const crouching = window.access?.get("stickyKeys") ? crouchLocked : down("KeyC", "Ctrl");
    const top = crouching ? MOVE.crouch : down("ShiftLeft", "ShiftRight") ? MOVE.walk : MOVE.run;

    // Physics runs in steps of at most 1/128s, like a Source server, so air strafing is the same at any frame rate
    const steps = Math.max(1, Math.ceil(delta * 128 - 0.001)), dt = delta / steps;
    for (let step = 0; step < steps; step++) {
      groundTime = player.ground ? groundTime + dt : 0;
      if (player.ground) {
        if (jumping()) {
          jumped();
          // jumping comes before friction, so landing and jumping again keeps your speed
          if (length) accelerate(wx, wz, top, MOVE.accelerate, dt);
          player.vy = MOVE.jump;
          player.ground = false;
          hop(wx, wz, 0.75, 8, MOVE.run);
        } else {
          const speed = Math.hypot(player.vx, player.vz);
          // Landing faster than you can run: a moment with no friction, so a slightly late jump keeps your speed
          if (speed > 0 && (groundTime > MOVE.landGrace || speed < MOVE.run * 1.1)) {
            const keep = Math.max(0, speed - Math.max(speed, MOVE.stop) * MOVE.friction * dt) / speed;
            player.vx *= keep;
            player.vz *= keep;
          }
          if (length) accelerate(wx, wz, top, MOVE.accelerate, dt);
        }
      } else if (length) {
        // Strafing is quick to respond. Pushing against your own momentum brakes over about a tenth of a second.
        const against = player.vx * wx + player.vz * wz < -0.5 * Math.hypot(player.vx, player.vz);
        accelerate(wx, wz, MOVE.airCap, against ? MOVE.airBrake : MOVE.airAccelerate, dt);
        const speed = Math.hypot(player.vx, player.vz);
        if (speed > MOVE.airMax) {
          player.vx *= MOVE.airMax / speed;
          player.vz *= MOVE.airMax / speed;
        }
      }

      // tucking your legs up in the air clears higher things, like a Source crouch jump
      const feet = player.y + (crouching && !player.ground ? 0.3 : 0);
      const x = player.x + player.vx * dt;
      if (blocked(x, player.z, feet)) player.vx = 0;
      else player.x = x;
      const z = player.z + player.vz * dt;
      if (blocked(player.x, z, feet)) player.vz = 0;
      else player.z = z;

      const floor = floorAt(player.x, player.z, feet);
      player.vy -= MOVE.gravity * dt;
      player.y += player.vy * dt;
      if (player.y > 1.25) {
        player.y = 1.25; // ceiling
        player.vy = Math.min(0, player.vy);
      }
      if (player.y <= floor && player.vy <= 0) {
        if (!player.ground && player.vy < -2) dipping = Math.min(0.11, -player.vy * 0.022);
        player.y = floor;
        player.vy = 0;
        player.ground = true;
      } else {
        player.ground = false;
      }
    }

    const speed = Math.hypot(player.vx, player.vz);
    if (player.ground && speed > 0.6) {
      bob += delta * speed * 2.6;
      stepped += delta * speed;
      if (stepped > 1.5) {
        stepped = 0;
        footstep(down("ShiftLeft", "ShiftRight") || crouching ? 0.04 : 0.13);
      }
    }
    player.eye += ((crouching ? CROUCH_EYE : EYE) - player.eye) * Math.min(1, delta * 12);
    const sway = window.access?.get("lessMotion") ? 0 : 1;
    dipping *= Math.exp(-7 * delta);
    dip += (dipping * sway - dip) * Math.min(1, delta * 18);
    camera.position.set(player.x, player.y + player.eye - dip + Math.sin(bob) * 0.022 * sway, player.z);
    camera.rotation.set(player.pitch, player.yaw, side * -0.012 * sway);
  }

  // ----- sound, made in code -----

  let audio = null;
  function noise(seconds, cutoff, volume) {
    if (!audio || audio.state !== "running") return;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const gain = audio.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(output());
    source.start();
  }
  const samples = {};
  let master = null;
  function output() {
    master.gain.value = window.access?.volume() ?? 1;
    return master;
  }
  function wakeAudio() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      master = audio.createGain();
      master.connect(audio.destination);
      window.addEventListener("access", output);
      for (const [name, data] of Object.entries(window.GAME_SFX || {})) {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
        audio.decodeAudioData(bytes).then((buffer) => (samples[name] = buffer), () => {});
      }
    }
    audio.resume();
  }
  // Plays a recording. Returns false if it is not ready, so the caller can use a synthesized sound.
  function sample(name, volume, delay = 0, rate = 1) {
    window.access?.heard(name);
    if (!audio || audio.state !== "running" || !samples[name]) return false;
    const source = audio.createBufferSource();
    source.buffer = samples[name];
    source.playbackRate.value = rate;
    const gain = audio.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(output());
    source.start(audio.currentTime + delay);
    return true;
  }
  function footstep(volume) {
    const name = map ? "stone" : `wood${1 + Math.floor(Math.random() * 3)}`;
    if (!sample(name, volume * 3.2, 0, 0.92 + Math.random() * 0.16)) noise(0.08, 520, volume);
  }

  // Dropping into an office chair: clothes, the seat taking your weight, then a creak
  function sitSound() {
    window.access?.heard("chair");
    if (!audio || audio.state !== "running") return;
    const now = audio.currentTime;
    function envelope(source, from, peak, rise, length, filter) {
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, now + from);
      gain.gain.exponentialRampToValueAtTime(peak, now + from + rise);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + from + length);
      (filter ? source.connect(filter) : source).connect(gain).connect(output());
      source.start(now + from);
      source.stop(now + from + length);
    }
    function band(type, frequency, q) {
      const filter = audio.createBiquadFilter();
      Object.assign(filter, { type });
      filter.frequency.value = frequency;
      filter.Q.value = q;
      return filter;
    }
    function hiss(seconds) {
      const source = audio.createBufferSource();
      source.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
      const data = source.buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return source;
    }
    envelope(hiss(0.55), 0.25, 0.07, 0.2, 0.55, band("bandpass", 1600, 0.7)); // clothes
    envelope(hiss(0.3), 0.66, 0.3, 0.015, 0.3, band("lowpass", 380, 0.7)); // cushion
    const thump = audio.createOscillator();
    thump.frequency.setValueAtTime(120, now + 0.66);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.86);
    envelope(thump, 0.66, 0.32, 0.012, 0.28);
    const creak = audio.createOscillator();
    creak.type = "sawtooth";
    [[0.74, 72], [0.88, 118], [1.0, 96], [1.14, 142], [1.26, 104]].forEach(([at, pitch], i) =>
      creak.frequency[i ? "linearRampToValueAtTime" : "setValueAtTime"](pitch, now + at));
    envelope(creak, 0.74, 0.075, 0.09, 0.52, band("bandpass", 850, 4));
  }

  function useSound(worked) {
    window.access?.heard(worked ? "use" : "deny");
    if (!audio || audio.state !== "running") return;
    const now = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain(), filter = audio.createBiquadFilter();
    const length = worked ? 0.13 : 0.24;
    osc.type = "square";
    if (worked) {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.setValueAtTime(930, now + 0.045);
    } else {
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.setValueAtTime(118, now + 0.1);
    }
    filter.type = "lowpass";
    filter.frequency.value = worked ? 2600 : 900;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(worked ? 0.055 : 0.09, now + 0.008);
    gain.gain.setValueAtTime(worked ? 0.055 : 0.09, now + length * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(filter).connect(gain).connect(output());
    osc.start(now);
    osc.stop(now + length);
  }

  // ----- props you can pick up and throw -----

  const props = [
    [-2.4, 0.2, 1.4, 0.34], [-2.0, 0.2, 1.7, 0.34], [-2.25, 0.6, 1.55, 0.3],
    [2.6, 0.2, 0.2, 0.28], [1.7, 0.2, -0.6, 0.24], [-1.6, 0.2, -1.5, 0.26],
  ].map(([x, y, z, size], i) => {
    const material = i % 2 ? new THREE.MeshLambertMaterial({ color: MUTED[i] }) : skin(crate);
    const mesh = box(size, size, size, x, y, z, material);
    return { mesh, size, v: new THREE.Vector3() };
  });
  let carried = null;
  // A carried model is drawn in your hand. Its prop waits by the camera until you let go.
  let inHand = null, handRig = null, handAge = 0, toss = null;
  function animateHand(delta) {
    const still = window.access?.get("lessMotion");
    if (handRig) {
      handAge += delta;
      handRig.userData.pose(still ? 1 : Math.min(1, handAge / 0.32), 0, true);
    }
    if (!toss) return;
    toss.age += delta;
    if (toss.age > 0.5 || still) {
      camera.remove(toss.rig);
      toss = null;
    } else toss.rig.userData.pose(1, toss.age / 0.5, toss.age < 0.1);
  }
  function syncHand() {
    const want = carried?.model ? carried : null;
    if (want === inHand) return;
    if (inHand) {
      inHand.mesh.visible = true;
      camera.remove(handRig);
      handRig = null;
    }
    inHand = want;
    if (inHand && window.KNIVES) {
      const copy = inHand.model.clone();
      copy.rotation.set(0, 0, 0);
      handRig = window.KNIVES.carry(copy);
      handAge = 0;
      handRig.userData.pose(0, 0, true);
      outline(handRig);
      camera.add(handRig);
      inHand.mesh.visible = false;
    }
  }
  const ray = new THREE.Raycaster();
  const aim = new THREE.Vector3();

  // A model that can be picked up like the crates. It gets an invisible body to collide with,
  // and a bigger invisible box to aim at, since small things are hard to point at.
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  function addProp(model, [x, y, z], size, options) {
    size = options.size ?? size;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), unseen);
    mesh.position.set(x, y, z);
    mesh.add(new THREE.Mesh(new THREE.BoxGeometry(size * 1.7, size * 1.7, size * 1.7), unseen), model);
    scene.add(mesh);
    props.push({ ...options, mesh, model, size, home: [x, y, z], v: new THREE.Vector3() });
  }
  function aimed() {
    ray.setFromCamera({ x: 0, y: 0 }, camera);
    ray.far = 3;
    let hit = ray.intersectObjects(props.filter((p) => !p.gone).map((p) => p.mesh), true)[0]?.object;
    while (hit && !props.some((p) => p.mesh === hit)) hit = hit.parent;
    return hit ? props.find((p) => p.mesh === hit) : null;
  }
  // Things in the room that do something when you click them or press E
  const usables = [];
  function addUsable(mesh, hint, use) {
    usables.push({ mesh, hint, use });
  }
  function aimedUsable() {
    ray.setFromCamera({ x: 0, y: 0 }, camera);
    ray.far = 3;
    const hit = ray.intersectObjects(usables.map((u) => u.mesh))[0];
    return hit ? usables.find((u) => u.mesh === hit.object) : null;
  }
  function release(thrown = false) {
    const prop = carried;
    carried = null;
    prop?.onRelease?.(prop, thrown);
  }
  function grab(key = false) {
    if (state !== "walking" || map) return;
    if (carried) {
      release();
      return useSound(true);
    }
    carried = aimed();
    carried?.onGrab?.(carried);
    const thing = carried ? null : aimedUsable();
    thing?.use();
    if (carried || thing) useSound(true);
    else if (key) useSound(false);
  }
  // Called just before the room is drawn, with the frame time
  const beforeRender = [];
  function hurl(power = 1) {
    if (!carried) return;
    camera.getWorldDirection(aim);
    carried.v.copy(aim).multiplyScalar((carried.speed ?? 9) * power);
    if (carried.model) carried.v.y += 1.5 * Math.sqrt(power); // a bit of a lob
    if (carried.model && window.KNIVES) {
      if (toss) camera.remove(toss.rig);
      const copy = carried.model.clone();
      copy.rotation.set(0, 0, 0);
      toss = { age: 0, rig: window.KNIVES.carry(copy) };
      outline(toss.rig);
      camera.add(toss.rig);
    }
    release(true);
    sample("knife", 0.35) || noise(0.12, 1400, 0.14);
  }

  function moveProps(delta) {
    camera.getWorldDirection(aim);
    for (const prop of props) {
      const at = prop.mesh.position;
      const half = prop.size / 2;
      if (prop.gone) continue;
      if (prop === carried && prop.model) {
        at.copy(camera.position).addScaledVector(aim, 0.15);
        prop.v.set(0, 0, 0);
        continue;
      }
      if (prop === carried) {
        const hold = prop.hold ?? 1.15;
        prop.v.set(
          (camera.position.x + aim.x * hold - at.x) * 14,
          (camera.position.y + aim.y * hold - at.y) * 14,
          (camera.position.z + aim.z * hold - at.z) * 14,
        );
      } else {
        prop.v.y -= MOVE.gravity * delta;
      }
      const steps = Math.min(12, Math.ceil((prop.v.length() * delta) / (half * 0.8)) || 1);
      for (let step = 0; step < steps; step++) for (const axis of ["x", "z", "y"]) {
        const before = at[axis];
        at[axis] += (prop.v[axis] * delta) / steps;
        const limit = axis === "x" ? 4 : 3.5;
        let hit = axis === "y" ? at.y < half || at.y > 3 - half : Math.abs(at[axis]) > limit - half;
        hit ||= solids.some((s) => overlaps(s, at.x, at.z, half) && at.y + half > s.y1 + 0.001 && at.y - half < s.y2 - 0.001);
        if (hit) {
          at[axis] = before;
          if (Math.abs(prop.v[axis]) > 2.2) footstep(Math.min(0.25, Math.abs(prop.v[axis]) * 0.03));
          prop.v[axis] *= -(prop.bounce ?? 0.28);
          if (axis === "y") {
            prop.v.x *= 0.86;
            prop.v.z *= 0.86;
          }
        }
      }
      if (prop !== carried) prop.mesh.rotation.y += Math.hypot(prop.v.x, prop.v.z) * delta;
      if (prop.model) {
        // Tumbles in the air, and rights itself once it slows down
        const spin = prop.model.rotation, speed = prop.v.length();
        if (prop !== carried && speed > 1.5) spin.x += speed * delta * 2.4;
        else spin.x += (Math.round(spin.x / (Math.PI * 2)) * Math.PI * 2 - spin.x) * Math.min(1, delta * 8);
      }
    }
  }

  function nearDesk() {
    const dx = DESK.x - player.x;
    const dz = DESK.z - player.z;
    let turn = Math.atan2(-dx, -dz) - player.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    return Math.hypot(dx, dz) < 1.9 && Math.abs(turn) < 1;
  }

  function sit() {
    if (state !== "walking" || map || !nearDesk()) return;
    state = "sitting";
    wakeAudio();
    sitSound();
    release();
    held.clear();
    document.exitPointerLock?.();
    hint.textContent = "";
    const yaw = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw));
    tween = { start: performance.now(), from: { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw, pitch: player.pitch, fov: camera.fov } };
  }

  function standUp() {
    state = "walking";
    tween = null;
    Object.assign(player, { x: 0, y: 0, z: -1.5, vx: 0, vy: 0, vz: 0, yaw: Math.PI, pitch: -0.08 });
    camera.fov = 75;
    camera.updateProjectionMatrix();
    fade.classList.remove("on");
  }

  // ----- input -----

  const typing = (event) => event.target.closest?.("input, textarea, button, a");
  const isCtrl = (event) => event.code === "ControlLeft" || event.code === "ControlRight";
  document.addEventListener("keydown", (event) => {
    if (state !== "walking" || typing(event) || event.metaKey || event.altKey) return;
    if (isCtrl(event)) {
      held.add("Ctrl");
      if (!event.repeat) crouchLocked = !crouchLocked;
      return;
    }
    if (event.ctrlKey && !held.has("Ctrl")) return;
    const code = window.keys ? window.keys.resolve(event.code) : event.code;
    if (!code) return;
    if (event.ctrlKey) event.preventDefault(); // moving while crouched, not a browser shortcut
    held.add(code);
    if (code.startsWith("Arrow") || code === "Space" || event.code === "Space") event.preventDefault();
    wakeAudio();
    if (event.repeat) return;
    if (code === "Space") jumpUntil = performance.now() + 110;
    if (code === "KeyC") crouchLocked = !crouchLocked;
    if (code === "KeyE") nearDesk() && !carried && (map || (!aimed() && !aimedUsable())) ? sit() : grab(true);
    if (code === "KeyF") hurl();
    if ((code === "KeyG" || code === "KeyB") && !map && carried) grab();
    if (code === "KeyM") showMenu();
    map?.key(code);
  });
  document.addEventListener("keyup", (event) => held.delete(isCtrl(event) ? "Ctrl" : window.keys ? window.keys.resolve(event.code) : event.code));
  // A page cannot block Ctrl+W, so ask before closing while someone is crouch-walking
  window.addEventListener("beforeunload", (event) => {
    if (state === "walking" && held.has("Ctrl")) event.preventDefault();
  });
  window.addEventListener("blur", () => held.clear());

  const canvas = renderer.domElement;
  let drag = null;
  // As in Source: 0.022 degrees per mouse count, times your sensitivity (default 3)
  let sensitivity = Math.min(10, Math.max(0.1, Number(localStorage.getItem("sensitivity")) || 3));
  const perCount = () => (sensitivity * 0.022 * Math.PI) / 180;
  // Raw input (no mouse acceleration) where the browser supports it
  async function lockMouse() {
    if (state !== "walking") return; // the zoom into the monitor, and the desktop, need the cursor
    try {
      await canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try {
        await canvas.requestPointerLock();
      } catch {}
    }
  }
  function look(dx, dy, amount) {
    if (state !== "walking") return;
    player.yaw -= dx * amount;
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * amount));
  }
  canvas.addEventListener("pointerdown", (event) => {
    wakeAudio();
    if (event.pointerType === "mouse") {
      if (document.pointerLockElement === canvas) {
        if (event.button === 0) map ? map.fire(true) : carried ? hurl() : grab();
        if (event.button === 2) map ? map.alt?.() : hurl(0.45); // right click is the short throw
        return;
      }
      lockMouse();
    }
    drag = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("wheel", (event) => {
    if (state !== "walking" || !document.pointerLockElement) return;
    event.preventDefault();
    jumpUntil = performance.now() + 110;
  }, { passive: false });
  const menu = document.getElementById("hud-menu");
  let menuSince = 0;
  function showMenu() {
    if (state !== "walking") return;
    if (menu.hidden) menuSince = performance.now();
    menu.hidden = false;
    held.clear();
    map?.fire(false);
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function setMap(name) {
    map?.exit();
    map = maps[name] ?? null;
    fence = null;
    release();
    document.getElementById("hud-info").textContent = "";
    if (map) map.enter();
    else {
      look3d("#08060f", 7, 16);
      Object.assign(player, { x: 0, y: 0, z: 2.6, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -0.08 });
    }
  }
  function look3d(sky, near, far) {
    scene.background.set(sky);
    scene.fog.color.set(sky);
    scene.fog.near = near;
    scene.fog.far = far;
    camera.far = far + 100;
    camera.updateProjectionMatrix();
  }
  menu.querySelectorAll("button:not(.bind)").forEach((button) =>
    button.addEventListener("click", () => {
      if ("computer" in button.dataset) return computer();
      if (button.dataset.level) maps.surf?.choose(button.dataset.level);
      if (button.dataset.map) setMap(button.dataset.map);
      menu.hidden = true;
      button.blur();
      wakeAudio();
      lockMouse();
    }),
  );
  const slider = document.getElementById("hud-sens");
  const readout = document.getElementById("hud-sens-value");
  function setSensitivity(value) {
    sensitivity = Math.min(10, Math.max(0.1, Number(value) || 3));
    localStorage.setItem("sensitivity", sensitivity);
    slider.value = sensitivity;
    readout.textContent = sensitivity.toFixed(2);
  }
  slider.addEventListener("input", () => setSensitivity(slider.value));
  setSensitivity(sensitivity);
  document.getElementById("hud-menu-open").addEventListener("click", (event) => {
    event.currentTarget.blur();
    showMenu();
  });
  // Esc releases the mouse in every browser, so losing the lock opens the menu
  const escNote = document.getElementById("hud-esc"), escText = escNote.innerHTML;
  // Esc again closes it. Browsers will not give the mouse back for an Esc press, so that may take a click.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.repeat || state !== "walking") return;
    if (menu.hidden) {
      if (!document.pointerLockElement) showMenu();
    } else if (performance.now() - menuSince > 250) {
      menu.hidden = true;
      document.activeElement?.blur();
      escNote.textContent = "Click to look around";
      escNote.hidden = false;
      lockMouse();
    }
  });
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement && state !== "walking") return document.exitPointerLock(); // a lock that arrived late
    escNote.innerHTML = escText;
    escNote.hidden = !document.pointerLockElement;
    if (!document.pointerLockElement) showMenu();
  });
  document.addEventListener("pointermove", (event) => {
    if (document.pointerLockElement === canvas) look(event.movementX, event.movementY, perCount());
    else if (drag) {
      look(event.clientX - drag.x, event.clientY - drag.y, 0.005 * (sensitivity / 3));
      drag = { x: event.clientX, y: event.clientY };
    }
  });
  document.addEventListener("pointerup", () => {
    drag = null;
    map?.fire(false);
  });
  document.addEventListener("pointercancel", () => (drag = null));

  document.querySelectorAll("#hud-touch [data-key]").forEach((button) => {
    const code = button.dataset.key;
    button.addEventListener("pointerdown", () => {
      if (code !== "KeyE") return held.add(code);
      if (map) map.fire(true);
      else if (carried) hurl();
      else if (aimed() || aimedUsable()) grab();
      else sit();
    });
    if (code === "KeyE") ["pointerup", "pointercancel"].forEach((name) => button.addEventListener(name, () => map?.fire(false)));
    ["pointerup", "pointerleave", "pointercancel"].forEach((name) => button.addEventListener(name, () => held.delete(code)));
  });

  // ----- loop -----

  const sharp = document.getElementById("hud-sharp");
  sharp.checked = localStorage.getItem("sharp") === "1";
  sharp.addEventListener("change", () => {
    localStorage.setItem("sharp", sharp.checked ? "1" : "0");
    sharp.blur();
    resize();
  });
  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const scale = sharp.checked ? 1 / Math.min(2, window.devicePixelRatio || 1) : Math.max(1, height / 520);
    renderer.setSize(Math.round(width / scale), Math.round(height / scale), false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  const down = (...codes) => (codes.some((code) => held.has(code)) ? 1 : 0);
  let previous = performance.now();
  let screenTime = -1;
  let outlined = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    syncHand();
    animateHand(delta);
    if (state === "desktop") return;
    if (!outlined) {
      outline(scene); // on the first frame, when the extra maps have added their shapes too
      outlined = true;
    }

    if (now - screenTime > 100) {
      drawScreen(now / 1000);
      screenTime = now;
    }

    if (state === "walking") {
      player.yaw += (down("ArrowLeft") - down("ArrowRight")) * 2.2 * delta;
      if (map) {
        map.update(delta);
        renderer.render(scene, camera);
        return;
      }
      move(delta);
      moveProps(delta);
      hint.textContent = carried
        ? `Left click to throw, right click to lob. ${window.keys.label("KeyG")} or B to drop.`
        : aimed()
          ? `Click or ${window.keys.label("KeyE")} to pick up`
        : aimedUsable()
          ? aimedUsable().hint()
        : window.boom?.hint()
          ? window.boom.hint()
        : nearDesk()
          ? `Press ${window.keys.label("KeyE")} to use the computer`
          : "Walk over to the computer";
    } else if (tween) {
      const t = Math.min(1, Math.max(0, (now - tween.start) / 1300));
      const k = t * t * (3 - 2 * t);
      const mix = (key) => tween.from[key] + (SEAT[key] - tween.from[key]) * k;
      camera.position.set(mix("x"), mix("y"), mix("z"));
      camera.rotation.set(mix("pitch"), mix("yaw"), 0);
      camera.fov = mix("fov");
      camera.updateProjectionMatrix();
      if (t > 0.8) fade.classList.add("on");
      if (t === 1) {
        tween = null;
        state = "desktop";
        if (document.pointerLockElement) document.exitPointerLock();
        window.openDesktop?.();
      }
    }
    if (!map) for (const hook of beforeRender) hook(delta);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  window.roomGame = {
    scene, camera, player, props, held, hint, hop, jumping, jumped, side: sideKey, countering, inRoom: () => !map && state === "walking", current: () => map, noise, sample, output, solids, look3d, setMap, outline, addProp, addUsable, renderer,
    beforeRender: (hook) => beforeRender.push(hook),
    inHand: () => ({ prop: inHand, rig: handRig }),
    audio: () => audio,
    walk(delta, walls) {
      fence = walls;
      move(delta);
    },
    register: (list) => (maps = list),
    maps: () => maps,
  };
  // Leave the computer for the room or one of the other maps
  function play(name) {
    standUp();
    setMap(name);
    menu.hidden = true;
    wakeAudio();
    lockMouse();
  }
  // Straight to the desktop, from the menu or the skip link
  function computer() {
    setMap("lab");
    state = "desktop";
    tween = null;
    held.clear();
    menu.hidden = true;
    if (document.pointerLockElement) document.exitPointerLock();
    window.openDesktop?.();
  }
  window.roomScene = { play, computer, standUp, sit, grab, hurl, player, props, nearDesk, carrying: () => Boolean(carried), state: () => state };
})();
