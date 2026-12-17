// Textures in the style of de_dust, painted in code: sandstone, sand, crates and roof beams.
// Nothing to download, and nothing of Valve's. Loaded before game.js.
window.csTex = (() => {
  let seed = 16;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(random() * list.length)];
  function paint(size, draw) {
    const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
    draw(canvas.getContext("2d"), size);
    return canvas;
  }
  function grit(g, size, colors, count, dot = 2) {
    for (let i = 0; i < count; i++) {
      g.fillStyle = pick(colors);
      g.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1 + Math.floor(random() * dot), 1 + Math.floor(random() * dot));
    }
  }
  const canvases = {
    sandstone: paint(128, (g, size) => {
      g.fillStyle = "#8d7448";
      g.fillRect(0, 0, size, size);
      for (let row = 0; row < 4; row++) {
        for (let x = row % 2 ? -32 : 0; x < size; x += 64) {
          g.fillStyle = pick(["#c9ab72", "#bfa06a", "#d1b47c", "#b89862"]);
          g.fillRect(x + 1, row * 32 + 1, 62, 30);
          g.fillStyle = "#ffffff18";
          g.fillRect(x + 1, row * 32 + 1, 62, 2);
          g.fillStyle = "#00000022";
          g.fillRect(x + 1, row * 32 + 28, 62, 3);
        }
      }
      grit(g, size, ["#9c7f4e", "#e0c793", "#a98b57", "#7f6639"], 900);
      g.strokeStyle = "#6d572f";
      for (let i = 0; i < 5; i++) {
        let x = random() * size, y = random() * size;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) g.lineTo((x += random() * 26 - 10), (y += random() * 22 - 6));
        g.stroke();
      }
    }),
    sand: paint(128, (g, size) => {
      g.fillStyle = "#b89b68";
      g.fillRect(0, 0, size, size);
      grit(g, size, ["#a68a58", "#c8ad78", "#978050", "#cfb885"], 2600, 3);
      grit(g, size, ["#6f6247", "#857658", "#ddd0a8"], 70, 4);
    }),
    crate: paint(64, (g, size) => {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = pick(["#9a7436", "#8b672e", "#a57e3e", "#7f5d28"]);
        g.fillRect(0, (i * size) / 6, size, size / 6 + 1);
        g.fillStyle = "#4e381455";
        g.fillRect(0, (i * size) / 6, size, 1);
      }
      grit(g, size, ["#6b4e1f", "#b8904c"], 260);
      g.strokeStyle = "#5e441a";
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(4, 4);
      g.lineTo(60, 60);
      g.stroke();
      g.strokeStyle = "#8e6a30";
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = "#5e441a";
      g.lineWidth = 9;
      g.strokeRect(3.5, 3.5, 57, 57);
      g.strokeStyle = "#946f33";
      g.lineWidth = 6;
      g.strokeRect(3.5, 3.5, 57, 57);
      g.fillStyle = "#2c2416";
      for (const x of [4, 58]) for (const y of [4, 58]) g.fillRect(x, y, 2, 2);
    }),
    beams: paint(128, (g, size) => {
      g.fillStyle = "#6f5833";
      g.fillRect(0, 0, size, size);
      grit(g, size, ["#5b4626", "#846a3e"], 800);
      for (let y = 0; y < size; y += 64) {
        g.fillStyle = "#3f2f17";
        g.fillRect(0, y, size, 16);
        g.fillStyle = "#59431f";
        g.fillRect(0, y + 2, size, 9);
      }
    }),
  };
  return {
    // A three.js texture of one of them, repeated x by y times
    get(name, x = 1, y = 1) {
      const map = new THREE.CanvasTexture(canvases[name]);
      map.magFilter = THREE.NearestFilter;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(x, y);
      map.anisotropy = 4;
      return map;
    },
  };
})();
