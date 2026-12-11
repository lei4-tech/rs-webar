// Opening a fence from a link pasted or typed in, as the prototype's "Open a fence": the field, a Paste button, and
// a plain message when the text isn't a fence's link.

import { useState } from 'react'
import { fenceRouteOfLink, navigate } from './router.ts'
import { Icon, PageBar, Shell } from './ui.tsx'

export function LinkEntry() {
  const [text, setText] = useState('')
  const [error, setError] = useState(false)

  const open = (value = text) => {
    const route = fenceRouteOfLink(value)
    if (route) navigate(route, true)
    else setError(true)
  }

  const paste = async () => {
    try {
      const value = await navigator.clipboard.readText()
      setText(value)
      setError(false)
      if (fenceRouteOfLink(value)) open(value)
    } catch {
      // No clipboard access: the field still takes a long-press paste.
    }
  }

  return (
    <Shell active="home">
      <div className="link-page">
        <PageBar title="Open a fence" />
        <div className="link-body">
          <h1>Paste the link from your quote</h1>
          <p className="muted">It’s the address under the QR code, or the link your contractor sent you.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              open()
            }}
          >
            <label className="field-label" htmlFor="fence-link">
              Fence link
            </label>
            <span className={`field${error ? ' bad' : ''}`}>
              <Icon name="link" size={18} color="#5A625E" />
              <input
                id="fence-link"
                value={text}
                onChange={(e) => {
                  setText(e.target.value)
                  setError(false)
                }}
                placeholder="https://…"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
              />
              {'clipboard' in navigator && 'readText' in navigator.clipboard && (
                <button type="button" className="field-button" onClick={paste}>
                  Paste
                </button>
              )}
            </span>
            {error && (
              <div role="alert" className="field-error">
                That isn’t a fence link. Check it against your quote, or scan its code instead.
              </div>
            )}
            <button type="submit" className="cta-lime wide-cta" disabled={!text.trim()}>
              Open fence
            </button>
          </form>
        </div>
      </div>
    </Shell>
  )
}
