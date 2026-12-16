// The desktop you reach after sitting at the computer. Each icon opens one of
// the site's pages in a window you can drag. "Start here" lists the steps in order.

(() => {
  const APPS = [
    { id: "getting-started", title: "Getting Started", page: "getting-started.html", icon: "img/icon-start.svg", step: "Why you can surf, and the keys" },
    { id: "tutorial", title: "Tutorial", page: "tutorial.html", icon: "img/icon-tutorial.svg", step: "Surfing in five steps, with video" },
    { id: "play", title: "Aim Trainer", page: "play.html", icon: "img/icon-play.svg", step: "Thirty seconds of targets" },
    { id: "practice", title: "Practice", page: "practice.html", icon: "img/icon-practice.svg", step: "Take the quiz and tick the checklist" },
    { id: "workshop", title: "Workshop", page: "workshop.html", icon: "img/icon-workshop.svg", step: "Find your sensitivity" },
    { id: "tips", title: "Tips", page: "tips.html", icon: "img/icon-tips.svg", step: "Fix problems and find more help" },
  ];

  const desktop = document.getElementById("desktop");
  const icons = document.getElementById("desktop-icons");
  const area = document.getElementById("desktop-windows");
  const taskbar = document.getElementById("taskbar-apps");
  const opened = new Set(JSON.parse(localStorage.getItem("desktop-opened") || "[]"));
  const windows = new Map();
  let top = 10;

  function remember(id) {
    opened.add(id);
    localStorage.setItem("desktop-opened", JSON.stringify([...opened]));
    renderGuide();
  }

  function focus(entry) {
    entry.element.style.zIndex = ++top;
    windows.forEach((other) => {
      other.element.classList.toggle("active", other === entry);
      other.button.classList.toggle("active", other === entry);
    });
  }

  function close(id) {
    const entry = windows.get(id);
    if (!entry) return;
    entry.element.remove();
    entry.button.remove();
    windows.delete(id);
  }

  function open(app) {
    if (windows.has(app.id)) {
      const entry = windows.get(app.id);
      entry.element.classList.remove("minimized");
      focus(entry);
      return;
    }
    const element = document.createElement("section");
    element.className = "app-window";
    element.setAttribute("aria-label", app.title);
    const offset = (windows.size % 5) * 28;
    element.style.left = `${40 + offset}px`;
    element.style.top = `${24 + offset}px`;
    element.innerHTML = `
      <header class="app-bar"><img src="${app.icon}" alt=""><span>${app.title}</span>
        <button type="button" class="app-min" aria-label="Minimize ${app.title}">–</button>
        <button type="button" class="app-close" aria-label="Close ${app.title}">×</button></header>
      <iframe title="${app.title}" src="${app.page}?embed=1"></iframe>`;
    area.appendChild(element);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "task";
    button.innerHTML = `<img src="${app.icon}" alt="">${app.title}`;
    taskbar.appendChild(button);

    const entry = { element, button };
    windows.set(app.id, entry);
    button.addEventListener("click", () => {
      const hidden = element.classList.toggle("minimized");
      if (!hidden) focus(entry);
    });
    element.addEventListener("pointerdown", () => focus(entry));
    element.querySelector(".app-close").addEventListener("click", () => close(app.id));
    element.querySelector(".app-min").addEventListener("click", () => element.classList.add("minimized"));
    dragBy(element, element.querySelector(".app-bar"));
    focus(entry);
    remember(app.id);
  }

  // Drag a window by its title bar. The page inside is covered while dragging so it does not steal the pointer.
  function dragBy(element, handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button") || window.innerWidth < 768) return;
      const startX = event.clientX - element.offsetLeft;
      const startY = event.clientY - element.offsetTop;
      element.classList.add("dragging");
      handle.setPointerCapture(event.pointerId);
      const move = (e) => {
        element.style.left = `${Math.max(0, Math.min(area.clientWidth - 120, e.clientX - startX))}px`;
        element.style.top = `${Math.max(0, Math.min(area.clientHeight - 40, e.clientY - startY))}px`;
      };
      const stop = () => {
        element.classList.remove("dragging");
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", stop);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", stop);
    });
  }

  // The "Start here" window: a numbered list that checks itself off
  function renderGuide() {
    const list = document.getElementById("guide-list");
    if (!list) return;
    list.innerHTML = "";
    let next = APPS.findIndex((app) => !opened.has(app.id));
    APPS.forEach((app, index) => {
      const item = document.createElement("li");
      item.className = opened.has(app.id) ? "done" : index === next ? "next" : "";
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = `<span class="mark">${opened.has(app.id) ? "✓" : index + 1}</span><span><strong>${app.title}</strong><small>${app.step}</small></span>`;
      button.addEventListener("click", () => open(app));
      item.appendChild(button);
      list.appendChild(item);
    });
    document.getElementById("guide-done").hidden = next !== -1;
  }

  APPS.forEach((app) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "desk-icon";
    button.innerHTML = `<img src="${app.icon}" alt=""><span>${app.title}</span>`;
    button.addEventListener("dblclick", () => open(app));
    button.addEventListener("click", () => {
      if (window.matchMedia("(pointer: coarse)").matches || window.access?.get("singleClick")) open(app);
    });
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter") open(app);
    });
    icons.appendChild(button);
  });

  // Not lessons, so they are not numbered steps
  const howto = { id: "counter-strike", title: "History", page: "counter-strike.html", icon: "img/icon-play.svg" };
  // The pinned apps on the taskbar
  const pins = document.getElementById("pins");
  function closePins() {
    let was = false;
    pins.querySelectorAll(".dropdown-toggle.show").forEach((toggle) => {
      bootstrap.Dropdown.getOrCreateInstance(toggle).hide();
      was = true;
    });
    const menu = document.getElementById("pins-menu");
    if (menu.classList.contains("show")) {
      bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false }).hide();
      was = true;
    }
    return was;
  }
  pins.addEventListener("click", (event) => {
    const button = event.target.closest("[data-app], [data-play]");
    if (!button) return;
    closePins();
    if (button.dataset.app) open([...APPS, howto].find((app) => app.id === button.dataset.app));
  });
  window.addEventListener("blur", closePins); // a click inside a page's iframe never reaches this document
  window.addEventListener("keydown", (event) => {
    // Esc closes an open menu before it stands you up
    if (event.key === "Escape" && !desktop.hidden && closePins()) event.stopImmediatePropagation();
  }, true);

  const howtoIcon = document.createElement("button");
  howtoIcon.type = "button";
  howtoIcon.className = "desk-icon";
  howtoIcon.innerHTML = `<img src="${howto.icon}" alt=""><span>${howto.title}</span>`;
  howtoIcon.addEventListener("click", () => open(howto));
  icons.appendChild(howtoIcon);
  document.getElementById("guide-howto").addEventListener("click", () => open(howto));
  const note = { id: "readme", title: "readme.txt", page: "readme.html", icon: "img/icon-tutorial.svg" };
  const noteIcon = document.createElement("button");
  noteIcon.type = "button";
  noteIcon.className = "desk-icon";
  noteIcon.innerHTML = `<img src="${note.icon}" alt=""><span>${note.title}</span>`;
  noteIcon.addEventListener("click", () => open(note));
  icons.appendChild(noteIcon);

  function tick() {
    document.getElementById("clock").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  setInterval(tick, 10000);
  tick();

  window.desktopTools = { dragBy, raise: (element) => (element.style.zIndex = ++top) };

  window.openDesktop = () => {
    desktop.hidden = false;
    document.getElementById("game").classList.add("away");
    renderGuide();
    desktop.querySelector("#guide").classList.remove("minimized");
    document.getElementById("guide").style.zIndex = ++top;
  };

  function standUp() {
    desktop.hidden = true;
    document.getElementById("game").classList.remove("away");
    window.roomScene?.standUp();
  }
  document.getElementById("stand-up").addEventListener("click", standUp);
  desktop.querySelectorAll("[data-play]").forEach((button) =>
    button.addEventListener("click", () => {
      button.blur();
      desktop.hidden = true;
      document.getElementById("game").classList.remove("away");
      if (button.dataset.level) window.roomGame?.maps().surf?.choose(button.dataset.level);
      window.roomScene?.play(button.dataset.play);
    }),
  );
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || desktop.hidden) return;
    if (window.access?.close()) return; // Esc closes the Properties window first
    standUp();
  });
  document.getElementById("guide-min").addEventListener("click", () => document.getElementById("guide").classList.add("minimized"));
  document.getElementById("guide-button").addEventListener("click", () => {
    const guide = document.getElementById("guide");
    guide.classList.toggle("minimized");
    guide.style.zIndex = ++top;
  });
  dragBy(document.getElementById("guide"), document.getElementById("guide-bar"));

  // A link such as index.html#desktop skips the walk
  if (location.hash === "#desktop") setTimeout(() => window.openDesktop(), 300);
})();
