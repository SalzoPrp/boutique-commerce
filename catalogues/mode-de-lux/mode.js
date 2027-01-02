window.MODE_DE_LUX_READY.then(() => {
'use strict';

function magnifiablePhoto(img, container) {
  const frame = container || document.createElement('div');
  frame.classList.add('photo-zoom');
  const lens = document.createElement('span');
  lens.className = 'photo-lens';
  lens.setAttribute('aria-hidden','true');
  lens.hidden = true;
  frame.append(img,lens);

  let touchStart;
  let touchActive = false;
  const hide = ()=>{ lens.hidden = true; };
  function closeTouch() {
    touchActive = false;
    touchStart = undefined;
    img.classList.remove('photo-touch-active');
    hide();
  }

  function show(event) {
    if (!img.complete || !img.naturalWidth) {
      hide();
      return;
    }

    const rect = img.getBoundingClientRect();
    const fit = getComputedStyle(img).objectFit === 'cover' ? Math.max : Math.min;
    const scale = fit(rect.width/img.naturalWidth,rect.height/img.naturalHeight);
    const width = img.naturalWidth*scale;
    const height = img.naturalHeight*scale;
    const offsetX = (rect.width-width)/2;
    const offsetY = (rect.height-height)/2;
    let x = event.clientX-rect.left;
    let y = event.clientY-rect.top;
    if (event.pointerType === 'touch') {
      // A contained photo can leave empty space inside its square frame.
      x = Math.min(Math.min(rect.width,offsetX+width),Math.max(Math.max(0,offsetX),x));
      y = Math.min(Math.min(rect.height,offsetY+height),Math.max(Math.max(0,offsetY),y));
    }
    const imageX = x-offsetX;
    const imageY = y-offsetY;
    if (event.pointerType !== 'touch' && (imageX<0 || imageX>width || imageY<0 || imageY>height)) {
      hide();
      return;
    }

    lens.hidden = false;
    const radius = lens.offsetWidth/2;
    const zoom = 2;
    lens.style.left = x+'px';
    lens.style.top = y+'px';
    lens.style.backgroundImage = 'url('+JSON.stringify(img.currentSrc)+')';
    lens.style.backgroundSize = width*zoom+'px '+height*zoom+'px';
    lens.style.backgroundPosition = (radius-imageX*zoom)+'px '+(radius-imageY*zoom)+'px';
  }

  img.addEventListener('pointerdown',event=>{
    if (event.pointerType === 'touch' && event.isPrimary) {
      touchStart = {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    }
  });
  img.addEventListener('pointermove',event=>{
    if (event.pointerType === 'mouse') {
      if (!touchActive) show(event);
      return;
    }
    if (touchStart?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX-touchStart.x,event.clientY-touchStart.y)>8) touchStart.moved = true;
    if (touchActive) show(event);
  });
  img.addEventListener('pointerup',event=>{
    if (touchStart?.id !== event.pointerId) return;
    const {moved} = touchStart;
    touchStart = undefined;
    if (moved) return;
    if (touchActive) {
      closeTouch();
    } else {
      show(event);
      if (lens.hidden) return;
      touchActive = true;
      img.classList.add('photo-touch-active');
    }
  });
  img.addEventListener('pointerleave',event=>{
    if (event.pointerType === 'mouse' && !touchActive) hide();
  });
  img.addEventListener('pointercancel',event=>{
    if (touchStart?.id === event.pointerId) closeTouch();
  });
  img.addEventListener('load',closeTouch);
  img.addEventListener('error',closeTouch);
  return frame;
}


const {products, updated} = window.MODE_DE_LUX;
const publicStock=location.origin==='https://corviane.eu';
let liveQuantities;
let stockReadFailed=false;
const buyableStock=variant=>publicStock ? (liveQuantities?.[variant.id] ?? 0) : variant.stock;
const stockLabel=variant=>publicStock&&!liveQuantities ? (stockReadFailed?'Stock à vérifier':'Stock en cours de vérification') : buyableStock(variant) ? 'En stock : '+buyableStock(variant) : 'Épuisé';
const byId = id => document.getElementById(id);
const currency = new Intl.NumberFormat('fr-BE', {style: 'currency', currency: 'EUR'});
const money = cents => currency.format(cents / 100);
const collator = new Intl.Collator('fr', {sensitivity: 'base', numeric: true});
const normalize = text => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const country = byId('pays');
const query = new URLSearchParams(location.search);
let product = products.find(item => item.id === query.get('reference'));
const pageSize = 36;
let page = 0;
let department = '';
let departmentGender = '';
let brand = '';
let type = '';
let basket = {};
let messageTimer;
const cartControls = [];
const colorFamilies = new Map();
for (const item of products) {
  if (!item.family) continue;
  if (!colorFamilies.has(item.family)) colorFamilies.set(item.family, new Map());
  const colors = colorFamilies.get(item.family);
  if (!colors.has(item.color)) colors.set(item.color, item);
}

function storageRead(key) {
  try { return localStorage.getItem('corviane-mode-prive-' + key); }
  catch { return null; }
}

function storageWrite(key, value) {
  try { localStorage.setItem('corviane-mode-prive-' + key, value); }
  catch { /* L’aperçu reste utilisable pendant cette session. */ }
}

try { basket = JSON.parse(storageRead('panier')) || {}; }
catch { basket = {}; }

let savedCountry = storageRead('pays');
if (location.pathname.includes('/catalogues/mode-de-lux/')) {
  try { savedCountry = localStorage.getItem('corviane_clp_country') || savedCountry; } catch {}
}
if ([...country.options].some(option => option.value === savedCountry)) country.value = savedCountry;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function catalogueMenu(label, allLabel, values, alphabetical, onSelect, keepLabel = false) {
  const menu = element('details', '', alphabetical ? 'marques-menu' : '');
  const summary = element('summary', label);
  const panel = element('div', '', 'volet');
  const entries = ['', ...new Set(values.filter(Boolean))].sort(collator.compare);
  const choices = [];
  function select(value) {
    for (const [choice, button] of choices) button.setAttribute('aria-pressed', String(choice === value));
    summary.textContent = keepLabel ? label : value && alphabetical ? 'Marque · ' + value : value || label;
    summary.dataset.active = String(Boolean(value));
  }
  let initial = '';
  for (const value of entries) {
    const letter = alphabetical && value && normalize(value[0]).toUpperCase();
    if (letter && letter !== initial) {
      initial = letter;
      panel.append(element('p', letter, 'marques-initiale'));
    }
    const choice = element('button', value || allLabel);
    choice.type = 'button';
    choice.setAttribute('aria-pressed', String(!value));
    choice.addEventListener('click', () => {
      select(value);
      menu.open = false;
      summary.focus();
      onSelect(value);
    });
    choices.push([value, choice]);
    panel.append(choice);
  }
  menu.addEventListener('toggle', () => {
    if (!menu.open) return;
    for (const other of document.querySelectorAll('details[open]')) {
      if (other !== menu && !other.contains(menu) && !menu.contains(other)) other.open = false;
    }
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.stopPropagation();
      menu.open = false;
      summary.focus();
    }
  });
  menu.append(summary, panel);
  return {menu, select};
}

function genderCatalogueMenu(label, items, onSelect) {
  const menu = element('details', '', 'gender-rayon');
  const summary = element('summary', label);
  const panel = element('div', '', 'volet');
  const all = element('button', 'Tout voir');
  all.type = 'button';
  all.addEventListener('click', () => {
    menu.open = false;
    summary.focus();
    onSelect('', '');
  });
  panel.append(all);
  const groups = new Map();
  for (const gender of ['Homme', 'Femme']) {
    const styles = items.filter(item => item.gender === gender).map(catalogueStyle);
    if (!styles.length) continue;
    const group = catalogueMenu(gender, 'Tout voir', styles, false, value => {
      menu.open = false;
      summary.focus();
      onSelect(value, gender);
    }, true);
    group.menu.classList.add('gender-menu');
    groups.set(gender, group);
    panel.append(group.menu);
  }
  menu.addEventListener('toggle', () => {
    if (menu.open) {
      for (const other of document.querySelectorAll('details[open]')) {
        if (other !== menu && !menu.contains(other)) other.open = false;
      }
    } else {
      for (const group of groups.values()) group.menu.open = false;
    }
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.stopPropagation();
      menu.open = false;
      summary.focus();
    }
  });
  menu.append(summary, panel);
  return {menu, select(value, gender = '') {
    all.setAttribute('aria-pressed', String(!value && !gender));
    for (const [key, group] of groups) {
      group.select(key === gender ? value : '');
      group.menu.querySelector('summary').dataset.active = String(key === gender);
    }
  }};
}

