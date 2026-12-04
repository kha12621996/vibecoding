// Hallenkick – Mannschaft wählen: sieben Karten, Auswahl wird sofort gespeichert.
function mk(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}
// Speichert den Entwurf sofort in state.names (Mannschaft, Farbe, Spieler), ohne auf "Bestätigen" zu warten
function liveSave() {
  state.names.teams = draft.teams.slice();
  state.names.players = draft.players.map((p) => p.slice());
  state.names.colors = draft.colors.slice();
  state.names.club = draft.club.slice();
  saveNames();
  applyScoreboardNames();
}

function openTeamNames() {
  startDraft();
  prepareClubs();
  $('menu').classList.add('hidden');
  $('tnames').classList.remove('hidden');
}

// Bestätigen: übernehmen und im Fenster bleiben. commitDraft() leert den Entwurf, daher sofort neu öffnen.
function confirmTeamNames() {
  commitDraft();
  startDraft();
  buildClubs();
  const ok = $('tnOk');
  ok.textContent = 'Gespeichert';
  setTimeout(() => { ok.textContent = 'Bestätigen'; }, 1200);
}

// Zurück ins Menü: Änderungen sind schon gespeichert, daher nur Entwurf schließen
function closeTeamNames() {
  commitDraft();
  $('tnames').classList.add('hidden');
  if (state.paused) openPause();
  else openMenu('HALLENKICK', `Deine Mannschaft: ${teamName(0)}`);
}

$('teamNamesBtn').addEventListener('click', openTeamNames);
$('tnBack').addEventListener('click', closeTeamNames);
$('tnOk').addEventListener('click', confirmTeamNames);

