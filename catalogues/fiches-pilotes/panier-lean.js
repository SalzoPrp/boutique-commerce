(() => {
  const key = 'corviane_catalogue_prive_lean_selection';
  const base = new URL('lean/',document.currentScript.src);
  const pages = new Map();

  function entries() {
    try {
      const rows = JSON.parse(localStorage.getItem(key) || '[]');
      return new Map(rows.filter(row=>Array.isArray(row) && /^\d+$/.test(row[0]) &&
        Number.isSafeInteger(row[1]) && !window.corvianeLeanAvailability.isWithdrawn(row[0]) && row[1]>0 && row[1]<=99));
    } catch { return new Map(); }
  }

  function limit(product) {
    if (window.corvianeLeanAvailability.isSoldOut(product?.id)) return 0;
    return Math.max(0,Math.min(99,Math.floor(product?.variants[0]?.stock ?? 0)));
  }

  function setQuantity(ref,quantity) {
    const rows = entries();
    if (quantity > 0) rows.set(ref,quantity);
    else rows.delete(ref);
    try {
      localStorage.setItem(key,JSON.stringify([...rows]));
      return true;
    } catch { return false; }
  }

  function product(ref) {
    const page = Math.floor(Number(ref) / 200);
    if (!pages.has(page)) {
      pages.set(page,fetch(new URL('data/' + page + '.json',base)).then(response=>{
        if (!response.ok) throw new Error('Article indisponible');
        return response.json();
      }).catch(error=>{
        pages.delete(page);
        throw error;
      }));
    }
    return pages.get(page).then(rows=>rows[ref]);
  }

  window.corvianeLeanBasket = {key,entries,limit,setQuantity,product};
})();
