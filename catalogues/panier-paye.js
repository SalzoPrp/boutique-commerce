const carts = {
  aw: ['corviane_catalogues_aw_selection', 'array'],
  matterhorn: ['corviane_catalogues_matterhorn_selection', 'hash'],
  clp: ['corviane_catalogues_clp_selection', 'array'],
  mode: ['corviane-mode-prive-panier', 'object'],
  lean: ['corviane_catalogue_prive_lean_selection', 'array'],
  electronics: ['corviane_mediamax_preview_basket_v1', 'lines']
};
const prefix = 'corviane_commande_panier:';
const hashPrefix = '#matterhorn=';

export function rememberPaidSelection(reference, selection) {
  const key = prefix + reference;
  if (!localStorage.getItem(key)) {
    const lines = Object.fromEntries(Object.keys(carts).map(name => [name, selection[name]]));
    localStorage.setItem(key, JSON.stringify({lines, applied: {}}));
  }
}

function remaining(raw, format, paid) {
  const decoded = format === 'hash'
    ? JSON.parse(decodeURIComponent(raw.slice(hashPrefix.length)))
    : JSON.parse(raw);
  const rows = format === 'object' ? Object.entries(decoded)
    : format === 'lines' ? decoded.lines : decoded;
  const quantities = new Map(paid.map(row => [JSON.stringify(row.slice(0, -1)), row.at(-1)]));
  const next = rows.flatMap(row => {
    const id = row.slice(0, -1);
    const quantity = row.at(-1) - (quantities.get(JSON.stringify(id)) ?? 0);
    return quantity > 0 ? [[...id, quantity]] : [];
  });
  if (format === 'hash') return next.length ? hashPrefix + encodeURIComponent(JSON.stringify(next)) : '';
  if (format === 'object') return JSON.stringify(Object.fromEntries(next));
  if (format === 'lines') return JSON.stringify({...decoded, lines: next});
  return JSON.stringify(next);
}

export async function removePaidSelection(reference) {
  const reconcile = () => {
    const recordKey = prefix + reference;
    const raw = localStorage.getItem(recordKey);
    if (!raw) return;
    const order = JSON.parse(raw);
    for (const [name, [key, format]] of Object.entries(carts)) {
      if (!order.lines[name]?.length || order.applied[name] === true) continue;
      const current = localStorage.getItem(key) ?? (format === 'hash' ? sessionStorage.getItem(key) : null);
      if (!order.applied[name]) {
        order.applied[name] = {before: current, after: current ? remaining(current, format, order.lines[name]) : current};
        localStorage.setItem(recordKey, JSON.stringify(order));
      }
      const {before, after} = order.applied[name];
      if (current === before && after !== before) localStorage.setItem(key, after);
      order.applied[name] = true;
      localStorage.setItem(recordKey, JSON.stringify(order));
    }
    localStorage.removeItem(recordKey);
  };
  if (navigator.locks) await navigator.locks.request(prefix + reference, reconcile);
  else reconcile();
}
