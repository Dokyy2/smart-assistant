/* Interactive 3D tilt and cursor light for service/tool cards. */
(() => {
  const selector = [
    ".service-btn",
    ".smart-tool",
    ".gallery-card",
    ".audience-stat",
    ".assistant-shortcut",
    ".vaccine-age-card",
    ".emergency-card"
  ].join(",");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(pointer: fine)");
  let activeCard = null;
  let frame = 0;

  function reset(card) {
    if (!card) return;
    card.classList.remove("is-tilting");
    card.style.setProperty("--mx", "50%");
    card.style.setProperty("--my", "50%");
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  }

  document.addEventListener("pointermove", event => {
    if (reduceMotion.matches || !finePointer.matches) return;
    const card = event.target.closest?.(selector);
    if (card !== activeCard) {
      reset(activeCard);
      activeCard = card;
    }
    if (!card) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = card.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      card.style.setProperty("--mx", `${x * 100}%`);
      card.style.setProperty("--my", `${y * 100}%`);
      card.style.setProperty("--rx", `${(x - .5) * 11}deg`);
      card.style.setProperty("--ry", `${(.5 - y) * 9}deg`);
      card.classList.add("is-tilting");
    });
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    reset(activeCard);
    activeCard = null;
  }, true);

  document.addEventListener("focusin", event => {
    const card = event.target.closest?.(selector);
    if (card && !reduceMotion.matches) card.classList.add("is-tilting");
  });

  document.addEventListener("focusout", event => {
    const card = event.target.closest?.(selector);
    if (card) reset(card);
  });
})();
