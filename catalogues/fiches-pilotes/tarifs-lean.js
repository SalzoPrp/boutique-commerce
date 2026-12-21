import {standardVat} from '../tva-panier.js';

// Tarif Lean Toys en centimes HTVA. Colonnes : UPS, GLS <10 kg,
// GLS 10–19 kg, palette <60 kg, palette 60–150 kg.
const shipping = {
  AT:[1290,1400,1500,7000,10000], BE:[1390,1900,2200,7500,10800],
  BG:[1990,2800,3000,11300,15000], HR:[null,2000,2200,11100,15500],
  CZ:[790,1200,1400,4700,6900], DK:[null,1800,2100,8800,16900],
  EE:[1790,2100,2400,7300,11000], FI:[2790,3500,3800,10500,22100],
  FR:[1290,1700,2000,9900,20500], DE:[990,1000,1300,7200,9900],
  GR:[2790,5900,8300,17300,21200], HU:[990,1700,1900,6500,8600],
  IE:[null,3500,3800,null,null], IT:[1090,1700,2100,12600,16300],
  LV:[null,1800,2000,6700,9700], LT:[null,1600,1800,5900,8400],
  PT:[1790,3300,3600,22800,35800], RO:[1490,2500,2700,8200,10500],
  SK:[null,1500,1700,4900,6900], SI:[1690,2200,2600,8100,11700],
  ES:[1490,2400,2800,9900,21200], SE:[1490,2700,3100,9600,19500],
  // CORVIANE applique au Luxembourg le barème commercial belge HTVA.
  LU:[1390,1900,2200,7500,10800], NL:[1290,1800,2100,9400,12100]
};
export const leanVat = {
  ...standardVat, AT:20,BG:20,HR:25,CZ:21,DK:25,EE:24,FI:25.5,GR:24,
  HU:27,IE:23,IT:22,LV:21,LT:21,PT:23,RO:21,SK:23,SI:22,ES:21,SE:25
};
const euro = new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'});
const regions = new Intl.DisplayNames('fr',{type:'region'});
const countries = Object.keys(leanVat).sort((a,b)=>regions.of(a).localeCompare(regions.of(b),'fr'));
const key = 'corviane_lean_country';
let prices;

export function countryPicker(select,onChange) {
  select.replaceChildren(...countries.map(code=>new Option(regions.of(code),code)));
  let saved;
  try { saved = localStorage.getItem(key) || localStorage.getItem('corviane_clp_country'); } catch {}
  select.value = countries.includes(saved) ? saved : 'BE';
  select.addEventListener('change',()=>{
    try { localStorage.setItem(key,select.value); } catch {}
    onChange();
  });
}

export function priceTable() {
  prices ??= fetch(new URL('lean/data/tarifs.json?v=ports-20261221',import.meta.url))
    .then(response => response.ok ? response.json() : {}).catch(()=>({}));
  return prices;
}
export const money = cents=>euro.format(cents / 100);
const taxed = (net,rate)=>Math.round(net * (1000 + rate * 10) / 1000);

export function unitPrice(table,ref,country) {
  const net = table[ref]?.[0];
  return Number.isSafeInteger(net) && net > 0 && Object.hasOwn(leanVat,country)
    ? taxed(net,leanVat[country]) : null;
}

export function quoteLean(table,entries,country) {
  let grams = 0;
  let subtotal = 0;
  let missingPrice = false;
  let missingWeight = false;
  for (const [ref,quantity] of entries) {
    const unit = unitPrice(table,ref,country);
    const weight = table[ref]?.[1];
    if (unit === null) missingPrice = true;
    else subtotal += unit * quantity;
    if (!Number.isSafeInteger(weight) || weight <= 0) missingWeight = true;
    else grams += weight * quantity;
  }
  if (!missingPrice && !missingWeight && grams === 0) {
    return {grams:0,delivery:0,carrier:null,subtotal:0,total:0};
  }
  const rates = Object.hasOwn(shipping,country) ? shipping[country] : null;
  let band = null;
  if (rates && !missingWeight && grams > 0) {
    if (grams <= 5000 && rates[0] !== null) band = 0;
    else if (grams < 10000) band = 1;
    else if (grams <= 19000) band = 2;
    else if (grams < 60000) band = 3;
    else if (grams <= 150000) band = 4;
  }
  const netShipping = band === null ? null : rates[band];
  const delivery = netShipping === null ? null : taxed(netShipping,leanVat[country]);
  return {
    grams:missingWeight ? null : grams,
    delivery,
    carrier:netShipping === null ? null : band === 0 ? 'UPS' : band < 3 ? 'GLS' : 'Raben (palette)',
    subtotal:missingPrice ? null : subtotal,
    total:missingPrice || delivery === null ? null : subtotal + delivery
  };
}
