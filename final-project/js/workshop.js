// Sensitivity workshop: DPI and sensitivity in, centimetres per full turn out.
(() => {
  const dpi = document.getElementById("dpi");
  const sens = document.getElementById("sens");
  const out = (id, text) => (document.getElementById(id).textContent = text);
  dpi.value = localStorage.getItem("dpi") || 400;
  sens.value = localStorage.getItem("sensitivity") || 3;

  function show() {
    const d = Math.max(100, Number(dpi.value) || 400);
    const s = Number(sens.value);
    const cm = ((360 / (0.022 * s)) / d) * 2.54;
    out("sens-value", s.toFixed(2));
    out("cm", `${cm.toFixed(1)} cm`);
    out("edpi", Math.round(d * s));
    out("verdict", cm < 25 ? "That is fast. Good for turning, harder for small corrections." : cm > 60 ? "That is slow. Steady aim, but you will need a big mousepad." : "That is in the range a lot of players settle on.");
    localStorage.setItem("dpi", d);
    localStorage.setItem("sensitivity", s);
  }
  dpi.addEventListener("input", show);
  sens.addEventListener("input", show);
  document.querySelectorAll("[data-sens]").forEach((button) =>
    button.addEventListener("click", () => {
      sens.value = button.dataset.sens;
      show();
    }),
  );
  show();
})();
