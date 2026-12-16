// Accessibility options, modeled on the ones a PC had in 2003. Saved in this browser, shared by every page.
(() => {
  const DEFAULTS = { scheme: "cs", v: 2, text: "normal", bigIcons: false, singleClick: false, bigPointer: false, trails: false,
    stickyKeys: false, lessMotion: false, showSounds: false, mute: false, volume: 100, crossColor: "#c4b550", crossSize: 20 };
  const root = document.documentElement;
  const embedded = window !== window.top;
  let settings = load();
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem("access") || "{}");
      if (!saved.v && saved.scheme === "blue") delete saved.scheme; // blue used to be the default
      return { ...DEFAULTS, ...saved };
    } catch {
      return { ...DEFAULTS };
    }
  }
  function apply() {
    root.dataset.scheme = settings.scheme;
    root.dataset.text = settings.text;
    for (const key of ["bigIcons", "bigPointer", "lessMotion"]) root.classList.toggle(key, Boolean(settings[key]));
    root.style.setProperty("--cross-color", settings.crossColor);
    root.style.setProperty("--cross-size", `${settings.crossSize}px`);
    document.querySelectorAll("iframe").forEach((frame) => frame.contentWindow?.postMessage({ access: settings }, "*"));
    window.dispatchEvent(new Event("access"));
  }
  function set(key, value) {
    settings[key] = value;
    localStorage.setItem("access", JSON.stringify(settings));
    apply();
  }
  window.addEventListener("storage", (event) => {
    if (event.key !== "access") return;
    settings = load();
    apply();
  });
  window.addEventListener("message", (event) => {
    if (!embedded || event.source !== window.parent || !event.data?.access) return;
    settings = { ...DEFAULTS, ...event.data.access };
    apply();
  });
  apply();

  const CAPTIONS = { ak: "[ AK fire ]", m4a4: "[ M4A4 fire ]", m4: "[ suppressed fire ]", deagle: "[ Deagle fire ]", magout: "[ reloading ]", magin: "[ magazine clicks ]",
    knife: "[ whoosh ]", wood1: "[ footsteps ]", wood2: "[ footsteps ]", wood3: "[ footsteps ]", stone: "[ footsteps ]", chair: "[ chair creaks ]", bell: "[ bell ]", use: "[ click ]", deny: "[ buzz ]", boom: "[ explosion ]", beep: "[ bomb beeps ]" };
  let caption = null, timer = 0, win = null;
  function heard(name) {
    if (!settings.showSounds || !caption) return;
    caption.textContent = CAPTIONS[name] || "[ sound ]";
    caption.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (caption.hidden = true), 900);
  }
  function close() {
    if (!win || win.classList.contains("minimized")) return false;
    win.classList.add("minimized");
    return true;
  }
  window.access = { get: (key) => settings[key], set, heard, close, volume: () => (settings.mute ? 0 : settings.volume / 100) };

  const desktop = document.getElementById("desktop");
  if (!desktop) return;

  const check = (key, label, note) => `<label class="opt"><input type="checkbox" data-key="${key}"><span>${label}<small>${note}</small></span></label>`;
  const pick = (key, label, options) => `<label class="field"><span>${label}</span><select data-key="${key}">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>`;
  const slide = (key, label, min, max) => `<label class="field"><span>${label}: <output data-for="${key}"></output></span><input type="range" data-key="${key}" min="${min}" max="${max}"></label>`;
  const TABS = {
    Display: pick("scheme", "Color scheme", [["cs", "Counter-Strike (default)"], ["blue", "Windows XP Blue"], ["olive", "Olive Green"], ["silver", "Silver"], ["classic", "Windows Classic"], ["contrast", "High Contrast Black"]])
      + pick("text", "Font size", [["normal", "Normal"], ["large", "Large Fonts"], ["xlarge", "Extra Large Fonts"]])
      + check("bigIcons", "Use large icons", "Bigger desktop icons and labels."),
    Mouse: check("singleClick", "Single-click to open an item", "Desktop icons open with one click.")
      + check("bigPointer", "Extra large pointer", "A bigger arrow on the desktop.")
      + check("trails", "Display pointer trails", "The classic."),
    Keyboard: check("stickyKeys", "Use StickyKeys for crouch", "Press C once to crouch and again to stand, so you never hold it.")
      + check("lessMotion", "Reduce motion", "Turns off head bob, camera tilt and page animations."),
    Sounds: slide("volume", "Game volume", 0, 100)
      + check("mute", "Mute", "Silences the game.")
      + check("showSounds", "Use ShowSounds", "Shows a caption when the game plays a sound."),
    Crosshair: pick("crossColor", "Color", [["#c4b550", "Gold"], ["#50ff50", "1.6 green"], ["#00e5ff", "Cyan"], ["#ff40ff", "Magenta"], ["#ffffff", "White"]])
      + slide("crossSize", "Size", 14, 56)
      + `<div class="cross-preview" aria-hidden="true">+</div>`,
  };

  win = document.createElement("section");
  win.id = "access-window";
  win.className = "app-window minimized";
  win.setAttribute("role", "dialog");
  win.setAttribute("aria-label", "Accessibility Options");
  const names = Object.keys(TABS);
  win.innerHTML = `<header class="app-bar"><span>Accessibility Options</span><button type="button" class="app-close" aria-label="Close Accessibility Options">×</button></header>
    <div class="access-body">
      <div class="tabs" role="tablist">${names.map((n, i) => `<button type="button" role="tab" data-tab="${n}" aria-selected="${!i}">${n}</button>`).join("")}</div>
      ${names.map((n, i) => `<div class="pane" role="tabpanel" data-pane="${n}"${i ? " hidden" : ""}>${TABS[n]}</div>`).join("")}
      <div class="access-actions"><button type="button" data-act="reset">Restore Defaults</button><button type="button" data-act="ok">OK</button></div>
    </div>`;

  function fill() {
    win.querySelectorAll("[data-key]").forEach((input) => {
      if (input.type === "checkbox") input.checked = settings[input.dataset.key];
      else input.value = settings[input.dataset.key];
    });
    win.querySelectorAll("output[data-for]").forEach((out) => (out.textContent = settings[out.dataset.for] + (out.dataset.for === "volume" ? "%" : " px")));
  }
  win.addEventListener("input", (event) => {
    const input = event.target.closest("[data-key]");
    if (!input) return;
    set(input.dataset.key, input.type === "checkbox" ? input.checked : input.type === "range" ? Number(input.value) : input.value);
    fill();
  });
  win.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]");
    if (tab) {
      win.querySelectorAll("[data-tab]").forEach((t) => t.setAttribute("aria-selected", t === tab));
      win.querySelectorAll("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== tab.dataset.tab));
    }
    if (event.target.closest(".app-close, [data-act=ok]")) close();
    if (event.target.closest("[data-act=reset]")) {
      settings = { ...DEFAULTS };
      localStorage.removeItem("access");
      apply();
      fill();
    }
  });

  function show() {
    fill();
    win.classList.remove("minimized");
    window.desktopTools?.raise(win);
    win.querySelector("[aria-selected=true]").focus();
  }
  function launcher(className, html) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.innerHTML = html;
    button.addEventListener("click", show);
    return button;
  }

  window.addEventListener("load", () => {
    document.getElementById("desktop-windows").appendChild(win);
    window.desktopTools?.dragBy(win, win.querySelector(".app-bar"));
    win.addEventListener("pointerdown", () => window.desktopTools?.raise(win));
    document.getElementById("desktop-icons").appendChild(launcher("desk-icon", '<img src="img/icon-access.svg" alt=""><span>Accessibility</span>'));
    document.getElementById("taskbar").insertBefore(launcher("task", "Accessibility"), document.getElementById("stand-up"));
    caption = document.createElement("p");
    caption.id = "hud-caption";
    caption.hidden = true;
    caption.setAttribute("aria-live", "polite");
    document.getElementById("game").parentElement.appendChild(caption);
    fill();
  });

  // Pointer trails
  let last = 0;
  desktop.addEventListener("pointermove", (event) => {
    if (!settings.trails || settings.lessMotion || event.timeStamp - last < 30) return;
    last = event.timeStamp;
    const ghost = document.createElement("i");
    ghost.className = "pointer-trail";
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    document.body.appendChild(ghost);
    setTimeout(() => ghost.remove(), 280);
  });
})();
