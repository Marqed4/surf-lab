// Key bindings for the game, changed from the menu and kept in localStorage.
// The rest of the code only ever sees the default key codes: resolve() turns the key that was
// pressed into the default code of whatever it is bound to.
window.keys = (() => {
  const ACTIONS = [
    ["KeyW", "Move forward"], ["KeyS", "Move back"], ["KeyA", "Move left"], ["KeyD", "Move right"],
    ["Space", "Jump"], ["KeyC", "Crouch"], ["ShiftLeft", "Walk slowly"], ["KeyE", "Use / pick up"],
    ["KeyF", "Throw / inspect"], ["KeyR", "Reload / restart"], ["KeyT", "Retry surf stage"], ["KeyG", "Drop / spray guide"], ["KeyM", "Menu"],
  ];
  const defaults = Object.fromEntries(ACTIONS.map(([action]) => [action, action]));
  const taken = (code) => /^(Escape|Tab|Enter|Digit[1-7]|Arrow|Control|Alt|Meta|OS)/.test(code) || !code;
  const same = (code) => (code === "ShiftRight" ? "ShiftLeft" : code);

  let bound = { ...defaults };
  try {
    const saved = { ...defaults, ...JSON.parse(localStorage.getItem("keybinds") || "{}") };
    const codes = ACTIONS.map(([action]) => saved[action]);
    if (codes.every((code) => typeof code === "string" && !taken(code)) && new Set(codes).size === codes.length)
      bound = Object.fromEntries(ACTIONS.map(([action], i) => [action, codes[i]]));
  } catch {}

  function resolve(pressed) {
    const code = same(pressed);
    const found = ACTIONS.find(([action]) => bound[action] === code);
    if (found) return found[0];
    return code in defaults ? null : code; // a default key that was moved away does nothing
  }
  const NAMES = { ShiftLeft: "Shift", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", CapsLock: "Caps" };
  const label = (action) => {
    const code = bound[action] ?? action;
    return NAMES[code] ?? code.replace(/^(Key|Digit)/, "");
  };

  const list = document.querySelector("#hud-keys div"), summary = document.getElementById("hud-keys-summary");
  let waiting = null, problem = "";
  function render() {
    if (!list) return;
    list.replaceChildren();
    for (const [action, name] of ACTIONS) {
      const row = document.createElement("label"), button = document.createElement("button");
      button.type = "button";
      button.className = "bind";
      button.dataset.action = action;
      button.textContent = waiting === action ? "Press a key" : label(action);
      button.setAttribute("aria-label", `${name}: ${label(action)}. Change key`);
      button.addEventListener("click", () => {
        waiting = waiting === action ? null : action;
        problem = "";
        render();
      });
      row.append(name, button);
      list.append(row);
    }
    if (problem) {
      const note = document.createElement("p");
      note.setAttribute("role", "status");
      note.textContent = problem;
      list.append(note);
    }
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "bind";
    reset.dataset.reset = "";
    reset.textContent = "Reset to defaults";
    reset.addEventListener("click", () => {
      bound = { ...defaults };
      waiting = null;
      problem = "";
      localStorage.removeItem("keybinds");
      render();
    });
    list.append(reset);
    if (summary) summary.textContent = `${["KeyW", "KeyA", "KeyS", "KeyD"].map(label).join("")} move · ${label("Space")} jump · ${label("KeyC")} crouch · ${label("ShiftLeft")} walk · ${label("KeyE")} use · ${label("KeyF")} throw · Esc or ${label("KeyM")} menu`;
  }

  // While a binding is waiting for its key, that key press belongs to nobody else
  window.addEventListener("keydown", (event) => {
    if (!waiting) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    const code = same(event.code);
    if (code === "Escape") waiting = null;
    else if (taken(code)) problem = "That key is reserved. Try another.";
    else {
      // If another action already has this key, the two trade places
      const other = ACTIONS.find(([action]) => bound[action] === code);
      if (other) bound[other[0]] = bound[waiting];
      bound[waiting] = code;
      waiting = null;
      problem = "";
      localStorage.setItem("keybinds", JSON.stringify(bound));
    }
    render();
  }, true);

  render();
  return { resolve, label };
})();
