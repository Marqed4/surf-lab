// Counter-Strike decorations for the room: mounted knives, a gun rack, a bomb, posters.
(() => {
  const game = window.roomGame;
  if (!game || !THREE.GLTFLoader) return;
  const { scene } = game;
  const PI = Math.PI;
  const animated = [];

  function load(data, { length, rotate = [0, 0, 0], at, spin = 0, bob = 0, solid = false, prop = null }) {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
    new THREE.GLTFLoader().parse(bytes, "", (gltf) => {
      const turned = new THREE.Group();
      turned.add(gltf.scene);
      turned.rotation.set(...rotate);
      const fitted = new THREE.Group();
      fitted.add(turned);
      let bounds = new THREE.Box3().setFromObject(fitted);
      const size = bounds.getSize(new THREE.Vector3());
      fitted.scale.setScalar(length / Math.max(size.x, size.y, size.z));
      bounds = new THREE.Box3().setFromObject(fitted);
      fitted.position.sub(bounds.getCenter(new THREE.Vector3()));
      fitted.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        const flat = (m) => new THREE.MeshLambertMaterial({ color: m.color.clone().convertLinearToSRGB(), map: m.map });
        o.material = Array.isArray(o.material) ? o.material.map(flat) : flat(o.material);
      });
      const root = new THREE.Group();
      root.add(fitted);
      if (prop) return game.addProp(root, at, length * 0.94, prop);
      root.position.set(...at);
      scene.add(root);
      if (spin || bob) animated.push((t) => {
        root.rotation.y = t * spin;
        root.position.y = at[1] + Math.sin(t * 2) * bob;
      });
      if (solid) {
        const b = new THREE.Box3().setFromObject(root);
        game.solids.push({ x1: b.min.x, x2: b.max.x, y1: b.min.y, y2: b.max.y, z1: b.min.z, z2: b.max.z });
      }
    }, (error) => console.warn("room prop", error));
  }
  function box(w, h, d, x, y, z, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  function poster(w, h, at, ry, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * 160);
    canvas.height = Math.round(h * 160);
    const g = canvas.getContext("2d");
    g.fillStyle = "#2f352a";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = "#c4b550";
    g.lineWidth = 4;
    g.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
    g.textAlign = "center";
    g.textBaseline = "middle";
    paint(g, canvas.width, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
    mesh.position.set(...at);
    mesh.rotation.y = ry;
    scene.add(mesh);
  }
  const words = (lines) => (g, w, h) => {
    for (const [text, y, size, color] of lines) {
      g.font = `bold ${size}px monospace`;
      g.fillStyle = color;
      g.fillText(text, w / 2, h * y);
    }
  };

  const P = window.PROP_GLB, W = window.WEAPON_GLB;

  // Knife board, right of the desk
  box(1.25, 1.35, 0.04, 2.55, 1.65, -3.47, 0x3d2b1f);
  [["karambit", 2.07], ["bayonet", 1.65], ["butterfly", 1.23]].forEach(([kind, height]) => {
    const knife = window.KNIVES.make(kind);
    const mount = new THREE.Group(), centered = new THREE.Group();
    knife.pose("idle", 0);
    new THREE.Box3().setFromObject(knife.root).getCenter(centered.position).negate();
    centered.add(knife.root);
    mount.add(centered);
    mount.scale.setScalar(2.6);
    mount.rotation.y = -PI / 2;
    mount.position.set(2.55, height, -3.36);
    mount.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(mount);
  });

  // Gun rack on the wall behind you
  box(2.3, 2.05, 0.04, -0.55, 1.6, 3.47, 0x2b3026);
  load(W.ak, { length: 1.7, rotate: [0, PI, 0], at: [-0.55, 2.25, 3.38] });
  load(W.m4a4, { length: 1.6, rotate: [0, PI, 0], at: [-0.55, 1.6, 3.38] });
  load(W.m4, { length: 1.55, rotate: [0, PI, 0], at: [-0.55, 0.98, 3.38] });

  // The bomb, on a crate. Pick it up and put it down anywhere to plant it (js/boom.js).
  load(P.c4, { length: 0.34, rotate: [0, PI * 0.8, 0], at: [2.05, 1.11, 2.72], prop: window.boom.bomb });

  // Deagle turning on a pedestal, like a shop display
  box(0.5, 0.95, 0.5, 2.55, 0.475, -0.9, 0x4c5844);
  box(0.6, 0.06, 0.6, 2.55, 0.98, -0.9, 0xc4b550);
  game.solids.push({ x1: 2.25, x2: 2.85, y1: 0, y2: 1.01, z1: -1.2, z2: -0.6 });
  load(W.deagle, { length: 0.55, at: [2.55, 1.35, -0.9], spin: 1.1, bob: 0.04 });

  const nade = window.boom.nade;
  load(P.grenade, { length: 0.125, at: [-0.48, 0.855, -2.78], prop: nade });
  load(P.grenade, { length: 0.125, rotate: [0, 1.2, 0], at: [-0.64, 0.855, -2.7], prop: nade });
  load(P.gasmask, { length: 0.42, rotate: [0, -PI / 2, 0], at: [3.72, 2.41, -2] });
  load(P.barrel, { length: 1, at: [3.6, 0.5, 0.75], solid: true });
  load(P.barrel, { length: 1, rotate: [0, 1, 0], at: [3.6, 0.5, 1.6], solid: true });

  // Posters, drawn here
  poster(1.3, 1.25, [3.985, 1.95, 1.2], -PI / 2, words([["A", 0.4, 150, "#a8382f"], ["BOMB SITE", 0.84, 30, "#d8ded3"]]));
  poster(1.05, 1.35, [-3.985, 1.75, -1.9], PI / 2, (g, w, h) => {
    words([["de_lab", 0.1, 28, "#c4b550"], ["gl hf", 0.93, 20, "#a0aa95"]])(g, w, h);
    g.strokeStyle = "#889180";
    g.lineWidth = 3;
    for (const [x, y, bw, bh] of [[.14, .2, .3, .24], [.56, .2, .3, .24], [.3, .5, .4, .14], [.14, .68, .3, .17], [.56, .68, .3, .17]]) g.strokeRect(x * w, y * h, bw * w, bh * h);
    g.font = "bold 34px monospace";
    g.fillStyle = "#a8382f";
    g.fillText("A", w * 0.29, h * 0.32);
    g.fillText("B", w * 0.71, h * 0.32);
  });
  poster(1, 0.62, [1.35, 2.35, 3.485], PI, words([["RUSH B", 0.4, 34, "#c4b550"], ["do not stop", 0.75, 16, "#d8ded3"]]));
  poster(1.15, 0.7, [-3.985, 1.8, 2.25], PI / 2, words([["THE BOMB HAS", 0.33, 20, "#ffb000"], ["BEEN PLANTED", 0.63, 20, "#ffb000"]]));

  // Under the desk, where nobody will look
  poster(0.95, 0.38, [0, 0.24, -3.48], 0, words([["I <3 Minecraft", 0.36, 16, "#d8ded3"], ["Shh!...", 0.72, 14, "#c4b550"]]));

  (function tick(now) {
    requestAnimationFrame(tick);
    for (const step of animated) step(now / 1000);
  })(0);
})();
