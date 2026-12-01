function readMatterhornCart(products, hash) {
 if (!hash.startsWith('#matterhorn=')) return [];
 try {
  const entries = JSON.parse(decodeURIComponent(hash.slice('#matterhorn='.length)));
  if (!Array.isArray(entries) || entries.length > 250) return [];
  const byId = new Map(products.map(product => [product[0], product]));
  const counts = new Map();
  const variants = new Set();
  const cart = [];
  for (const entry of entries) {
   if (!Array.isArray(entry) || entry.length !== 3) return [];
   const [id, size, quantity] = entry;
   const product = byId.get(id);
   if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return [];
   const [, name, price, stock, sizes] = product;
   const key = JSON.stringify([id, size]);
   const count = (counts.get(id) || 0) + quantity;
   if (!Number.isInteger(price) || price < 0 || count > stock || variants.has(key)) return [];
   if (sizes.length ? !sizes.includes(size) : size !== '') return [];
   variants.add(key);
   counts.set(id, count);
   cart.push({key, id, size, quantity, name, price, stock});
  }
  return cart;
 } catch {
  return [];
 }
}
