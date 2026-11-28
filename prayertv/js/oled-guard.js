// oled-guard.js — burn-in protection: slow pixel shift + idle dimming. No system APIs required.
export function startOledGuard(appEl, dimEl, getSettings, isQuiet = () => false) {
  let lastInput = Date.now();
  let shiftTimer = null;

  // Pixel shift: wander within ±6px every 60s. The CSS transition makes it imperceptible.
  function shift() {
    const s = getSettings();
    if (!s.pixelShift) { appEl.style.transform = ''; return; }
    const x = Math.round((Math.random() * 12) - 6), y = Math.round((Math.random() * 12) - 6);
    appEl.style.transform = `translate(${x}px, ${y}px)`;
  }
  shiftTimer = setInterval(shift, 60000);

  // Idle dimming: after N minutes without remote input, fade a black layer over the UI.
  function tick() {
    const s = getSettings();
    const idleMin = (Date.now() - lastInput) / 60000;
    const level = isQuiet() ? Math.max(s.idleDimLevel, (s.quiet && s.quiet.dimLevel) || 0.85) : s.idleDimLevel;
    dimEl.style.opacity = (s.idleDimMinutes > 0 && idleMin >= s.idleDimMinutes) ? String(level) : '0';
  }
  setInterval(tick, 5000);

  return {
    touch() { lastInput = Date.now(); dimEl.style.opacity = '0'; },
    stop() { clearInterval(shiftTimer); },
  };
}
