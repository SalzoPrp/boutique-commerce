(() => {
  const sizesOnly = document.currentScript?.hasAttribute('data-tailles-seules');
  const renderedSizes = new WeakMap();

  function sizeButtons(select) {
    if (renderedSizes.has(select)) return renderedSizes.get(select);
    const group = document.createElement('div');
    group.className = 'corviane-tailles';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Taille');
    const message = document.createElement('small');
    message.setAttribute('role', 'status');
    select.classList.add('corviane-native-control');
    select.style.display = 'none';
    select.after(group);
    group.after(message);

    if (!document.getElementById('corviane-tailles-style')) {
      const styles = document.createElement('style');
      styles.id = 'corviane-tailles-style';
      styles.textContent = `
        .corviane-tailles{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
        .corviane-tailles[hidden]{display:none}
        .corviane-tailles button{font:inherit;width:auto;min-width:2.5rem;min-height:44px;padding:.3rem .6rem;border:1px solid #a87a31;border-radius:.3rem;background:#fffaf0;color:#332610;cursor:pointer}
        .corviane-tailles button[aria-pressed=true]{background:#efb13e;color:#171410}
        .corviane-tailles button:disabled{opacity:.55;cursor:default}
      `;
      document.head.append(styles);
    }

    function sync() {
      group.hidden = select.hidden;
      for (const button of group.children) {
        const index = Number(button.dataset.index);
        button.disabled = select.disabled || select.options[index]?.disabled;
        button.setAttribute('aria-pressed', String(index === select.selectedIndex));
      }
      if (select.value || select.hidden) message.textContent = '';
    }
    function render() {
      group.replaceChildren();
      Array.from(select.options).forEach((option, index) => {
        if (!option.value) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.index = index;
        button.textContent = option.label;
        button.addEventListener('click', () => {
          select.selectedIndex = index;
          select.dispatchEvent(new Event('input', {bubbles:true}));
          select.dispatchEvent(new Event('change', {bubbles:true}));
        });
        group.append(button);
      });
      sync();
    }
    select.addEventListener('change', sync);
    select.addEventListener('corviane-select-sync', sync);
    select.addEventListener('invalid', event => {
      event.preventDefault();
      message.textContent = 'Choisissez une taille.';
      group.querySelector('button:not(:disabled)')?.focus();
    });
    new MutationObserver(render).observe(select, {
      subtree:true, childList:true, characterData:true, attributes:true,
      attributeFilter:['disabled','hidden','label','selected']
    });
    renderedSizes.set(select, group);
    render();
    return group;
  }

  window.corvianeSizeButtons = sizeButtons;
  if (sizesOnly) return;
  function replaceSelect(select) {
    if (select.multiple || select.size > 1 || select.classList.contains('corviane-native-control')) return;
    if (select.matches('.size-selector, #taille')) {
      sizeButtons(select);
      return;
    }
    const label = select.labels?.[0];
    const labelText = select.getAttribute('aria-label') || (label && [...label.childNodes]
      .filter(node => node !== select).map(node => node.textContent).join('').trim()) || 'Choisir une option';
    const control = document.createElement('details');
    control.className = 'corviane-select';
    const trigger = document.createElement('summary');
    const choices = document.createElement('div');
    choices.className = 'corviane-select__options';
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',labelText);
    const searchLabel = select.dataset.optionSearch;
    const entries = searchLabel ? document.createElement('div') : choices;
    if (searchLabel) {
      control.classList.add('corviane-select--search');
      const header = document.createElement('div');
      header.className = 'corviane-select__search';
      const query = document.createElement('input');
      query.type = 'search';
      query.placeholder = 'Rechercher un parfum';
      query.setAttribute('aria-label',query.placeholder);
      const count = document.createElement('small');
      count.setAttribute('aria-live','polite');
      const normalize = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr');
      function filter() {
        const term = normalize(query.value.trim());
        let visible = 0;
        for (const button of entries.children) {
          button.hidden = !normalize(button.textContent).includes(term);
          if (!button.hidden) visible++;
        }
        count.textContent = term ? visible + ' sur ' + select.options.length + ' ' + searchLabel
          : select.options.length + ' ' + searchLabel;
      }
      query.addEventListener('input',filter);
      control.addEventListener('toggle',() => {
        if (!control.open) {
          query.value = '';
          filter();
        }
      });
      header.append(query,count);
      choices.append(header,entries);
      filter();
    }
    control.append(trigger,choices);
    select.after(control);
    select.classList.add('corviane-native-control');

    function close(focusTrigger = false) {
      control.open = false;
      if (focusTrigger) trigger.focus();
    }
    function sync() {
      const current = select.selectedOptions[0];
      trigger.textContent = current?.label || labelText;
      trigger.setAttribute('aria-label',labelText + ' : ' + (current?.label || ''));
      trigger.setAttribute('aria-disabled',String(select.disabled));
      trigger.tabIndex = select.disabled ? -1 : 0;
      control.hidden = select.hidden;
      if (select.disabled || select.hidden) close();
      [...entries.children].forEach((choice,index) => {
        choice.setAttribute('aria-pressed',String(index === select.selectedIndex));
      });
    }
    function render() {
      const buttons = Array.from(select.options,(option,index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'corviane-select__option';
        button.textContent = option.label;
        button.disabled = option.disabled || Boolean(option.closest('optgroup')?.disabled);
        button.addEventListener('click',() => {
          if (select.selectedIndex !== index) {
            select.selectedIndex = index;
            select.dispatchEvent(new Event('input',{bubbles:true}));
            select.dispatchEvent(new Event('change',{bubbles:true}));
          } else if (select.hasAttribute('data-reapply')) {
            select.dispatchEvent(new Event('change',{bubbles:true}));
          }
          sync();
          close(true);
        });
        return button;
      });
      entries.replaceChildren(...buttons);
      sync();
    }
    select.addEventListener('change',sync);
    select.addEventListener('corviane-select-sync',sync);
    trigger.addEventListener('click',event => {
      if (select.disabled) event.preventDefault();
      else sync();
    });
    control.addEventListener('keydown',event => {
      if (event.key === 'Escape' && control.open) {
        event.preventDefault();
        close(true);
        return;
      }
      if (select.disabled || !['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
      if (event.target.matches('input') && ['Home','End'].includes(event.key)) return;
      const available = Array.from(entries.querySelectorAll('button:not(:disabled):not([hidden])'));
      if (!available.length) return;
      event.preventDefault();
      control.open = true;
      const currentIndex = available.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0
        : event.key === 'End' ? available.length - 1
        : event.key === 'ArrowDown' ? Math.min(currentIndex + 1,available.length - 1)
        : currentIndex < 0 ? available.length - 1 : Math.max(currentIndex - 1,0);
      available[next].focus();
    });
    control.addEventListener('focusout',event => {
      if (event.relatedTarget && !control.contains(event.relatedTarget)) close();
    });
    label?.addEventListener('click',event => {
      if (event.target !== label && event.target.closest('a,button,input,summary,.corviane-select')) return;
      if (!select.disabled && !select.hidden) {
        event.preventDefault();
        trigger.focus();
      }
    });
    new MutationObserver(render).observe(select,{
      subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['disabled','hidden','label','selected']
    });
    render();
  }

  window.corvianeEnhanceSelect = replaceSelect;
  document.addEventListener('pointerdown',event => {
    for (const control of document.querySelectorAll('.corviane-select[open]')) {
      if (!control.contains(event.target)) control.open = false;
    }
  });
  window.addEventListener('pageshow',() => {
    document.querySelectorAll('select.corviane-native-control').forEach(select=>{
      select.dispatchEvent(new Event('corviane-select-sync'));
    });
  });

  function init() {
    document.querySelectorAll('main select, #checkoutForm select').forEach(replaceSelect);
    const dynamicRoot = document.querySelector('[data-corviane-dynamic-selects]');
    if (!dynamicRoot) return;
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches('select')) replaceSelect(node);
        node.querySelectorAll('select').forEach(replaceSelect);
      }
    }).observe(dynamicRoot,{childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
