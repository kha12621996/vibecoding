// Hallenkick – Abspann vor dem Hauptmenü. Der Text läuft langsam nach oben; Überspringen jederzeit
// per Knopf, Enter, Leertaste oder Esc. Mit "Bewegung reduzieren" steht der Text still und lässt sich lesen.
const CREDIT_SPEED = 34;   // Pixel pro Sekunde
let creditRun = null;      // { start, from, to, raf }

function showCredits() {
  state.credits = true;
  const ov = $('overlay');
  ov.classList.remove('intro');
  ov.classList.add('credits-mode');
  ov.scrollTop = 0;
  const box = $('credits'), wrap = $('crollwrap'), roll = $('croll'), skip = $('creditsSkip');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.classList.toggle('static', still);
  skip.textContent = still ? 'Weiter ›' : 'Überspringen ›';
  if (still) { roll.style.transform = ''; wrap.scrollTop = 0; skip.focus({ preventScroll: true }); return; }
  // Von unterhalb des Bildes nach oben laufen lassen, bis die beiden Schlusszeilen in der Mitte stehen;
  // dort bleiben sie kurz stehen, dann geht es ins Hauptmenü
  const finals = roll.querySelectorAll('.cfinal');
  const first = finals[0], last = finals[finals.length - 1];
  const mid = first.offsetTop + (last.offsetTop + last.offsetHeight - first.offsetTop) / 2;
  const from = wrap.clientHeight, to = Math.round(wrap.clientHeight / 2 - mid);
  creditRun = { start: performance.now(), from, to, raf: 0, hold: 0 };
  const tick = (now) => {
    if (!creditRun) return;
    let y = creditRun.from - ((now - creditRun.start) / 1000) * CREDIT_SPEED;
    if (y <= creditRun.to) {
      y = creditRun.to;
      roll.style.transform = `translate(-50%, ${y}px)`;
      creditRun.hold = setTimeout(endCredits, 3500);
      return;
    }
    roll.style.transform = `translate(-50%, ${Math.round(y)}px)`;
    creditRun.raf = requestAnimationFrame(tick);
  };
  roll.style.transform = `translate(-50%, ${from}px)`;
  creditRun.raf = requestAnimationFrame(tick);
  skip.focus({ preventScroll: true });
}

function endCredits() {
  if (!state.credits) return;
  state.credits = false;
  if (creditRun) { cancelAnimationFrame(creditRun.raf); clearTimeout(creditRun.hold); }
  creditRun = null;
  $('overlay').classList.remove('credits-mode');
  openMenu('HALLENKICK', 'Hauptmenü');
}

$('creditsSkip').addEventListener('click', (e) => { e.stopPropagation(); endCredits(); });
