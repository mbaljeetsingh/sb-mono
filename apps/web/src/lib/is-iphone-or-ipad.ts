/** iPads say they're Macs, which have no touch screen. */
export const isIPhoneOrIPad = (): boolean =>
  /iPhone|iPad/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
