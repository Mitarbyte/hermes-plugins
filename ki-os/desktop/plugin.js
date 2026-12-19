// KI-OS-Oberfläche — Desktop-Plugin für Hermes-Webapp und Desktop-App >= v1.0.0 (Schalter oberflaeche).
// VORLAGE: provision-hermes schreibt daraus je User <HERMES_HOME>/desktop-plugins/ki-os/plugin.js und
// setzt dabei die Marke für den Platzhalter in MARKE ein (render-oberflaeche.py). Nicht auf der VM von Hand ändern.
// Kein JSX, kein Build: erlaubt sind nur @hermes/plugin-sdk, react, react/jsx-runtime.
// Daten: Plugin ki-os (engines/hermes/plugins/ki-os, kios_oberflaeche.py) unter /api/plugins/ki-os/.
// Doku: docs/betrieb/vm-management/08-engine/desktop-app.md § Schalter oberflaeche.
import {
  Codicon,
  CopyButton,
  Dialog,
  SandboxedFrame,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  COMPOSER_AREAS,
  PALETTE_AREA,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  SIDEBAR_NAV_PREFS_AREA,
  THEMES_AREA,
  Tip,
  host,
  requestTheme,
  useValue
} from '@hermes/plugin-sdk'
import { useEffect, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ROUTE = '/ki-os'

// --- h(): kleiner Helfer statt JSX. key wird aus props gezogen. -------------------------------
function h(type, props, ...children) {
  const { key, ...rest } = props || {}
  const kids = children.flat().filter(c => c !== null && c !== undefined && c !== false)
  if (kids.length === 0) return jsx(type, rest, key)
  if (kids.length === 1) return jsx(type, { ...rest, children: kids[0] }, key)
  return jsxs(type, { ...rest, children: kids }, key)
}

// --- Marke: setzt render-oberflaeche.py ein (Quelle /opt/mitarbyte/marke/, sonst neutral) ----------
// { name, produktname, hell, dunkel, schrift, logo, logo_grund, theme, css } — css ist dieselbe Fassung
// wie im Server-Skin skins/ki-os.yaml (Overview-Reiter aus, Textur aus, Logo, Produktname).
// Eingebettet (Webapp, render-oberflaeche.py) oder null: dann ist das Plugin aus Mitarbyte/hermes-plugins in
// der Desktop-App installiert und holt die Marke der verbundenen VM über /marke (markeLaden).
const MARKE_EINGEBETTET = /*@MARKE@*/null
const MARKE_NEUTRAL = { name: '', produktname: 'KI-OS', hell: {}, dunkel: {}, schrift: null, theme: 'ki-os-marke', css: '' }
const MARKE = MARKE_EINGEBETTET || MARKE_NEUTRAL
const THEME_NAME = MARKE.theme
// Neuer Schlüssel (12.12.): wer das alte Theme/den alten Skin „ki-os“ hatte, wechselt einmal auf „ki-os-marke“.
const THEME_GEWAEHLT = 'themeGewaehlt-ki-os-marke'

function themeAus(m) {
  return {
    name: THEME_NAME,
    label: m.name ? `KI-OS · ${m.name}` : 'KI-OS',
    description: m.name ? `KI-OS in den Farben von ${m.name}` : 'KI-OS',
    colors: m.hell || {},
    darkColors: m.dunkel || {},
    typography: m.schrift ? {
      fontSans: `'${m.schrift.familie}', ui-sans-serif, system-ui, sans-serif`,
      fontMono: "ui-monospace, 'SFMono-Regular', Menlo, monospace",
      ...(m.schrift.url ? { fontUrl: m.schrift.url } : {})
    } : undefined,
    customCSS: m.css || ''
  }
}
const THEME = themeAus(MARKE)

// Desktop-App: Theme je verbundener VM neu eintragen (gleicher Name, neue Farben/Logo). Fehlt die Route
// (VM ohne Schalter oder älteres Template), bleibt es neutral.
let themeWeg = null
let markeGen = 0
async function markeLaden(ctx) {
  if (MARKE_EINGEBETTET || !REST) return
  const gen = ++markeGen
  let m = MARKE_NEUTRAL
  try {
    const d = await REST('/marke', { timeoutMs: 20000 })
    if (d && d.aktiv) m = d
  } catch (e) { /* neutral */ }
  if (gen !== markeGen) return
  if (themeWeg) themeWeg()
  themeWeg = ctx.register({ id: 'theme', area: THEMES_AREA, data: themeAus(m) })
  // Erstes Mal: Theme vorwählen, sobald es eingetragen ist (der Timer in register() kommt sonst zu früh).
  if (!ctx.storage.get(THEME_GEWAEHLT, false) && requestTheme(THEME_NAME)) ctx.storage.set(THEME_GEWAEHLT, true)
}

// --- Erklärtexte -----------------------------------------------------------------------------
const BEREICHE = [
  ['Wiki', 'Geprüftes Firmenwissen', 'Kunden, Team, Produkte, Prozesse und firmenweite Skills. Hier wird gelesen und verlinkt, nicht gearbeitet. Synchronisiert mit der Firmen-Cloud.'],
  ['Geteilte Arbeitsplätze', 'Die aktive Arbeit, je Bereich', 'Jeder Arbeitsplatz hat einen eigenen Leserkreis und einen eigenen Agenten. Darin immer dieselben Ordner: Projekte, Skills, Artefakte, Wissen, Meetings, Archiv, Papierkorb.'],
  ['Meine Arbeitsplätze', 'Nur für dich', 'Privater Bereich mit freier Struktur. Was du teilen willst, wird in einen geteilten Arbeitsplatz verschoben, nicht kopiert.'],
  ['Apps', 'Code und Werkzeuge', 'Repositories, Skripte und Builds. Liegt nur auf der VM und wird automatisch gesichert.']
]
const AP_ORDNER = [
  ['Projekte', 'Laufende Vorhaben mit Ziel und Abschluss. Jede Akte hat eine README mit Stand und Gedächtnis.'],
  ['Wissen', 'Dauerhaftes Fachwissen des Bereichs, Regeln und Entscheidungen.'],
  ['Skills', 'Fähigkeiten, die der Agent dieses Arbeitsplatzes nutzt.'],
  ['Artefakte', 'Freigegebene Ergebnisse: Dashboards, Exporte, HTML-Seiten.'],
  ['Meetings', 'Mitschriften und Protokolle.'],
  ['Archiv', 'Abgeschlossenes, das bewahrt wird.'],
  ['Papierkorb', 'Löschkandidaten, nach 30 Tagen geleert.']
]
const EBENEN = [
  ['alle', 'Alle', ''],
  ['lokal', 'Meine', 'Skills deines persönlichen Agenten, die mit dir entstanden sind: im Chat angelegt, von dir selbst geschrieben oder übernommen.'],
  ['gelernt', 'Von Hermes gelernt', 'Skills, die dein Agent nach einem Chat im Hintergrund selbst angelegt hat, ohne dass jemand danach gefragt hat. Er pflegt sie auch selbst.'],
  ['arbeitsplatz', 'Arbeitsplatz', 'Skills eines Arbeitsplatzes; alle Mitglieder und sein Agent nutzen sie.'],
  ['firma', 'Firma', 'Firmenweite Skills aus dem Wiki, für alle Agenten.'],
  ['grundausstattung', 'Grundausstattung', 'Von mitarbyte mitgeliefert und gepflegt.']
]
const STARTER = [
  ['Was steht heute an?', 'Was steht heute an?'],
  ['Entwurf schreiben', 'Entwirf eine Nachricht an '],
  ['Neue Projektakte', 'Lege eine Projektakte an für: '],
  ['Wie funktioniert KI-OS?', 'Erklär mir kurz, wie mein KI-OS aufgebaut ist und wie ich am besten mit dir arbeite.']
]

// --- Stil (nur Theme-Variablen) ---------------------------------------------------------------
const C = {
  t1: 'var(--ui-text-primary, inherit)', t2: 'var(--ui-text-secondary)', t3: 'var(--ui-text-tertiary)',
  line: 'var(--ui-stroke-secondary)', accent: 'var(--ui-accent)'
}
const s = {
  page: { height: '100%', overflowY: 'auto', padding: '32px 40px', boxSizing: 'border-box' },
  wrap: { maxWidth: 1040, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 },
  kicker: { fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.t3 },
  // Überschriften in der Display-Schrift der App (wie „Chats“), über deren Design-Tokens
  display: { fontFamily: 'var(--portal-font-display, inherit)', fontWeight: 'var(--portal-weight-display, 400)', letterSpacing: 'var(--portal-tracking-display, -1px)' },
  h1: { fontFamily: 'var(--portal-font-display, inherit)', fontWeight: 'var(--portal-weight-display, 400)', letterSpacing: 'var(--portal-tracking-display, -1px)', fontSize: 'var(--portal-type-display-xl-size, 2.5rem)', lineHeight: 1.05, margin: '4px 0 0', color: C.t1 },
  h2: { fontSize: 15, fontWeight: 600, margin: '0 0 10px' },
  lead: { fontSize: 14, lineHeight: 1.6, color: C.t2, margin: 0, maxWidth: 680 },
  grid: (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 12 }),
  card: { border: `1px solid ${C.line}`, borderRadius: 12, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 6 },
  name: { fontSize: 14, fontWeight: 600 },
  small: { fontSize: 12, color: C.t3 },
  row: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  chip: (on) => ({
    border: `1px solid ${on ? C.accent : C.line}`, borderRadius: 999, padding: '4px 11px', fontSize: 12,
    background: 'transparent', color: on ? C.accent : C.t2, cursor: 'pointer'
  }),
  btn: { border: `1px solid ${C.line}`, borderRadius: 8, padding: '5px 10px', fontSize: 12, background: 'transparent', color: C.t1, cursor: 'pointer' },
  link: { background: 'none', border: 'none', padding: 0, color: C.accent, cursor: 'pointer', fontSize: 12, textAlign: 'left' },
  zahl: { fontSize: 20, fontWeight: 700, lineHeight: 1 },
  bar: { width: 40, height: 3, borderRadius: 2, background: C.accent },
  input: { border: `1px solid ${C.line}`, borderRadius: 8, padding: '7px 10px', fontSize: 13, background: 'transparent', color: C.t1, minWidth: 220 },
  warn: { border: `1px solid ${C.line}`, borderLeft: '3px solid #E0A100', borderRadius: 8, padding: '10px 12px', fontSize: 13 }
}

// --- Daten: einmal laden, von Seite und Leiste geteilt ---------------------------------------
let REST = null
const store = { daten: null, fehler: null, laedt: false, gen: 0, subs: new Set() }
function melden() { const snap = { daten: store.daten, fehler: store.fehler, laedt: store.laedt }; store.subs.forEach(fn => fn(snap)) }
// neu=true: auch während eines Ladevorgangs (Quellwechsel) — die ältere Antwort wird über gen verworfen.
// --- Schnittstelle zur VM ----------------------------------------------------------------------
// Muss zu API in engines/hermes/plugins/ki-os/kios_oberflaeche.py passen (Test hermes-oberflaeche.py).
// Die Versionsnummern beider Plugins laufen getrennt; nur hier wird verglichen. VM ohne "api" = 1.
const KIOS_API = 1
// Version dieses Plugins. Quelle für die Version in hermes-plugins/ki-os/plugin.yaml (setzt
// oberflaeche-veroeffentlichen.sh). Die VM meldet die Version ihrer Vorlage als `plugin_version`;
// ist sie neuer, bietet „Mein KI-OS“ in der Desktop-App das Update per Knopf an.
const KIOS_VERSION = '1.0.16'
const KIOS_REPO = 'Mitarbyte/hermes-plugins/ki-os'
function versionNeuer(a, b) {
  const x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number)
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) }
  return false
}
function apiHinweis(d) {
  const vm = (d && Number.isInteger(d.api)) ? d.api : 1
  if (vm < KIOS_API) return 'Dein KI-OS ist älter als dieses Plugin. Manche Anzeigen fehlen, bis dein KI-OS aktualisiert ist.'
  if (vm > KIOS_API) return 'Für dein KI-OS gibt es ein neueres Plugin. Bitte das KI-OS-Plugin in der Desktop-App aktualisieren.'
  return null
}

