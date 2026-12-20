window.MODE_DE_LUX_READY = (async () => {
  const bytes = Uint8Array.from(atob(window.modeChunks.join('')), c => c.charCodeAt(0));
  const json = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  window.MODE_DE_LUX = JSON.parse(json);
  delete window.modeChunks;
})();
