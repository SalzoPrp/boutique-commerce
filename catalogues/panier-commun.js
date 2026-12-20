(() => {
  const script = document.currentScript.src;
  const awKey = 'corviane_catalogues_aw_selection';
  const matterhornKey = 'corviane_catalogues_matterhorn_selection';
  const euro = new Intl.NumberFormat('fr-BE', {style:'currency',currency:'EUR'});
  const data = new Map();

  const gardenKey = 'corviane_catalogues_clp_selection';
  let gardenLoading;

  function hasGardenSelection() {
    try {
      const entries = JSON.parse(localStorage.getItem(gardenKey) || '[]');
      return Array.isArray(entries) && entries.length > 0;
    } catch { return false; }
  }

  function loadGarden() {
    if (window.corvianeClp && window.corvianeClpCatalogue) return Promise.resolve(window.corvianeClp);
    if (!gardenLoading) {
      const loadScript = path => new Promise((resolve,reject)=>{
        const element = document.createElement('script');
        element.src = new URL(path,script).href;
        element.onload = resolve;
        element.onerror = reject;
        document.head.append(element);
      });
      gardenLoading = loadScript('catalogue-clp.js').then(()=>loadScript('panier-clp.js'))
        .then(()=>window.corvianeClp).catch(error=>{ gardenLoading = undefined; throw error; });
    }
    return gardenLoading;
  }

  function bindGarden(callback) {
    function refresh() {
      if (hasGardenSelection() && !window.corvianeClp) loadGarden().then(callback).catch(callback);
      else callback();
    }
    window.addEventListener('corviane-clp-change',refresh);
    window.addEventListener('storage',event=>{ if (event.key===gardenKey || event.key===null) refresh(); });
    window.addEventListener('pageshow',event=>{ if (event.persisted) refresh(); });
    if (hasGardenSelection()) refresh();
  }

  function gardenCartRows(container, options = {}) {
    const garden = window.corvianeClp;
    const lines = garden?.lines() ?? [];
    let subtotal = 0;
    let count = 0;
    for (const {product,quantity} of lines) {
      const price = garden.priceFor(product,garden.country());
      if (price === null) continue;
      const name = [product.name,product.color].filter(Boolean).join(' · ');
      const max = Math.min(product.stock,99);
      const change = delta => garden.change(product.id,delta);
      if (options.drawer) quantityRow(container,name,price,quantity,max,change,true);
      else catalogueCartRow(container,{name,reference:product.id,price,quantity,max,change,lang:options.lang});
      subtotal += price*quantity;
      count += quantity;
    }
    return {subtotal,count};
  }

  function load(path) {
    if (!data.has(path)) {
      data.set(path, fetch(new URL(path, script)).then(response => {
        if (!response.ok) throw new Error('Catalogue indisponible');
        return response.json();
      }).catch(error => {
        data.delete(path);
        throw error;
      }));
    }
    return data.get(path);
  }

  function restoreLegacyAwBasket() {
    try {
      const legacy = localStorage.getItem('corviane_aw_test_basket');
      if (!legacy || localStorage.getItem('corviane_legacy_aw_imported')) return;
      const previous = JSON.parse(legacy);
      const current = JSON.parse(localStorage.getItem(awKey) || '[]');
      if (!Array.isArray(previous) || !Array.isArray(current)) return;

      const items = new Map(current);
      for (const entry of previous) {
        if (!Array.isArray(entry)) continue;
        const [sku, quantity] = entry;
        if (typeof sku === 'string' && Number.isSafeInteger(quantity) && quantity > 0 && !items.has(sku)) {
          items.set(sku, Math.min(quantity, 99));
        }
      }
      localStorage.setItem(awKey, JSON.stringify([...items]));
      localStorage.setItem('corviane_legacy_aw_imported', '1');
    } catch {
      // The cart can still load when browser storage is unavailable or malformed.
    }
  }

  restoreLegacyAwBasket();

  function matterhornHash() {
    try {
      return localStorage.getItem(matterhornKey)
        ?? sessionStorage.getItem(matterhornKey) ?? '';
    } catch { return ''; }
  }

  function saveMatterhorn(lines) {
    const selection = lines.map(({id,size,quantity})=>[id,size,quantity]);
    const hash = selection.length ? '#matterhorn=' + encodeURIComponent(JSON.stringify(selection)) : '';
    localStorage.setItem(matterhornKey,hash);
    return hash;
  }

  function updateMatterhorn(products, id, size, delta) {
    const lines = readMatterhornCart(products,matterhornHash());
    const product = products.find(row=>row[0]===id);
    if (!product || !(product[4].length ? product[4].includes(size) : size==='')) return false;
    const line = lines.find(row=>row.id===id&&row.size===size);
    const used = lines.filter(row=>row.id===id).reduce((sum,row)=>sum+row.quantity,0);
    if (delta>0 && (used>=product[3] || line?.quantity>=99 || (!line && lines.length>=250))) return false;
    if (line) line.quantity += delta;
    else if(delta>0) lines.push({id,size,quantity:delta});
    try {
      saveMatterhorn(lines.filter(row=>row.quantity>0));
      return true;
    } catch { return false; }
  }

  function bindChanges(key, callback) {
    window.addEventListener('storage',event=>{ if(event.key===key||event.key===null) callback(); });
    window.addEventListener('pageshow',event=>{ if(event.persisted) callback(); });
  }

  function quantityRow(container, label, price, quantity, max, change, styled) {
    const row=document.createElement('div');
    if(styled) row.className='cart-row';
    const info=document.createElement('div');
    const name=document.createElement('strong');
    name.textContent=label;
    const amount=document.createElement('p');
    amount.textContent=quantity+' × '+(price===null?'Prix à confirmer':euro.format(price/100));
    info.append(name,amount);
    const buttons=document.createElement('div');
    for(const [delta,text] of [[-1,'−'],[1,'+']]){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=text;
      button.setAttribute('aria-label',(delta<0?'Diminuer ':'Augmenter ')+label);
      button.disabled=delta>0&&quantity>=max;
      button.onclick=()=>change(delta);
      buttons.append(button);
    }
    row.append(info,buttons);
    container.append(row);
  }

  function catalogueCartRow(container, {name, reference, size, price, quantity, max, change, lang='fr'}) {
    const labels = {
      fr:['Réf.','Taille','Quantité','Retirer'],
      nl:['Ref.','Maat','Aantal','Verwijderen'],
      en:['Ref.','Size','Quantity','Remove']
    }[lang];
    const row = document.createElement('div');
    row.className = 'catalogue-cart-row';
    const product = document.createElement('div');
    product.className = 'catalogue-cart-product';
    const title = document.createElement('strong');
    title.textContent = name;
    const detail = document.createElement('div');
    detail.textContent = labels[0]+' '+reference+(size?' · '+labels[1]+' '+size:'');
    product.append(title,detail);
    const label = document.createElement('label');
    label.textContent = labels[2];
    const input = document.createElement('input');
    input.type = 'number';
    input.min = 1;
    input.max = max;
    input.step = 1;
    input.value = quantity;
    input.onchange = () => {
      const next = input.valueAsNumber;
      if (Number.isInteger(next) && next>=1 && next<=max) change(next-quantity);
      else input.value = quantity;
    };
    input.onkeydown = event => { if (event.key==='Enter') input.blur(); };
    label.append(input);
    const subtotal = document.createElement('strong');
    subtotal.textContent = euro.format(price*quantity/100);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'catalogue-cart-action';
    remove.textContent = labels[3];
    remove.onclick = () => change(-quantity);
    row.append(product,label,subtotal,remove);
    container.append(row);
  }

  window.corvianeBasket = {
    gardenKey,hasGardenSelection,loadGarden,bindGarden,gardenCartRows,awKey,matterhornKey,matterhornHash,saveMatterhorn,updateMatterhorn,bindChanges,quantityRow,catalogueCartRow,
    matterhorn:()=>load('catalogue-matterhorn-index.json'),
    aw:()=>load('catalogue-aw/liste.json').then(async products => {
      const {applyAwPriceUpdates} = await import(new URL('prix-aw-corrections.js', script));
      return applyAwPriceUpdates(products);
    }),
    awLines(products){
      const bySku=new Map(products.map(product=>[product.sku,product]));
      try {
        return JSON.parse(localStorage.getItem(awKey)||'[]').flatMap(entry=>{
          if (!Array.isArray(entry)) return [];
          const [sku,qty]=entry,product=bySku.get(sku);
          if(!product?.active||product.stock<1||!Number.isInteger(qty)||qty<1) return [];
          return [{product,quantity:Math.min(qty,product.stock,99)}];
        });
      } catch { return []; }
    },
    updateAw(lines, sku, delta){
      const line=lines.find(row=>row.product.sku===sku);
      if(!line) return;
      line.quantity=Math.min(line.product.stock,99,line.quantity+delta);
      localStorage.setItem(awKey,JSON.stringify(lines.filter(row=>row.quantity>0).map(row=>[row.product.sku,row.quantity])));
    }
  };
})();