async function laden(frisch, neu) {
  if (!REST || (store.laedt && !neu)) return
  const gen = ++store.gen
  store.laedt = true
  melden()
  try {
    const d = await REST(`/uebersicht${frisch ? '?frisch=1' : ''}`, { timeoutMs: 120000 })
    if (gen !== store.gen) return
    store.daten = d
    store.fehler = null
  } catch (e) {
    if (gen !== store.gen) return
    store.fehler = String((e && e.message) || e)
  }
  store.laedt = false
  melden()
}

// --- Quelle: welches KI-OS die Seite zeigt --------------------------------------------------------
// Desktop-App mit mehreren Verbindungen: ctx.rest geht an die AKTIVE Verbindung des Fensters, und die
// wechselt nebenbei (Chat einer anderen VM öffnen). Darum laden wir bei jedem Wechsel neu und zeigen
// oben eine Auswahl (12.12.). Webapp: keine Verbindungsliste → keine Auswahl.
const aktiveQuelle = () => { try { return (host.state.connectionId && host.state.connectionId.get()) || null } catch (e) { return null } }
function quelleBeobachten(ctx) {
  const atom = host.state && host.state.connectionId
  if (!atom || typeof atom.listen !== 'function') return
  let vorher = aktiveQuelle()
  ctx.onDispose(atom.listen(q => {
    if ((q || null) === vorher) return
    vorher = q || null
    store.daten = null
    store.fehler = null
    laden(false, true)
    markeLaden(ctx)
  }))
}
function Quelle() {
  const aktiv = useValue(host.state.connectionId)
  const [liste, setListe] = useState(null)
  const [wechselt, setWechselt] = useState(false)
  useEffect(() => {
    if (typeof host.connections !== 'function') return
    host.connections().then(rows => setListe((rows || []).filter(r => r.kind === 'remote'))).catch(() => setListe(null))
  }, [])
  // Nur sinnvoll, wenn es eine Wahl gibt: zwei Remote-VMs, oder das Fenster steht auf „This device“.
  if (!liste || liste.length === 0 || (liste.length < 2 && liste.some(r => r.id === aktiv))) return null
  const bekannt = liste.some(r => r.id === aktiv)
  const waehlen = async id => {
    if (!id || id === aktiv) return
    setWechselt(true)
    try { await host.ensureAgent(id, 'default') } catch (e) { host.notify({ kind: 'error', title: 'KI-OS wechseln', message: String((e && e.message) || e) }) }
    setWechselt(false)
  }
  const name = bekannt ? (liste.find(r => r.id === aktiv) || {}).label || aktiv : 'Dieses Gerät'
  // Menü der App (DropdownMenu) statt <select>: gleicher Stil wie „Problem melden“ und die Menüs von Hermes.
  return h(DropdownMenu, {},
    tipp('Welches KI-OS diese Seite zeigt. Die Desktop-App ist mit mehreren Servern verbunden; hier wählst du einen aus.',
      h(DropdownMenuTrigger, { asChild: true },
        h('button', { type: 'button', className: 'kios-p-knopf kios-p-kopfknopf', disabled: wechselt, 'aria-label': `KI-OS auswählen: ${name}` },
          h(Codicon, { name: 'server' }), h('span', {}, name), h(Codicon, { name: 'chevron-down' }))),
      { side: 'bottom', align: 'start' }),
    h(DropdownMenuContent, { align: 'end' },
      liste.map(r => h(DropdownMenuItem, { key: r.id, onSelect: () => waehlen(r.id) },
        r.label || r.url || r.id,
        r.id === aktiv && h(Codicon, { name: 'check', className: 'ml-auto' })))))
}
function useDaten() {
  const [st, setSt] = useState({ daten: store.daten, fehler: store.fehler, laedt: store.laedt })
  useEffect(() => {
    store.subs.add(setSt)
    if (!store.daten && !store.laedt) laden(false)
    return () => { store.subs.delete(setSt) }
  }, [])
  return st
}

function seit(iso) {
  if (!iso) return ''
  const t = typeof iso === 'number' ? iso * 1000 : Date.parse(iso)
  if (!t) return ''
  const m = Math.round((Date.now() - t) / 60000)
  if (Math.abs(m) < 60) return m >= 0 ? `vor ${m} Min.` : `in ${-m} Min.`
  const hh = Math.round(m / 60)
  if (Math.abs(hh) < 36) return hh >= 0 ? `vor ${hh} Std.` : `in ${-hh} Std.`
  const d = Math.round(hh / 24)
  return d >= 0 ? `vor ${d} Tagen` : `in ${-d} Tagen`
}

// Tooltips nie anfassbar: `hoverable` hielt sie beim Weiterfahren offen und machte sie klickfest — sie lagen
// dann über den Nachbarzeilen (11.12., „So funktioniert's“). Ohne das Flag: pointer-events none,
// zu, sobald die Maus die Zeile verlässt (Hermes-Standard).
function tipp(text, kind, extra) {
  return h(Tip, { label: h('div', { style: { maxWidth: 320, lineHeight: 1.5 } }, text), ...extra }, kind)
}

function zahl(n, label, erklaerung) {
  return tipp(erklaerung, h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, cursor: 'help' }, tabIndex: 0 },
    h('div', { style: s.zahl }, String(n ?? '–')),
    h('div', { style: s.small }, label)), { key: label })
}

function chatMit(profil) {
  Promise.resolve().then(() => host.newChat(profil)).catch(e => host.notifyError(e, 'Chat konnte nicht geöffnet werden'))
}

// Welcher Agent führt einen neuen Chat? Nie „der gerade aktive“ (Hermes nimmt ohne Angabe das Profil, das in der
// App zuletzt aktiv war, das ist für den Nutzer nicht erkennbar, 16.12.). Persönliche Skills: ihr Profil;
// Arbeitsplatz-Skills: der Agent des Arbeitsplatzes; alles andere: der persönliche Agent.
function agentFuer(x) {
  if (!x) return 'default'
  if (x.ebene === 'lokal') return x.profil || 'default'
  if (x.ebene === 'arbeitsplatz') {
    const ap = ((store.daten && store.daten.arbeitsplaetze) || []).find(a => a.name === x.arbeitsplatz || a.slug === x.arbeitsplatz)
    return (ap && ap.agenten && ap.agenten[0]) || 'default'
  }
  return 'default'
}
function agentName(profil) {
  return !profil || profil === 'default' ? 'deinem persönlichen Agenten' : lesbar(profil)
}

function skillNutzen(x) {
  const name = x.name
  // Im Chat: Befehl vorn ins vorhandene Eingabefeld. Auf „Mein KI-OS“ liegt der Chat unsichtbar unter der Seite
  // (insertText träfe sein verdecktes Feld) → dort immer ein neuer Chat mit dem Befehl.
  const aufSeite = (location.hash ? location.hash.slice(1) : location.pathname).split('?')[0].replace(/\/$/, '') === ROUTE
  if (aufSeite) return entwurfImNeuenChat(`/${name} `, `/${name}`, agentFuer(x))
  host.composer.insertText(null, `/${name} `, { mode: 'prefix' }).then(ok => {
    if (!ok) entwurfImNeuenChat(`/${name} `, `/${name}`, agentFuer(x))
  })
}

// Hilfe von mitarbyte: neuer Chat mit dem eigenen Agenten, Skill-Befehl steht schon im Eingabefeld.
// Senden bleibt beim Nutzer (Versand-Guardrail: beide Skills zeigen vor dem Mailversand alles zur Freigabe).
const HILFE = {
  problem: { skill: 'support-mitarbyte', titel: 'Problem melden', symbol: 'bug',
    hilfe: 'Etwas klappt nicht oder fehlt? Dein Agent nimmt es in zwei, drei Minuten auf und schickt es nach deiner Freigabe an den mitarbyte-Support.' },
  // Feedback = einmaliger Fragebogen nach dem Coaching-Programm (11.12.) → kein Dauer-Knopf,
  // nur über ⌘K erreichbar, wenn der Coach darum bittet.
  feedback: { skill: 'feedback-mitarbyte', titel: 'Feedback an mitarbyte', symbol: 'feedback',
    hilfe: 'Sag uns, wie die Zusammenarbeit läuft. Kurzer Fragebogen, geht nach deiner Freigabe an mitarbyte.' }
}

// Neuer Chat mit vorbereitetem Text im Eingabefeld — von Seiten aus, auf denen kein Eingabefeld sichtbar ist
// (setDraft ohne sichtbares Feld tut nichts). Wartet, bis das Feld des neuen Chats da ist.
async function entwurfImNeuenChat(text, hinweis, profil = 'default') {
  try {
    // Webapp: Ein Chat eines anderen Agenten hinterlässt `?profile=<agent>` in der Adresse, und Hermes behandelt
    // das als Festlegung des ganzen Fensters (windowProfileOverride) — newChat(profil) landet dann trotzdem beim
    // alten Agenten (16.12. auf test nachgestellt). Die Festlegung vorher aus der Adresse nehmen, Hash bleibt.
    try {
      const q = new URLSearchParams(location.search)
      if (q.get('profile') && q.get('profile') !== profil) {
        q.delete('profile')
        history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash)
      }
    } catch (e) { /* Desktop-App ohne Adresszeile */ }
    // Wie die Seitenleiste („+“ am Agenten): mit Route {connectionId, profile} → newSessionInAgent. Mit nur dem
    // Namen nimmt Hermes newSessionInProfile, und das bleibt in der Webapp beim Agenten, auf den das Fenster
    // beim Laden festgelegt wurde (17.12. auf test mit Hermes 1.0.6 nachgestellt).
    let verbindung = 'local'
    try { verbindung = (host.state.connectionId && host.state.connectionId.get()) || 'local' } catch (e) { /* älteres Hermes */ }
    await host.newChat({ connectionId: verbindung, profile: profil })
    // newChat kehrt zurück, sobald irgendein Entwurf steht; der Wechsel zum Ziel-Agenten läuft danach noch
    // (in der Webapp sichtbar: der Text landete im Entwurf des vorher aktiven Agenten, 16.12.). Darum warten,
    // bis der Entwurf dem Ziel gehört (host.state.profile = Agent des fokussierten Entwurfs), höchstens 8 s.
    const aktuell = () => { try { return (host.state.profile && host.state.profile.get()) || 'default' } catch (e) { return null } }
    for (let i = 0; i < 40 && aktuell() !== null && aktuell() !== profil; i++) await new Promise(r => setTimeout(r, 200))
    for (let i = 0; i < 10; i++) {
      if (await host.composer.setDraft(null, text)) {
        const bei = aktuell() || profil
        host.notify({ kind: bei === profil ? 'info' : 'warning', title: hinweis || 'Neuer Chat',
          message: bei === profil ? `Neuer Chat mit ${agentName(profil)}. Prüf den Text und schick ihn ab.`
            : `Der Chat läuft mit ${agentName(bei)}, nicht mit ${agentName(profil)}. Wähl oben links den richtigen Agenten.` })
        return
      }
      await new Promise(r => setTimeout(r, 300))
    }
    host.notify({ kind: 'info', title: hinweis || 'Neuer Chat', message: `Tippe ins Eingabefeld: ${text}` })
  } catch (e) {
    host.notifyError(e, 'Chat konnte nicht geöffnet werden')
  }
}

function hilfeStarten(art) {
  const x = HILFE[art]
  return entwurfImNeuenChat(`/${x.skill} `, x.titel)
}

