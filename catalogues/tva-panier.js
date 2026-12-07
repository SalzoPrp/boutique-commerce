export const standardVat = Object.freeze({ BE: 21, FR: 20, DE: 19, NL: 21, LU: 17 });

const awShipping = {
  BE: [[1000, 600], [2000, 630], [3000, 1070], [30000, 1100]],
  FR: [[250, 750], [2000, 780], [5000, 1290], [30000, 1320]],
  DE: [[1000, 585], [2000, 590], [3000, 755], [30000, 785]],
  LU: [[2000, 670], [3000, 1050], [30000, 1100]],
  NL: [[2000, 670], [3000, 1050], [30000, 1100]]
};

const matterhornShipping3Kg = { BE: 990, FR: 1190, NL: 990, DE: 690, LU: 1190 };

export function quoteBasket(country, aw, matterhorn) {
  const rate = standardVat[country];
  if (!Number.isInteger(rate)) return null;
  const taxed = netCents => Math.round(netCents * (100 + rate) / 100);
  const awPrices = aw.map(({product, quantity}) => product.countryCents[country] * quantity);
  const matterhornPrices = matterhorn.map(({countryCents, quantity}) => countryCents[country] * quantity);
  const subtotal = [...awPrices, ...matterhornPrices].reduce((sum, cents) => sum + cents, 0);
  const discount = subtotal >= 9900 ? Math.round(subtotal / 10) : 0;

  const grams = aw.reduce((sum, {product, quantity}) => sum + product.grams * quantity, 0);
  const awBand = awShipping[country].find(([limit]) => grams <= limit);
  const awPort = !aw.length ? 0
    : !awBand || aw.some(({product}) => !Number.isFinite(product.grams) || product.grams <= 0) ? null
    : taxed(awBand[1]);
  const awPurchase = aw.reduce((sum, {product, quantity}) => sum + Math.round(((product.shippingReferenceCents ?? product.cents) - 100) / 1.573) * quantity, 0);
  const surcharge = aw.length && awPurchase < 300 ? taxed(100) : 0;
  const matterhornPort = !matterhorn.length ? 0 : taxed(matterhornShipping3Kg[country]);
  const total = awPort === null ? null : subtotal - discount + awPort + matterhornPort + surcharge;
  return { rate, awPrices, matterhornPrices, subtotal, awPort, matterhornPort, surcharge, discount, total };
}
