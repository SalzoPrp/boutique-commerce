const sections = {
  'Jardin & terrasse': ['Mobilier de jardin','Bains de soleil','Pavillons et tonnelles','Arches et structures de jardin'],
  'Salon & salle à manger': ['Canapés','Tables','Chaises de salle à manger','Tabourets de bar','Autres meubles'],
  'Chambre & rangement': ['Lits','Coiffeuses','Étagères et bibliothèques','Portants et patères'],
  'Bureau': ['Bureaux','Chaises de bureau','Chaises visiteurs'],
  'Salle de bain': ['Miroirs de salle de bain','Accessoires de salle de bain'],
  'Déco & accessoires': ['Accessoires décoratifs'],
  'Équipement esthétique': ['Équipement esthétique'],
  'Sport & loisirs': ['Boxe & sports de combat']
};
const navigation = document.getElementById('categories');
const all = document.getElementById('all');
const result = document.getElementById('results');
const query = document.getElementById('query');
let category = '';
const pageSize = 36;
let page = 0;
const descriptions = new Map();
const colorSelections = new Map();
const colorGroups = new Map();
for (const product of Object.values(corvianeClpCatalogue)) {
  if (!product.colorGroup) continue;
  if (!colorGroups.has(product.colorGroup)) colorGroups.set(product.colorGroup,[]);
  colorGroups.get(product.colorGroup).push(product);
}

const country = document.getElementById('country');
const sort = document.getElementById('sort');
const stock = document.getElementById('stock');
const products = document.getElementById('products');
const items = document.getElementById('items');
const euros = new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'});

