// Which AR "View in your yard" opens here, or why none: Quick Look on an iPhone or iPad whose Safari opens
// <a rel="ar">, WebXR where the browser offers an immersive-ar session (Chrome, Samsung Internet on Android), else a
// note saying what would work.

export type ArKind = 'quick-look' | 'webxr'

/** A line over the 3D view: why AR can't work here, or what to do about the last try. */
export interface ArNote {
  text: string
  link?: { href: string; label: string }
  reload?: boolean
}

export const kIos =
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const kQuickLook = kIos && document.createElement('a').relList.supports('ar')

// Chrome checks Google Play Services for AR (ARCore) itself and asks for an install or update in its own dialog,
// which a page can neither skip nor change. On Android this link opens the app's page in the Play Store.
const kArCoreInStore = {
  href: 'https://play.google.com/store/apps/details?id=com.google.ar.core',
  label: 'Open it in the Play Store',
}
export const kFailedNote: ArNote = {
  text: 'AR didn’t start. Allow the camera for this site, and install or update Google Play Services for AR.',
  link: kArCoreInStore,
  reload: true,
}
export const kRetryNote: ArNote = {
  text: 'AR needs the latest Google Play Services for AR. Once it’s up to date, tap View in your yard again.',
  link: kArCoreInStore,
  reload: true,
}

export async function arKind(): Promise<ArKind | ArNote> {
  if (kQuickLook) return 'quick-look'
  const xr = navigator.xr
  if (xr && (await xr.isSessionSupported('immersive-ar').catch(() => false))) return 'webxr'
  const ua = navigator.userAgent
  // Samsung Internet on a tablet asks for desktop pages by default, with a Linux UA that doesn't say Android.
  if (/Android/i.test(ua) || (/Linux/.test(ua) && navigator.maxTouchPoints > 0)) {
    const chrome = /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR|Firefox|; wv\)/.test(ua)
    if (!chrome) return { text: 'To see this fence in your yard, open this page in Chrome.' }
    return {
      text: 'This device can’t show AR. You can still turn the fence and try its colors in 3D.',
      link: { href: 'https://developers.google.com/ar/devices', label: 'Devices that support AR' },
    }
  }
  if (kIos) return { text: 'To see this fence in your yard, open this page in Safari.' }
  return { text: 'To see this fence in your yard, open this link on your phone or tablet.' }
}