function optionVolet(select, label) {
  const menu = element('details', '', 'option-volet');
  const summary = element('summary');
  const list = element('div', '', 'option-liste');
  const buttons = [];
  for (const option of select.options) {
    const button = element('button', option.text);
    button.type = 'button';
    button.addEventListener('click', () => {
      select.value = option.value;
      menu.open = false;
      refresh();
      summary.focus({preventScroll:true});
      select.dispatchEvent(new Event('change'));
    });
    buttons.push([option, button]);
    list.append(button);
  }
  function refresh() {
    const selected = buttons.find(([option]) => option.value === select.value)?.[0];
    summary.textContent = selected ? label + ' · ' + selected.text : label;
    for (const [option, button] of buttons) {
      button.setAttribute('aria-pressed', String(option.value === select.value));
    }
  }
  menu.addEventListener('toggle', () => {
    if (!menu.open) return;
    for (const other of document.querySelectorAll('details[open]')) {
      if (other !== menu && !other.contains(menu) && !menu.contains(other)) other.open = false;
    }
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.stopPropagation();
      menu.open = false;
      summary.focus();
    }
  });
  select.hidden = true;
  menu.append(summary, list, select);
  refresh();
  return menu;
}

function colorControl(item, onChange) {
  const available = colorFamilies.get(item.family);
  if (!available || available.size < 2) return element('p', 'Coloris : ' + item.color, 'category');
  const select = element('select');
  for (const [color, match] of available) {
    select.add(new Option(color, color === item.color ? item.id : match.id));
  }
  select.value = item.id;
  select.addEventListener('change', () => onChange([...available.values()].find(match => match.id === select.value) ?? item));
  return optionVolet(select, 'Coloris');
}

