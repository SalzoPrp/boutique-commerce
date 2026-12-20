import * as electronicsBasket from './mediamax/panier.js';

export async function extraQuotes(country) {
  const modeBasket = window.corvianeModeBasket;
  const leanBasket = window.corvianeLeanBasket;
  const selectedMode = modeBasket.entries();
  const selectedLean = leanBasket.entries();
  const mode = Object.keys(selectedMode).length
    ? modeBasket.quote(await modeBasket.load(),selectedMode,country)
    : {rows:[],subtotal:0,discount:0,port:0,total:0};
  let lean = {rows:[],subtotal:0,delivery:0,total:0};
  if (selectedLean.size) {
    const tariffs = await import('./fiches-pilotes/tarifs-lean.js');
    const table = await tariffs.priceTable();
    const rows = await Promise.all([...selectedLean].map(async ([ref,quantity])=>{
      const product = await leanBasket.product(ref);
      const unit = tariffs.unitPrice(table,ref,country);
      if (!product || quantity>leanBasket.limit(product)) throw Error('Quantité indisponible');
      return {ref,name:product.name,quantity,unit,stock:leanBasket.limit(product),amount:unit===null?null:unit*quantity};
    }));
    lean = {...tariffs.quoteLean(table,selectedLean,country),rows};
  }
  const electronics=electronicsBasket.quoteSelection(electronicsBasket.readSelection(localStorage).lines,country);
  return {mode,lean,electronics};
}
