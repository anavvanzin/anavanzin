(() => {
  'use strict';
  const prefix = '/assets/postal/';
  const mark = new Image();
  mark.onload = () => document.getElementById('name').classList.add('with-print');
  mark.src = prefix + 'nome.webp';

  // Titles belong to the prints. The descriptions, including the initial one,
  // follow the same PT/EN setting as the rest of the page.
  const prints = [
    ['vigilia', 'Vigília', 'Uma mão sustenta uma vela acesa ao lado da inicial A.', 'A hand holds a lit candle beside the initial A.'],
    ['11', 'Justitia', 'Os pratos de uma balança pendem da letra A.', 'The pans of a balance hang from the letter A.'],
    ['13', 'Studium', 'A inicial A entre as páginas de um livro aberto e duas velas.', 'The initial A between the pages of a book and two candles.'],
    ['16', 'Aeternitas', 'Uma serpente forma um círculo em torno do A.', 'A serpent forms a circle around the A.'],
    ['17', 'Ex Libris', 'Um rosto se repete invertido numa ampulheta.', 'A face is mirrored in an hourglass.'],
    ['08', 'Poesia', 'Uma pena traça uma linha sob o A.', 'A quill draws a line under the A.'],
    ['14', 'Concordia', 'Duas mãos se encontram sob uma coroa de rosas.', 'Two hands meet beneath a garland of roses.'],
    ['12', 'Tempus', 'Uma ampulheta marca o tempo no centro do A.', 'An hourglass marks the passage of time inside the A.'],
    ['07', 'Biblioteca', 'A letra A sobre um livro aberto.', 'The letter A above an open book.'],
    ['09', 'Arte', 'Um pincel atravessa a letra A.', 'A brush crosses the letter A.'],
    ['04', 'Celeste', 'Uma lua crescente, estrelas e a letra A.', 'A crescent moon, stars and the letter A.'],
    ['01', 'Clássico', 'A inicial A entre duas linhas finas.', 'The initial A framed by fine rules.'],
    ['02', 'Ultramarino', 'Uma moldura de quatro cantos envolve a inicial.', 'A four-corner frame around the initial.'],
    ['03', 'Modernista', 'Duas faixas diagonais ladeiam a data.', 'Two diagonal stripes beside the date.'],
    ['10', 'Celeste II', 'A letra A entre a lua e as estrelas.', 'The letter A between the moon and stars.']
  ];
  const album = document.querySelector('.postal-album');
  const stamp = album.querySelector('.postal-stamp');
  const caption = album.querySelector('#stamp-caption');
  const number = n => String(n).padStart(2,'0');
  // The cover is outside the numbered series.
  const cover = prints.length;
  let current = cover;
  let request = cover;

  function describe() {
    const en = document.documentElement.lang === 'en';
    if (current === cover) {
      caption.textContent = en ? 'Stamp album' : 'Álbum de selos';
      return;
    }
    const item = prints[current];
    stamp.setAttribute('aria-label', (en ? 'Brazil 1997 stamp. ' : 'Selo Brasil 1997. ') + item[en ? 3 : 2]);
    const n = document.createElement('b');
    n.textContent = number(current+1);
    caption.replaceChildren(n, ' / ' + number(prints.length) + ' · ' + item[1]);
  }
  function step(delta) {
    const count = prints.length + 1;
    request = (request + delta + count) % count;
    const next = request;
    if (next === cover) {
      current = cover;
      album.setAttribute('data-cover', '');
      describe();
      return;
    }
    const photo = new Image();
    photo.onload = () => {
      if (request !== next) return;
      current = next;
      album.removeAttribute('data-cover');
      stamp.style.backgroundImage = 'url("' + photo.src + '")';
      stamp.toggleAttribute('data-series', current !== 0);
      describe();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const layer of [stamp, album.querySelector('.postmark')]) {
          layer.getAnimations().forEach(animation => { animation.cancel(); animation.play(); });
        }
      }
    };
    photo.onerror = () => {
      if (request !== next) return;
      request = current;
      caption.textContent = document.documentElement.lang === 'en' ? 'Stamp unavailable' : 'Selo indisponível';
    };
    photo.src = prefix + prints[next][0] + '.webp';
  }
  album.querySelectorAll('button').forEach((button,i) => {
    button.hidden = false;
    button.addEventListener('click', () => step(i ? 1 : -1));
  });
  album.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  // Preserve vertical page scrolling and pinch zoom when handling a swipe.
  const surface = album.querySelector('.postal-print');
  let start = null;
  surface.addEventListener('pointerdown', event => {
    start = event.isPrimary && event.button === 0 ? event : null;
    if (start) surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointercancel', () => { start = null; });
  surface.addEventListener('pointerup', event => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(38, Math.abs(dy)*1.5)) step(dx < 0 ? 1 : -1);
  });
  new MutationObserver(describe).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  describe();
})();
