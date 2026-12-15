(() => {
  const cards = Array.from(document.querySelectorAll('article'));
  const nav = Array.from(document.querySelectorAll('.topics a'));
  const picker = document.querySelector('select');
  const bar = document.querySelector('.toolbar');
  const status = document.getElementById('counter');
  if (!cards.length || cards.length !== nav.length || cards.length !== picker.options.length) return;
  let current = 0;
  function show(index) {
    current = (index + cards.length) % cards.length;
    cards.forEach((card, i) => {
      card.hidden = i !== current;
      if (i === current) nav[i].setAttribute('aria-current', 'true');
      else nav[i].removeAttribute('aria-current');
    });
    picker.selectedIndex = current;
    const title = picker.options[current].textContent;
    status.textContent = (current + 1) + ' / ' + cards.length + '  ·  ' + title;
  }
  function select(index) {
    show(index);
    history.replaceState(null, '', '#' + cards[current].id);
  }
  function readLink() {
    show(Math.max(0, cards.findIndex(card => '#' + card.id === location.hash)));
  }
  nav.forEach((link, i) => link.addEventListener('click', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    select(i);
  }));
  picker.addEventListener('change', () => select(picker.selectedIndex));
  document.getElementById('previous').addEventListener('click', () => select(current - 1));
  document.getElementById('next').addEventListener('click', () => select(current + 1));
  window.addEventListener('hashchange', readLink);
  readLink();
  bar.hidden = false;
  document.documentElement.classList.add('enhanced');
})();
