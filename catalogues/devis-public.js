import {createBaseQuote} from './calcul-devis-base.js';
const read = async path => {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw Error('Catalogue indisponible.');
  return response.text();
};
const [awData, matterhornData, matterhornPrices] = await Promise.all([
  read('catalogue-aw/produits.json').then(JSON.parse),
  read('catalogue-matterhorn-index.json').then(JSON.parse),
  read('prix-matterhorn-pays.json').then(JSON.parse)
]);
export const calculate = createBaseQuote(awData,matterhornData,matterhornPrices,()=>window.corvianeClp);
