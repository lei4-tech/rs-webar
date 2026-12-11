// Where the page is, kept in the query so links the fence codes already carry (?src=<usdz>) keep opening the fence:
//   (none)          home
//   ?page=samples   the sample fences
//   ?page=scan      the camera, reading a fence code
//   ?page=link      a link pasted or typed in
//   ?src=<usdz>     a fence (optionally &color=<a color's label> to open it in that color)
//   ?thumb=<usdz>   a fence alone on the stage, for scripts/thumbnails.mjs to photograph

import { useEffect, useState } from 'react'

export type Route =
  | { page: 'home' }
  | { page: 'samples' }
  | { page: 'scan' }
  | { page: 'link' }
  | { page: 'fence'; src: string; color: string | null }
  | { page: 'thumb'; src: string; color: string | null }

export function routeOf(search: string): Route {
  const params = new URLSearchParams(search)
  const src = params.get('src')
  const thumb = params.get('thumb')
  if (thumb) return { page: 'thumb', src: thumb, color: params.get('color') }
  if (src) return { page: 'fence', src, color: params.get('color') }
  const page = params.get('page')
  if (page === 'samples' || page === 'scan' || page === 'link') return { page }
  return { page: 'home' }
}

export function hrefOf(route: Route): string {
  const params = new URLSearchParams()
  if (route.page === 'fence' || route.page === 'thumb') {
    params.set(route.page === 'fence' ? 'src' : 'thumb', route.src)
    if (route.color) params.set('color', route.color)
  } else if (route.page !== 'home') params.set('page', route.page)
  const query = params.toString()
  return location.pathname + (query ? `?${query}` : '')
}

const kRouteChange = 'routechange'

/** Goes to `route` without reloading; `replace` keeps it out of the back stack (a scan's result, say). */
export function navigate(route: Route, replace = false): void {
  const href = hrefOf(route)
  if (replace) history.replaceState(history.state, '', href)
  else history.pushState({ inApp: true }, '', href)
  scrollTo(0, 0)
  dispatchEvent(new Event(kRouteChange))
}

/** Back where the user came from inside the app, else home. */
export function back(): void {
  if (history.state?.inApp) history.back()
  else navigate({ page: 'home' }, true)
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => routeOf(location.search))
  useEffect(() => {
    // AR pushes a state of its own on the same address (to end on Back); the route is the address's.
    const update = () => setRoute((old) => {
      const next = routeOf(location.search)
      return JSON.stringify(next) === JSON.stringify(old) ? old : next
    })
    addEventListener('popstate', update)
    addEventListener(kRouteChange, update)
    return () => {
      removeEventListener('popstate', update)
      removeEventListener(kRouteChange, update)
    }
  }, [])
  return route
}

/** A route as a parsed link the user brought (a scanned code, a pasted link): a fence's, or null. */
export function fenceRouteOfLink(text: string): Route | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  let url: URL
  try {
    url = new URL(trimmed, location.href)
  } catch {
    return null
  }
  if (/\.usdz$/i.test(url.pathname)) return { page: 'fence', src: url.href, color: null }
  const route = routeOf(url.search)
  if (route.page !== 'fence') return null
  // A model named by a path is one this app has wherever it is served (the codes on sample cards point at the
  // published page, or at this Mac over http for an iPhone): open this copy's, which also keeps an https page from
  // fetching over http. A model named by its full address is opened from there.
  const absolute = /^[a-z][a-z0-9+.-]*:|^\/\//i.test(route.src)
  return { ...route, src: absolute ? new URL(route.src).href : route.src }
}
