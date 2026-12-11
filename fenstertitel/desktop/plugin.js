// Hermes-Desktop-Plugin „fenstertitel“
// Setzt den Fenstertitel der Desktop-App auf den Titel der offenen Sitzung,
// z. B. „Kirchfeldstraße 11 · Hermes“. Electron übernimmt document.title in den
// Fenstertitel; Zeiterfassungen wie Timing lesen ihn und ordnen selbst zu.
// Nur lesend: holt den Titel per session.list, ändert nichts.

import { host, PALETTE_AREA } from '@hermes/plugin-sdk'

const APP = 'Hermes'
const ID = 'fenstertitel'

let wanted = APP // Titel, den das Fenster tragen soll
let lastError = ''
let lastSession = ''
let seq = 0 // verwirft überholte Antworten bei schnellem Wechsel

function apply() {
  if (document.title !== wanted) document.title = wanted
}

function setCaption(caption) {
  const clean = (caption || '').trim()
  wanted = clean ? `${clean} · ${APP}` : APP
  apply()
}

function readAtom(atom) {
  try {
    return atom && typeof atom.get === 'function' ? atom.get() : null
  } catch {
    return null
  }
}

async function titleFor(runtimeId, storedId) {
  // Nur session.list (reine Leseanfrage). session.title NICHT verwenden: Die App
  // macht daraus auf dem geteilten Gateway eine Umbenennung (session.mutate
  // „rename“), ohne Titel wird sie mit invalid_params abgewiesen (Test 11.12.).
  try {
    const r = await host.request('session.list', { limit: 200 })
    const rows = (r && r.sessions) || []
    const ids = [storedId, runtimeId].filter(Boolean)
    const row = rows.find(s => ids.includes(s.id) || ids.includes(s._lineage_root_id))
    lastError = row ? '' : 'Sitzung nicht in den letzten 200 gefunden'
    return (row && row.title) || ''
  } catch (e) {
    lastError = `session.list: ${e && e.message ? e.message : e}`
    return ''
  }
}

async function refresh() {
  const mine = ++seq
  const runtimeId = readAtom(host.state.focusedSessionId) || readAtom(host.state.activeSessionId)
  const storedId = readAtom(host.state.focusedStoredSessionId)
  lastSession = runtimeId || storedId || ''
  if (!runtimeId && !storedId) {
    setCaption('') // neuer Chat ohne Sitzung → nur „Hermes“
    return
  }
  const title = await titleFor(runtimeId, storedId)
  if (mine === seq) setCaption(title)
}

export default {
  id: ID,
  name: 'Fenstertitel = Sitzungstitel',
  register(ctx) {
    let pending = null
    const soon = () => {
      if (pending) pending()
      pending = ctx.setTimeout(() => {
        pending = null
        refresh()
      }, 150)
    }

    // Sitzungswechsel (Klick in der Seitenleiste, Kachelfokus)
    for (const atom of [host.state.focusedSessionId, host.state.activeSessionId, host.state.focusedStoredSessionId]) {
      if (atom && typeof atom.listen === 'function') ctx.onDispose(atom.listen(soon))
    }

    // Automatischer oder manueller Titel kommt erst nach der ersten Nachricht
    ctx.onEvent('session.title', soon)
    ctx.onEvent('session.info', soon)

    // Falls die App den Titel zurücksetzt: alle 2 s wieder setzen (ohne Anfrage)
    ctx.setInterval(apply, 2000)
    // Sicherheitsnetz für verpasste Umbenennungen: alle 30 s neu lesen
    ctx.setInterval(refresh, 30000)

    ctx.register({
      id: 'status',
      area: PALETTE_AREA,
      data: {
        id: 'fenstertitel.status',
        label: 'Fenstertitel: Status anzeigen',
        keywords: ['fenstertitel', 'timing', 'titel'],
        run: () =>
          host.notify({
            kind: lastError ? 'warning' : 'info',
            title: 'Fenstertitel',
            message: `Fenster: „${document.title}“`,
            detail: `Sitzung: ${lastSession || '—'}${lastError ? `\nLetzter Fehler: ${lastError}` : ''}`
          })
      }
    })

    ctx.onDispose(() => {
      seq++
      wanted = APP
      document.title = APP
    })

    refresh()
  }
}
