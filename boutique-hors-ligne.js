if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/corviane-offline-worker.js').catch(() => {});
}