function lesbar(name) {
  const t = String(name || '').replace(/^\d{4}-\d{2}(-\d{2})?-/, '').replace(/-und-/g, ' und ').replace(/[-_]+/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function projektTitel(pr) {
  return (pr && pr.titel) || lesbar(pr && pr.name)
}

function anzahl(n, eins, viele) {
  if (!n) return `Noch keine ${viele}`
  return `${n} ${n === 1 ? eins : viele}`
}

function begruessung(d) {
  const std = new Date().getHours()
  const gruss = std < 5 ? 'Gute Nacht' : std < 11 ? 'Guten Morgen' : std < 18 ? 'Hallo' : 'Guten Abend'
  const name = d?.nutzer?.vorname
  return name ? `${gruss}, ${name}` : gruss
}

function apSkills(skills, ap) {
  return (skills || []).filter(x => x.ebene === 'arbeitsplatz' && (x.arbeitsplatz === ap.name || x.arbeitsplatz === ap.slug)).length
}

function apGruppen(aps) {
  if (!aps.some(a => 'rolle' in a)) return [['Deine Arbeitsplätze', aps, 'Du bist noch in keinem Arbeitsplatz.']]
  const owner = aps.filter(a => a.rolle === 'owner')
  const mitglied = aps.filter(a => a.rolle && a.rolle !== 'owner')
  const offen = aps.filter(a => !a.rolle)
  return [
    owner.length && ['Du bist Owner', owner],
    ['Du bist Mitglied', mitglied, 'Du bist noch in keinem Arbeitsplatz Mitglied.'],
    offen.length && ['Offen für alle', offen]
  ].filter(Boolean)
}

function topSkills(skills, n) {
  const eigene = (skills || []).filter(x => x.ebene !== 'grundausstattung')
  // Selbst angelegte vor den von Hermes gelernten: sie tragen mehr Absicht; innerhalb nach Nutzung.
  return [...eigene].sort((a, b) => (a.gelernt ? 1 : 0) - (b.gelernt ? 1 : 0) || (b.sessions_30t || 0) - (a.sessions_30t || 0) || a.name.localeCompare(b.name)).slice(0, n)
}

function weitermachen(pr) {
  const text = `Lass uns am Projekt „${projektTitel(pr)}“ im Arbeitsplatz ${lesbar(pr.ap.name)} weitermachen. Was ist der Stand und was steht als Nächstes an?`
  return entwurfImNeuenChat(text, 'Weitermachen', pr.ap.agenten && pr.ap.agenten[0])
}

function oeffnen(ctx, url) {
  if (!url) return
  ctx.os.openExternal(url).then(ok => { if (!ok) window.open(url, '_blank', 'noopener') })
}

// --- Bereiche der KI-OS-Seite ----------------------------------------------------------------
function Laden({ st }) {
  if (st.fehler) return h('div', { style: s.warn }, `Daten nicht geladen: ${st.fehler}`)
  if (!st.daten) return h('div', { style: s.small }, 'Lade dein KI-OS …')
  const hinweis = apiHinweis(st.daten)
  if (hinweis) return h('div', { style: s.warn }, hinweis)
  return null
}

// Update-Knopf (18.12.): Desktop-Plugins aktualisiert Hermes nicht selbst. Die Desktop-App hat aber die
// Funktion, mit der ihr eigener Install-Dialog installiert (window.hermesDesktop.installDesktopPlugin,
// electron/fs-ipc.ts `hermes:plugin:installDesktop`). Nicht Teil des Plugin-SDK: fehlt sie, bleibt der Link.
// In der Webapp gibt es sie nicht, dort kommt das Plugin ohnehin mit dem Update der VM.
// Fallback: Plugins dürfen nur http(s)/mailto öffnen (shared/src/external-url.ts), kein hermes://.
// Diese statische Seite (hermes-plugins/docs, GitHub Pages) leitet fest auf den Install-Link weiter.
const INSTALL_SEITE = 'https://mitarbyte.github.io/hermes-plugins/ki-os-installieren.html'
function UpdateHinweis({ st }) {
  const [lauf, setLauf] = useState(null) // null | 'laeuft' | 'fertig' | Fehlertext
  const neu = st.daten && st.daten.plugin_version
  if (!neu || !versionNeuer(neu, KIOS_VERSION)) return null
  const installieren = typeof window !== 'undefined' && window.hermesDesktop && window.hermesDesktop.installDesktopPlugin
  // Webapp: Plugin kommt gerendert mit eingebetteter Marke von der VM und ist immer deren Stand.
  // (window.hermesDesktop gibt es dort auch, als Browser-Ersatz, aber ohne installDesktopPlugin.)
  if (MARKE_EINGEBETTET !== null) return null
  const los = async () => {
    setLauf('laeuft')
    try {
      const r = await installieren({ identifier: KIOS_REPO, force: true })
      setLauf(r && r.ok ? 'fertig' : (r && r.error) || 'Update fehlgeschlagen')
    } catch (e) { setLauf(String((e && e.message) || e)) }
  }
  const imBrowser = () => {
    const d = window.hermesDesktop
    Promise.resolve(d && d.openExternal ? d.openExternal(INSTALL_SEITE) : false)
      .then(ok => { if (!ok) window.open(INSTALL_SEITE, '_blank', 'noopener') })
      .catch(() => window.open(INSTALL_SEITE, '_blank', 'noopener'))
  }
  const knopf = (text, onClick, symbol) => h('button', { type: 'button', className: 'kios-p-knopf', onClick },
    h(Codicon, { name: symbol }), text)
  let rechts
  if (lauf === 'fertig') rechts = knopf('Jetzt neu laden', () => location.reload(), 'refresh')
  else if (lauf === 'laeuft') rechts = h('span', { style: s.small }, 'Wird aktualisiert …')
  else if (installieren) rechts = knopf('Jetzt aktualisieren', los, 'cloud-download')
  else rechts = knopf('Im Browser installieren', imBrowser, 'link-external')
  const text = lauf === 'fertig' ? 'Die neue Version ist installiert. Lade die App neu, damit sie aktiv wird.'
    : lauf && lauf !== 'laeuft' ? `Das Update hat nicht geklappt: ${lauf}`
    : `Für dein KI-OS gibt es Version ${neu} dieser Oberfläche (installiert: ${KIOS_VERSION}).`
  return h('div', { className: 'kios-p-update', role: 'status' },
    h(Codicon, { name: 'arrow-circle-up' }), h('span', { style: { flex: 1 } }, text), rechts,
    lauf && lauf !== 'laeuft' && lauf !== 'fertig' && installieren && knopf('Im Browser installieren', imBrowser, 'link-external'))
}

// Versionszeile unten auf der Seite: immer sichtbar (auch für den Support). In der Webapp ohne
// Zusatz, weil das Plugin dort immer der Stand der VM ist.
function VersionZeile({ st }) {
  const neu = st.daten && st.daten.plugin_version
  let zusatz = ''
  if (MARKE_EINGEBETTET === null && neu) zusatz = versionNeuer(neu, KIOS_VERSION) ? ' · Update verfügbar' : ' · aktuell'
  return h('div', { className: 'kios-p-fuss kios-p-version' }, `Oberfläche ${KIOS_VERSION}${zusatz}`)
}

// --- Seite „Mein KI-OS“ --------------------------------------------------------------------------
// Dieselbe Formensprache wie die Leiste: Listen statt Kartenraster, ganze Zeile als Schaltfläche,
// Erklärungen im Tooltip, Tokens der App. Keine Kicker, keine Kennzahl-Kacheln.
const SEITE_CSS = `
.kios-p { height: 100%; overflow-y: auto; box-sizing: border-box; color: var(--portal-text-primary, var(--ui-text-primary)); }
.kios-p-wrap { max-width: 880px; margin: 0 auto; padding: 40px 32px 64px; display: flex; flex-direction: column; gap: 28px; font-size: 14px; }
.kios-p-h1 { margin: 0; font-family: var(--portal-font-display, inherit); font-weight: var(--portal-weight-display, 400);
  letter-spacing: var(--portal-tracking-display, -1px); font-size: var(--portal-type-display-xl-size, 2.5rem); line-height: 1.05; }
.kios-p-update { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border-radius: 10px; font-size: 13px;
  background: var(--portal-surface-brand-card, color-mix(in srgb, var(--ui-accent) 10%, transparent)); margin-top: -12px; }
.kios-p-tabs { display: flex; gap: 22px; border-bottom: 1px solid var(--portal-border-subtle, rgba(127,127,127,.18)); margin-top: -8px; }
.kios-p-tab { all: unset; cursor: pointer; padding: 10px 0; font-size: 13px; font-weight: 500;
  color: var(--portal-text-tertiary, var(--ui-text-tertiary)); border-bottom: 2px solid transparent; margin-bottom: -1px; transition: color 120ms ease-out; }
.kios-p-tab:hover { color: var(--portal-text-primary, var(--ui-text-primary)); }
.kios-p-tab[aria-selected='true'] { color: var(--portal-text-primary, var(--ui-text-primary)); border-bottom-color: currentColor; }
.kios-p-tab:focus-visible, .kios-p-zeile:focus-visible, .kios-p-knopf:focus-visible, .kios-p-chip:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: 2px; border-radius: 6px; }
.kios-p-teil { display: flex; flex-direction: column; gap: 4px; }
.kios-p-kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
.kios-p-kachel { all: unset; box-sizing: border-box; cursor: pointer; display: flex; flex-direction: column; min-width: 0;
  position: relative; border-radius: 12px; overflow: hidden; background: var(--portal-surface-card, var(--ui-surface, #fff));
  box-shadow: 0 0 0 1px var(--portal-border-subtle, rgba(127,127,127,.18));
  transition: box-shadow 160ms ease-out, transform 160ms ease-out; }
.kios-p-vorschau { position: relative; aspect-ratio: 16 / 10; overflow: hidden;
  background: var(--portal-surface-control, rgba(127,127,127,.08));
  border-bottom: 1px solid var(--portal-border-subtle, rgba(127,127,127,.18)); }
.kios-p-vorschau-ersatz { position: absolute; inset: 0; display: grid; place-items: center; font-size: 28px;
  color: var(--portal-text-tertiary, var(--ui-text-tertiary)); }
.kios-p-vorschau-rahmen { position: absolute; top: 0; left: 0; width: calc(400% + 24px); height: 400%; border: 0;
  /* +24px: die Scrollleiste der Seite liegt außerhalb der Kachel */ transform: scale(.25); transform-origin: 0 0;
  pointer-events: none; opacity: 0; transition: opacity 240ms ease-out; }
.kios-p-vorschau-rahmen.geladen { opacity: 1; }
.kios-p-oeffnen { position: absolute; top: 8px; right: 8px; width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center;
  background: var(--portal-surface-elevated, rgba(255,255,255,.92)); color: var(--portal-text-primary, var(--ui-text-primary));
  box-shadow: 0 1px 3px rgba(0,0,0,.12); opacity: 0; transform: translateY(-2px); transition: opacity 140ms ease-out, transform 140ms ease-out; }
.kios-p-kachel:hover { box-shadow: 0 0 0 1px var(--portal-border-strong, rgba(127,127,127,.35)), 0 8px 20px -10px rgba(9,26,33,.3); transform: translateY(-1px); }
.kios-p-kachel:hover .kios-p-oeffnen, .kios-p-kachel:focus-visible .kios-p-oeffnen { opacity: 1; transform: none; }
.kios-p-kachel:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: 3px; }
.kios-p-kachel-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 10px 12px 12px; }
.kios-p-kachel-titel { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (prefers-reduced-motion: reduce) { .kios-p-kachel, .kios-p-oeffnen, .kios-p-vorschau-rahmen { transition: none; } }
@media (max-width: 639.98px) {
  .kios-p-kacheln { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .kios-p-oeffnen { display: none; }
}
@media (max-width: 639.98px) {
  .kios-p-wrap { padding: 24px 18px 48px; gap: 22px; }
  .kios-p-tabs { overflow-x: auto; scrollbar-width: none; }
  .kios-p-tabs nav { flex-wrap: nowrap !important; gap: 18px !important; }
  .kios-p-tab { white-space: nowrap; flex-shrink: 0; }
  .kios-p-handy { display: none !important; }
  .kios-p-kopfknopf span.kios-p-kopftext { display: none; }
}
.kios-p-h2 { margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); }
.kios-p-ap { display: flex; flex-direction: column; gap: 2px; padding: 14px 0; border-top: 1px solid var(--portal-border-subtle, rgba(127,127,127,.18)); }
.kios-p-ap:first-of-type { border-top: 0; padding-top: 0; }
.kios-p-kopf { display: flex; align-items: center; gap: 14px; }
.kios-p-marke { flex-shrink: 0; width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; font-size: 14px; font-weight: 700;
  background: var(--portal-surface-brand-card, color-mix(in srgb, var(--ui-accent) 14%, transparent)); color: var(--portal-text-brand, var(--ui-accent)); }
.kios-p-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.kios-p-name { font-size: 15px; font-weight: 600; }
.kios-p-neben { font-size: 12px; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kios-p-knopf { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px;
  font-size: 13px; font-weight: 500; min-height: 32px; background: var(--portal-surface-control, rgba(127,127,127,.08)); transition: background-color 120ms ease-out; white-space: nowrap; }
.kios-p-knopf:hover { background: var(--portal-surface-control-hover, rgba(127,127,127,.16)); }
.kios-p-kopfknopf:disabled { opacity: .6; cursor: progress; }
.kios-p-liste { display: flex; flex-direction: column; margin-left: 54px; margin-top: 6px; }
.kios-p-zeile { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 12px; padding: 8px 8px; margin: 0 -8px; border-radius: 8px; transition: background-color 120ms ease-out; }
.kios-p-zeile:hover { background: var(--portal-surface-row-hover, rgba(127,127,127,.1)); }
.kios-p-zeile-mit { display: flex; align-items: center; gap: 4px; }
.kios-p-zeile-mit > :first-child { flex: 1; min-width: 0; }
.kios-p-heben { all: unset; box-sizing: border-box; cursor: pointer; flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px;
  height: 28px; min-width: 28px; justify-content: center; padding: 0 6px; border-radius: 8px; font-size: 12px;
  color: var(--portal-text-tertiary, var(--ui-text-tertiary)); transition: background-color 120ms ease-out, color 120ms ease-out; }
.kios-p-heben:hover { background: var(--portal-surface-row-hover, rgba(127,127,127,.1)); color: var(--portal-text-primary, var(--ui-text-primary)); }
.kios-p-heben:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: 1px; }
.kios-p-heben.empfohlen { font-weight: 600; color: var(--portal-text-brand, var(--ui-accent)); }
.kios-p-pfeil { flex-shrink: 0; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); opacity: 0; transition: opacity 120ms ease-out; }
.kios-p-zeile:hover .kios-p-pfeil, .kios-p-zeile:focus-visible .kios-p-pfeil { opacity: 1; }
.kios-p-symbol { flex-shrink: 0; width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; font-size: 16px;
  background: var(--portal-surface-control, rgba(127,127,127,.08)); color: var(--portal-text-secondary, var(--ui-text-secondary)); }
.kios-gelernt { display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 500;
  color: var(--portal-text-tertiary, var(--ui-text-tertiary)); box-shadow: inset 0 0 0 1px var(--portal-sidebar-agent-rule, rgba(127,127,127,.25)); }
.kios-gelernt .codicon { font-size: 11px !important; }
.kios-gelernt-klein { padding: 0; background: none; margin-right: 4px; vertical-align: -1px; }
.kios-p-zahl { font-size: 12px; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); font-variant-numeric: tabular-nums; white-space: nowrap; }
.kios-p-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.kios-p-suche { box-sizing: border-box; flex: 1 1 220px; min-width: 0; padding: 8px 12px; border-radius: 8px; font: inherit; font-size: 13px; color: inherit;
  border: 1px solid var(--portal-border-subtle, rgba(127,127,127,.25)); background: transparent; }
.kios-p-suche:focus { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: 0; }
.kios-p-chip { all: unset; box-sizing: border-box; min-height: 0; cursor: pointer; padding: 5px 11px; border-radius: 999px; font-size: 12px; background: var(--portal-surface-control, rgba(127,127,127,.08)); transition: background-color 120ms ease-out; }
.kios-p-chip:hover { background: var(--portal-surface-control-hover, rgba(127,127,127,.16)); }
.kios-p-chip[aria-pressed='true'] { background: var(--portal-surface-brand-card, color-mix(in srgb, var(--ui-accent) 16%, transparent)); color: var(--portal-text-brand, var(--ui-accent)); font-weight: 600; }
.kios-p-warn { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; font-size: 13px;
  background: color-mix(in srgb, #E0A100 14%, transparent); }
.kios-p-leer { padding: 28px 0; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); font-size: 13px; }
.kios-p-fuss { font-size: 12px; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); }
.kios-p-version { margin-top: 8px; }
.kios-p-fuss button { all: unset; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
`

// Sichtbare Marke für Skills, die Hermes selbst angelegt hat (created_by=agent, Cockpit-Feld `gelernt`).
function GelerntMarke({ klein }) {
  return h('span', { className: klein ? 'kios-gelernt kios-gelernt-klein' : 'kios-gelernt', title: 'Von Hermes selbst gelernt' },
    h(Codicon, { name: 'sparkle' }), klein ? null : 'gelernt')
}

function PZeile({ titel, neben, vorne, rechts, symbol = 'arrow-right', hilfe, onClick, aktion }) {
  const knopf = h('button', { type: 'button', className: 'kios-p-zeile', onClick },
    vorne,
    h('span', { className: 'kios-p-text' },
      h('span', { style: { fontWeight: 600 } }, titel),
      neben && h('span', { className: 'kios-p-neben' }, neben)),
    rechts,
    h(Codicon, { name: symbol, className: 'kios-p-pfeil' }))
  const zeile = hilfe ? tipp(hilfe, knopf, { side: 'bottom', align: 'start', collisionPadding: 12 }) : knopf
  // Zweite Aktion neben der Zeile, nicht darin (kein Knopf im Knopf).
  return aktion ? h('div', { className: 'kios-p-zeile-mit' }, zeile, aktion) : zeile
}

// Backlog #4 (16.12.): eigenen Skill ins Firmenwissen heben. Neuer Chat mit dem Agenten, dem der Skill gehört;
// der Auftrag steht im Feld, abschicken bleibt beim Nutzer. Der Agent nutzt skill_promote und fragt nach dem Ziel.
function skillHeben(x) {
  const text = `Heb meinen Skill „${x.name}“ ins Firmenwissen (Werkzeug skill_promote). Frag mich vorher, ob er in einen geteilten Arbeitsplatz oder in eine Firmen-Kategorie soll, und zeig mir, was du dabei änderst.`
  return entwurfImNeuenChat(text, 'Skill teilen', agentFuer(x))
}
function HebenKnopf({ x }) {
  const empfohlen = !!x.teilen_empfohlen
  return tipp(empfohlen ? `Oft genutzt: Teil diesen Skill mit deinem Team. Dein Agent fragt, ob für einen Arbeitsplatz oder die ganze Firma.`
    : 'Ins Firmenwissen heben: Dein Agent fragt, ob für einen Arbeitsplatz oder die ganze Firma, und legt den Skill dort ab.',
    h('button', { type: 'button', className: `kios-p-heben${empfohlen ? ' empfohlen' : ''}`, 'aria-label': `${lesbar(x.name)} teilen`, onClick: () => skillHeben(x) },
      h(Codicon, { name: 'cloud-upload' }), empfohlen ? 'Teilen' : null), { side: 'bottom', align: 'end' })
}

function Uebersicht({ st, zu }) {
  const d = st.daten
  if (!d) return h(Laden, { st })
  const fehl = (d.fehllaeufe || []).length
  const aps = d.arbeitsplaetze || []
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 28 } },
    fehl > 0 && h('button', { type: 'button', className: 'kios-p-warn', onClick: () => zu('routinen') },
      h(Codicon, { name: 'warning' }), `${fehl} Automatisierung${fehl > 1 ? 'en sind' : ' ist'} fehlgeschlagen`,
      h('span', { style: { marginLeft: 'auto', fontWeight: 600 } }, 'Ansehen')),
    // Backlog #5 (16.12.): getrennt nach Rolle. VM ohne Rollen-Daten (Server-Plugin älter) → eine Liste wie bisher.
    ...apGruppen(aps).map(([titel, liste, leer]) => h('section', { key: titel, className: 'kios-p-teil' },
      h('h2', { className: 'kios-p-h2' }, titel),
      liste.length === 0 && h('div', { className: 'kios-p-leer' }, leer),
      liste.map(a => h('div', { key: a.slug || a.name, className: 'kios-p-ap' },
        h('div', { className: 'kios-p-kopf' },
          h('span', { className: 'kios-p-marke', 'aria-hidden': true }, kuerzel(a.name)),
          h('div', { className: 'kios-p-text' },
            h('span', { className: 'kios-p-name' }, lesbar(a.name)),
            h('span', { className: 'kios-p-neben' }, [anzahl(a.projekte, 'Projekt', 'Projekte'), anzahl(apSkills(d.skills, a), 'Skill', 'Skills'), a.artefakte ? anzahl(a.artefakte, 'Artefakt', 'Artefakte') : null].filter(Boolean).join(' · '))),
          a.agenten[0] && tipp(`Neuer Chat mit dem Agenten dieses Arbeitsplatzes (${a.agenten[0]}). Er kennt dessen Projekte und Skills.`,
            h('button', { type: 'button', className: 'kios-p-knopf', onClick: () => chatMit(a.agenten[0]) }, h(Codicon, { name: 'comment' }), 'Chat starten'),
            { side: 'bottom', align: 'end' })),
        (a.zuletzt || []).length > 0 && h('div', { className: 'kios-p-liste' }, a.zuletzt.slice(0, 3).map(pr =>
          h(PZeile, { key: pr.name, titel: projektTitel(pr), neben: `zuletzt ${seit(pr.geaendert)}`,
            hilfe: 'Neuer Chat, der den Stand dieses Projekts aufgreift.', onClick: () => weitermachen({ ...pr, ap: a }) }))))))),
    h('div', { className: 'kios-p-fuss' }, `Stand ${seit(d.stand)} · `,
      h('button', { type: 'button', onClick: () => laden(true) }, st.laedt ? 'lädt …' : 'aktualisieren'))
  )
}