function sizeChoices(select) {
  const wrapper = element('div');
  wrapper.append(select);
  window.corvianeSizeButtons(select);
  return wrapper;
}

function openPhoto(item, index) {
  const img = byId('photo-agrandie');
  img.src = item.zoomPhotos?.[index] || item.photos[index];
  img.alt = item.name + ' — vue ' + (index + 1);
  byId('zoom').showModal();
}

function cardGallery(item, href) {
  const gallery = element('div', '', 'card-gallery');
  const link = element('a', '', 'photo-frame');
  link.href = href;
  const photo = element('img', '', 'photo');
  photo.alt = item.name;
  photo.loading = 'lazy';
  gallery.append(magnifiablePhoto(photo, link));
  link.addEventListener('click', event => {
    if (event.pointerType === 'touch') event.preventDefault();
  });
  let index = 0;
  photo.src = item.photos[index];
  if (item.photos.length < 2) return gallery;
  const position = element('span', '1 / ' + item.photos.length, 'photo-position');
  position.setAttribute('aria-live', 'polite');
  const controls = element('div', '', 'photo-controls');
  for (const [step, symbol, label] of [[-1, '‹', 'Vue précédente'], [1, '›', 'Vue suivante']]) {
    const button = element('button', symbol, step < 0 ? 'photo-prev' : 'photo-next');
    button.type = 'button';
    button.setAttribute('aria-label', label + ' — ' + item.name);
    button.addEventListener('click', () => {
      index = (index + step + item.photos.length) % item.photos.length;
      photo.src = item.photos[index];
      position.textContent = (index + 1) + ' / ' + item.photos.length;
    });
    controls.append(button);
    if (step < 0) controls.append(position);
  }
  gallery.append(controls);
  return gallery;
}

