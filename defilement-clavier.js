document.addEventListener('keydown', event => {
  const {key, target} = event;
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return;
  if (!(target instanceof HTMLInputElement) || target.type !== 'search'
      || target.list || target.getAttribute('aria-expanded') === 'true') return;

  event.preventDefault();
  window.scrollBy({top: key === 'ArrowDown' ? 48 : -48, behavior: 'instant'});
});
