(() => {
  const awBase = new URL('../catalogue-aw/', document.currentScript.src);
  function awPhotos(product,detail) {
    return [...new Set([product.cover,...(product.photos ?? []),...(detail?.photos ?? [])]
      .filter(Boolean).map(source=>new URL(source,awBase).href))];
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
    container.replaceChildren();
    const controls = document.createElement('div');
    controls.className = 'photo-views';
    if (!urls.length) {
      const placeholder = document.createElement('p');
      placeholder.className = 'photo photo-placeholder';
      placeholder.textContent = 'Photo indisponible.';
      controls.classList.add('photo-views--empty');
      container.append(placeholder,controls);
      return;
    }
    const image = photo(null,name);
    container.append(magnifiablePhoto(image));
    const label = document.createElement('span');
    label.setAttribute('aria-live','polite');
    let index = 0;
    function show() {
      image.alt = name + ' — vue ' + (index + 1);
      image.src = urls[index];
      label.textContent = (index + 1) + ' / ' + urls.length;
    }
    function arrow(step, title, symbol) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label',title);
      button.textContent = symbol;
      button.addEventListener('click', () => {
        index = (index + step + urls.length) % urls.length;
        show();
      });
      return button;
    }
    if (urls.length > 1) {
      controls.append(arrow(-1,'Vue précédente','‹'),label,arrow(1,'Vue suivante','›'));
    } else controls.classList.add('photo-views--empty');
    container.append(controls);
    show();
  }

  function card({id,name,category,cover,price,fallbackPhotos=[]}) {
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
    info.append(group,title,value,action);
    link.append(info);
    article.append(link);
    item.append(article);
    return item;
  }

  window.corvianePilotPresentation = {gallery,card,awPhotos};
  for (const container of document.querySelectorAll('.photos[data-gallery]')) {
    const urls = Array.from(container.querySelectorAll('img'), image => image.getAttribute('src'));
    gallery(container, urls, document.querySelector('h1').textContent);
  }
})();
