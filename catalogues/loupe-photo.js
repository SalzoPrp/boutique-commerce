function magnifiablePhoto(img, container) {
  const frame = container || document.createElement('div');
  frame.classList.add('photo-zoom');
  const lens = document.createElement('span');
  lens.className = 'photo-lens';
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
    const fit = getComputedStyle(img).objectFit === 'cover' ? Math.max : Math.min;
    const scale = fit(rect.width/img.naturalWidth,rect.height/img.naturalHeight);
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
