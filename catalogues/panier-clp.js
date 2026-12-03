(() => {
  const key = 'corviane_catalogues_clp_selection';
  function lines() {
    try {
      const entries = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(entries)) return [];
      const seen = new Set();
      return entries.flatMap(([id, quantity]) => {
        const product = window.corvianeClpCatalogue[id];
        if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(product.stock,99) || seen.has(id)) return [];
        seen.add(id);
        return [{product, quantity}];
      });
    } catch { return []; }
  }
  function priceFor(product, code) {
    if (!product || !Object.hasOwn(product.freight,code)) return null;
    const freight = product.freight[code];
    const price = product.prices[code];
    return Number.isInteger(freight) && freight >= 0
      && Number.isInteger(price) && price >= 0 ? price : null;
  }
  function shippingFor(lines, code) {
    if (lines.some(({product})=>priceFor(product,code)===null)) return null;
    if (!lines.length) return 0;
    const [{product,quantity}] = lines;
    if (lines.length !== 1 || quantity !== 1) return null;
    const vatMultiplier = {BE:121,DE:119,FR:120,LU:117,NL:121}[code];
    return vatMultiplier === undefined ? null : Math.ceil(product.freight[code]*vatMultiplier/119);
  }
  function discountFor(subtotal) {
    return Math.round(subtotal * (subtotal >= 99900 ? 10 : subtotal >= 49900 ? 5 : 0) / 100);
  }
  function change(id, delta, destination = country()) {
    const next = new Map(lines().map(({product,quantity})=>[product.id,quantity]));
    const product = window.corvianeClpCatalogue[id];
    if (!product || !Number.isInteger(delta) || (delta>0 && priceFor(product,destination)===null)) return false;
    const quantity = (next.get(id) || 0) + delta;
    if (quantity > Math.min(product.stock,99)) return false;
    if (quantity > 0) next.set(id,quantity);
    else next.delete(id);
    try {
      localStorage.setItem(key,JSON.stringify([...next]));
      window.dispatchEvent(new Event('corviane-clp-change'));
      return true;
    } catch { return false; }
  }
  function onChange(callback) {
    window.addEventListener('corviane-clp-change',callback);
    window.addEventListener('storage',event=>{if (event.key===key || event.key===null) callback();});
  }
  function country(fallback='BE') {
    try { return localStorage.getItem('corviane_clp_country') || fallback; }
    catch { return fallback; }
  }
  function saveCountry(code) {
    try { localStorage.setItem('corviane_clp_country',code); } catch {}
  }
  window.corvianeClp = {key,lines,discountFor,change,onChange,country,saveCountry,priceFor,shippingFor};
})();
