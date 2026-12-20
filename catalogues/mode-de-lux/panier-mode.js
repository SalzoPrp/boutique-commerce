(() => {
  const source = document.currentScript?.src;
  const key = 'corviane-mode-prive-panier';
  const vat = Object.freeze({BE:21, FR:20, DE:19, NL:21, LU:17});
  // UPS Standard zone 1, centimes HTVA, tranche maximale en grammes.
  const bands = [[4000,990],[5000,2563],[10000,4136],[15000,4345],[20000,4818],
    [25000,5005],[30000,5335],[40000,7722],[50000,8855],[60000,10560],
    [70000,11055],[80000,12562],[90000,12892],[100000,13222],
    [120000,15851],[140000,18491],[160000,21131],[180000,23771],[200000,26400]];
  const weights = new Map(Object.entries(window.corvianeModeWeightGroups ?? {}).flatMap(
    ([grams,ids])=>ids.split(' ').map(id=>[id,Number(grams)])));
  let loading;
  let cachedProducts;
  let variants;
  function index(products) {
    if (cachedProducts !== products) {
      cachedProducts = products;
      variants = new Map(products.flatMap(item=>item.variants.map(variant=>[variant.id,{item,variant}])));
    }
    return variants;
  }
  function entries() {
    const raw = JSON.parse(localStorage.getItem(key) || '{}');
    if (!raw || Array.isArray(raw) || typeof raw !== 'object') throw Error('Panier Mode de Lux invalide');
    return raw;
  }
  function hasSelection() {
    try { return Object.keys(entries()).length>0; }
    catch { return true; }
  }
  function shipping(country,grams) {
    if (!Object.hasOwn(vat,country) || !Number.isSafeInteger(grams) || grams<0) return null;
    if (!grams) return 0;
    const band = bands.find(([limit])=>grams<=limit);
    return band ? Math.round(band[1]*(100+vat[country])/100) : null;
  }
  function quote(products,selection,country) {
    if (!Object.hasOwn(vat,country)) throw Error('Pays non desservi');
    const indexed = index(products);
    let grams=0, subtotal=0, missingWeight=false;
    const rows=Object.entries(selection).map(([id,quantity])=>{
      const found=indexed.get(id);
      if (!found || !Number.isSafeInteger(quantity) || quantity<1 || quantity>found.variant.stock) throw Error('Article ou quantité à vérifier');
      const {item,variant}=found;
      const price=variant.prices[country];
      if (!Number.isSafeInteger(price) || price<0) throw Error('Prix indisponible');
      const weight=weights.get(id);
      if (!weight) missingWeight=true;
      else grams+=weight*quantity;
      subtotal+=price*quantity;
      return {item,variant,quantity,price,amount:price*quantity};
    });
    const discount=subtotal>=9900?Math.round(subtotal/10):0;
    const port=missingWeight?null:shipping(country,grams);
    return {rows,subtotal,discount,grams:missingWeight?null:grams,port,total:port===null?null:subtotal-discount+port};
  }
  function load() {
    if (window.MODE_DE_LUX) return Promise.resolve(window.MODE_DE_LUX.products);
    if (window.MODE_DE_LUX_READY) return window.MODE_DE_LUX_READY.then(()=>window.MODE_DE_LUX.products);
    if (!loading) {
      const script = name => new Promise((resolve,reject)=>{
        const node=document.createElement('script');
        node.src=new URL(name,source).href;
        node.onload=resolve;
        node.onerror=()=>reject(Error('Catalogue Mode de Lux indisponible'));
        document.head.append(node);
      });
      loading=(async()=>{
        for(let i=0;i<6;i++) await script('data-'+i+'.js?v=bons-plans-20261216');
        await script('catalogue.js');
        await window.MODE_DE_LUX_READY;
        return window.MODE_DE_LUX.products;
      })();
    }
    return loading;
  }
  function setQuantity(id,quantity,products) {
    const match=index(products).get(id);
    if (!match || !Number.isSafeInteger(quantity) || quantity<0 || quantity>match.variant.stock) return false;
    const data=entries();
    if(quantity) data[id]=quantity;
    else delete data[id];
    localStorage.setItem(key,JSON.stringify(data));
    return true;
  }
  window.corvianeModeBasket={key,vat,entries,hasSelection,shipping,quote,load,setQuantity};
})();
