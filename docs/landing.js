(() => {
  const menu = document.getElementById('menu');
  const bar = menu.closest('.bar');
  const expanded = () => menu.getAttribute('aria-expanded') === 'true';
  function setOpen(value) {
    menu.setAttribute('aria-expanded', String(value));
    menu.setAttribute('aria-label', value ? 'Close navigation' : 'Open navigation');
  }
  menu.hidden = false;
  menu.addEventListener('click', () => setOpen(!expanded()));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin',event => {
    if (!bar.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (expanded() && event.key === 'Escape') {
      setOpen(false);
      menu.focus();
    }
  });
  window.matchMedia('(max-width:56rem)').addEventListener('change', () => setOpen(false));

  const picture = document.getElementById('tour-image');
  const caption = document.getElementById('tour-caption');
  const expand = document.querySelector('.enlarge');
  for (const panel of document.querySelectorAll('details[data-image]')) {
    panel.addEventListener('toggle', () => {
      if (!panel.open) return;
      const asset = 'assets/' + panel.dataset.image;
      expand.href = asset;
      picture.alt = panel.dataset.alt;
      picture.src = asset;
      caption.textContent = panel.dataset.caption;
      picture.classList.remove('enter');
      requestAnimationFrame(() => picture.classList.add('enter'));
    });
  }
  const dialog = document.getElementById('lightbox');
  const zoom = document.getElementById('zoom');
  if (typeof dialog.showModal === 'function') {
    function showImage() {
      const full = dialog.querySelector('img');
      full.src = picture.src;
      full.alt = picture.alt;
      dialog.showModal();
    }
    zoom.hidden = false;
    expand.addEventListener('click',event => {
      if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showImage();
    });
    zoom.addEventListener('click', showImage);
    dialog.addEventListener('click',event => {
      if (event.target === dialog) dialog.close();
    });
  }
})();

(() => {
  const panel = document.querySelector('.save-setup');
  const button = panel.querySelector('#copy-setup');
  const message = panel.querySelector('#copy-status');
  const link = new URL('guides/windows/', document.querySelector('link[rel=canonical]').href).href;
  if (!navigator.clipboard?.writeText) {
    button.hidden = true;
    message.textContent = link;
  }
  panel.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      message.textContent = 'Setup link copied.';
    } catch {
      message.textContent = 'Copy this link manually — ' + link;
    }
  });
})();

// Make deep links to a specific parent task reveal its instructions.
(() => {
  function revealTask() {
    if (location.hash !== '#family-controls') return;
    const task = document.getElementById('family-controls');
    task.open = true;
    task.scrollIntoView({block: 'start'});
  }
  window.addEventListener('hashchange', revealTask);
  document.querySelectorAll('a[href="#family-controls"]').forEach(link =>
    link.addEventListener('click', () => { document.getElementById('family-controls').open = true; }));
  revealTask();
})();
