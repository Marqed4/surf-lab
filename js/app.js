// Shared by every page: offline support, install button, copy buttons,
// reveal animation and the progress checklist.

if (location.search.includes("embed")) document.documentElement.classList.add("embed");

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

// The browser fires this when the app can be installed. Keep the event and show our own button.
let installEvent = null;
const installButton = document.getElementById("install");
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installEvent = event;
  installButton.classList.remove("d-none");
});
installButton.addEventListener("click", async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  installButton.classList.add("d-none");
});

document.querySelectorAll(".code").forEach((block) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-sm btn-outline-light";
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector("code").textContent);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select and copy";
    }
    setTimeout(() => (button.textContent = "Copy"), 1500);
  });
  block.appendChild(button);
});

// Fade sections in as they scroll into view
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("shown");
      observer.unobserve(entry.target);
    }
  });
});
document.querySelectorAll(".reveal").forEach((element) => observer.observe(element));

// Checklist boxes are remembered on this device
const boxes = document.querySelectorAll("input[data-check]");
function showProgress() {
  const bar = document.getElementById("progress");
  if (!bar) return;
  const done = [...boxes].filter((box) => box.checked).length;
  bar.style.width = `${(100 * done) / boxes.length}%`;
  bar.textContent = `${done} of ${boxes.length}`;
}
boxes.forEach((box) => {
  box.checked = localStorage.getItem("check-" + box.dataset.check) === "1";
  box.addEventListener("change", () => {
    localStorage.setItem("check-" + box.dataset.check, box.checked ? "1" : "0");
    showProgress();
  });
});
showProgress();
