// Aim trainer: thirty seconds of click-the-target.
(() => {
  const range = document.getElementById("range");
  const target = document.getElementById("target");
  const start = document.getElementById("start");
  const out = (id, text) => (document.getElementById(id).textContent = text);
  let hits, misses, total, shown, endsAt, timer = null;

  function showBest() {
    const best = Number(localStorage.getItem("aim-best")) || 0;
    out("best", best ? `Your best: ${best} hits` : "No score yet.");
  }
  function place() {
    target.style.left = `${5 + Math.random() * 90}%`;
    target.style.top = `${8 + Math.random() * 84}%`;
    shown = performance.now();
  }
  function update() {
    out("hits", hits);
    out("accuracy", `${hits + misses ? Math.round((100 * hits) / (hits + misses)) : 0}%`);
    out("average", hits ? Math.round(total / hits) : 0);
  }
  function tick() {
    const left = Math.max(0, endsAt - performance.now());
    out("time", Math.ceil(left / 1000));
    if (left > 0) return;
    clearInterval(timer);
    timer = null;
    target.classList.add("d-none");
    start.classList.remove("d-none");
    start.textContent = "Again";
    if (hits > (Number(localStorage.getItem("aim-best")) || 0)) localStorage.setItem("aim-best", hits);
    showBest();
  }
  start.addEventListener("click", (event) => {
    event.stopPropagation();
    hits = misses = total = 0;
    endsAt = performance.now() + 30000;
    start.classList.add("d-none");
    target.classList.remove("d-none");
    place();
    update();
    timer = setInterval(tick, 100);
  });
  range.addEventListener("pointerdown", (event) => {
    if (!timer) return;
    if (event.target === target) {
      hits += 1;
      total += performance.now() - shown;
      place();
    } else {
      misses += 1;
    }
    update();
  });
  showBest();
})();
