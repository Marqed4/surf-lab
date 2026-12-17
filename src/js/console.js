// Two ways to change map while playing: the picker shown at the start of a map,
// and a developer console like the one in 1.6 (the ` key). Loaded after maps.js.
(() => {
  const game = window.roomGame;
  const stage = document.getElementById("game");
  if (!game || !game.setMap || !stage) return;

  const MAPS = [
    { name: "lab", label: "The room", about: "walk around", also: ["room", "walk"] },
    { name: "spray", label: "Spray range", about: "recoil practice", also: ["range", "aim"] },
    { name: "aim_bots", label: "Aim bots", about: "360, moving targets", also: ["bots", "botz", "aim_botz"] },
    { name: "surf_basics", label: "Basics", about: "surf, beginner", surf: "basics", also: ["basics", "surf"] },
    { name: "surf_sakura", label: "Sakura", about: "surf, easy", surf: "sakura", also: ["sakura"] },
    { name: "surf_torii", label: "Torii", about: "surf, medium", surf: "torii", also: ["torii"] },
    { name: "surf_yozakura", label: "Yozakura", about: "surf, hard", surf: "yozakura", also: ["yozakura"] },
    { name: "surf_fuji", label: "Fuji", about: "surf, expert", surf: "fuji", also: ["fuji"] },
  ];
  const find = (text) => MAPS.find((m) => m.name === text || m.also.includes(text));
  function go(map, stage = 1) {
    if (map.surf) game.maps().surf.choose(map.surf);
    game.setMap(map.surf ? "surf" : map.name === "aim_bots" ? "botz" : map.name);
    if (map.surf && stage > 1) game.maps().surf.goto(stage);
    document.getElementById("hud-menu").hidden = true;
  }

  // ----- the console -----

  const panel = document.createElement("section");
  panel.id = "hud-console";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Console");
  panel.innerHTML = `
    <header><span>Console</span><button type="button" aria-label="Close console">&times;</button></header>
    <pre role="log" aria-live="polite"></pre>
    <form><label for="hud-console-line" aria-hidden="true">$</label>
      <input id="hud-console-line" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Console command" placeholder="map --help"></form>`;
  stage.appendChild(panel);
  const log = panel.querySelector("pre"), line = panel.querySelector("input");
  const history = [];
  let back = 0;

  function say(text) {
    log.textContent += text + "\n";
    log.scrollTop = log.scrollHeight;
  }
  const list = () => MAPS.map((m) => `  ${m.name.padEnd(15)}${m.about}`).join("\n");
  const help = () => `usage:
  map --help          show this
  map -l, --list      list the maps
  map -s <map name>   switch to a map   (map -s torii)
  map -s <name> <1-4> start at a level of a surf map   (map -s fuji 3)
  clear               empty the console
  exit                close it   (or press \` again)

maps:
${list()}`;

  function run(raw) {
    const words = raw.trim().replace(/^\$\s*/, "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    say(`$ ${words.join(" ")}`);
    const [command, flag, name, number] = words;
    if (command === "clear") return void (log.textContent = "");
    if (command === "exit") return close();
    if (command === "help") return say(help());
    if (command !== "map") return say(`${command}: command not found. Try: map --help`);
    if (!flag || flag === "--help" || flag === "-h") return say(help());
    if (flag === "-l" || flag === "--list") return say(list());
    if (flag !== "-s" && flag !== "--switch") return say(`map: unknown option ${flag}. Try: map --help`);
    if (!name) return say("map -s needs a map name. Try: map -l");
    const map = find(name);
    if (!map) return say(`map: no map called ${name}. Try: map -l`);
    const stage = number === undefined ? 1 : Number(number);
    if (map.surf && !(Number.isInteger(stage) && stage >= 1 && stage <= 4)) return say(`map: ${map.name} has levels 1 to 4`);
    say(`loading ${map.name}`);
    close();
    go(map, stage);
  }

  function open() {
    if (window.roomScene?.state() !== "walking") return;
    game.held.clear();
    document.getElementById("hud-menu").hidden = true;
    panel.hidden = false;
    if (!log.textContent) say("Type map --help");
    line.value = "";
    line.focus();
  }
  function close() {
    panel.hidden = true;
    line.blur();
  }

  panel.querySelector("header button").addEventListener("click", close);
  panel.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = line.value;
    line.value = "";
    if (text.trim()) history.push(text);
    back = history.length;
    run(text);
  });
  line.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    back = Math.max(0, Math.min(history.length, back + (event.key === "ArrowUp" ? -1 : 1)));
    line.value = history[back] ?? "";
  });
  window.addEventListener("keydown", (event) => {
    const toggle = event.code === "Backquote" && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!panel.hidden && (toggle || event.key === "Escape")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return close();
    }
    if (toggle && window.roomScene?.state() === "walking" && !event.target.closest?.("input, textarea")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      open();
    }
  }, true);
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) close(); // Esc gave the mouse back, and the menu is coming up
  });

  // ----- the picker at the start of a map -----

  const picker = document.createElement("aside");
  picker.id = "hud-maps";
  picker.hidden = true;
  picker.setAttribute("aria-label", "Change map");
  stage.appendChild(picker);
  let drawn = "";
  function draw(here) {
    drawn = here;
    const surf = here.startsWith("surf");
    picker.innerHTML = `<h2>Maps</h2><div></div><p>${surf ? "5-7 knives &middot; R restart &middot; T retry stage<br>" : ""}<kbd>\`</kbd> console &middot; <code>map --help</code></p>`;
    MAPS.forEach((map) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = map.name === here ? "here" : "";
      const key = surf && map.surf ? `<kbd>${{ basics: 1, sakura: 2, torii: 3, yozakura: 4, fuji: 8 }[map.surf]}</kbd>` : "<kbd></kbd>";
      button.innerHTML = `${key}<span>${map.label}</span><small>${map.about}</small>`;
      button.addEventListener("click", () => {
        button.blur();
        go(map);
      });
      picker.querySelector("div").appendChild(button);
    });
  }

  let rangeSince = 0, wasMap = null;
  (function watch(now) {
    requestAnimationFrame(watch);
    const map = game.current(), maps = game.maps();
    if (map !== wasMap) {
      wasMap = map;
      rangeSince = now;
    }
    let here = "";
    if (map && map === maps.surf) {
      const s = map.status();
      if (s.stage === 0 && !s.running && !s.finished && !s.landed) here = s.name;
    } else if (map && (map === maps.spray || map === maps.botz) && now - rangeSince < 6000) here = map === maps.spray ? "spray" : "aim_bots";
    const show = Boolean(here) && panel.hidden && window.roomScene?.state() === "walking" && document.getElementById("hud-menu").hidden;
    if (show && here !== drawn) draw(here);
    picker.hidden = !show;
  })(0);

  window.gameConsole = { open, close, run, isOpen: () => !panel.hidden };
})();