function productCard(item, preferredSize) {
  const card = element('article', '', 'card');
  card.dataset.reference = item.id;
  const href = '?reference=' + encodeURIComponent(item.id);
  const info = element('div', '', 'info');
  const link = element('a');
  link.href = href;
  link.append(element('h2', item.name));
  const price = element('p', '', 'price');
  const meta = element('p', [item.style, 'Réf. ' + item.sku].filter(Boolean).join(' · '));
  const color = colorControl(item, next => {
    if (next.id === item.id) return;
    const adjacent = [...card.parentElement.children].find(other => other.dataset.reference === next.id);
    if (adjacent) adjacent.dispatchEvent(new CustomEvent('corviane-replace-color', {detail:item}));
    replaceColor(next, true);
  });
  function replaceColor(next, restoreFocus) {
    const replacement = productCard(next, selected()?.size);
    const index = cartControls.indexOf(update);
    if (index >= 0) cartControls.splice(index, 1);
    card.replaceWith(replacement);
    if (restoreFocus) replacement.querySelector('.option-volet summary')?.focus({preventScroll:true});
  }
  card.addEventListener('corviane-replace-color', event => replaceColor(event.detail, false));
  const size = element('select');
  const status = element('p');
  status.setAttribute('aria-live', 'polite');
  const sizes = item.variants.map(variant => variant.size).join(', ');
  const details = element('details', '', 'card-details');
  details.append(element('summary', 'Détails de l’article'), element('p', item.description, 'card-description'));
  const detail = element('a', 'Voir la fiche et la description', 'fiche-link');
  detail.href = href;
  details.append(detail);
  const buy = element('button', 'Ajouter au panier', 'add-to-cart');
  buy.type = 'button';
  addSizes(size, item.variants, preferredSize);
  const sizeMenu = sizeChoices(size);
  const selected = () => item.variants.find(entry => entry.id === size.value);
  const update = () => {
    const variant = selected();
    price.textContent = money(variant.prices[country.value]);
    status.textContent = stockLabel(variant);
    buy.disabled = (basket[variant.id] || 0) >= buyableStock(variant);
  };
  size.addEventListener('change', update);
  buy.addEventListener('click', () => addToBasket(selected()));
  cartControls.push(update);
  update();
  info.append(element('p', item.brand), link, price, meta, color, status, element('p', 'Tailles : ' + sizes), details);
  if (item.deal) info.append(element('p', 'Bons plans', 'category'));
  if (item.variants.length > 1) info.append(sizeMenu);
  info.append(buy);
  card.append(cardGallery(item, href), info);
  return card;
}

function catalogueStyle(item) {
  return item.style === 'Schuhe Derbies' ? 'Chaussures Derbies' : item.style;
}

function belongsToDepartment(item, value) {
  return !value || (value === 'Bons plans' ? item.deal : value === 'Casquettes & chapeaux' ? item.headwear : item.department === value);
}

function renderCatalogue() {
  const search = normalize(byId('recherche').value.trim());
  const matches = products.filter(item =>
    belongsToDepartment(item, department) && (!departmentGender || item.gender === departmentGender) &&
    (!brand || item.brand === brand) && (!type || catalogueStyle(item) === type) &&
    (!search || normalize([item.name, item.brand, item.sku, item.style, item.color, item.gender].join(' ')).includes(search)));
  const pages = Math.ceil(matches.length / pageSize);
  cartControls.length = 0;
  byId('items').replaceChildren(...matches.slice(page * pageSize, (page + 1) * pageSize).map(item => productCard(item)));
  byId('resultats').textContent = pages
    ? matches.length.toLocaleString('fr-BE') + ' références · Page ' + (page + 1) + ' sur ' + pages
    : 'Aucune référence trouvée.';
  byId('precedent').disabled = page === 0;
  byId('suivant').disabled = page + 1 >= pages;
  corvianePagination.render('precedent',['precedent','suivant'],page,pages,target=>{page=target;renderCatalogue();});
}

