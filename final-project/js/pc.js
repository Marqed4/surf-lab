// The gaming PC on the desk: a window in the side, and it opens. Inside is roughly what you begged for in 2004.
(() => {
  const game = window.roomGame;
  if (!game || !game.addUsable) return;
  const { scene, camera } = game;

  const flat = (color) => new THREE.MeshLambertMaterial({ color });
  const lit = (color) => new THREE.MeshBasicMaterial({ color });
  const BEIGE = flat(0xb9b2a0), DARK = flat(0x23252a), STEEL = flat(0x9aa0a6), COPPER = flat(0xc87f45);
  const parts = [], fans = [];

  const tower = new THREE.Group();
  tower.position.set(-0.74, 1.04, -3.2);
  scene.add(tower);
  function box(w, h, d, x, y, z, material, parent = tower) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function part(name) {
    const group = new THREE.Group();
    group.userData.name = name;
    tower.add(group);
    parts.push(group);
    return group;
  }
  function fan(parent, radius, x, y, z, color) {
    const spin = new THREE.Group();
    spin.position.set(x, y, z);
    for (let i = 0; i < 5; i++) {
      const blade = box(radius * 0.85, radius * 0.38, 0.004, 0, 0, 0, lit(color), spin);
      const a = (i / 5) * Math.PI * 2;
      blade.position.set(Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, 0);
      blade.rotation.z = a;
    }
    box(radius * 0.4, radius * 0.4, 0.008, 0, 0, 0, DARK, spin);
    parent.add(spin);
    fans.push(spin);
  }

  // The case, open at the front face
  const W = 0.5, H = 0.5, D = 0.24, T = 0.012;
  box(W, H, T, 0, 0, -D / 2 + T / 2, DARK);
  box(W, T, D, 0, H / 2 - T / 2, 0, BEIGE);
  box(W, T, D, 0, -H / 2 + T / 2, 0, BEIGE);
  box(T, H, D, -W / 2 + T / 2, 0, 0, BEIGE);
  box(T, H, D, W / 2 - T / 2, 0, 0, BEIGE);

  let p = part("ASUS A8N-SLI motherboard. Socket 939.");
  box(0.34, 0.37, 0.008, -0.055, -0.015, -0.1, flat(0x1d5b38), p);
  for (let i = 0; i < 6; i++) box(0.012, 0.012, 0.012, 0.085, -0.16 + i * 0.03, -0.092, flat(0x2b4fb0), p);

  p = part("AMD Athlon 64 3200+ under a copper Zalman cooler.");
  for (let i = 0; i < 7; i++) box(0.11, 0.008, 0.06, -0.1, 0.052 + i * 0.015, -0.066, COPPER, p);
  fan(p, 0.05, -0.1, 0.097, -0.03, 0x6fd0ff);

  p = part("2 x 512 MB Corsair XMS DDR400. A whole gigabyte.");
  for (const x of [0.012, 0.04]) {
    box(0.016, 0.15, 0.055, x, 0.085, -0.07, DARK, p);
    box(0.018, 0.15, 0.008, x, 0.085, -0.04, lit(0xc4b550), p);
  }

  p = part("NVIDIA GeForce 6800 Ultra, 256 MB. Runs 1.6 at 100 fps, obviously.");
  box(0.27, 0.012, 0.11, -0.065, -0.035, -0.04, flat(0x14181d), p);
  box(0.24, 0.05, 0.1, -0.06, -0.065, -0.04, flat(0x3a7d1e), p);
  box(0.25, 0.012, 0.012, -0.06, -0.04, 0.016, lit(0x76ff3a), p);

  p = part("Creative Sound Blaster Audigy 2 ZS. For hearing footsteps.");
  box(0.21, 0.012, 0.095, -0.09, -0.15, -0.05, flat(0x17366e), p);
  for (let i = 0; i < 4; i++) box(0.022, 0.022, 0.03, -0.16 + i * 0.045, -0.133, -0.05, STEEL, p);

  p = part("Antec TruePower 480W power supply.");
  box(0.17, 0.085, 0.17, -0.15, 0.195, -0.025, STEEL, p);
  fan(p, 0.033, -0.15, 0.195, 0.066, 0x4a4f55);

  p = part("Plextor 52x CD burner. Burned every LAN party mix.");
  box(0.15, 0.06, 0.19, 0.16, 0.195, -0.015, flat(0xd8d2c0), p);
  box(0.12, 0.01, 0.006, 0.16, 0.19, 0.083, DARK, p);

  p = part("3.5 inch floppy drive. For the SATA drivers.");
  box(0.12, 0.032, 0.17, 0.165, 0.11, -0.025, DARK, p);

  p = part("IDE ribbon cable. Nobody has ever folded one back the same way.");
  box(0.045, 0.2, 0.006, 0.135, 0.0, -0.055, flat(0xc9cdd2), p).rotation.z = 0.28;
  box(0.012, 0.2, 0.008, 0.115, 0.0, -0.054, flat(0xc23b22), p).rotation.z = 0.28;

  p = part("WD Raptor, 74 GB, 10,000 RPM. Sounds like a jet.");
  box(0.15, 0.045, 0.15, 0.158, -0.135, -0.03, STEEL, p);
  box(0.1, 0.004, 0.08, 0.158, -0.11, -0.03, flat(0xf2efe6), p);

  p = part("Blue cold cathode. Adds 40 fps.");
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 8), lit(0x57a8ff));
  tube.rotation.z = Math.PI / 2;
  tube.position.set(0, -0.222, 0.09);
  p.add(tube);
  const glow = new THREE.PointLight(0x4a9dff, 0.55, 0.9);
  glow.position.set(-0.74, 0.9, -3.02);
  scene.add(glow);

  // The side panel, hinged on the left, with an acrylic window cut in it
  const door = new THREE.Group();
  door.position.set(-W / 2, 0, D / 2 + 0.006);
  tower.add(door);
  const rim = 0.05;
  box(W, rim, T, W / 2, H / 2 - rim / 2, 0, BEIGE, door);
  box(W, rim, T, W / 2, -H / 2 + rim / 2, 0, BEIGE, door);
  box(rim, H - rim * 2, T, rim / 2, 0, 0, BEIGE, door);
  box(rim, H - rim * 2, T, W - rim / 2, 0, 0, BEIGE, door);
  box(W - rim * 2, H - rim * 2, 0.004, W / 2, 0, 0,
    new THREE.MeshBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.13, depthWrite: false }), door);
  box(0.016, 0.07, 0.022, W - rim / 2, 0, 0.012, DARK, door);

  game.solids.push({ x1: -0.99, x2: -0.49, y1: 0.79, y2: 1.29, z1: -3.32, z2: -3.07 });
  game.outline(tower);

  let open = false;
  const ray = new THREE.Raycaster();
  function looking() {
    ray.setFromCamera({ x: 0, y: 0 }, camera);
    let hit = ray.intersectObjects(parts, true)[0]?.object;
    while (hit && !hit.userData.name) hit = hit.parent;
    return hit?.userData.name;
  }
  const reach = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.03), new THREE.MeshBasicMaterial({ visible: false }));
  reach.position.set(-0.74, 1.04, -3.06);
  scene.add(reach);
  game.addUsable(reach, () => {
    const key = window.keys.label("KeyE");
    if (!open) return `Click or ${key} to open the case`;
    return looking() || `Click or ${key} to close the case`;
  }, () => (open = !open));

  game.beforeRender((delta) => {
    door.rotation.y += ((open ? -2.25 : 0) - door.rotation.y) * Math.min(1, delta * 7);
    if (window.access?.get("lessMotion")) return;
    fans.forEach((spin, i) => (spin.rotation.z += delta * (i ? 9 : 14)));
  });

  window.pc = { toggle: () => (open = !open), isOpen: () => open, parts: () => parts.map((g) => g.userData.name) };
})();