function Skills({ st }) {
  const [ebene, setEbene] = useState('alle')
  const [ap, setAp] = useState('')
  const [q, setQ] = useState('')
  const d = st.daten
  if (!d) return h(Laden, { st })
  const aps = [...new Set(d.skills.filter(x => x.arbeitsplatz).map(x => x.arbeitsplatz))].sort()
  const qq = q.trim().toLowerCase()
  const liste = d.skills
    .filter(x => ebene === 'alle' || (ebene === 'gelernt' ? x.gelernt : x.ebene === ebene && !(ebene === 'lokal' && x.gelernt)))
    .filter(x => !ap || x.arbeitsplatz === ap)
    .filter(x => !qq || x.name.toLowerCase().includes(qq) || (x.beschreibung || '').toLowerCase().includes(qq))
    .sort((a, b) => (a.gelernt ? 1 : 0) - (b.gelernt ? 1 : 0) || (b.sessions_30t || 0) - (a.sessions_30t || 0) || a.name.localeCompare(b.name))
  const ebenenName = Object.fromEntries(EBENEN.map(([k, l]) => [k, l]))
  const beschr = x => (x.beschreibung || '').replace(/^\(Dummy\)\s*/, '').split(/\s[—–]\s|\sTrigger:|\.\s/)[0]
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 18 } },
    h('div', { className: 'kios-p-filter' },
      h('input', { className: 'kios-p-suche', type: 'search', placeholder: 'Skill suchen', 'aria-label': 'Skill suchen', value: q, onChange: e => setQ(e.target.value) })),
    h('div', { className: 'kios-p-filter', role: 'group', 'aria-label': 'Herkunft' },
      EBENEN.map(([k, l, t]) => {
        const knopf = h('button', { type: 'button', className: 'kios-p-chip', 'aria-pressed': ebene === k, onClick: () => { setEbene(k); setAp('') } }, l)
        return t ? tipp(t, knopf, { key: k, side: 'bottom' }) : h('span', { key: k }, knopf)
      })),
    ebene === 'arbeitsplatz' && aps.length > 0 && h('div', { className: 'kios-p-filter' }, aps.map(a =>
      h('button', { key: a, type: 'button', className: 'kios-p-chip', 'aria-pressed': ap === a, onClick: () => setAp(ap === a ? '' : a) }, lesbar(a)))),
    liste.length === 0 && h('div', { className: 'kios-p-leer' }, 'Kein Skill passt zur Suche.'),
    h('div', { className: 'kios-p-teil' }, liste.slice(0, 200).map(x =>
      h(PZeile, {
        key: `${x.ebene}:${x.herkunft || ''}:${x.profil}:${x.arbeitsplatz}:${x.name}`,
        titel: lesbar(x.name),
        neben: [x.arbeitsplatz ? lesbar(x.arbeitsplatz) : ebenenName[x.gelernt ? 'gelernt' : x.ebene] || x.ebene, beschr(x)].filter(Boolean).join(' · '),
        rechts: (x.gelernt || x.sessions_30t) ? h('span', { style: { display: 'inline-flex', gap: 8, alignItems: 'center' } },
          x.gelernt && h(GelerntMarke, {}), x.sessions_30t ? h('span', { className: 'kios-p-zahl' }, `${x.sessions_30t}× genutzt`) : null) : null,
        symbol: 'edit',
        hilfe: `Neuer Chat mit ${agentName(agentFuer(x))}, der Skill steht schon im Eingabefeld. Du ergänzt nur noch dein Anliegen.`,
        onClick: () => skillNutzen(x),
        aktion: x.ebene === 'lokal' ? h(HebenKnopf, { x }) : null
      })))
  )
}

