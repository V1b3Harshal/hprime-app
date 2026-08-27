/**
 * Ghost Click & Tap-Through Shield for Mobile WebViews (Capacitor / iOS / Android)
 * 
 * When an overlay or modal is dismissed via touch, mobile browsers generate
 * a delayed synthetic 'click' event ~300ms later at the same screen coordinates.
 * If the modal unmounts immediately, that click bleeds straight into whatever
 * interactive element is now exposed underneath (e.g. movie cards, play buttons).
 * 
 * absorbGhostClicks() temporarily disables pointer events for 350ms on dismissal,
 * cleanly absorbing the synthetic click without affecting visual rendering.
 */

let ghostClickTimer: any = null

export function absorbGhostClicks(durationMs: number = 350): void {
  if (typeof document === 'undefined') return

  if (ghostClickTimer) {
    clearTimeout(ghostClickTimer)
  }

  document.body.style.pointerEvents = 'none'

  ghostClickTimer = setTimeout(() => {
    document.body.style.pointerEvents = ''
    ghostClickTimer = null
  }, durationMs)
}