const allVariants = new Map(products.flatMap(item => item.variants.map(variant => [variant.id, {item, variant}])));
function renderBasket() {
  let subtotal = 0;
  const lines = [];
  for (const [id, quantity] of Object.entries(basket)) {
    const entry = allVariants.get(id);
    if (!entry || !Number.isInteger(quantity) || quantity <= 0) continue;
    const {item, variant} = entry;
    const total = quantity * variant.prices[country.value];
    subtotal += total;
    const line = element('li', quantity + ' × ' + item.name + ' · ' + item.color + ' · ' + variant.size + ' · ' + money(total) + ' ');
    const remove = element('button', 'Retirer', 'action');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      delete basket[id];
      storageWrite('panier', JSON.stringify(basket));
      renderBasket();
      refreshCartControls();
    });
    line.append(remove);
    lines.push(line);
  }
  byId('lignes').replaceChildren(...lines);
  const discount = subtotal >= 9900 ? Math.round(subtotal / 10) : 0;
  byId('totaux').textContent = subtotal
    ? 'Articles ' + money(subtotal) + ' TTC' +
      (discount ? ' · Remise −' + money(discount) + ' · Après remise ' + money(subtotal - discount) + ' TTC' : '')
    : 'Ton panier est vide.';
  const portDisplay = byId('port-mode');
  try {
    const quote = window.corvianeModeBasket.quote(products,basket,country.value);
    portDisplay.textContent = quote.rows.length
      ? 'Livraison standard estimée : ' + (quote.port===null?'À confirmer':money(quote.port)+' TTC') +
        ' · Total estimé : ' + (quote.total===null?'À confirmer':money(quote.total)+' TTC')
      : '';
  } catch {
    portDisplay.textContent = 'Vérifiez les articles et les quantités du panier.';
  }

}

function addSizes(select, variants, preferredSize) {
  select.replaceChildren();
  const sizeOrder = ['XXXS','XXS','XS','S','M','L','XL','XXL','XXXL','4XL','5XL','6XL'];
  const sizes = [...variants].sort((a, b) => {
    const first = sizeOrder.indexOf(a.size.toUpperCase());
    const second = sizeOrder.indexOf(b.size.toUpperCase());
    return first >= 0 && second >= 0 ? first - second : collator.compare(a.size, b.size);
  });
  for (const variant of sizes) {
    select.add(new Option(variant.size + ((!liveQuantities && publicStock) || buyableStock(variant) ? '' : ' · Épuisé'), variant.id));
  }
  select.value = (sizes.find(variant => variant.size === preferredSize) ?? sizes.find(variant => buyableStock(variant)) ?? sizes[0]).id;
}

function refreshCartControls() {
  if (product) renderVariant();
  else cartControls.forEach(update => update());
}

function addToBasket(variant) {
  const quantity = basket[variant.id] || 0;
  if (quantity >= buyableStock(variant)) return;
  basket[variant.id] = quantity + 1;
  storageWrite('panier', JSON.stringify(basket));
  renderBasket();
  refreshCartControls();
  const status = byId('statut');
  clearTimeout(messageTimer);
  status.textContent = 'Ajouté au panier';
  status.classList.add('visible');
  messageTimer = setTimeout(() => {
    status.classList.remove('visible');
    status.textContent = '';
  }, 2000);
}

function selectedVariant() {
  return product.variants.find(variant => variant.id === byId('taille').value);
}

function renderVariant() {
  const variant = selectedVariant();
  byId('stock').textContent = stockLabel(variant);
  byId('prix').textContent = money(variant.prices[country.value]) + ' TTC';
  byId('ajouter').disabled = (basket[variant.id] || 0) >= buyableStock(variant);
  const knownStock=!publicStock||Boolean(liveQuantities)&&Object.hasOwn(liveQuantities,variant.id);
  window.corvianeProductSeo?.set({catalogue:'mode',reference:product.id,sku:product.sku,name:product.name,description:product.description,images:product.photos,brand:product.brand,category:product.style,color:product.color,size:variant.size,gtin:variant.ean??variant.gtin,priceCents:variant.prices[country.value],inStock:knownStock?buyableStock(variant)>0:null});
}