// Kachel mit Live-Vorschau: das Artefakt selbst, verkleinert (1/4) in einem Sandbox-Rahmen (SDK, opaker
// Ursprung, lazy). siteOrigin: Das Artefakt behält seinen eigenen Ursprung, sonst lädt es seine relativen
// Dateien (styles.css, app.js) ohne Anmelde-Cookie nicht und die Vorschau zeigt rohes HTML (16.12.). Nicht klickbar/fokussierbar (`inert`), die ganze Kachel öffnet. Bis der Rahmen geladen ist
// — oder wenn das Artefakt keine URL hat — steht ein ruhiges Symbol da.
function Kachel({ a, icon, ctx }) {
  const [geladen, setGeladen] = useState(false)
  const titel = (a.titel || a.slug || '').replace(/\s*\(Dummy\)$/, '')
  return h('button', { type: 'button', className: 'kios-p-kachel', onClick: () => oeffnen(ctx, a.url), 'aria-label': `${titel} öffnen` },
    h('div', { className: 'kios-p-vorschau' },
      h('div', { className: 'kios-p-vorschau-ersatz', 'aria-hidden': true }, h(Codicon, { name: icon })),
      a.url && h('div', { ref: el => { if (el) el.setAttribute('inert', '') }, 'aria-hidden': true },
        h(SandboxedFrame, { src: a.url, siteOrigin: true, title: `Vorschau ${titel}`, className: `kios-p-vorschau-rahmen${geladen ? ' geladen' : ''}`, onLoad: () => setGeladen(true) })),
      h('span', { className: 'kios-p-oeffnen', 'aria-hidden': true }, h(Codicon, { name: 'link-external' }))),
    h('div', { className: 'kios-p-kachel-text' },
      h('span', { className: 'kios-p-kachel-titel' }, titel),
      a.geaendert && h('span', { className: 'kios-p-neben' }, `aktualisiert ${seit(a.geaendert)}`)))
}

function Artefakte({ st, ctx }) {
  const d = st.daten
  if (!d) return h(Laden, { st })
  // Gruppen nach Sichtbarkeit, die Arbeitsplätze einzeln: Wer sieht es? ist die Frage, die zählt.
  const apName = slug => { const a = (d.arbeitsplaetze || []).find(x => x.slug === slug); return lesbar(a ? a.name : slug) }
  const apSlugs = [...new Set(d.artefakte.filter(a => a.ap).map(a => a.ap))].sort((x, y) => apName(x).localeCompare(apName(y)))
  const gruppen = [
    ['Nur für dich', 'lock', d.artefakte.filter(a => !a.ap && a.sichtbarkeit === 'privat')],
    ...apSlugs.map(s => [apName(s), 'organization', d.artefakte.filter(a => a.ap === s)]),
    ['Für die ganze Firma', 'globe', d.artefakte.filter(a => !a.ap && a.sichtbarkeit !== 'privat')]
  ].filter(([, , l]) => l.length)
  if (!gruppen.length) return h('div', { className: 'kios-p-leer' }, 'Noch keine Artefakte. Bitte deinen Agenten zum Beispiel: „Mach daraus ein Dashboard.“')
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 32 } }, gruppen.map(([titel, icon, liste]) =>
    h('section', { key: titel, className: 'kios-p-teil' },
      h('h2', { className: 'kios-p-h2' }, titel),
      h('div', { className: 'kios-p-kacheln' }, liste.map(a => h(Kachel, { key: a.slug, a, icon, ctx }))))))
}

function Routinen({ st, ctx }) {
  const d = st.daten
  if (!d) return h(Laden, { st })
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 18 } },
    (d.fehllaeufe || []).map((f, i) => h('div', { key: `f${i}`, className: 'kios-p-warn', style: { cursor: 'default' } },
      h(Codicon, { name: 'warning' }), `${f.job}: ${f.fehler} (${seit(f.zeit)})`)),
    h('section', { className: 'kios-p-teil' },
      h('div', { style: { display: 'flex', alignItems: 'center', marginBottom: 8 } },
        h('h2', { className: 'kios-p-h2', style: { margin: 0, flex: 1 } }, 'Läuft regelmäßig von selbst'),
        h('button', { type: 'button', className: 'kios-p-knopf', onClick: () => ctx.runAction('nav.cron') }, 'Bearbeiten')),
      d.automatisierungen.length === 0 && h('div', { className: 'kios-p-leer' }, 'Noch keine Automatisierungen.'),
      d.automatisierungen.map(j => h(PZeile, {
        key: `${j.profil}:${j.name}`, titel: j.name,
        neben: [j.klartext, j.arbeitsplatz ? lesbar(j.arbeitsplatz) : (j.profil === 'default' ? 'persönlich' : j.profil)].filter(Boolean).join(' · '),
        vorne: h('span', { className: 'kios-p-symbol', 'aria-hidden': true }, h(Codicon, { name: 'clock' })),
        rechts: h('span', { className: 'kios-p-zahl' }, j.pausiert ? 'pausiert' : `nächster Lauf ${seit(j.naechster)}`),
        onClick: () => ctx.runAction('nav.cron')
      }))))
}

const BEREICH_SYMBOL = { 'Wiki': 'book', 'Geteilte Arbeitsplätze': 'organization', 'Meine Arbeitsplätze': 'lock', 'Apps': 'tools' }

function Aufbau() {
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 28 } },
    h('section', { className: 'kios-p-teil' },
      h('h2', { className: 'kios-p-h2' }, 'Die Bereiche deines KI-OS'),
      BEREICHE.map(([n, k, t]) => tipp(t,
        h('div', { className: 'kios-p-zeile', tabIndex: 0, style: { cursor: 'help' } },
          h('span', { className: 'kios-p-symbol', 'aria-hidden': true }, h(Codicon, { name: BEREICH_SYMBOL[n] || 'folder' })),
          h('span', { className: 'kios-p-text' }, h('span', { style: { fontWeight: 600 } }, n), h('span', { className: 'kios-p-neben' }, k))),
        { key: n, side: 'bottom', align: 'start' }))),
    h('section', { className: 'kios-p-teil' },
      h('h2', { className: 'kios-p-h2' }, 'In jedem Arbeitsplatz'),
      h('div', { className: 'kios-p-filter' }, AP_ORDNER.map(([n, t]) =>
        tipp(t, h('span', { className: 'kios-p-chip', tabIndex: 0, style: { cursor: 'help' } }, n), { key: n, side: 'bottom' })))),
    h('section', { className: 'kios-p-teil' },
      h('h2', { className: 'kios-p-h2' }, 'Einfach ausprobieren'),
      h('div', { className: 'kios-p-filter' }, STARTER.map(([l, t]) =>
        h('button', { key: l, type: 'button', className: 'kios-p-chip', onClick: () => entwurfImNeuenChat(t, l) }, l))))
  )
}

// --- Auf dem Handy: QR-Code → Anleitungsseite für die Hermes-App ------------------------------------
// Dauerhaft, aber leise: Link rechts in der Reiterzeile von „Mein KI-OS“ und ⌘K. Den Code erzeugt das
// Backend lokal (python-qrcode); die Adresse liefert handyAdresse() (Webapp: eigene, Desktop-App: verbundene VM).
// Der Code führt auf HANDY_ROUTE (über ?kios=handy, siehe register): Store-Knopf fürs eigene Gerät, Adresse
// zum Kopieren, Webapp als Ausweg. Die native App zeigt keine Desktop-Plugins (Befund 18.12., Wissen
// Produktentwicklung hermes-mobile-app.md) — darum Anleitung statt Oberfläche.
const HANDY_ROUTE = '/ki-os-handy'
const HANDY_PARAM = 'kios=handy'
const STORES = {
  ios: { label: 'Im App Store laden', url: 'https://apps.apple.com/app/id6807440627', min: 'ab iOS 26' },
  android: { label: 'Bei Google Play laden', url: 'https://play.google.com/store/apps/details?id=ai.nousresearch.hermes.mobile', min: 'ab Android 9' }
}
const handy = { offen: false, subs: new Set() }
function handyOeffnen(an) { handy.offen = an; handy.subs.forEach(fn => fn(an)) }
// Adresse der VM, auf die das Handy soll: in der Webapp die eigene (https), in der Desktop-App die der
// verbundenen VM (host.connections, kind remote). „Dieses Gerät“ hat keine → kein Knopf.
async function handyAdresse() {
  if (typeof location !== 'undefined' && location.protocol === 'https:') return location.origin
  if (typeof host.connections !== 'function') return null
  try {
    const aktiv = aktiveQuelle()
    const r = ((await host.connections()) || []).find(c => c.kind === 'remote' && c.id === aktiv)
    const u = r && r.url ? new URL(r.url) : null
    return u && u.protocol === 'https:' ? u.origin : null
  } catch (e) { return null }
}
function useHandyAdresse() {
  const aktiv = useValue(host.state.connectionId)
  const [adresse, setAdresse] = useState(null)
  useEffect(() => { let weg = false; handyAdresse().then(a => { if (!weg) setAdresse(a) }); return () => { weg = true } }, [aktiv])
  return adresse
}

function geraet() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || ''
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return null
}

// Bezeichnungen wie in der App (nur englisch, auch auf deutschen Handys — kein deutsches Sprachpaket für die
// App-Texte; Stand Android 19.12.2026, am Gerät durchgegangen). Deutsch sind nur Systemdialoge (Android „Zulassen“, iOS „Erlauben“ — iOS ungeprüft) und Google.
const appKnopf = t => h('b', { style: { fontWeight: 600, color: 'var(--portal-text-primary, var(--ui-text-primary))' } }, `„${t}“`)

function HandySeite() {
  const g = geraet()
  const stores = g ? [STORES[g]] : [STORES.ios, STORES.android]
  const adresse = location.origin
  const [push, setPush] = useState(false)
  useEffect(() => {
    if (!REST) return
    REST(`/handy-qr?url=${encodeURIComponent(adresse)}`).then(d => setPush(!!(d && d.push))).catch(() => {})
  }, [])
  const text = (...teile) => h('div', { className: 'kios-p-fuss', style: { fontSize: 13, lineHeight: 1.55 } }, ...teile)
  const schritt = (n, titel, ...inhalt) => h('div', { style: { display: 'flex', gap: 14 } },
    h('div', { className: 'kios-p-marke', style: { width: 32, height: 32, borderRadius: 999, fontSize: 13 } }, String(n)),
    h('div', { className: 'kios-p-text', style: { gap: 8, paddingTop: 5 } }, h('div', { className: 'kios-p-name' }, titel), ...inhalt))
  return h('div', { className: 'kios-p' },
    h('style', {}, SEITE_CSS),
    h('div', { className: 'kios-p-wrap', style: { maxWidth: 560 } },
      h('div', {},
        h('h1', { className: 'kios-p-h1' }, 'KI-OS auf dem Handy'),
        h('p', { className: 'kios-p-fuss', style: { fontSize: 14, marginTop: 10, lineHeight: 1.55 } },
          'Mit der App „Hermes Agent“ chattest du unterwegs mit deinen Agenten und bekommst Rückfragen und Ergebnisse als Mitteilung. Die App gibt es nur auf Englisch, die Knöpfe stehen hier so, wie du sie dort siehst.')),
      schritt(1, 'App installieren',
        h('div', { className: 'kios-p-filter' }, stores.map(s =>
          h('a', { key: s.url, className: 'kios-p-knopf', href: s.url, target: '_blank', rel: 'noopener noreferrer' },
            h(Codicon, { name: 'cloud-download' }), s.label))),
        h('div', { className: 'kios-p-fuss' }, stores.map(s => s.min).join(' · '))),
      schritt(2, 'Server verbinden',
        text('App öffnen, ', appKnopf('Connect to a Self-Hosted Server'), ' antippen. Bei ', appKnopf('Address'), ' diese Adresse einfügen:'),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, background: 'var(--portal-surface-control, rgba(127,127,127,.08))' } },
          h('span', { style: { flex: 1, minWidth: 0, overflowWrap: 'anywhere', userSelect: 'all', fontWeight: 600 } }, adresse),
          h(CopyButton, { text: adresse, label: 'Adresse kopieren' })),
        text('Ohne Port, auch wenn die App „:9120“ vorschlägt. Bei ', appKnopf('Name'), ' kannst du „KI-OS“ eintragen. ', appKnopf('Method'), ' stellt sich von selbst auf ', appKnopf('Browser'), '. Dann ', appKnopf('Connect'), '.')),
      schritt(3, 'Anmelden',
        text('Es öffnet sich ein Fenster mit der Anmeldung deiner Firma. Melde dich dort an, auch wenn du im Handy-Browser schon angemeldet bist: E-Mail, Passwort und gegebenenfalls die Bestätigung. Ein Konto bei Nous Research brauchst du nicht.')),
      schritt(4, 'In die App wechseln',
        text('Danach zeigt dasselbe Fenster kurz KI-OS, wie du es aus dem Browser kennst. Dort nichts tun, sondern unten ', appKnopf('Continue'), ' antippen.'),
        text('Bei ', appKnopf('Choose Agents'), ' alle eingeschaltet lassen und ', appKnopf('Continue'), '. Jetzt siehst du deine Agenten mit ihren Chats, einen neuen Chat startest du mit dem Stift unten rechts.')),
      push && schritt(5, 'Mitteilungen einschalten',
        text('Zahnrad oben links → ', appKnopf('Notifications'), ' → ', appKnopf('Allow notifications'), g === 'ios' ? '. Die Frage des iPhones mit ' : '. Die Frage von Android mit ', appKnopf(g === 'ios' ? 'Erlauben' : 'Zulassen'), ' bestätigen.'),
        text('Weiter unten bei ', appKnopf('Instances'), ' deinen Server antippen → ', appKnopf('Set up notifications'), ' → ', appKnopf('Set up'), '. Mit ', appKnopf('Send Test'), ' prüfst du, ob es ankommt.')),
      h('div', { className: 'kios-p-fuss', style: { borderTop: '1px solid var(--portal-border-subtle, rgba(127,127,127,.18))', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10, lineHeight: 1.55 } },
        h('div', {}, 'In der App siehst du deine Chats, Agenten und Automatisierungen. „Mein KI-OS“ gibt es nur hier im Browser und in der Desktop-App.'),
        h('div', {}, 'App lässt sich nicht installieren? Dann arbeite hier im Browser weiter und lege die Seite über das Browsermenü auf den Startbildschirm.')),
      h('div', {}, h('button', { type: 'button', className: 'kios-p-knopf', onClick: () => host.navigate(ROUTE) },
        h(Codicon, { name: 'globe' }), 'Im Browser weiter'))))
}

