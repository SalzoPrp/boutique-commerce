import * as electronicsBasket from './mediamax/panier.js?v=port-electronique';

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

export function totalConfirmed(amounts) {
  if (amounts.some(amount => !Number.isSafeInteger(amount) || amount < 0)) return null;
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  return Number.isSafeInteger(total) ? total : null;
}

export function combineQuotes(base, {mode, lean, electronics}) {
  return {
    ...base, mode, lean, electronics,
    subtotal: totalConfirmed([base.subtotal, mode.subtotal, lean.subtotal, electronics.subtotal]),
    total: totalConfirmed([base.total, mode.total, lean.total, electronics.total])
  };
}