function renderProduct(preferredSize) {
  document.title = product.name + ' | CORVIANE';
  byId('catalogue').hidden = true;
  byId('retour').hidden = false;
  byId('fiche').hidden = false;
  byId('identite').textContent = [product.brand, product.gender, product.style].filter(Boolean).join(' · ');
  byId('titre').textContent = product.name;
  byId('reference').textContent = 'Référence ' + product.sku;
  byId('coloris').replaceChildren(colorControl(product, next => {
    if (next.id === product.id) return;
    const size = selectedVariant()?.size;
    product = next;
    renderProduct(size);
    const url = new URL(location.href);
    url.searchParams.set('reference',next.id);
    history.replaceState(history.state,'',url);
    byId('coloris').querySelector('summary')?.focus({preventScroll:true});
  }));
  byId('texte').textContent = product.description;
  const details = Object.entries(product.details);
  if (/^[A-Z]{2}$/.test(product.origin)) {
    const origin = new Intl.DisplayNames(['fr'], {type: 'region'}).of(product.origin);
    details.push(['Fabrication', origin]);
  }
  byId('details').replaceChildren();
  for (const [label, value] of details) {
    byId('details').append(element('dt', label), element('dd', value));
  }
  byId('caracteristiques').hidden = !details.length;
  const frame = byId('ouvrir-zoom');
  const photo = element('img', '', 'photo');
  photo.id = 'photo';
  photo.src = product.photos[0];
  photo.alt = product.name;
  photo.dataset.index = '0';
  frame.replaceChildren();
  magnifiablePhoto(photo, frame);
  frame.onclick = event => {
    if (event.pointerType !== 'touch') openPhoto(product, Number(byId('photo').dataset.index));
  };
  byId('vues').replaceChildren();
  product.photos.forEach((url, index) => {
    const button = element('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Vue ' + (index + 1));
    button.setAttribute('aria-pressed', String(index === 0));
    const thumbnail = element('img');
    thumbnail.src = url;
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    button.append(thumbnail);
    button.addEventListener('click', () => {
      for (const view of byId('vues').children) view.setAttribute('aria-pressed', String(view === button));
      byId('photo').src = url;
      byId('photo').dataset.index = String(index);
    });
    byId('vues').append(button);
  });
  const size = element('select');
  size.id = 'taille';
  addSizes(size, product.variants, preferredSize);
  size.addEventListener('change', renderVariant);
  byId('taille-volet').replaceChildren(sizeChoices(size));
  byId('ajouter').onclick = () => addToBasket(selectedVariant());
  renderVariant();
}

function initializeCatalogue() {
  const toolbar = byId('rayons');
  const restart = () => { page = 0; renderCatalogue(); };
  const buttonRayons = new Map();
  const modeRayons = new Map();
  function updateRayons() {
    for (const [value, button] of buttonRayons) button.setAttribute('aria-pressed', String(value === department));
    for (const [value, control] of modeRayons) {
      control.select(value === department ? type : '', value === department ? departmentGender : '');
      control.menu.querySelector('summary').dataset.active = String(value === department);
    }
  }

  const typeMenu = catalogueMenu('Type d’article', 'Tous les types', products.map(catalogueStyle), false, value => {
    type = value;
    updateRayons();
    restart();
  });
  const brandMenu = catalogueMenu('Toutes les marques', 'Toutes les marques', products.map(item => item.brand), true, value => {
    brand = value;
    if (brand) {
      department = '';
      departmentGender = '';
      type = '';
      typeMenu.select('');
      byId('recherche').value = '';
      updateRayons();
    }
    restart();
  });
  toolbar.append(brandMenu.menu);
  const departments = [
    ['', 'Tout voir'], ...['Homme', 'Femme', 'Chaussures', 'Sacs', 'Accessoires', 'Casquettes & chapeaux', 'Bons plans'].map(value => [value, value]),
  ];
  const requestedDepartment = query.get('rayon');
  if (departments.some(([value]) => value === requestedDepartment)) {
    department = requestedDepartment;
    const requestedGender = query.get('public');
    if (['Homme', 'Femme'].includes(requestedGender) && ['Chaussures','Sacs','Accessoires','Casquettes & chapeaux'].includes(department)) {
      departmentGender = requestedGender;
    }
  }
  for (const [value, label] of departments) {
    if (value) {
      const items = products.filter(item => belongsToDepartment(item, value));
      const choose = (selected, gender = '') => {
        department = value;
        departmentGender = gender;
        type = selected;
        typeMenu.select(selected);
        updateRayons();
        restart();
      };
      const menu = ['Chaussures', 'Sacs', 'Accessoires', 'Casquettes & chapeaux'].includes(value)
        ? genderCatalogueMenu(label, items, choose)
        : catalogueMenu(label, 'Tout voir', items.map(catalogueStyle), false, choose, true);
      modeRayons.set(value, menu);
      toolbar.append(menu.menu);
      continue;
    }
    const button = element('button', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      department = value;
      departmentGender = '';
      type = '';
      typeMenu.select('');
      updateRayons();
      restart();
    });
    buttonRayons.set(value, button);
    toolbar.append(button);
  }
  toolbar.append(typeMenu.menu);
  byId('recherche').addEventListener('input', restart);
  byId('precedent').addEventListener('click', () => { page--; renderCatalogue(); });
  byId('suivant').addEventListener('click', () => { page++; renderCatalogue(); });
  updateRayons();
  renderCatalogue();
}

