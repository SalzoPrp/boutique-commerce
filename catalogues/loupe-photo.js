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
