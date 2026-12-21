// Hallenkick – Hilfe "Als App installieren" für Android und iPhone/iPad.
// Android (Chrome): Der Browser bietet die Installation an (beforeinstallprompt) – dann reicht ein Knopfdruck.
// iPhone/iPad (Safari): Installation geht nur über "Teilen → Zum Home-Bildschirm", daher eine Anleitung.
const SITE_URL = 'https://kha12621996.github.io/vibecoding/';
let installPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();         // eigenen Knopf zeigen statt der Browser-Leiste
  installPrompt = e;
  updateInstallBtn();
});
window.addEventListener('appinstalled', () => { installPrompt = null; updateInstallBtn(); });

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isInstalled() {
  return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
}

// Läuft das Spiel auf der eigenen Webseite? (In der Claude-Ansicht oder als lokale Datei geht Installieren nicht.)
function canInstallHere() {
  let framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  return location.protocol === 'https:' && !framed;
}

// Knopf im Menü: auf Handy/Tablet, solange das Spiel nicht schon als App läuft
function updateInstallBtn() {
  const b = $('installBtn');
  if (!b) return;
  const touch = document.documentElement.classList.contains('touch');
  b.classList.toggle('hidden', isInstalled() || !(touch || installPrompt));
}

function instCard(title, steps, mine) {
  const c = el('div', 'instcard' + (mine ? ' mine' : ''));
  c.append(el('h3', 'sidehead', title));
  const ol = el('ol');
  steps.forEach((s) => ol.append(el('li', '', s)));
  c.append(ol);
  return c;
}

function openInstall() {
  openMenu('ALS APP', 'Hallenkick auf den Startbildschirm holen');
  $('menu').classList.add('hidden');
  $('install').classList.remove('hidden');
  $('overlay').classList.add('compact');
  const body = $('installBody'), btns = $('installBtns');
  body.innerHTML = ''; btns.innerHTML = '';
  const wrap = el('div', 'inst');

  if (!canInstallHere()) {
    const c = el('div', 'instcard mine');
    c.append(el('h3', 'sidehead', 'Zuerst die Webseite öffnen'));
    const p = el('p', 'lnote', 'In dieser Ansicht kann das Spiel nicht installiert werden. Öffne auf dem Handy diese Adresse im Browser und tippe dort auf „Als App installieren“:');
    c.append(p, el('div', 'insturl', SITE_URL));
    wrap.append(c);
  } else if (installPrompt) {
    const go = el('button', 'instgo', 'Jetzt installieren');
    go.type = 'button';
    go.addEventListener('click', async () => {
      installPrompt.prompt();
      try { await installPrompt.userChoice; } catch (e) { /* abgebrochen */ }
      installPrompt = null;
      updateInstallBtn();
      closeInstall();
    });
    wrap.append(go);
  }

  const ios = instCard('iPhone und iPad', [
    'Seite in Safari öffnen.',
    'Unten (iPad: oben rechts) auf „Teilen“ tippen – das Quadrat mit dem Pfeil nach oben.',
    'Nach unten scrollen und „Zum Home-Bildschirm“ wählen.',
    'Oben rechts „Hinzufügen“ antippen.',
    'Hallenkick über das neue Symbol starten und das Gerät quer halten.',
  ], isIOS());
  const android = instCard('Android', [
    'Seite in Chrome öffnen.',
    'Oben rechts auf das Menü ⋮ tippen.',
    '„App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen und bestätigen.',
    'Hallenkick über das neue Symbol starten und das Handy quer halten.',
  ], !isIOS());
  if (isIOS()) wrap.append(ios, android); else wrap.append(android, ios);
  wrap.append(el('p', 'lnote', 'Als App startet Hallenkick ohne Browserleiste und läuft auch ohne Internet. Deine Mannschaften, Liga, Turnier und Musik bleiben gespeichert.'));
  body.append(wrap);
  btns.append(btn('Fertig', closeInstall));
}

function closeInstall() {
  $('install').classList.add('hidden');
  if (state.paused && state.matchActive && !state.matchOver) openPause();
  else openMenu('HALLENKICK', 'Hauptmenü');
}

$('installBtn').addEventListener('click', openInstall);
updateInstallBtn();