function HandyDialog() {
  const [offen, setOffen] = useState(handy.offen)
  const [qr, setQr] = useState(null)
  const adresse = useHandyAdresse()
  useEffect(() => { handy.subs.add(setOffen); return () => handy.subs.delete(setOffen) }, [])
  useEffect(() => { setQr(null) }, [adresse])
  useEffect(() => {
    if (!offen || qr || !REST || !adresse) return
    // VM vor 1.0.15 (Desktop-App aus hermes-plugins ist neuer als die VM): kennt ?kios=handy nicht und lehnt ab →
    // Code auf die Webapp wie bisher, die Anleitungsseite gibt es dort noch nicht.
    const holen = url => REST(`/handy-qr?url=${encodeURIComponent(url)}`)
    holen(`${adresse}/?${HANDY_PARAM}`)
      .then(d => (d && d.fehler) ? holen(adresse).then(alt => ({ ...alt, ohneAnleitung: true })) : d)
      .then(setQr).catch(e => setQr({ fehler: String((e && e.message) || e) }))
  }, [offen, qr, adresse])
  const schritte = [
    ['App „Hermes Agent“ laden', 'App Store ab iOS 26, Google Play ab Android 9'],
    ['Server verbinden', '„Connect to a Self-Hosted Server“, Adresse einfügen, „Connect“'],
    ['Anmelden', 'mit deinem Firmenkonto, danach unten „Continue“'],
    ...(qr && qr.push ? [['Mitteilungen einschalten', 'Zahnrad → „Notifications“, auf der Seite Schritt für Schritt']] : [])
  ]
  return h(Dialog, { open: offen, onOpenChange: handyOeffnen },
    h(DialogContent, { style: { maxWidth: 560 } },
      h(DialogHeader, {},
        h(DialogTitle, {}, 'Auf dem Handy'),
        h(DialogDescription, {}, qr && qr.ohneAnleitung
          ? 'Code mit der Handykamera scannen und anmelden. Dieses KI-OS zeigt die Anleitung erst nach dem nächsten Update, die Schritte stehen hier.'
          : 'Code mit der Handykamera scannen. Die Seite führt dich durch die Einrichtung.')),
      h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24, padding: '8px 0 4px' } },
        h('div', { style: { flexShrink: 0, margin: '0 auto' } },
          !qr && h('div', { style: { width: 200, height: 200, display: 'grid', placeItems: 'center', textAlign: 'center', fontSize: 12, opacity: 0.6 } },
            adresse ? 'Code wird erstellt …' : 'Nur mit einer verbundenen KI-OS-VM möglich.'),
          qr && qr.svg && h('img', { alt: `QR-Code für ${qr.url}`, width: 200, height: 200, style: { display: 'block', background: '#fff', borderRadius: 12, padding: 8 },
            src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}` }),
          qr && qr.fehler && h('div', { style: { width: 200, fontSize: 13 } }, `QR-Code nicht verfügbar: ${qr.fehler}`)),
        h('ol', { style: { flex: '1 1 220px', minWidth: 0, margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 14 } },
          schritte.map(([titel, text], i) => h('li', { key: titel, style: { display: 'flex', gap: 10 } },
            h('span', { style: { flexShrink: 0, width: 22, height: 22, borderRadius: 999, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600,
              background: 'var(--portal-surface-brand-card, color-mix(in srgb, var(--ui-accent) 14%, transparent))', color: 'var(--portal-text-brand, var(--ui-accent))' } }, String(i + 1)),
            h('span', { style: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13 } },
              h('span', { style: { fontWeight: 600 } }, titel),
              h('span', { style: { opacity: 0.7 } }, text)))))),
      h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 12, opacity: 0.75,
        borderTop: '1px solid var(--portal-border-subtle, rgba(127,127,127,.18))', paddingTop: 12 } },
        h('span', {}, 'In der App gibt es kein „Mein KI-OS“, Chats und Agenten sind dieselben.'),
        adresse && h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
          h('span', { style: { userSelect: 'all' } }, adresse.replace(/^https:\/\//, '')),
          h(CopyButton, { text: adresse, label: 'Adresse kopieren' })))))
}

const REITER = [
  ['start', 'Übersicht'], ['skills', 'Skills'], ['artefakte', 'Artefakte'], ['routinen', 'Automatisierungen'], ['aufbau', 'So funktioniert’s']
]

function makePage(ctx) {
  return function KiOsPage() {
    const st = useDaten()
    const handyAdr = useHandyAdresse()
    const [reiter, setReiter] = useState(() => ctx.storage.get('reiter', 'start'))
    const zu = r => { setReiter(r); ctx.storage.set('reiter', r) }
    let inhalt
    if (reiter === 'skills') inhalt = h(Skills, { st })
    else if (reiter === 'artefakte') inhalt = h(Artefakte, { st, ctx })
    else if (reiter === 'routinen') inhalt = h(Routinen, { st, ctx })
    else if (reiter === 'aufbau') inhalt = h(Aufbau, {})
    else inhalt = h(Uebersicht, { st, zu })
    return h('div', { className: 'kios-p' },
      h('style', {}, SEITE_CSS),
      h('div', { className: 'kios-p-wrap' },
        h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' } },
          h('h1', { className: 'kios-p-h1', style: { flex: 1 } }, 'Mein KI-OS'),
          h(Quelle, {}),
          ['problem'].map(art => tipp(HILFE[art].hilfe,
            h('button', { type: 'button', className: 'kios-p-knopf kios-p-kopfknopf', 'aria-label': HILFE[art].titel, onClick: () => hilfeStarten(art) },
              h(Codicon, { name: HILFE[art].symbol }), h('span', { className: 'kios-p-kopftext' }, HILFE[art].titel)),
            { key: art, side: 'bottom', align: 'end' }))),
        h(UpdateHinweis, { st }),
        h('div', { className: 'kios-p-tabs' },
          h('nav', { role: 'tablist', 'aria-label': 'Bereiche', style: { display: 'flex', gap: 22, flexWrap: 'wrap' } }, REITER.map(([k, l]) =>
            h('button', { key: k, type: 'button', role: 'tab', className: 'kios-p-tab', 'aria-selected': reiter === k, onClick: () => zu(k) }, l))),
          handyAdr && h('button', { type: 'button', className: 'kios-p-tab kios-p-handy', style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }, onClick: () => handyOeffnen(true) },
            h(Codicon, { name: 'device-mobile' }), 'Auf dem Handy')),
        inhalt,
        h(VersionZeile, { st }),
        h(HandyDialog, {})))
  }
}

// --- Rechte Leiste „KI-OS“: Reiter neben „Files“ -----------------------------------------------
// Wenig Text, klare Zeilen: Begrüßung, Weitermachen, Arbeitsplätze, Skills. Ganze Zeile ist die
// Schaltfläche; Erklärungen stehen im Tooltip, nicht im Fließtext. Farben/Schriften nur über die
// Design-Tokens der App (Fallbacks dahinter), Symbole über Codicon (im Portal Pixel-Icons der App).
const LEISTE_CSS = `
.kios-l-rahmen { height: 100%; display: flex; flex-direction: column; font-size: 13px;
  color: var(--portal-text-primary, var(--ui-text-primary)); }
.kios-l { flex: 1; min-height: 0; overflow-y: auto; box-sizing: border-box; padding: 20px 14px 24px;
  display: flex; flex-direction: column; gap: 26px; }
.kios-l-gruss { margin: 0 6px; font-family: var(--portal-font-display, inherit); font-weight: var(--portal-weight-display, 400);
  letter-spacing: var(--portal-tracking-display, -1px); font-size: var(--portal-sidebar-wordmark-size, 2rem);
  line-height: var(--portal-sidebar-wordmark-line, 2.25rem); text-wrap: balance; }
.kios-l-teil { display: flex; flex-direction: column; gap: 2px; }
.kios-l-titel { margin: 0 6px 6px; font-size: 12px; font-weight: 600; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); }
.kios-l-zeile { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 10px; width: 100%;
  padding: 7px 6px; border-radius: 8px; cursor: pointer; transition: background-color 120ms ease-out; }
.kios-l-zeile:hover { background: var(--portal-surface-row-hover, rgba(127,127,127,.1)); }
.kios-l-zeile:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: -2px; }
.kios-l-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.kios-l-haupt { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kios-l-neben { font-size: 12px; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kios-l-pfeil { flex-shrink: 0; font-size: 14px; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); opacity: 0; transition: opacity 120ms ease-out; }
.kios-l-zeile:hover .kios-l-pfeil, .kios-l-zeile:focus-visible .kios-l-pfeil { opacity: 1; }
.kios-l-marke { flex-shrink: 0; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center;
  font-size: 12px; font-weight: 700; letter-spacing: .02em;
  background: var(--portal-surface-brand-card, color-mix(in srgb, var(--ui-accent) 14%, transparent));
  color: var(--portal-text-brand, var(--ui-accent)); }
.kios-l-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 6px; }
.kios-l-chip { all: unset; cursor: pointer; padding: 5px 10px; border-radius: 999px; font-size: 12px;
  background: var(--portal-surface-control, rgba(127,127,127,.08)); transition: background-color 120ms ease-out; }
.kios-gelernt { display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 500;
  color: var(--portal-text-tertiary, var(--ui-text-tertiary)); box-shadow: inset 0 0 0 1px var(--portal-sidebar-agent-rule, rgba(127,127,127,.25)); }
.kios-gelernt .codicon { font-size: 11px !important; }
.kios-gelernt-klein { padding: 0; background: none; margin-right: 4px; vertical-align: -1px; }
.kios-l-chip-gelernt { background: transparent; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); box-shadow: inset 0 0 0 1px var(--portal-sidebar-agent-rule, rgba(127,127,127,.25)); }
.kios-l-chip-gelernt .kios-gelernt { color: inherit; }
.kios-l-chip:hover { background: var(--portal-surface-control-hover, rgba(127,127,127,.16)); }
.kios-l-chip:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: 1px; }
.kios-l-warn { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 8px; margin: 0 6px;
  padding: 8px 10px; border-radius: 8px; font-size: 12px;
  background: color-mix(in srgb, #E0A100 14%, transparent); }
.kios-l-fussleiste { flex-shrink: 0; padding: 6px 8px 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
  border-top: 1px solid var(--portal-border-subtle, rgba(127,127,127,.18)); }
.kios-l-fuss { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 9px 8px; border-radius: 8px; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  color: var(--portal-text-secondary, var(--ui-text-secondary)); transition: background-color 120ms ease-out, color 120ms ease-out; }
.kios-l-fuss:hover { background: var(--portal-surface-row-hover, rgba(127,127,127,.1)); color: var(--portal-text-primary, var(--ui-text-primary)); }
.kios-l-fuss:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: -2px; }
`

function kuerzel(name) {
  const w = lesbar(name).split(/\s+/).filter(x => x && !/^(und|der|die|das)$/i.test(x))
  return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase()
}

function Zeile({ titel, neben, vorne, symbol = 'arrow-right', hilfe, onClick }) {
  const knopf = h('button', { type: 'button', className: 'kios-l-zeile', onClick, 'aria-label': hilfe ? `${titel}. ${hilfe}` : titel },
    vorne,
    h('span', { className: 'kios-l-text' },
      h('span', { className: 'kios-l-haupt' }, titel),
      neben && h('span', { className: 'kios-l-neben' }, neben)),
    h(Codicon, { name: symbol, className: 'kios-l-pfeil' }))
  return hilfe ? tipp(hilfe, knopf, { side: 'bottom', align: 'start', collisionPadding: 12 }) : knopf
}

function Leiste() {
  const st = useDaten()
  const d = st.daten
  if (!d) return h('div', { className: 'kios-l' }, h('style', {}, LEISTE_CSS), h(Laden, { st }))
  const fehl = (d.fehllaeufe || []).length
  const aps = d.arbeitsplaetze || []
  const weiter = aps.flatMap(a => (a.zuletzt || []).map(pr => ({ ...pr, ap: a }))).sort((x, y) => y.geaendert - x.geaendert).slice(0, 3)
  const skills = topSkills(d.skills, 5)

  // Rahmen: oben der scrollende Inhalt, unten fest die Fußleiste (Hilfe immer sichtbar).
  return h('div', { className: 'kios-l-rahmen' },
    h('style', {}, LEISTE_CSS),
    h('div', { className: 'kios-l' },
    h('h2', { className: 'kios-l-gruss' }, begruessung(d)),
    fehl > 0 && h('button', { type: 'button', className: 'kios-l-warn', onClick: () => host.navigate(ROUTE) },
      h(Codicon, { name: 'warning' }),
      `${fehl} Automatisierung${fehl > 1 ? 'en' : ''} fehlgeschlagen`),
    weiter.length > 0 && h('section', { className: 'kios-l-teil' },
      h('h3', { className: 'kios-l-titel' }, 'Weitermachen'),
      weiter.map(pr => h(Zeile, {
        key: pr.ap.name + pr.name, titel: projektTitel(pr), neben: `${lesbar(pr.ap.name)} · ${seit(pr.geaendert)}`,
        hilfe: 'Neuer Chat mit dem Agenten des Arbeitsplatzes, der den Stand dieses Projekts aufgreift.',
        onClick: () => weitermachen(pr)
      }))),
    aps.length > 0 && h('section', { className: 'kios-l-teil' },
      h('h3', { className: 'kios-l-titel' }, 'Arbeitsplätze'),
      aps.map(a => h(Zeile, {
        key: a.slug || a.name, titel: lesbar(a.name),
        neben: `${anzahl(a.projekte, 'Projekt', 'Projekte')} · ${anzahl(apSkills(d.skills, a), 'Skill', 'Skills')}`,
        vorne: h('span', { className: 'kios-l-marke', 'aria-hidden': true }, kuerzel(a.name)),
        symbol: a.agenten[0] ? 'comment' : 'arrow-right',
        hilfe: a.agenten[0] ? `Chat mit dem Agenten dieses Arbeitsplatzes (${a.agenten[0]}). Er kennt dessen Projekte und Skills.` : 'Arbeitsplatz ohne eigenen Agenten.',
        onClick: () => a.agenten[0] ? chatMit(a.agenten[0]) : host.navigate(ROUTE)
      }))),
    skills.length > 0 && h('section', { className: 'kios-l-teil' },
      h('h3', { className: 'kios-l-titel' }, 'Skills'),
      h('div', { className: 'kios-l-chips' }, skills.map(x =>
        tipp((x.gelernt ? 'Von Hermes im Hintergrund gelernt, ohne dass jemand gefragt hat. ' : '') + (x.beschreibung ? x.beschreibung.replace(/^\(Dummy\)\s*/, '') : 'Fertiger Ablauf deines Agenten.'),
          h('button', { type: 'button', className: x.gelernt ? 'kios-l-chip kios-l-chip-gelernt' : 'kios-l-chip', onClick: () => skillNutzen(x) },
            x.gelernt && h(GelerntMarke, { klein: true }), lesbar(x.name)),
          { key: x.name, side: 'bottom', align: 'start', collisionPadding: 12 }))))),
    h('div', { className: 'kios-l-fussleiste' },
      h('button', { type: 'button', className: 'kios-l-fuss', onClick: () => host.navigate(ROUTE) },
        h(Codicon, { name: 'book' }), 'Mein KI-OS'),
      ['problem'].map(art => tipp(HILFE[art].hilfe,
        h('button', { type: 'button', className: 'kios-l-fuss', onClick: () => hilfeStarten(art) },
          h(Codicon, { name: HILFE[art].symbol }), art === 'feedback' ? 'Feedback' : HILFE[art].titel),
        { key: art, side: 'top', align: 'start', collisionPadding: 12 }))))
}

// --- Einstieg in neuer Unterhaltung ----------------------------------------------------------
const pill = s.chip(false)
// --- Session abschließen (B13) --------------------------------------------------------------------
// In der Aktionsleiste des Eingabefelds (vor Modell-Pill und Senden) ein leiser Icon-Knopf „Session abschließen“
// — nicht mehr als eigene Zeile darüber: die machte die Eingabe zu hoch (Rückmeldung Team 15.12.). Ein Klick schickt den
// Grundausstattungs-Skill `session-abschliessen` im selben Chat ab — er legt Entscheidungen, Fakten und
// offene Punkte sofort an ihrem Ort im KI-OS ab (kein Entwurf, 12.12.). Ab 70 % Kontext wird der Knopf
// zur Erinnerung, bevor Hermes komprimiert. Je Chat nur einmal erinnern, nach dem Klick nicht mehr.
const ABSCHLUSS_SKILL = 'session-abschliessen'
// Fehlt der verwaltete Skill auf der VM (Schicht skills noch nicht gelaufen), ruft der Knopf ins Leere. Dann:
// ein gleichwertiger Skill (`sichern`, geteilt im Wiki) oder die ausgeschriebene Bitte. Ohne Daten (noch nicht
// geladen) bleibt es beim Skill — das ist der Normalfall.
const ABSCHLUSS_ERSATZ = ['sichern']
const ABSCHLUSS_TEXT = 'Schließ diese Session ab: Leg alles Wichtige aus diesem Chat direkt im KI-OS ab — Entscheidungen, Fakten, Zusagen, offene Punkte und Erkenntnisse an ihren Ort (Projektakte, Arbeitsplatz-Wissen, Skill, Wiki oder Notiz), damit der Chat danach gelöscht werden kann. Sag mir am Ende kurz, was wo liegt.'
function abschlussBefehl() {
  const namen = store.daten && Array.isArray(store.daten.skills) ? new Set(store.daten.skills.map(x => x.name)) : null
  if (!namen || namen.has(ABSCHLUSS_SKILL)) return `/${ABSCHLUSS_SKILL}`
  const ersatz = ABSCHLUSS_ERSATZ.find(n => namen.has(n))
  return ersatz ? `/${ersatz}` : ABSCHLUSS_TEXT
}
const ABSCHLUSS_AB = 70 // Prozent Kontext
const abgeschlossen = new Set()
const ABSCHLUSS_HILFE = 'Dein Agent geht den Chat durch und legt Entscheidungen, Fakten, Zusagen und offene Punkte an der richtigen Stelle im KI-OS ab — in Akten, im Arbeitsplatz-Wissen oder in deinen Notizen. Danach kann der Chat gekürzt oder gelöscht werden, ohne dass etwas verloren geht.'

// Seit Hermes 1.0.6 schaltet jeder Plugin-Knopf in der Eingabeleiste (composer.actions/leading) die Eingabe fest
// auf zwei Zeilen (HADESK-626, use-portal-composer-grown.ts). Darum (17.12., Variante a) keine Knöpfe mehr
// in der Leiste: „Session abschließen“ und „Feedback zur Session“ stehen im „+“-Menü (composer.attachments), und
// ab 70 % Kontext erinnert ein schmaler Hinweis über dem Eingabefeld (composer.top, ändert die Zeilenzahl nicht).
function sessionAbschliessen() {
  const stored = host.state.focusedStoredSessionId.get()
  if (!stored) return host.notify({ kind: 'info', title: 'Session abschließen', message: 'Öffne zuerst den Chat, den du abschließen willst.' })
  const befehl = abschlussBefehl()
  if (!host.composer.submit(null, befehl)) return entwurfImNeuenChat(befehl, 'Session abschließen')
  abgeschlossen.add(stored)
  abschlussSubs.forEach(f => f())
}
const abschlussSubs = new Set()

function sessionFeedback() {
  if (!host.state.focusedStoredSessionId.get()) {
    return host.notify({ kind: 'info', title: 'Feedback zur Session', message: 'Öffne zuerst den Chat, zu dem du Feedback geben willst.' })
  }
  return host.composer.insertText(null, FEEDBACK_EINSTIEG, { mode: 'prefix' }).then(ok => {
    if (!ok) host.notify({ kind: 'info', title: 'Feedback zur Session', message: 'Klick ins Eingabefeld und versuch es nochmal.' })
  })
}

// Feedback zur Session (Backlog #8, 16.12.): setzt einen Einstieg vorn ins Eingabefeld, der Nutzer schreibt
// sein Feedback dahinter und schickt selbst ab. „lern daraus“ reicht: Hermes verbessert dann selbst einen Skill
// (skill_manage) oder merkt sich die Vorliebe (memory). Kurz, die lange Fassung belegte vier Zeilen im Feld.
const FEEDBACK_EINSTIEG = 'Feedback zu dieser Session, bitte lern daraus: '

// Hinweis über dem Eingabefeld, nur ab 70 % Kontext und nur bis zum Abschließen oder Wegklicken (je Chat).
const weggeklickt = new Set()
function AbschlussHinweis() {
  const stored = useValue(host.state.focusedStoredSessionId)
  const usage = useValue(host.state.focusedUsage)
  const [, neu] = useState(0)
  useEffect(() => { const f = () => neu(x => x + 1); abschlussSubs.add(f); return () => abschlussSubs.delete(f) }, [])
  const prozent = usage && typeof usage.context_percent === 'number' ? Math.round(usage.context_percent) : 0
  if (!stored || prozent < ABSCHLUSS_AB || abgeschlossen.has(stored) || weggeklickt.has(stored)) return null
  return h('div', { className: 'kios-hinweis', role: 'status' },
    h('style', {}, ABSCHLUSS_CSS),
    h(Codicon, { name: 'archive' }),
    h('span', { className: 'kios-hinweis-text' }, `Der Chat ist zu ${prozent} % voll.`),
    tipp(ABSCHLUSS_HILFE, h('button', { type: 'button', className: 'kios-hinweis-los', onClick: sessionAbschliessen }, 'Session abschließen'), { side: 'top', align: 'start' }),
    h('button', { type: 'button', className: 'kios-hinweis-weg', 'aria-label': 'Hinweis ausblenden', onClick: () => { weggeklickt.add(stored); neu(x => x + 1) } },
      h(Codicon, { name: 'close' })))
}

const ABSCHLUSS_CSS = `
.kios-hinweis { display: flex; align-items: center; gap: 8px; padding: 4px 6px 4px 10px; margin: 0 0 2px; font-size: 12px;
  border-radius: 10px; color: var(--portal-text-secondary, var(--ui-text-secondary));
  background: var(--portal-surface-brand-card, color-mix(in srgb, var(--ui-accent) 10%, transparent)); }
.kios-hinweis-text { flex: 1; min-width: 0; }
.kios-hinweis-los, .kios-hinweis-weg { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center;
  height: 24px; padding: 0 8px; border-radius: 999px; transition: background-color 120ms ease-out, color 120ms ease-out; }
.kios-hinweis-los { font-weight: 600; color: var(--portal-text-brand, var(--ui-accent)); }
.kios-hinweis-weg { padding: 0 4px; color: var(--portal-text-tertiary, var(--ui-text-tertiary)); }
.kios-hinweis-los:hover, .kios-hinweis-weg:hover { background: var(--portal-surface-row-hover, rgba(127,127,127,.1)); }
.kios-hinweis-los:focus-visible, .kios-hinweis-weg:focus-visible { outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent)); outline-offset: 1px; }
`

function NeuerChatEinstieg() {
  const stored = useValue(host.state.focusedStoredSessionId)
  if (stored) return null // nur im frischen Entwurf
  return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'center', paddingTop: 4 } },
    STARTER.map(([label, text]) => h('button', { key: label, type: 'button', style: pill, onClick: () => host.composer.setDraft('new', text) }, label)),
    h(Tip, { key: 'mehr', label: 'Arbeitsplätze, Skills, Artefakte und wie alles zusammenhängt' },
      h('button', { type: 'button', style: { ...pill, borderColor: 'transparent', color: C.accent }, onClick: () => host.navigate(ROUTE) }, 'Mein KI-OS →')))
}

export default {
  id: 'ki-os', // = Ordnername und Backend-Namespace /api/plugins/ki-os (Plugin ki-os)
  name: 'KI-OS',
  register(ctx) {
    REST = (path, opts) => ctx.rest(path, opts)
    quelleBeobachten(ctx) // Desktop-App: Verbindung gewechselt → neu laden
    markeLaden(ctx) // Desktop-App: Marke der verbundenen VM (Webapp: eingebettet)
    // Unser Zusatz „Posteingang“ als Routinen-Ziel (Backend: _posteingang_als_ziel) braucht eine Beschriftung
    // für die Routinen-Übersicht; Hermes kennt für 'inbox' noch keine. Nur dieser eine neue Schlüssel.
    if (ctx.i18n && typeof ctx.i18n.registerAppLocale === 'function') {
      ctx.i18n.registerAppLocale('de', { endonym: 'Deutsch', translations: { 'cron.deliveryLabels.inbox': 'Posteingang' } })
      ctx.i18n.registerAppLocale('en', { endonym: 'English', translations: { 'cron.deliveryLabels.inbox': 'Inbox' } })
    }
    const KiOsPage = makePage(ctx)
    ctx.registerMany([
      ...(MARKE_EINGEBETTET ? [{ id: 'theme', area: THEMES_AREA, data: THEME }] : []),
      { id: 'page', area: ROUTES_AREA, data: { path: ROUTE }, render: () => h(KiOsPage, {}) },
      { id: 'handy-seite', area: ROUTES_AREA, data: { path: HANDY_ROUTE }, render: () => h(HandySeite, {}) },
      { id: 'nav', area: SIDEBAR_NAV_AREA, data: { path: ROUTE, label: 'Mein KI-OS', codicon: 'book' } },
      { id: 'nav-prefs', area: SIDEBAR_NAV_PREFS_AREA, data: { order: ['ki-os:nav'], hide: ['artifacts'] } }, // „Bibliothek“ aus: Artefakte zeigt „Mein KI-OS“
      // Als Reiter neben „Files“ (dock center), statt als eigene Spalte — spart auf schmalen Bildschirmen Platz.
      // Neue id, damit gespeicherte Layouts die alte Spalte nicht wiederherstellen.
      // hideOnly (wie Sessions/Bots): kein „Close“ am Reiter, nur Aus-/Einblenden im Zonen-Menü und ⌘K.
      // Ohne das schaltete „Close“ das ganze Plugin ab (Hermes: einziger Pane eines Plugins → Plugin aus).
      { id: 'leiste-tab', area: 'panes', title: 'KI-OS', data: { placement: 'right', dock: { pane: 'files', pos: 'center' }, width: '300px', collapsible: true, hideOnly: true }, render: () => h(Leiste, {}) },
      { id: 'abschluss-hinweis', area: COMPOSER_AREAS.top, render: () => h(AbschlussHinweis, {}) },
      { id: 'abschluss', area: COMPOSER_AREAS.attachments, data: { label: 'Session abschließen', icon: 'check-all', run: () => sessionAbschliessen() } },
      { id: 'feedback', area: COMPOSER_AREAS.attachments, data: { label: 'Feedback zur Session', icon: 'feedback', run: () => sessionFeedback() } },
      // Kein eigener Leerzustand mehr (bis 15.12. „KI-OS · Womit fangen wir an?“): Platz für Agenten-
      // Startscreen und das Wasserzeichen der Marke (render-oberflaeche.py, Feld wasserzeichen).
      { id: 'starter', area: COMPOSER_AREAS.underside, render: () => h(NeuerChatEinstieg, {}) },
      { id: 'palette', area: PALETTE_AREA, data: { id: 'kios-open', label: 'KI-OS: Übersicht öffnen', keywords: ['ki-os', 'arbeitsplatz', 'skills', 'artefakte'], run: () => host.navigate(ROUTE) } },
      { id: 'palette-problem', area: PALETTE_AREA, data: { id: 'kios-problem', label: 'Problem melden (mitarbyte-Support)', keywords: ['problem', 'fehler', 'bug', 'support', 'hilfe', 'geht nicht', 'kaputt'], run: () => hilfeStarten('problem') } },
      { id: 'palette-feedback', area: PALETTE_AREA, data: { id: 'kios-feedback', label: 'Feedback zum Coaching-Programm (mitarbyte)', keywords: ['feedback', 'bewertung', 'rückmeldung', 'mitarbyte', 'coaching', 'programm'], run: () => hilfeStarten('feedback') } },
      { id: 'palette-handy', area: PALETTE_AREA, data: { id: 'kios-handy', label: 'KI-OS auf dem Handy öffnen (QR-Code)', keywords: ['handy', 'smartphone', 'mobil', 'qr', 'iphone', 'android'], run: () => { host.navigate(ROUTE); setTimeout(() => handyOeffnen(true), 300) } } },
      { id: 'palette-abschluss', area: PALETTE_AREA, data: { id: 'kios-abschluss', label: 'Session abschließen (Wichtiges im KI-OS ablegen)', keywords: ['session', 'abschließen', 'sichern', 'ablegen', 'chat', 'ki-os'], run: () => sessionAbschliessen() } },
      { id: 'palette-files', area: PALETTE_AREA, data: { id: 'kios-files', label: 'KI-OS: Dateien zeigen', keywords: ['ki-os', 'dateien', 'files', 'ordner'], run: () => ctx.runAction('view.showFiles') } }
    ])

    // Neuladen auf „Mein KI-OS“: Plugins registrieren ihre Route erst nach dem Router. Bis dahin liest Hermes
    // `/ki-os` als Chat-ID „ki-os“ (routes.ts `routeSessionId`, Route `:sessionId`) und bleibt in einem leeren
    // „Unbenannter Chat“ mit Spinner hängen. Darum: Stand der Pfad beim Start auf unserer Route, einmal über
    // den neuen Chat zurück auf die Seite — dann greift die jetzt registrierte Route (11.12.).
    const startPfad = () => (location.hash ? location.hash.slice(1) : location.pathname).split('?')[0].replace(/\/$/, '')
    // QR-Code vom Rechner (HandyDialog): https://<vm>/?kios=handy — die Query überlebt Login-Weiterleitungen
    // und Hermes' Hash-Router. Einmal lesen, aus der Adresse nehmen, dann wie unten auf die Seite.
    let ziel = [ROUTE, HANDY_ROUTE].includes(startPfad()) ? startPfad() : null
    if (location.search.slice(1).split('&').includes(HANDY_PARAM)) {
      ziel = HANDY_ROUTE
      try { history.replaceState(history.state, '', location.pathname + location.hash) } catch (e) { /* bleibt stehen */ }
    }
    if (ziel) {
      ctx.setTimeout(() => {
        host.navigate('/new')
        ctx.setTimeout(() => host.navigate(ziel), 60)
      }, 0)
    }

    // Rechte Spalte beim Start: Dateien öffnen (bringt die Spalte auf), dann den KI-OS-Reiter nach vorn.
    // Danach: Wird „Overview“ aktiv (z. B. nach Agentenwechsel), auf KI-OS umschalten — Overview ist per CSS
    // ausgeblendet, darf also nie der sichtbare Reiter sein. Einen Reiter fokussieren kann das SDK nicht
    // (keine runAction dafür) → Klick auf den Reiter im DOM (`data-pane-tab-id`, Upstream-Markup v1.0.0).
    const kiosReiter = () => document.querySelector("[data-slot='pane-tab'][data-pane-tab-id='ki-os:leiste-tab']")
    const kiosNachVorn = () => {
      const tab = kiosReiter()
      if (tab && tab.getAttribute('data-active') !== 'true') tab.click()
    }
    // Nur auf breiten Fenstern: Unter 1024 px legt Hermes die rechte Spalte als Blatt ÜBER den Chat
    // (Handy, schmales Fenster) — dort würde das Auto-Öffnen die ganze Sicht versperren (10.12.).
    const breit = () => {
      const v = host.state && host.state.viewport && host.state.viewport.get ? host.state.viewport.get() : null
      return (v ? v.width : window.innerWidth) >= 1024
    }
    // Handy/Tablet (< 1024 px): nichts öffnen, nichts umschalten. Der Pane ist `collapsible`, Hermes nimmt
    // die rechte Seite dort selbst aus dem Raster. (Ein früherer Versuch mit view.toggleRightSidebar öffnete
    // auf schmalen Fenstern das Dateien-Blatt statt zu schließen — 11.12.)
    ctx.setTimeout(() => {
      if (!breit()) return
      const res = ctx.runAction('view.showFiles')
      if (!res.ok) console.warn('[ki-os] Dateien-Ansicht nicht geöffnet:', res.reason, res.error)
      ctx.setTimeout(kiosNachVorn, 400)
    }, 1500)
    ctx.setInterval(() => {
      const ov = document.querySelector("[data-slot='pane-tab'][data-pane-tab-id='portal-overview'][data-active='true']")
      if (ov && (breit() || ov.offsetParent !== null)) kiosNachVorn()
    }, 700)
    // Beim Wechsel des Chats (v. a. zu einem anderen Agenten) klappt Hermes die rechte Spalte zu und
    // verliert „Files“. Nur dann wieder öffnen — schließt der Nutzer die Spalte selbst, bleibt sie zu.
    const sitzung = host.state && host.state.focusedStoredSessionId
    if (sitzung && typeof sitzung.listen === 'function') {
      let zuletzt = sitzung.get()
      const ab = sitzung.listen(id => {
        if (id === zuletzt) return
        zuletzt = id
        ctx.setTimeout(() => {
          if (!breit()) return
          const tab = kiosReiter()
          if (tab && tab.offsetParent !== null) return // Spalte ist offen
          const res = ctx.runAction('view.showFiles')
          if (res.ok) ctx.setTimeout(kiosNachVorn, 400)
        }, 600)
      })
      ctx.onDispose(ab)
    }

    // Interface-Skalierung: das Plugin setzt nichts, Standard bleibt 100 % (die Einstellung des Nutzers gilt).

    // Alte Server-Skins aus unserer Entwicklung (ki-os bis 12.12., kios-mitarbyte davor): Hermes hält
    // sie dauerhaft im Theme-Cache (themes/backend-sync.ts) und listet sie als „Hermes skin“ neben
    // unserem Theme. Wegräumen; meldet eine VM sie noch (älteres Template), kommen sie bis zu deren
    // Update wieder — harmlos.
    try {
      const SKIN_CACHE = 'hermes-desktop-backend-themes-v1'
      const c = JSON.parse(window.localStorage.getItem(SKIN_CACHE) || '{}')
      if (c && typeof c === 'object' && ('ki-os' in c || 'kios-mitarbyte' in c)) {
        delete c['ki-os']; delete c['kios-mitarbyte']
        window.localStorage.setItem(SKIN_CACHE, JSON.stringify(c))
      }
    } catch (e) { /* kein Speicher: nichts zu tun */ }

    // Theme einmalig vorwählen; danach entscheidet der Nutzer.
    if (!ctx.storage.get(THEME_GEWAEHLT, false)) {
      ctx.setTimeout(() => { if (requestTheme(THEME_NAME)) ctx.storage.set(THEME_GEWAEHLT, true) }, 800)
    }
  }
}
