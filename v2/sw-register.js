// Register the V2 worker for /v2/ only. Skipped on preview hosts that do not allow workers.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/claude|claudeusercontent/.test(location.hostname)) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
}
