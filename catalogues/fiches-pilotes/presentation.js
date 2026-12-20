(() => {
  const awBase = new URL('../catalogue-aw/', document.currentScript.src);
  const awFrenchBase = new URL('aw/fr/',document.currentScript.src);
  let awFrenchTitleRequest;
  async function awFrenchProducts(products) {
    awFrenchTitleRequest ??= fetch(new URL('titres.json',awFrenchBase)).then(response=>{
      if (!response.ok) throw new Error('Titres AW indisponibles');
      return response.json();
    });
    const titles = await awFrenchTitleRequest;
    return products.map(product=>({...product,originalName:product.name,name:titles[product.sku] ?? product.name}));
  }

  async function awFrenchDetails(product) {
    const response = await fetch(new URL(product.detailPage + '.json',awFrenchBase));
    if (!response.ok) throw new Error('Description AW indisponible');
    return (await response.json())[product.sku];
  }

  function awPhotos(product,detail) {
    return [...new Set([product.cover,...(product.photos ?? []),...(detail?.photos ?? [])]
      .filter(Boolean).map(source=>new URL(source,awBase).href))];
  }

  const cataloguesBase = new URL('../',document.currentScript.src);
  let matterhornReferencePromise;
  function loadMatterhornPhotoReferences() {
    matterhornReferencePromise ??= fetch(new URL('photos-matterhorn.json',document.currentScript?.src
      || new URL('fiches-pilotes/presentation.js',cataloguesBase)))
      .then(response => {
        if (!response.ok) throw new Error('Références photo indisponibles');
        return response.json();
      }).catch(() => ({covers:{},views:{}}));
    return matterhornReferencePromise;
  }

  function matterhornPhotos(id,urls,references) {
    const views = [...new Set(urls.filter(Boolean))];
    if (!views.length && references.covers[id]) views.push('');
    return views.map((source,index)=>[...new Set([
      references.views[source],index===0 ? references.covers[id] : null,source,
      source && source.replace('://srv0.','://')
    ].filter(Boolean).map(url=>new URL(url,cataloguesBase).href))]);
  }

  const awDepartments = {
    'Home & Garden':'Maison et déco', 'Candles & Holders':'Bougies et bougeoirs',
    'Fragrance':'Parfums et huiles parfumées', 'Aromatherapy':'Bien-être et aromathérapie',
    'Incense and Burners':'Encens et brûleurs', 'Bath & Body':'Bain et soins du corps',
    'Crystals & Esoterics':'Cristaux et ésotérisme', 'Jewellery':'Bijoux',
    'Bags & Accessories':'Sacs et accessoires', 'Clothing':'Vêtements',
    'Packaging':'Emballages cadeaux', 'Artisan Tea':'Thés artisanaux',
    'Musical Instruments':'Instruments de musique', 'Pet Accessories':'Accessoires pour animaux'
  };
  const awDepartment = category => awDepartments[category] ?? category ?? 'Autres articles';

  function populateDepartments(select, departments) {
    select.length = 1;
    const labels = new Set(departments);
    for (const label of [...labels].sort((a,b)=>a.localeCompare(b,'fr'))) {
      select.add(new Option(label,label));
    }
  }

  const clpDepartments = {
    'Tabourets de bar':'Chaises et tabourets', 'Chaises de salle à manger':'Chaises et tabourets',
    'Chaises de bureau':'Bureau', 'Chaises visiteurs':'Bureau', 'Bureaux':'Bureau',
    'Mobilier de jardin':'Mobilier de jardin', 'Bains de soleil':'Mobilier de jardin',
    'Arches et structures de jardin':'Structures de jardin', 'Pavillons et tonnelles':'Structures de jardin',
    'Autres meubles':'Mobilier intérieur', 'Tables':'Mobilier intérieur',
    'Étagères et bibliothèques':'Mobilier intérieur', 'Canapés':'Mobilier intérieur',
    'Lits':'Chambre', 'Coiffeuses':'Chambre', 'Portants et patères':'Rangement',
    'Accessoires décoratifs':'Décoration', 'Miroirs de salle de bain':'Salle de bain',
    'Accessoires de salle de bain':'Salle de bain', 'Équipement esthétique':'Équipement esthétique',
    'Boxe & sports de combat':'Sport'
  };
  const clpDepartment = category => clpDepartments[category] ?? category ?? 'Autres articles';

  function matterhornDepartment(category = '') {
    if (/homme$/i.test(category)) return 'Mode homme';
    if (/grossesse/i.test(category)) return 'Maternité';
    if (/grandes tailles/i.test(category)) return 'Grandes tailles';
    if (/sandales|bottes|bottines|baskets|chaussures|mocassins|cuissardes|ballerines|chaussons|escarpins/i.test(category)) return 'Chaussures';
    if (/sacs|écharpes|foulards|gants|casquettes|chapeaux|bonnets/i.test(category)) return 'Sacs et accessoires';
    if (/robes|jupes|combishorts/i.test(category)) return 'Robes, jupes et combinaisons';
    if (/pantalons|shorts|leggings|pantacourts/i.test(category)) return 'Pantalons et shorts';
    if (/manteaux|vestes|gilets|ponchos/i.test(category)) return 'Vestes, manteaux et gilets';
    if (/blouses|tuniques|sweats|pulls|chemises|tops/i.test(category)) return 'Hauts et pulls';
    return category || 'Autres articles';
  }

  function spreadProducts(products, department, available) {
    const groups = new Map();
    for (const product of products) {
      const label = department(product);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(product);
    }
    const queues = [...groups.values()].map(queue =>
      queue.sort((a,b)=>Number(available(b))-Number(available(a))));
    const result = [];
    // Show one article from each rayon per pass, with available items first.
    const maxLength = queues.reduce((max,queue)=>Math.max(max,queue.length),0);
    for (let index=0;index<maxLength;index++) {
      for (const queue of queues) if (queue[index]) result.push(queue[index]);
    }
    return result;
  }

  const awFeatured = ['RDS-151','SoyP-01','CandyJ-04','Vinstics-01','AWHBL-01',
    'JNS-01','CocoD-02','CWC-05','BIB-10'];
  function orderAw(products) {
    const bySku = new Map(products.map(product=>[product.sku,product]));
    const pinned = awFeatured.map(sku=>bySku.get(sku)).filter(product=>product?.active && product.stock > 0);
    const featuredSkus = new Set(pinned.map(product=>product.sku));
    const categories = new Map();
    for (const product of products) {
      if (featuredSkus.has(product.sku)) continue;
      const name = product.category || '';
      if (!categories.has(name)) categories.set(name,[]);
      categories.get(name).push(product);
    }
    const groups = [...categories.entries()]
      .sort(([a],[b])=>Number(a === 'Fragrance')-Number(b === 'Fragrance'))
      .map(([,rows])=>rows.sort((a,b)=>Number(b.active && b.stock > 0)-Number(a.active && a.stock > 0)));
    const ordered = [...pinned];
    const maxLength = groups.reduce((max,group)=>Math.max(max,group.length),0);
    for (let index=0;index<maxLength;index++) {
      for (const group of groups) if (group[index]) ordered.push(group[index]);
    }
    return ordered;
  }

  function photo(url,name) {
    const image = document.createElement('img');
    image.className = 'photo';
    image.referrerPolicy = 'no-referrer';
    image.decoding = 'async';
    image.alt = name;
    if (url) image.src = url;
    return image;
  }

  function gallery(container, urls, name) {
    const views = urls.map(value=>Array.isArray(value)?value.filter(Boolean):[value].filter(Boolean))
      .filter(sources=>sources.length);
    container.replaceChildren();
    const stage = document.createElement('div');
    const controls = document.createElement('div');
    controls.className = 'photo-views';
    container.append(stage,controls);
    function unavailable(target) {
      const placeholder = document.createElement('p');
      placeholder.className = 'photo photo-placeholder';
      placeholder.textContent = 'Photo indisponible.';
      target.replaceChildren(placeholder);
    }
    if (!views.length) {
      unavailable(stage);
      controls.classList.add('photo-views--empty');
      return;
    }
    const label = document.createElement('span');
    label.setAttribute('aria-live','polite');
    let index = 0;
    function show() {
      const sources = views[index];
      const image = photo(null,name + ' — vue ' + (index + 1));
      const frame = magnifiablePhoto(image);
      let attempt = 0;
      image.addEventListener('error', () => {
        if (frame.parentNode !== stage) return;
        attempt++;
        if (attempt < sources.length) image.src = sources[attempt];
        else unavailable(stage);
      });
      stage.replaceChildren(frame);
      image.src = sources[0];
      label.textContent = (index + 1) + ' / ' + views.length;
    }
    function arrow(step,title,symbol) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label',title);
      button.textContent = symbol;
      button.addEventListener('click', () => {
        index = (index + step + views.length) % views.length;
        show();
      });
      return button;
    }
    if (views.length > 1) controls.append(arrow(-1,'Vue précédente','‹'),label,arrow(1,'Vue suivante','›'));
    else controls.classList.add('photo-views--empty');
    show();
  }

  function quickPurchase(supplier,id,{country,disabled=false,chooseSize=false}={}) {
    return {disabled,chooseSize,async add() {
      const basket=window.corvianeBasket;
      const destination=country?.() || 'BE';
      if(supplier==='aw'){
        const products=await basket.aw();
        const product=products.find(item=>item.sku===id);
        const lines=basket.awLines(products);
        const current=lines.find(line=>line.product.sku===id);
        if(!product?.active || (current?.quantity??0)>=Math.min(product.stock,99) || (!current&&lines.length>=250))return false;
        if(!current)lines.push({product,quantity:0});
        basket.updateAw(lines,id,1);
        return true;
      }
      if(supplier==='clp')return (await basket.loadGarden()).change(id,1,destination);
      if(supplier==='matterhorn'){
        const products=await basket.matterhorn();
        const sizes=products.find(row=>row[0]===id)?.[4];
        return Boolean(sizes&&sizes.length<=1&&basket.updateMatterhorn(products,id,sizes[0]??'',1));
      }
      const lean=window.corvianeLeanBasket;
      const product=await lean.product(id);
      const current=lean.entries().get(id)??0;
      if(!product||current>=lean.limit(product))return false;
      if(!lean.setQuantity(id,current+1))return false;
      try{localStorage.setItem('corviane_clp_country',destination);}catch{}
      return true;
    }};
  }

  function card({id,name,category,cover,price,ageLabel,fallbackPhotos=[],purchase}) {
    const item = document.createElement('li');
    const article = document.createElement('article');
    const link = document.createElement('a');
    link.href = '?' + new URLSearchParams({reference:id});
    if (cover) {
      const image = photo(cover,name);
      image.loading = 'lazy';
      let touch = false;
      image.addEventListener('pointerdown', event => { touch = event.pointerType === 'touch'; });
      image.addEventListener('click', event => {
        if (touch) event.preventDefault();
        touch = false;
      });
      const frame = magnifiablePhoto(image);
      const alternatives = [...new Set(fallbackPhotos)].filter(url=>url!==cover);
      image.addEventListener('error', () => {
        if (alternatives.length) image.src = alternatives.shift();
        else {
          const note = document.createElement('span');
          note.className = 'photo photo-placeholder';
          note.textContent = 'Photo indisponible';
          frame.replaceWith(note);
        }
      });
      link.append(frame);
    } else {
      const placeholder = document.createElement('span');
      placeholder.className = 'photo photo-placeholder';
      placeholder.textContent = 'Photo indisponible';
      link.append(placeholder);
    }
    const info = document.createElement('div');
    info.className = 'card-text';
    const group = document.createElement('p');
    group.className = 'category';
    group.textContent = category || '';
    const title = document.createElement('h2');
    title.textContent = name + ' · ' + id;
    const value = document.createElement('p');
    value.className = 'price';
    value.textContent = price;
    const action = document.createElement('span');
    action.className = 'card-product-action';
    action.textContent = 'Voir le produit';
    info.append(group,title);
    if (ageLabel) {
      const age = document.createElement('p');
      age.className = 'category';
      age.textContent = ageLabel;
      info.append(age);
    }
    info.append(value,action);
    link.append(info);
    article.append(link);
    if(purchase){
      const controls=document.createElement('div');
      controls.className='card-quick-purchase';
      const button=document.createElement('button');
      button.type='button';
      button.className='add-to-cart';
      button.textContent=purchase.chooseSize?'Choisir la taille':'Ajouter au panier';
      button.disabled=purchase.disabled;
      const status=document.createElement('p');
      status.className='card-purchase-status';
      status.setAttribute('role','status');
      button.addEventListener('click',async()=>{
        if(purchase.chooseSize){location.assign(link.href);return;}
        button.disabled=true;
        try{
          status.textContent=await purchase.add()?'Ajouté au panier':'Stock ou quantité indisponible.';
        }catch{
          status.textContent='Impossible de mettre à jour le panier.';
        }finally{
          button.disabled=false;
        }
      });
      controls.append(button,status);
      article.append(controls);
    }
    item.append(article);
    return item;
  }

  const awFamilies = new Map([
    ['AWFO',{
      name:'Huiles parfumées d’ambiance – 10 ml', label:'Parfum',
      options:{1:'Ambre',3:'Pomme fraîche',4:'Musc d’Arabie',5:'Poudre pour bébé',6:'Banane',7:'Mûre',
        11:'Bois de cèdre',12:'Camomille',13:'Cerise',14:'Cannelle et orange',17:'Herbe coupée',
        18:'Violette intense et musc',19:'Violette du Devon',20:'Mûre bleue',21:'Rêve',23:'Oliban',
        24:'Freesia',25:'Géranium',27:'Rêve gothique',28:'Jardin secret',29:'Chèvrefeuille',
        31:'Magnolia du Japon',32:'Jasmin',33:'Lavande',34:'Citron et citron vert',36:'Lilas',
        37:'Muguet',38:'Mandarine',39:'Mangue',40:'Rose de minuit',41:'Myrrhe',42:'Nag Champa',
        43:'Magie de la nuit',44:'Fleur d’oranger',45:'Orange',46:'Fruit de la passion',47:'Patchouli',
        48:'Pêche',49:'Bonbon à la poire',50:'Menthe poivrée',51:'Pin',52:'Rose et musc',
        53:'Bois de santal',54:'Brise marine',55:'Sensuel',57:'Bouquet printanier',58:'Fraise',
        59:'Rose d’été',60:'Pois de senteur',61:'Vanille',62:'Vanille et musc',63:'Lavande blanche',
        64:'Musc blanc',65:'Promenade en forêt',66:'Ylang-ylang',69:'Cannelle et orange de Noël',
        70:'Oliban de Noël',73:'Myrrhe de Noël',74:'Bois de santal de Noël',76:'Chewing-gum',
        78:'Goyave',79:'Ananas',81:'Les Rois mages',83:'Baies de houx et gui',84:'Noix de coco',
        85:'Sang de dragon',86:'Violette de Parme',87:'Pastèque',88:'Fruit du dragon',89:'Kiwi',
        90:'Mangoustan',91:'Papaye',92:'Myrtille',93:'Aloe vera',94:'Piña colada',95:'Guimauve',
        96:'Coton frais',97:'Tartelette de Noël et sauce au brandy',98:'Pain d’épices chaud',
        99:'Prune givrée au sucre',100:'Chocolat chaud',101:'Châtaignes grillées',102:'Sapin',
        103:'Matin de fête',104:'Noël blanc',105:'Feu de bois crépitant',106:'Houx et lierre',
        107:'Soirées d’hiver',108:'Guirlande de Noël'}
    }],
    ['BINC',{
      name:'Cônes d’encens en vrac', label:'Parfum',
      options:{1:'Ambre',3:'Citronnelle',4:'Sang de dragon',5:'Oliban et myrrhe',6:'Chèvrefeuille',
        7:'Jasmin',8:'Lavande',9:'Fraise',10:'Vétiver doré',11:'Basilic sacré (Tulsi)',12:'Opium',
        13:'Nag Champa',14:'Noix de coco',15:'Musc tibétain',16:'Patchouli',17:'Pêche et mangue',
        18:'Bois de santal',19:'Citron',20:'Orange et cannelle',22:'Violette',23:'Rose de minuit',24:'Ylang-ylang'}
    }],
    ['ABP',{
      name:'Sels de bain en sac de jute – 7 kg', label:'Formule',
      options:{1:'Total Unwind',2:'Total Detox',3:'PMT',5:'Wake Up',6:'Colds & Flu',8:'Warming',9:'Decadence',10:'Sleepy Head'}
    }],
    ['BO',{
      name:'Huiles de base – 100 ml', label:'Type d’huile',
      options:{1:'Pépins de raisin',2:'Amande douce',3:'Jojoba',4:'Noyau de pêche',5:'Noyau d’abricot',
        6:'Noix de coco fractionnée',7:'Chanvre',8:'Avocat',9:'Germe de blé',10:'Onagre',11:'Macadamia',
        13:'Bourrache',14:'Olive',15:'Calendula',16:'Vitamine E naturelle',17:'Noisette',18:'Rose musquée',
        19:'Neem',20:'Ricin',22:'Argan',24:'Carthame'}
    }]
  ]);

  function awVariant(product) {
    const ref = /^([A-Z]+)-(\d+)$/i.exec(product.sku ?? product.id);
    if (!ref) return null;
    const family = awFamilies.get(ref[1].toUpperCase());
    const option = family?.options[Number(ref[2])];
    return option ? {family,option} : null;
  }

  function groupAwVariants(matches, catalogue) {
    const groups = new Map();
    for (const product of catalogue) {
      const variant = awVariant(product);
      if (!variant) continue;
      if (!groups.has(variant.family)) groups.set(variant.family,[]);
      groups.get(variant.family).push(product);
    }
    const seen = new Set();
    return matches.flatMap(product=>{
      const variant = product.supplier && product.supplier !== 'aw' ? null : awVariant(product);
      if (!variant) return [{product}];
      if (seen.has(variant.family)) return [];
      seen.add(variant.family);
      return [{product,variants:groups.get(variant.family)}];
    });
  }

  function awVariantSelect(product, variants, onChange) {
    const {family} = awVariant(product);
    const label = document.createElement('div');
    label.className = 'variant-choice';
    const title = document.createElement('span');
    title.textContent = family.label;
    label.append(title);
    const select = document.createElement('select');
    select.setAttribute('aria-label',family.label);
    if (family === awFamilies.get('AWFO')) select.dataset.optionSearch = 'parfums';
    const ordered = [...variants].sort((a,b)=>awVariant(a).option.localeCompare(awVariant(b).option,'fr'));
    for (const variant of ordered) {
      const id = variant.sku ?? variant.id;
      const available = variant.active && variant.stock > 0;
      select.add(new Option(awVariant(variant).option + (available ? '' : ' (indisponible)'),id));
    }
    select.value = product.sku ?? product.id;
    select.addEventListener('change',()=>{
      const selected = variants.find(item=>(item.sku ?? item.id) === select.value);
      if (selected) onChange(selected);
    });
    label.append(select);
    window.corvianeEnhanceSelect?.(select);
    return label;
  }

  function awVariantCard(product, variants, renderCard) {
    const {family} = awVariant(product);
    const item = document.createElement('li');
    const selector = awVariantSelect(product,variants,show);
    function show(selected) {
      const article = renderCard(selected,family.name + ' — ' + awVariant(selected).option).firstElementChild;
      const previous = item.firstElementChild;
      if (previous) {
        previous.replaceChild(article.firstElementChild,previous.firstElementChild);
        const controls=previous.querySelector('.card-quick-purchase');
        const nextControls=article.querySelector('.card-quick-purchase');
        if(controls&&nextControls)controls.replaceWith(nextControls);
      } else {
        article.append(selector);
        item.append(article);
      }
    }
    show(product);
    return item;
  }

  window.corvianePilotPresentation = {gallery,card,quickPurchase,awFrenchProducts,awFrenchDetails,awVariant,groupAwVariants,awVariantSelect,awVariantCard,awPhotos,awDepartment,clpDepartment,matterhornDepartment,populateDepartments,spreadProducts,loadMatterhornPhotoReferences,matterhornPhotos,orderAw};
  for (const container of document.querySelectorAll('.photos[data-gallery]')) {
    const urls = Array.from(container.querySelectorAll('img'), image => image.getAttribute('src'));
    gallery(container, urls, document.querySelector('h1').textContent);
  }
})();
