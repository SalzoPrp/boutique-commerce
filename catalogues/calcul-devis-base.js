import {applyAwPriceUpdates} from './prix-aw-corrections.js';
import {quoteBasket, standardVat} from './tva-panier.js';
export function createBaseQuote(awData,matterhornData,matterhornPrices,gardenBasket) {
  const awBySku = new Map(applyAwPriceUpdates(awData).map(product => [product.sku, product]));
  const matterhornById = new Map(matterhornData.map(row => [row[0], row]));
  const validQuantity = value => Number.isSafeInteger(value) && value >= 1 && value <= 99;

  function parseAw(selection) {
    const seen = new Set();
    return selection.map(entry => {
      if (!Array.isArray(entry) || entry.length !== 2) throw Error();
      const [sku, quantity] = entry;
      const product = awBySku.get(sku);
      if (!product?.active || seen.has(sku) || !validQuantity(quantity) || quantity > product.stock) throw Error();
      seen.add(sku);
      return { product, quantity };
    });
  }

  function parseMatterhorn(selection) {
    const seen = new Set();
    const totals = new Map();
    return selection.map(entry => {
      if (!Array.isArray(entry) || entry.length !== 3) throw Error();
      const [id, size, quantity] = entry;
      const row = matterhornById.get(id);
      if (!row || !validQuantity(quantity)) throw Error();
      const [, name, , stock, sizes] = row;
      const countryCents = matterhornPrices[id];
      const used = (totals.get(id) ?? 0) + quantity;
      const key = JSON.stringify([id, size]);
      if (!countryCents || used > stock || seen.has(key)
          || (sizes.length ? !sizes.includes(size) : size !== '')) throw Error();
      seen.add(key);
      totals.set(id, used);
      return { id, size, name, countryCents, quantity };
    });
  }

  return function calculate({country, aw, matterhorn, garden = []}) {
    if (!Object.hasOwn(standardVat, country) || !Array.isArray(aw) || !Array.isArray(matterhorn)
        || aw.length > 250 || matterhorn.length > 250) throw Error();
    const awLines = parseAw(aw);
    const matterhornLines = parseMatterhorn(matterhorn);
    const existing = quoteBasket(country, awLines, matterhornLines);
    const gardenPrices = garden.map(({product,quantity})=>{
      const unitPrice = gardenBasket().priceFor(product,country);
      return unitPrice === null ? null : unitPrice * quantity;
    });
    const gardenSubtotal = gardenPrices.reduce((sum,cents)=>sum+(cents ?? 0),0);
    const gardenDiscount = garden.length ? gardenBasket().discountFor(gardenSubtotal) : 0;
    const gardenPort = garden.length ? gardenBasket().shippingFor(garden,country) : 0;
    return {
      ...existing,
      garden, gardenPrices, gardenDiscount, gardenPort,
      subtotal: existing.subtotal + gardenSubtotal,
      total: existing.total === null || gardenPort === null
        ? null : existing.total + gardenSubtotal - gardenDiscount + gardenPort,
      aw: awLines.map(({product,quantity})=>({sku:product.sku,name:product.name,quantity})),
      matterhorn: matterhornLines.map(({id,size,name,quantity})=>({id,size,name,quantity}))
    };
  };
}
