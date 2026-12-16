// A mirror in the room, and the player model you see in it. Click the mirror to change jersey.
(() => {
  const game = window.roomGame;
  if (!game || !game.renderer) return;
  const { scene, camera, player, renderer } = game;
  const PI = Math.PI;

  const AT = new THREE.Vector3(3.955, 1.12, -0.25), WIDE = 1, TALL = 2;

  // ----- jerseys -----
  // To add one: a name, its colors, and what is printed on the chest. Everything else follows.

  // A jersey with the team's name on it, big and then small
  const plain = (big, small) => function (g) {
    g.fillStyle = this.ink;
    g.font = "bold 104px Verdana, sans-serif";
    g.fillText(big, 128, 130, 210);
    g.fillStyle = this.trim;
    g.fillRect(34, 190, 188, 9);
    g.fillStyle = this.ink;
    g.font = "bold 30px Verdana, sans-serif";
    g.fillText(small, 128, 232, 215);
  };

  // Accomplishments are from liquipedia.net/counterstrike
  const JERSEYS = [
    {
      name: "Cloud9",
      won: ["ELEAGUE Major Boston 2018 champions", "Beat FaZe Clan 2-1 in the grand final"], body: "#f4f7fa", trim: "#16a3e0", ink: "#16a3e0", sleeve: 0x16a3e0,
      chest(g) {
        g.lineWidth = 10;
        g.strokeStyle = g.fillStyle = this.ink;
        g.lineJoin = "round";
        g.beginPath();
        g.moveTo(66, 172);
        g.bezierCurveTo(22, 172, 22, 112, 74, 112);
        g.bezierCurveTo(78, 54, 172, 48, 186, 106);
        g.bezierCurveTo(240, 98, 240, 172, 190, 172);
        g.closePath();
        g.stroke();
        g.font = "bold 64px Verdana, sans-serif";
        g.fillText("9", 130, 137);
        g.font = "bold 40px Verdana, sans-serif";
        g.fillText("CLOUD9", 128, 225, 220);
      },
    },
    {
      name: "iBUYPOWER",
      won: ["CS:GO team from 2013 to early 2015", "Widely regarded as North America's best roster", "Remembered for the match-fixing scandal that got four players banned from Majors"],
      body: "#141519", trim: "#d7262b", ink: "#ffffff", sleeve: 0x141519,
      chest(g) {
        g.fillStyle = this.ink;
        g.font = "bold 104px Verdana, sans-serif";
        g.fillText("iBP", 128, 130, 210);
        g.fillStyle = this.trim;
        g.fillRect(34, 190, 188, 9);
        g.fillStyle = this.ink;
        g.font = "bold 30px Verdana, sans-serif";
        g.fillText("iBUYPOWER", 128, 232, 215);
      },
    },
    {
      name: "SK Gaming", body: "#101114", trim: "#e8e8e8", ink: "#ffffff", sleeve: 0x101114, chest: plain("SK", "SK GAMING"),
      won: ["CPL Summer 2002 and 2003", "WCG 2003", "CPL Winter 2003 and 2005", "ESWC 2011"],
    },
    {
      name: "Team 3D", body: "#1c3f94", trim: "#e03a2f", ink: "#ffffff", sleeve: 0x1c3f94, chest: plain("3D", "TEAM 3D"),
      won: ["CPL Winter 2002", "World Cyber Games 2004"],
    },
    {
      name: "Ninjas in Pyjamas", body: "#17181b", trim: "#e9e43a", ink: "#e9e43a", sleeve: 0x17181b, chest: plain("NiP", "NINJAS IN PYJAMAS"),
      won: ["CPL Winter 2001", "87 map win streak on LAN, 2012 to 2013", "ESL One Cologne 2014"],
    },
    {
      name: "compLexity", body: "#0f2a5c", trim: "#c8102e", ink: "#ffffff", sleeve: 0x0f2a5c, chest: plain("coL", "COMPLEXITY"),
      won: ["ESWC 2005, beating SK Gaming 16-6", "Intel Summer Championship 2006"],
    },
    {
      name: "fnatic", body: "#141414", trim: "#ff5900", ink: "#ff5900", sleeve: 0x141414, chest: plain("FNC", "FNATIC"),
      won: ["CPL Winter 2006", "Intel Extreme Masters III", "DreamHack Winter 2013", "ESL One Katowice 2015", "ESL One Cologne 2015"],
    },
    {
      name: "Natus Vincere", body: "#f2d21b", trim: "#111111", ink: "#111111", sleeve: 0xf2d21b, chest: plain("NAVI", "NATUS VINCERE"),
      won: ["Intel Extreme Masters IV and V", "ESWC 2010", "WCG 2010", "PGL Major Stockholm 2021", "PGL Major Copenhagen 2024"],
    },
    {
      name: "mTw", body: "#a51218", trim: "#111111", ink: "#ffffff", sleeve: 0xa51218, chest: plain("mTw", "MORTAL TEAMWORK"),
      won: ["World Cyber Games 2008, beating SK Gaming 2-1"],
    },
  ];

  function print(jersey, back) {
    const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 352 });
    const g = canvas.getContext("2d");
    g.translate(256, 0);
    g.scale(-1, 1); // drawn backwards, so it reads the right way round in the mirror
    g.fillStyle = jersey.body;
    g.fillRect(0, 0, 256, 352);
    g.fillStyle = jersey.trim;
    g.fillRect(0, 0, 256, 24);
    g.fillRect(0, 0, 20, 352);
    g.fillRect(236, 0, 20, 352);
    g.fillRect(0, 334, 256, 18);
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (back) {
      g.fillStyle = jersey.ink;
      g.font = "bold 40px Verdana, sans-serif";
      g.fillText("LAB", 128, 92);
      g.font = "bold 138px Verdana, sans-serif";
      g.font = "bold 84px Verdana, sans-serif";
      g.fillText("SURF", 128, 205, 210);
    } else {
      jersey.chest(g);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    return new THREE.MeshLambertMaterial({ map: texture, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.35 });
  }

  // ----- the player model, facing -z -----

  const flat = (color) => new THREE.MeshLambertMaterial({ color });
  function part(parent, w, h, d, x, y, z, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const sleeve = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const body = window.CHARS.make({ sleeve, jersey: [sleeve, sleeve, sleeve, sleeve, sleeve, sleeve] });
  const you = new THREE.Group();
  body.root.rotation.y = PI; // soldiers face +z, the player faces -z
  you.add(body.root);
  you.visible = false; // only switched on while the reflection is drawn
  scene.add(you);
  const torso = body.torso;
  const rightArm = body.arms[0], leftArm = body.arms[1];
  you.traverse((o) => (o.castShadow = false));

  const prints = JERSEYS.map((j) => ({ front: print(j, false), back: print(j, true) }));
  let wearing = 0;
  function wear(index) {
    wearing = (index + JERSEYS.length) % JERSEYS.length;
    const jersey = JERSEYS[wearing];
    sleeve.color.set(jersey.sleeve);
    torso.material = [sleeve, sleeve, sleeve, sleeve, prints[wearing].front, prints[wearing].back];
    localStorage.setItem("jersey", jersey.name);
  }
  wear(Math.max(0, JERSEYS.findIndex((j) => j.name === localStorage.getItem("jersey"))));

  // ----- the glass -----

  const picture = new THREE.WebGLRenderTarget(2, 2);
  const textureMatrix = new THREE.Matrix4();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL), new THREE.ShaderMaterial({
    uniforms: { picture: { value: picture.texture }, textureMatrix: { value: textureMatrix } },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D picture;
      varying vec4 vUv;
      void main() {
        gl_FragColor = vec4(texture2DProj(picture, vUv).rgb * 0.93 + vec3(0.025, 0.032, 0.04), 1.0);
      }`,
  }));
  glass.position.copy(AT);
  glass.rotation.y = -PI / 2; // facing into the room
  scene.add(glass);
  const frame = new THREE.Group(), wood = flat(0x3d2b1f);
  part(frame, WIDE + 0.14, 0.07, 0.05, 0, TALL / 2 + 0.035, 0, wood);
  part(frame, WIDE + 0.14, 0.07, 0.05, 0, -TALL / 2 - 0.035, 0, wood);
  for (const side of [-1, 1]) part(frame, 0.07, TALL, 0.05, side * (WIDE / 2 + 0.035), 0, 0, wood);
  frame.position.copy(AT);
  frame.rotation.y = -PI / 2;
  scene.add(frame);
  game.outline(frame);

  game.addUsable(glass, () => `Click or ${window.keys.label("KeyE")} to change jersey (${JERSEYS[wearing].name})`, () => {
    wear(wearing + 1);
    game.sample("magin", 0.3);
  });

  // ----- what the team won, written up while you stand in front of the mirror -----

  const board = document.createElement("aside");
  board.id = "hud-trophies";
  board.hidden = true;
  board.setAttribute("aria-live", "polite");
  document.getElementById("game").appendChild(board);
  let written = -1;
  (function watch() {
    requestAnimationFrame(watch);
    const near = game.inRoom() && document.getElementById("hud-menu").hidden
      && player.x > 1.3 && Math.abs(player.z - AT.z) < 1.15 && -Math.sin(player.yaw) > 0.55;
    board.hidden = !near;
    if (!near || written === wearing) return;
    written = wearing;
    const list = document.createElement("ul");
    for (const line of JERSEYS[wearing].won) list.appendChild(document.createElement("li")).textContent = line;
    const title = document.createElement("h2"), source = document.createElement("small");
    title.textContent = JERSEYS[wearing].name;
    source.textContent = "Source: Liquipedia";
    board.replaceChildren(title, list, source);
  })();

  // ----- the reflection -----

  const eye = new THREE.PerspectiveCamera();
  const clip = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), AT.x - 0.005)], none = [];
  const from = new THREE.Vector3(), way = new THREE.Vector3(), size = new THREE.Vector2();
  const frustum = new THREE.Frustum(), viewProjection = new THREE.Matrix4();
  let stride = 0, swing = 0, copyOf = null, copy = null;
  // Whatever model you are carrying, in the reflection's right hand
  function holdInGlove(prop) {
    if (prop === copyOf) return;
    if (copy) rightArm.hand.remove(copy);
    copyOf = prop;
    copy = null;
    if (!prop) return;
    copy = prop.model.clone();
    copy.rotation.set(PI / 2, 0, 0);
    copy.position.set(0, -0.05, 0.075);
    rightArm.hand.add(copy);
  }

  game.beforeRender((delta) => {
    camera.updateMatrixWorld();
    camera.getWorldPosition(from);
    if (from.x >= AT.x) return;
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!frustum.intersectsObject(glass)) return;

    const speed = Math.hypot(player.vx, player.vz);
    swing += ((player.ground ? Math.min(1, speed / 6) : 0) - swing) * Math.min(1, delta * 10);
    stride += delta * speed * 2.6;
    const crouch = Math.min(1, Math.max(0, (1.6 - player.eye) / 0.55));
    body.pose({ phase: stride, stride: swing, crouch });
    const step = Math.sin(stride) * 0.6 * swing;
    const holding = window.roomScene?.carrying();
    leftArm.shoulder.rotation.set(-step, 0, 0.09);
    leftArm.elbow.rotation.x = -0.25 - 0.3 * swing;
    rightArm.shoulder.rotation.set(holding ? -1.3 - player.pitch : step, 0, -0.09);
    rightArm.elbow.rotation.x = holding ? -0.35 : -0.25 - 0.3 * swing;
    body.head.rotation.x = -player.pitch;
    you.position.set(player.x, player.y, player.z);
    you.rotation.y = player.yaw;

    renderer.getDrawingBufferSize(size);
    if (picture.width !== size.x || picture.height !== size.y) picture.setSize(size.x, size.y);
    // The same camera, on the other side of the glass
    eye.position.set(2 * AT.x - from.x, from.y, from.z);
    camera.getWorldDirection(way);
    way.x *= -1;
    eye.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    eye.up.x *= -1;
    eye.lookAt(way.add(eye.position));
    eye.near = camera.near;
    eye.far = camera.far;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.updateMatrixWorld();
    glass.updateMatrixWorld();
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse).multiply(glass.matrixWorld);

    const { prop, rig } = game.inHand();
    holdInGlove(prop);
    if (rig) rig.visible = false; // the first-person hand is not part of the room
    you.visible = true;
    glass.visible = false;
    renderer.clippingPlanes = clip;
    renderer.setRenderTarget(picture);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    renderer.clippingPlanes = none;
    glass.visible = true;
    you.visible = false;
    if (rig) rig.visible = true;
  });
})();
