// Grenades that go off after you throw them, and a bomb you can carry off and plant. Loaded before decor.js.
(() => {
  const game = window.roomGame;
  if (!game || !game.addProp) return;
  const { scene, camera, player, props } = game;
  const calm = () => Boolean(window.access?.get("lessMotion"));

  // Both lights stay in the scene at zero, because adding a light later makes three.js rebuild its shaders
  const fireLight = new THREE.PointLight(0xff9a3c, 0, 10);
  const blinkLight = new THREE.PointLight(0xff2a1a, 0, 2.2);
  scene.add(fireLight, blinkLight);

  const ball = new THREE.IcosahedronGeometry(1, 1);
  const chip = new THREE.BoxGeometry(1, 1, 1);
  const bits = [];
  let shake = 0;

  function bit(geometry, color, at, o) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: o.opacity, depthWrite: false,
      blending: o.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    mesh.position.copy(at);
    mesh.scale.setScalar(o.size);
    mesh.raycast = () => {};
    scene.add(mesh);
    bits.push({ mesh, age: 0, v: new THREE.Vector3(), grow: 0, gravity: 0, drag: 0, ...o });
  }
  const spray = (speed) => new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.35 + Math.random() * 0.65));

  function sound(power) {
    window.access?.heard("boom");
    game.noise(0.22, 5200, 0.3 * power);
    game.noise(0.9 + power * 0.5, 430, 0.5 * power);
    const audio = game.audio();
    if (!audio || audio.state !== "running") return;
    const now = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.7);
    gain.gain.setValueAtTime(0.4 * Math.min(1.3, power), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    osc.connect(gain).connect(game.output());
    osc.start(now);
    osc.stop(now + 0.9);
  }
  function beep(pitch) {
    window.access?.heard("beep");
    const audio = game.audio();
    if (!audio || audio.state !== "running") return;
    const now = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain).connect(game.output());
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function explode(at, power) {
    const from = at.clone();
    if (!calm()) bit(ball, 0xfff3c4, from, { glow: true, opacity: 0.95, size: 0.12, grow: 7 * power, life: 0.28 });
    for (let i = 0; i < 16 * power; i++)
      bit(ball, [0xff5a12, 0xff9a22, 0xffd24d][i % 3], from, { glow: !calm(), opacity: 0.85, size: 0.07 * power, grow: 0.9 * power, life: 0.45 + Math.random() * 0.45, v: spray(2.6 * power), drag: 4 });
    for (let i = 0; i < 14 * power; i++)
      bit(ball, [0x3b3a36, 0x55534c, 0x23221f][i % 3], from, { opacity: 0.55, size: 0.09 * power, grow: 0.75 * power, life: 1.6 + Math.random() * 1.6, v: spray(1.7 * power), gravity: -0.7, drag: 2.2 });
    for (let i = 0; i < 34 * power; i++)
      bit(chip, 0xffc14a, from, { glow: true, opacity: 1, size: 0.018, life: 0.5 + Math.random() * 0.8, v: spray(7 * power), gravity: 11, drag: 0.8 });
    fireLight.position.copy(from);
    fireLight.position.y += 0.3;
    fireLight.intensity = calm() ? 0.8 : 3.2 * power;

    const reach = 2.6 * power, push = new THREE.Vector3();
    for (const prop of props) {
      if (prop.gone) continue;
      push.copy(prop.mesh.position).sub(from);
      const far = push.length();
      if (far > reach || far < 0.001) continue;
      push.normalize().multiplyScalar(9 * power * (1 - far / reach));
      push.y += 3 * (1 - far / reach);
      prop.v.add(push);
    }
    push.set(player.x - from.x, 0, player.z - from.z);
    const far = push.length();
    if (far < reach && far > 0.001) {
      push.multiplyScalar((5 * power * (1 - far / reach)) / far);
      player.vx += push.x;
      player.vz += push.z;
    }
    if (!calm()) shake = Math.max(shake, 0.07 * power * Math.max(0.25, 1 - far / 7));
    sound(power);
  }

  const nade = {
    bounce: 0.42, speed: 12, power: 1,
    onGrab: (prop) => (prop.fuse = null),
    onRelease(prop, thrown) {
      if (thrown) prop.fuse = 2.2;
    },
  };
  const bomb = {
    bomb: true, bounce: 0.05, speed: 4, size: 0.2, power: 2.2,
    onGrab(prop) {
      if (prop.fuse != null) beep(880); // picking it up defuses it
      prop.fuse = null;
    },
    onRelease(prop) {
      prop.fuse = 10;
      prop.beepIn = 0;
    },
  };

  game.beforeRender((delta) => {
    blinkLight.intensity = 0;
    for (const prop of props) {
      if (prop.gone) {
        prop.backIn -= delta;
        if (prop.backIn <= 0) {
          prop.gone = false;
          prop.mesh.position.set(...prop.home);
          prop.v.set(0, 0, 0);
          prop.mesh.visible = true;
        }
        continue;
      }
      if (prop.bomb) {
        if (!prop.led) {
          prop.led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
          prop.led.position.y = 0.075;
          prop.led.raycast = () => {};
          prop.model.add(prop.led);
        }
        let on = (performance.now() / 1000) % 1 < 0.18;
        if (prop.fuse != null) {
          prop.beepIn -= delta;
          if (prop.beepIn <= 0) {
            prop.beepIn = 0.12 + 0.088 * prop.fuse; // faster as it runs out
            beep(2100);
          }
          on = prop.beepIn > 0.06 + 0.06 * prop.fuse;
        }
        prop.led.visible = on;
        if (on && prop.mesh.visible) {
          blinkLight.position.copy(prop.mesh.position);
          blinkLight.position.y += 0.25;
          blinkLight.intensity = 1.3;
        }
      }
      if (prop.fuse == null) continue;
      prop.fuse -= delta;
      if (prop.fuse <= 0) {
        explode(prop.mesh.position, prop.power);
        prop.fuse = null;
        prop.gone = true;
        prop.backIn = prop.bomb ? 6 : 3.5;
        prop.mesh.visible = false;
      }
    }

    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += delta;
      if (b.age >= b.life) {
        scene.remove(b.mesh);
        b.mesh.material.dispose();
        bits.splice(i, 1);
        continue;
      }
      b.v.y -= b.gravity * delta;
      b.v.multiplyScalar(Math.exp(-b.drag * delta));
      b.mesh.position.addScaledVector(b.v, delta);
      b.mesh.scale.addScalar(b.grow * delta);
      b.mesh.material.opacity = b.opacity * (1 - b.age / b.life) ** 1.5;
    }
    fireLight.intensity *= Math.exp(-6 * delta);
    if (shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      camera.position.z += (Math.random() - 0.5) * shake;
      shake *= Math.exp(-7 * delta);
    }
  });

  window.boom = {
    nade, bomb, explode, count: () => bits.length,
    hint() {
      const armed = props.find((prop) => prop.bomb && prop.fuse != null);
      return armed ? `Bomb planted. ${Math.ceil(armed.fuse)}  Pick it up to defuse.` : "";
    },
  };
})();
