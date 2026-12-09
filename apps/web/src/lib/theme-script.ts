/**
 * Paints the right theme before React mounts (ThemeProvider takes over), so
 * there is no flash. Same rules: the sb:theme preference, the OS setting for
 * "system", and light on the broadcast surfaces (staticData.forceLightTheme).
 * Overlays (OBS sources) are also transparent from the first paint.
 * Inlined in the document <head> by the root route's shell.
 */
export const themeScript = `(function () {
  var theme = 'system';
  try {
    theme = JSON.parse(localStorage.getItem('sb:theme') || '"system"');
  } catch (e) {}
  if (/\\/overlay\\/?$/.test(location.pathname)) theme = 'light';
  else if (theme !== 'light' && theme !== 'dark')
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.classList.add(theme);
  document.documentElement.style.colorScheme = theme;
  if (/\\/overlay\\/?$/.test(location.pathname))
    document.documentElement.classList.add('transparent-page');
})();`;
