(() => {
  function descriptionDialog(content, title, onOpen) {
    const dialog = document.createElement('dialog');
    dialog.className = 'description-dialog';
    dialog.setAttribute('aria-label', 'Description du produit');

    const header = document.createElement('div');
    header.className = 'description-dialog-head';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Fermer';
    close.addEventListener('click', () => dialog.close());
    header.append(title, close);

    const body = document.createElement('div');
    body.className = 'description-dialog-body';
    body.append(content);
    dialog.append(header, body);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'description-trigger';
    trigger.textContent = 'Lire la description';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', () => {
      dialog.showModal();
      onOpen?.();
    });

    const controls = document.createDocumentFragment();
    controls.append(trigger, dialog);
    return controls;
  }

  window.corvianeDescriptionDialog = descriptionDialog;
  for (const panel of document.querySelectorAll('section.description-panel[aria-labelledby]')) {
    const title = document.getElementById(panel.getAttribute('aria-labelledby'));
    if (!title || !panel.contains(title)) continue;
    const slot = document.createComment('Description produit');
    panel.before(slot);
    title.classList.add('description-dialog-title');
    slot.replaceWith(descriptionDialog(panel, title));
  }
})();
