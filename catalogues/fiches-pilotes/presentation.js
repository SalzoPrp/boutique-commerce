(() => {
  const awBase = new URL('../catalogue-aw/', document.currentScript.src);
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

  function card({id,name,category,cover,price,ageLabel,fallbackPhotos=[]}) {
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
    item.append(article);
    return item;
  }

  window.corvianePilotPresentation = {gallery,card,awPhotos,awDepartment,clpDepartment,matterhornDepartment,populateDepartments,spreadProducts,loadMatterhornPhotoReferences,matterhornPhotos,orderAw};
  for (const container of document.querySelectorAll('.photos[data-gallery]')) {
    const urls = Array.from(container.querySelectorAll('img'), image => image.getAttribute('src'));
    gallery(container, urls, document.querySelector('h1').textContent);
  }
})();
