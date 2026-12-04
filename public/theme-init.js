try {
  var saved = localStorage.getItem('cardly-theme');
  var dark =
    saved === 'dark' ||
    (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
} catch (_) {
  /* Theme ist optional; die App funktioniert auch ohne localStorage. */
}