function node(tag,text,className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function control(text,label,action) {
  const button = node('button',text);
  button.type = 'button';
  if (label) button.setAttribute('aria-label',label);
  button.onclick = action;
  return button;
}

function description(product) {
  const panel = node('details');
  const summary = node('summary','Description du fabricant');
  const body = node('div');
  panel.append(summary,body);
  panel.addEventListener('toggle',async()=>{
    if (!panel.open || body.textContent) return;
    body.textContent = 'Chargement de la description…';
    const group = product.id.slice(0,2);
    try {
      if (!descriptions.has(group)) {
        const pending = fetch('../fiches-clp/'+group+'.json').then(response=>{
          if (response.status === 404) return {};
          if (!response.ok) throw new Error('Description indisponible');
          return response.json();
        });
        descriptions.set(group,pending);
      }
      const text = (await descriptions.get(group))[product.id];
      body.replaceChildren();
      if (text) {
        body.lang = 'fr';
        for (const paragraph of text.split('\n')) body.append(node('p',paragraph));
      } else body.textContent = 'Description non fournie.';
    } catch {
      descriptions.delete(group);
      body.textContent = 'Description momentanément indisponible.';
      panel.addEventListener('toggle',()=>{ if (!panel.open) body.textContent = ''; },{once:true});
    }
  });
  return panel;
}

const scalaFrames = [
  [['320975',25],['320978',46]],
  [['320976',25],['320979',46]]
];

function variantDimensions(product) {
  return product.dimensions || (product.storeWidth
    ? product.storeWidth+' × '+(product.storeHeight ?? 150)+' cm'
    : '');
}

function card(product) {
  const element = node('article');
  const variants = colorGroups.get(product.colorGroup);
  const gallery = node('div');
  const info = node('div',null,'card-text');
  element.append(gallery);
  const frames = scalaFrames.find(options=>options.some(([id])=>id===product.id));
  if (frames) {
    const label = node('label','Hauteur du cadre ');
    const select = node('select');
    for (const [id,height] of frames) {
      const variant = corvianeClpCatalogue[id];
      const unavailable = corvianeClp.priceFor(variant,country.value) === null;
      const status = unavailable ? ' · Indisponible pour ce pays' : variant.stock ? '' : ' · Rupture de stock';
      const option = node('option',height+' cm'+status);
      option.value = id;
      select.append(option);
    }
    select.value = product.id;
    select.addEventListener('change',()=>showVariant(corvianeClpCatalogue[select.value],gallery,info));
    label.append(select);
    element.append(label);
  }
  if (variants) {
    const label = node('label','Coloris ');
    const select = node('select');
    function setColors(selected) {
      select.replaceChildren();
      for (const variant of variants) {
        if (variantDimensions(variant) !== variantDimensions(selected)) continue;
        const unavailable = corvianeClp.priceFor(variant,country.value) === null;
        const status = unavailable ? ' · Indisponible pour ce pays' : variant.stock ? '' : ' · Rupture de stock';
        const option = node('option',variant.color+status);
        option.value = variant.id;
        select.append(option);
      }
      select.value = selected.id;
    }

    function choose(variant) {
      colorSelections.set(product.colorGroup,variant.id);
      showVariant(variant,gallery,info);
    }

    if (variantDimensions(product)) {
      const sizeLabel = node('label','Dimensions ');
      const size = node('select');
      const dimensions = [...new Set(variants.map(variantDimensions))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
      for (const dimension of dimensions) {
        const option = node('option',dimension);
        option.value = dimension;
        size.append(option);
      }
      size.value = variantDimensions(product);
      size.addEventListener('change',()=>{
        const color = corvianeClpCatalogue[select.value].color;
        const options = variants.filter(variant=>variantDimensions(variant)===size.value);
        const available = options.filter(variant=>variant.stock && corvianeClp.priceFor(variant,country.value)!==null);
        const selected = options.find(variant=>variant.color===color) || available[0] || options[0];
        setColors(selected);
        choose(selected);
      });
      sizeLabel.append(size);
      element.append(sizeLabel);
    }

    setColors(product);
    select.addEventListener('change',()=>choose(corvianeClpCatalogue[select.value]));
    label.append(select);
    if (!product.dimensions || new Set(variants.map(variant=>variant.color)).size>1) element.append(label);
  }
  element.append(info);
  showVariant(product,gallery,info);
  return element;
}

function magnifiablePhoto(img) {
  const frame = node('div',null,'photo-zoom');
  const lens = node('span',null,'photo-lens');
  lens.setAttribute('aria-hidden','true');
  lens.hidden = true;
  frame.append(img,lens);

  const hide = ()=>{ lens.hidden = true; };
  img.addEventListener('pointermove',event=>{
    if (event.pointerType !== 'mouse' || !img.complete || !img.naturalWidth) {
      hide();
      return;
    }

    const rect = img.getBoundingClientRect();
    const scale = Math.min(rect.width/img.naturalWidth,rect.height/img.naturalHeight);
    const width = img.naturalWidth*scale;
    const height = img.naturalHeight*scale;
    const x = event.clientX-rect.left;
    const y = event.clientY-rect.top;
    const imageX = x-(rect.width-width)/2;
    const imageY = y-(rect.height-height)/2;
    if (imageX<0 || imageX>width || imageY<0 || imageY>height) {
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
  });
  img.addEventListener('pointerleave',hide);
  img.addEventListener('pointercancel',hide);
  img.addEventListener('load',hide);
  img.addEventListener('error',hide);
  return frame;
}

function showVariant(product,gallery,info) {
  gallery.replaceChildren();
  info.replaceChildren();
  const img = node('img',null,'photo');
  img.alt = [product.name,product.color].filter(Boolean).join(' · ');
  img.loading = 'lazy';
  if (product.photos.length) img.src = product.photos[0];
  gallery.append(product.photos.length ? magnifiablePhoto(img) : node('p',product.color ? 'Photo indisponible pour ce coloris' : 'Photo non fournie','photo'));
  const controls = node('div',null,'photo-views');
  if (product.photos.length > 1) {
    let view = 0;
    const label = node('span','1 / '+product.photos.length);
    label.setAttribute('aria-live','polite');
    function show(step) {
      view = (view+step+product.photos.length)%product.photos.length;
      img.src = product.photos[view];
      img.alt = [product.name,product.color,'vue '+(view+1)].filter(Boolean).join(' · ');
      label.textContent = (view+1)+' / '+product.photos.length;
    }
    controls.append(control('‹','Vue précédente',()=>show(-1)),label,control('›','Vue suivante',()=>show(1)));
  }
  gallery.append(controls);
  const price = corvianeClp.priceFor(product,country.value);
  const quantity = corvianeClp.lines().find(line=>line.product.id===product.id)?.quantity ?? 0;
  const add = control('Ajouter au panier',null,()=>{
    if (corvianeClp.change(product.id,1,country.value)) window.showCorvianeBasketNotice('Ajouté au panier');
  });
  add.className = 'add-to-cart';
  add.dataset.add = product.id;
  add.disabled = price===null || quantity>=Math.min(product.stock,99);
  info.append(node('p','Réf. '+product.id,'category'),node('h2',product.name));
  if (price===null) info.append(node('p','Indisponible pour ce pays','stock-status'));
  else info.append(node('p',euros.format(price/100),'price'),node('small','TVAC hors livraison'));
  info.append(description(product));
  if (!product.stock) info.append(node('p','Rupture de stock','stock-status'));
  info.append(add);
}

function render(resetPage = true) {
  if (resetPage) page = 0;
  const available = Object.values(corvianeClpCatalogue).filter(p=>corvianeClp.priceFor(p,country.value)!==null);
  const present = new Set(available.map(p=>p.category));
  for (const menu of navigation.querySelectorAll('details')) {
    for (const button of menu.querySelectorAll('button')) button.parentElement.hidden = !present.has(button.textContent);
    menu.hidden = !menu.querySelector('li:not([hidden])');
  }
  if (category && !present.has(category)) {
    category = '';
    navigation.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    navigation.querySelector('[data-active="true"]')?.removeAttribute('data-active');
    all.setAttribute('aria-pressed','true');
  }
  const needle = query.value.trim().toLocaleLowerCase('fr');
  const matchingVariants = available.filter(p=>(!category || p.category===category)
    && (!stock.checked || p.stock>0)
    && (reference===needle && Object.hasOwn(corvianeClpCatalogue,needle) ? p.id===needle : (p.id+' '+p.name+' '+(p.supplierName || '')+' '+(p.color || '')).toLocaleLowerCase('fr').includes(needle)));
  const byModel = new Map();
  for (const product of matchingVariants) {
    const key = product.colorGroup || product.id;
    const preferred = needle === product.id || colorSelections.get(product.colorGroup) === product.id;
    if (preferred || !byModel.has(key)) byModel.set(key,product);
  }
  const matches = [...byModel.values()];
  if (sort.value) matches.sort((a,b)=>(a.prices[country.value]-b.prices[country.value])*(sort.value==='asc'?1:-1));
  result.textContent = matches.length+' résultat'+(matches.length===1?'':'s');
  const pages = Math.ceil(matches.length/pageSize);
  const pagination = document.getElementById('pagination');
  pagination.hidden = pages<2;
  document.getElementById('page-number').textContent = (page+1)+' / '+pages;
  document.getElementById('prev-page').disabled = page===0;
  document.getElementById('next-page').disabled = page+1>=pages;
  products.replaceChildren(...matches.slice(page*pageSize,(page+1)*pageSize).map(card));
}

let basketRender = 0;

async function renderBasket() {
  const request = ++basketRender;
  const checkout = document.getElementById('checkout-link');
  const hash = corvianeBasket.matterhornHash();
  let aw = [], matterhorn = [];
  try {
    const savedAw = JSON.parse(localStorage.getItem(corvianeBasket.awKey) || '[]');
    const savedFashion = hash.startsWith('#matterhorn=') ? JSON.parse(decodeURIComponent(hash.slice('#matterhorn='.length))) : [];
    if (Array.isArray(savedAw)) aw = savedAw;
    if (Array.isArray(savedFashion)) matterhorn = savedFashion;
  } catch { /* The other selections remain available in the checkout for review. */ }

  const lines = corvianeClp.lines();
  items.replaceChildren();
  const mixed = aw.length > 0 || matterhorn.length > 0;
  checkout.hidden = !lines.length && !mixed;
  if (!lines.length && !mixed) items.append(node('p','Votre panier est vide.'));
  let subtotal = 0;
  for (const {product,quantity} of lines) {
    const name = [product.name,product.color].filter(Boolean).join(' · ');
    const price = corvianeClp.priceFor(product,country.value);
    const change = delta => corvianeClp.change(product.id,delta,country.value);
    if (price == null) {
      const row = node('p',name+' · Indisponible pour ce pays ');
      row.append(control('Retirer',null,()=>change(-quantity)));
      items.append(row);
    } else {
      subtotal += price*quantity;
      corvianeBasket.catalogueCartRow(items,{name,reference:product.id,price,quantity,max:Math.min(product.stock,99),change});
    }
  }
  if (lines.length) {
    const rate = subtotal >= 99900 ? 10 : subtotal >= 49900 ? 5 : 0;
    const discount = corvianeClp.discountFor(subtotal);
    if (rate) {
      items.append(node('p','Remise de '+rate+' % sur les articles'+(mixed ? ' Jardin, maison & déco' : '')+' : −'+euros.format(discount/100)));
      items.append(node('p',(mixed ? 'Articles Jardin, maison & déco après remise : ' : 'Articles après remise : ')+euros.format((subtotal-discount)/100)));
    }
    const shipping = corvianeClp.shippingFor(lines,country.value);
    items.append(node('p',(mixed ? 'Livraison Jardin, maison & déco : ' : 'Livraison : ')+(shipping === null ? 'À confirmer' : euros.format(shipping/100))));
    if (!mixed) items.append(node('p','Total : '+(shipping === null ? 'À confirmer' : euros.format((subtotal-discount+shipping)/100))));
  }
  if (!mixed) return;
  const other = node('div');
  other.append(node('p','Chargement des autres articles du panier…'));
  items.append(other);
  try {
    const [{calculate}, awProducts, matterhornProducts] = await Promise.all([
      import('../devis-public.js'),corvianeBasket.aw(),corvianeBasket.matterhorn()
    ]);
    if (request !== basketRender) return;
    const quote = calculate({country:country.value,aw,matterhorn});
    other.replaceChildren();
    const awRows = corvianeBasket.awLines(awProducts);
    const fashionRows = readMatterhornCart(matterhornProducts,hash);
    quote.aw.forEach(({sku,name,quantity},index)=>{
      const row = awRows.find(({product})=>product.sku===sku);
      if (!row) return;
      corvianeBasket.catalogueCartRow(other,{name,reference:sku,quantity,price:quote.awPrices[index]/quantity,
        max:Math.min(row.product.stock,99),change:delta=>{
          corvianeBasket.updateAw(corvianeBasket.awLines(awProducts),sku,delta);
          renderBasket();
        }});
    });
    quote.matterhorn.forEach(({id,size,name,quantity},index)=>{
      const row = fashionRows.find(line=>line.id===id && line.size===size);
      if (!row) return;
      const used = fashionRows.filter(line=>line.id===id).reduce((sum,line)=>sum+line.quantity,0);
      corvianeBasket.catalogueCartRow(other,{name,reference:id,size,quantity,price:quote.matterhornPrices[index]/quantity,
        max:Math.min(99,row.stock-used+quantity),change:delta=>{
          if (corvianeBasket.updateMatterhorn(matterhornProducts,id,size,delta)) renderBasket();
        }});
    });
    other.append(node('p','Voir les remises et le total des trois catalogues dans le récapitulatif.'));
  } catch {
    if (request === basketRender) other.replaceChildren(node('p','Autres articles à vérifier dans le récapitulatif.'));
  }
}

function select(label, button) {
  category = label;
  navigation.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
  navigation.querySelector('[data-active="true"]')?.removeAttribute('data-active');
  button.setAttribute('aria-pressed','true');
  const menu = button.closest('details');
  if (menu) {
    menu.querySelector('summary').setAttribute('data-active','true');
    menu.open = false;
    menu.querySelector('summary').focus();
  }
  render();
}

for (const [label, children] of Object.entries(sections)) {
  const menu = document.createElement('details');
  menu.name = 'rubriques';
  const heading = document.createElement('summary');
  heading.textContent = label;
  const list = document.createElement('ul');
  list.className = 'volet';
  for (const child of children) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed','false');
    button.textContent = child;
    button.addEventListener('click',() => select(child,button));
    row.append(button);
    list.append(row);
  }
  menu.append(heading,list);
  navigation.append(menu);
}
all.addEventListener('click',() => {
  for (const menu of navigation.querySelectorAll('details[open]')) menu.open = false;
  select('',all);
});
navigation.addEventListener('keydown',event => {
  const menu = event.target.closest('details[open]');
  if (event.key === 'Escape' && menu) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
for (const [id,delta] of [['prev-page',-1],['next-page',1]]) {
  document.getElementById(id).addEventListener('click',()=>{
    page += delta;
    render(false);
    result.scrollIntoView();
  });
}
const savedCountry = corvianeClp.country();
if (Array.from(country.options).some(option=>option.value===savedCountry)) country.value = savedCountry;
const reference = new URLSearchParams(location.search).get('reference');
if (reference && Object.hasOwn(corvianeClpCatalogue,reference)) query.value = reference;
query.addEventListener('input',render);
sort.addEventListener('change',render);
stock.addEventListener('change',render);
country.addEventListener('change',()=>{
  corvianeClp.saveCountry(country.value);
  render(); renderBasket();
});
corvianeClp.onChange(()=>{
  renderBasket();
  const quantities = new Map(corvianeClp.lines().map(({product,quantity})=>[product.id,quantity]));
  for (const add of products.querySelectorAll('button[data-add]')) {
    const product = corvianeClpCatalogue[add.dataset.add];
    const quantity = quantities.get(product.id) ?? 0;
    add.disabled = corvianeClp.priceFor(product,country.value)===null || quantity>=Math.min(product.stock,99);
  }
});
corvianeBasket.bindChanges(corvianeBasket.awKey,renderBasket);
corvianeBasket.bindChanges(corvianeBasket.matterhornKey,renderBasket);
render();
renderBasket();

document.getElementById('back').addEventListener('click',()=>{
  if (history.length > 1) history.back();
  else location.assign(document.getElementById('home').href);
});
