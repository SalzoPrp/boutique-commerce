/* CORVIANE – données de produit publiques pour les moteurs de recherche.
 * Module indépendant : aucune opération sur le panier, les stocks ou les paiements.
 * Les données incomplètes restent incomplètes (aucun prix, stock, avis ou identifiant inventé).
 */
(() => {
  'use strict';
  const nodeId = 'corviane-product-jsonld';
  const routes = Object.freeze({aw:'fiches-pilotes/aw/',matterhorn:'fiches-pilotes/matterhorn/',clp:'fiches-pilotes/clp/',lean:'fiches-pilotes/lean/',mode:'mode-de-lux/',mediamax:'mediamax/'});
  const clean = value => typeof value === 'string' ? value.replace(/\s+/gu,' ').trim() : '';
  const gtin = value => {
    const code = String(value ?? '').trim();
    if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code) || /^0+$/.test(code)) return null;
    const sum = Array.from(code.slice(0,-1)).reverse().reduce((s,c,i) => s+Number(c)*(i%2===0?3:1),0);
    return (10-sum%10)%10 === Number(code.at(-1)) ? code : null;
  };
  function clear(){try { document.getElementById(nodeId)?.remove(); } catch { /* SEO must never affect the shop. */ }}
  function set(data) {
    try {
      const route=routes[data.catalogue],ref=String(data.reference??'').trim(),name=clean(data.name);
      if(!route||!ref||!name){clear();return false;}
      const url=new URL('https://corviane.eu/catalogues/'+route);
      url.searchParams.set('reference',ref);
      const image=[];
      for(const src of [data.images].flat(Infinity)) {
        if(typeof src!=='string'||!src.trim())continue;
        try { const u=new URL(src,location.href); if(u.protocol==='https:'&&!u.username&&!u.password&&!image.includes(u.href))image.push(u.href); } catch {}
      }
      if(!image.length){clear();return false;}
      const product={'@context':'https://schema.org','@type':'Product','@id':url.href+'#product',url:url.href,name,image:image.slice(0,20)};
      const desc=clean(data.description);
      for(const key of ['sku','category','color','size']){const value=clean(String(data[key]??''));if(value)product[key]=value;}
      if(desc)product.description=desc.slice(0,5000);
      const brand=clean(data.brand);if(brand)product.brand={'@type':'Brand',name:brand};
      const ean=gtin(data.gtin);if(ean)product['gtin'+ean.length]=ean;
      // A price without known availability is not a valid offer; do not advertise unknown or unshippable products.
      if(Number.isSafeInteger(data.priceCents)&&data.priceCents>0&&typeof data.inStock==='boolean'&&data.shippable!==false){
        product.offers={'@type':'Offer',url:url.href,priceCurrency:'EUR',price:(data.priceCents/100).toFixed(2),availability:'https://schema.org/'+(data.inStock?'InStock':'OutOfStock'),seller:{'@type':'Organization',name:'CORVIANE'}};
        if(data.condition==='new'||data.condition==='refurbished')product.offers.itemCondition='https://schema.org/'+(data.condition==='new'?'NewCondition':'RefurbishedCondition');
      }
      let node=document.getElementById(nodeId);if(!node){node=document.createElement('script');node.type='application/ld+json';node.id=nodeId;document.head.append(node);}
      node.textContent=JSON.stringify(product);
      // Keep descriptive metadata aligned with the actual detail, without changing visible content.
      const meta=document.querySelector('meta[name="description"]');
      if(meta&&desc)meta.content=desc.length>158?desc.slice(0,155).replace(/\s+\S*$/u,'')+'…':desc;
      if(data.catalogue==='mode') { const canonical=document.querySelector('link[rel="canonical"]'); if(canonical)canonical.href=url.href; }
      return true;
    } catch {clear();return false;}
  }
  window.corvianeProductSeo=Object.freeze({set,clear});
})();