const linkedCatalogue = location.pathname.includes('/catalogues/mode-de-lux/');
const home = byId('accueil');
if (linkedCatalogue) {
  home.href = '../../index.html';
  byId('catalogues-prives').hidden = false;
  byId('panier-commun').hidden = false;
  for(const id of ['panier-commun','fiche-panier-commun']){
    byId(id)?.addEventListener('click',()=>{
      try { localStorage.setItem('corviane_clp_country', country.value); } catch {}
    });
  }
}
byId('page-precedente').addEventListener('click', () => {
  if (document.referrer && new URL(document.referrer).origin === location.origin) history.back();
  else if (product) location.assign('?');
  else if (linkedCatalogue) location.assign(home.href);
});

byId('pays-volet').append(optionVolet(country, 'Pays de livraison'));
country.addEventListener('change', () => {
  storageWrite('pays', country.value);
  if (linkedCatalogue) { try { localStorage.setItem('corviane_clp_country', country.value); } catch {} }
  if (product) renderVariant();
  else renderCatalogue();
  renderBasket();
});

byId('stock-date').textContent = 'Stock relevé le ' + new Intl.DateTimeFormat('fr-BE', {
  timeZone: 'Europe/Brussels', dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(updated)) + ' (heure de Bruxelles).';
if (product) {
  byId('livraison-retours-fiche').append(byId('retours-mode-de-lux'));
  renderProduct();
} else initializeCatalogue();
renderBasket();

async function refreshLiveStock() {
  if (!publicStock || document.hidden) return;
  const previous=liveQuantities;
  const previousFailure=stockReadFailed;
  try {
    const {quantities,checkedAt}=await window.corvianeGriffatiStock();
    liveQuantities=quantities;
    stockReadFailed=false;
    byId('stock-date').textContent='Stock vérifié le '+new Intl.DateTimeFormat('fr-BE',{
      timeZone:'Europe/Brussels',dateStyle:'medium',timeStyle:'short'
    }).format(new Date(checkedAt))+' (heure de Bruxelles).';
  } catch {
    liveQuantities=undefined;
    stockReadFailed=true;
    byId('stock-date').textContent='Le stock fournisseur est momentanément indisponible.';
  }
  if (previous!==liveQuantities || previousFailure!==stockReadFailed) {
    if (product) {
      const current=selectedVariant();
      if (current && previous!==liveQuantities) {
        const size=byId('taille');
        addSizes(size,product.variants,current.size);
      }
      renderVariant();
    } else renderCatalogue();
  }
}
if(publicStock) {
  refreshLiveStock();
  window.setInterval(refreshLiveStock,60000);
  document.addEventListener('visibilitychange',refreshLiveStock);
}

function syncModeSelection() {
  try { basket=window.corvianeModeBasket.entries(); } catch { return; }
  renderBasket();
  refreshCartControls();
}
window.addEventListener('storage',event=>{
  if(event.key===window.corvianeModeBasket.key || event.key===null) syncModeSelection();
});
window.addEventListener('pageshow',event=>{if(event.persisted) syncModeSelection();});

}).catch(error => {
  document.getElementById('resultats').textContent = 'Catalogue momentanément indisponible.';
  console.error(error);
});
