// Low-poly soldiers, built in code: jointed, flat shaded, with hitbox labels on every part.
// Used by the aim bots and by your reflection in the mirror. A soldier faces +z.
window.CHARS = (() => {
  const paint = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const COLORS = {
    skin: 0xc9956f, shirt: 0x6d6a3f, pants: 0x55502f, vest: 0x3e4030, mask: 0x1c1d1a, glove: 0x2b2a24,
    boot: 0x201c16, strap: 0x8a7a50, scarf: 0x8d3b2e, eye: 0x0c0b09, metal: 0x24262a, wood: 0x7a4a1e,
  };

  function group(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function add(parent, part, shape, material, x, y, z) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.userData.part = part;
    parent.add(mesh);
    return mesh;
  }
  // A tapered limb that hangs down from its joint
  const limb = (top, bottom, length) => new THREE.CylinderGeometry(top, bottom, length, 7).translate(0, -length / 2, 0);
  const blob = (radius, x, y, z, detail = 1) => new THREE.IcosahedronGeometry(radius, detail).scale(x, y, z);
  const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // options.rifle: holds a rifle. options.jersey: materials for a shirt with a print on it. options.sleeve: the arm material.
  function make(options = {}) {
    const M = {};
    for (const [name, color] of Object.entries(COLORS)) M[name] = paint(color);
    if (options.sleeve) M.shirt = options.sleeve;

    const root = new THREE.Group();
    const hips = group(root, 0, 0.93, 0);
    add(hips, "body", blob(0.17, 1.05, 0.7, 0.75), M.pants, 0, 0, 0);
    add(hips, "body", new THREE.CylinderGeometry(0.185, 0.18, 0.07, 8).scale(1, 1, 0.72), M.strap, 0, 0.07, 0);

    const legs = [-1, 1].map((side) => {
      const hip = group(hips, side * 0.1, -0.02, 0);
      add(hip, "legs", limb(0.098, 0.072, 0.43), M.pants, 0, 0, 0);
      add(hip, "legs", block(0.06, 0.15, 0.12), M.strap, side * 0.095, -0.21, 0);
      const knee = group(hip, 0, -0.43, 0);
      add(knee, "legs", blob(0.072, 1, 1.15, 1.15, 0), M.vest, 0, 0, 0.025);
      add(knee, "legs", limb(0.07, 0.058, 0.35), M.pants, 0, 0, 0);
      add(knee, "legs", block(0.13, 0.15, 0.17), M.boot, 0, -0.39, 0.01);
      add(knee, "legs", block(0.125, 0.085, 0.27), M.boot, 0, -0.432, 0.07);
      return { hip, knee };
    });

    const spine = group(hips, 0, 0.06, 0);
    let torso;
    if (options.jersey) {
      torso = add(spine, "body", block(0.38, 0.52, 0.23), options.jersey, 0, 0.27, 0);
      for (const x of [-0.12, 0, 0.12]) add(hips, "body", block(0.1, 0.14, 0.06), M.strap, x, 0.02, 0.155);
    } else {
      torso = add(spine, "body", new THREE.CylinderGeometry(0.2, 0.165, 0.52, 8).scale(1, 1, 0.66), M.shirt, 0, 0.27, 0);
      add(spine, "body", new THREE.CylinderGeometry(0.218, 0.19, 0.34, 8).scale(1, 1, 0.76), M.vest, 0, 0.29, 0);
      for (const x of [-0.11, 0, 0.11]) add(spine, "body", block(0.09, 0.14, 0.06), M.strap, x, 0.2, 0.17);
    }
    add(spine, "head", new THREE.CylinderGeometry(0.055, 0.065, 0.12, 7), M.skin, 0, 0.58, 0);
    add(spine, "body", new THREE.CylinderGeometry(0.105, 0.15, 0.1, 8).scale(1, 1, 0.82), M.scarf, 0, 0.55, 0.01);

    const head = group(spine, 0, 0.6, 0);
    add(head, "head", blob(0.122, 0.95, 1.18, 1.02), M.mask, 0, 0.14, 0);
    add(head, "head", block(0.172, 0.056, 0.05), M.skin, 0, 0.172, 0.103);
    for (const side of [-1, 1]) add(head, "head", block(0.03, 0.022, 0.014), M.eye, side * 0.043, 0.174, 0.13);
    add(head, "head", blob(0.028, 0.8, 1.2, 1, 0), M.mask, 0, 0.115, 0.125);

    const arms = [-1, 1].map((side) => {
      const shoulder = group(spine, side * 0.245, 0.46, 0);
      shoulder.rotation.order = "ZXY";
      add(shoulder, "body", blob(0.088, 1, 1, 1, 0), M.shirt, 0, 0, 0);
      add(shoulder, "body", limb(0.074, 0.058, 0.29), M.shirt, 0, 0, 0);
      const elbow = group(shoulder, 0, -0.29, 0);
      add(elbow, "body", limb(0.058, 0.047, 0.25), M.shirt, 0, 0, 0);
      const hand = group(elbow, 0, -0.29, 0);
      add(hand, "body", blob(0.06, 0.8, 1.15, 1, 0), M.glove, 0, 0, 0);
      return { shoulder, elbow, hand, side };
    });

    if (options.rifle) {
      const gun = group(spine, -0.09, 0.4, 0.3);
      gun.rotation.y = 0.12;
      add(gun, "body", block(0.045, 0.07, 0.3), M.metal, 0, 0, 0);
      add(gun, "body", new THREE.CylinderGeometry(0.013, 0.013, 0.34, 6).rotateX(Math.PI / 2), M.metal, 0, 0.015, 0.31);
      add(gun, "body", block(0.05, 0.055, 0.17), M.wood, 0, -0.005, 0.22);
      add(gun, "body", block(0.034, 0.19, 0.065), M.metal, 0, -0.12, 0.07).rotation.x = -0.45;
      add(gun, "body", block(0.04, 0.09, 0.22), M.wood, 0, -0.035, -0.25).rotation.x = -0.14;
    }

    // phase: where in the stride. stride: 0 standing to 1 running. crouch: 0 to 1.
    function pose({ phase = 0, stride = 0, crouch = 0 } = {}) {
      legs.forEach((leg, i) => {
        const p = phase + i * Math.PI;
        leg.hip.rotation.x = -Math.sin(p) * 0.62 * stride - 1.02 * crouch;
        leg.knee.rotation.x = Math.max(0, Math.cos(p)) * 0.95 * stride + 0.06 + 1.78 * crouch;
      });
      hips.position.y = 0.93 - 0.31 * crouch + Math.abs(Math.cos(phase)) * 0.028 * stride;
      hips.position.z = -0.12 * crouch;
      spine.rotation.x = 0.12 * stride + 0.36 * crouch;
      spine.rotation.y = Math.sin(phase) * 0.09 * stride;
      head.rotation.x = -0.26 * crouch;
      if (options.rifle) {
        const bob = Math.sin(phase * 2) * 0.03 * stride;
        arms[0].shoulder.rotation.set(-0.62 + bob, 0, 0.12);
        arms[0].elbow.rotation.set(-1.25, 0, 0.55);
        arms[1].shoulder.rotation.set(-1.15 + bob, 0, -0.5);
        arms[1].elbow.rotation.set(-0.72, 0, -0.75);
      }
    }
    pose();
    return { root, hips, legs, spine, head, torso, arms, pose, materials: M };
  }

  return { make };
})();
