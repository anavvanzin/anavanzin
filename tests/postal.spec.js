const { test, expect } = require('@playwright/test');

// Run against the repository's static server: npx playwright test tests/postal.spec.js
test.use({ locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'no-preference' });

const openLetter = '.hero-secondary a.secondary[href="/intro/"]';
const letter = 'dialog#postal-letter';
const skip = letter + ' button.letter-skip';

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await context.route('**/*', route => {
    const req = route.request();
    return new URL(req.url()).origin === origin && ['GET', 'HEAD'].includes(req.method())
      ? route.continue() : route.abort('blockedbyclient');
  });
});

async function home(page, width, { seen = true } = {}) {
  await page.setViewportSize({ width, height: 900 });
  if (seen) await page.addInitScript(() => sessionStorage.setItem('av-intro-seen', '1'));
  await page.goto('/');
  await expect(page.locator('#name')).toBeVisible();
  await expect(page.locator(letter)).toBeHidden();
  const logo = page.locator('.postal-logo');
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute('src', '/assets/postal/logo.webp');
  await expect(page.locator('.brand img')).toHaveAttribute('src', '/assets/postal/logo.webp');
  await expect(logo).toHaveCSS('object-fit', 'contain');
  await expect(logo).toHaveCSS('filter', 'none');
  await expect(logo).toHaveCSS('transform', 'none');
  await expect(page.locator('.postmark,.postal-stamp').filter({visible:true})).toHaveCount(0);
  await expect(page.locator('#stamp-caption')).toContainText('Álbum de selos');
  await expect(page.locator(openLetter)).toHaveAccessibleName(seen ? /rever carta/i : /abrir carta/i);
  await expect(page.locator('dialog[open], #intro-overlay, #av-loader')).toHaveCount(0);
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
}

async function checkReturn(page) {
  await expect(page.locator(letter)).toBeHidden({ timeout: 9500 });
  await expect(page.locator(openLetter)).toBeFocused();
  await expect(page).toHaveURL('/');
}

test('A carta abre e termina sozinha na primeira visita, sem sair da página', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator(letter + '[open].printing')).toBeVisible();
  await expect(page.locator(skip)).toHaveAccessibleName(/pular abertura/i);
  await expect(page.locator(letter)).toBeHidden({ timeout: 13000 });
  await expect(page).toHaveURL('/');
  await expect(page.locator(openLetter)).toHaveAccessibleName(/rever carta/i);
  expect(await page.evaluate(() => sessionStorage.getItem('av-intro-seen'))).toBe('1');
  await page.reload();
  await expect(page.locator(letter)).toBeHidden();
  await expect(page.locator(openLetter)).toHaveAccessibleName(/rever carta/i);
  await page.goto('/trabalhos/');
  await page.goBack();
  await expect(page.locator(letter)).toBeHidden();
  await expect(page.locator(openLetter)).toHaveAccessibleName(/rever carta/i);
  await page.locator('.stamp-next').click();
  await expect(page.locator('#stamp-caption')).toContainText('Vigília');
});

for (const action of ['Esc', 'Pular abertura']) {
  test('Abertura automática no celular permite sair com ' + action, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator(skip)).toBeVisible();
    if (action === 'Esc') await page.keyboard.press('Escape');
    else await page.locator(skip).click();
    await expect(page.locator(letter)).toBeHidden();
    await expect(page.locator(openLetter)).toHaveAccessibleName(/rever carta/i);
    await page.locator(openLetter).click();
    await expect(page.locator(letter)).toBeVisible();
    await page.keyboard.press('Escape');
    await checkReturn(page);
  });
}

test('Link para a âncora principal preserva o destino e dispensa a abertura', async ({ page }) => {
  await page.goto('/#main');
  await expect(page).toHaveURL('/#main');
  await expect(page.locator(letter)).toBeHidden();
  await page.locator('.index-toggle').click();
  await expect(page.locator('#site-index')).toBeVisible();
});

for (const width of [320, 390, 1440]) {
  test('Selos, teclado, navegação e idioma em ' + width + ' px', async ({ page }) => {
    await home(page, width);
    const prev = page.locator('.stamp-prev');
    const next = page.locator('.stamp-next');
    const caption = page.locator('#stamp-caption');
    for (const control of [prev, next]) {
      await expect(control).toBeVisible();
      await expect(control).toHaveAccessibleName(/\S/);
    }
    await prev.click();
    await expect(caption).toHaveText('15 / 15 · Celeste II');
    await next.click();
    await expect(caption).toHaveText('Álbum de selos');
    await next.press('ArrowRight');
    await expect(caption).toHaveText('01 / 15 · Vigília');
    await expect(page.locator('.postmark')).toBeVisible();
    await expect(page.locator('.postal-logo')).toBeHidden();
    await next.press('ArrowLeft');
    await expect(caption).toHaveText('Álbum de selos');
    await expect(page.locator('.postmark')).toBeHidden();

    for (const [lang, name] of [['en', /replay letter/i], ['pt', /rever carta/i]]) {
      await page.locator('.lang button[data-lang="' + lang + '"]').click();
      await expect(page.locator('html')).toHaveAttribute('lang', lang === 'en' ? 'en' : 'pt-BR');
      await expect(page.locator(openLetter)).toHaveAccessibleName(name);
      await expect(caption).toHaveText(lang === 'en' ? 'Stamp album' : 'Álbum de selos');
      await expect(page.locator('.postal-logo')).toHaveAccessibleName(lang === 'en' ? /wine/ : /vinho/);
      await expect(page.locator('.hero-panel .door')).toHaveCount(3);
      await page.evaluate(async () => { await document.fonts.ready; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.locator('.index-toggle').press('Enter');
    await expect(page.locator('#site-index')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#site-index')).toBeHidden();
  });
}

test('Carta em inglês, Esc, botão de saída e término automático', async ({ page }) => {
  await home(page, 1440);
  await page.locator('.lang button[data-lang="en"]').click();
  for (const action of ['escape', 'click', 'finish']) {
    await page.locator(openLetter).press('Enter');
    await expect(page.locator(letter)).toBeVisible();
    await expect(page.locator(letter)).toHaveAccessibleName(/\S/);
    await expect(page.locator(letter + ' canvas').first()).toBeVisible();
    await expect(page.locator(skip)).toHaveAccessibleName(/skip|close|continue|enter/i);
    await expect(page).toHaveURL('/');
    if (action === 'escape') await page.keyboard.press('Escape');
    if (action === 'click') await page.locator(skip).click();
    await checkReturn(page);
  }
});

test('Movimento reduzido mantém a folha aberta até a saída manual', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page, 390, { seen: false });
  await page.locator(openLetter).click();
  await expect(page.locator(letter + '.still')).toBeVisible();
  // Deliberately wait beyond the animated sequence to detect unintended auto-close.
  await page.waitForTimeout(5500);
  await expect(page.locator(letter)).toBeVisible();
  await page.locator(skip).press('Enter');
  await checkReturn(page);
});

test('Entrada direta preserva o dossiê e o evento av:intro-finished', async ({ page }) => {
  let ended = false;
  await page.exposeFunction('reportPostalEnd', () => { ended = true; });
  await page.addInitScript(() => {
    window.addEventListener('av:intro-finished', () => window.reportPostalEnd(), { once: true });
  });
  await page.goto('/intro/');
  await page.locator('.letter-skip[href="/readme"]').click();
  await expect.poll(() => ended).toBe(true);
  await expect(page).toHaveURL(/\/readme$/);
  if (process.env.PAGES_UI_TEST_URL) await expect(page).toHaveTitle(/Dossiê/);
});

test('Falha de frente.webp deixa o site operável', async ({ page }) => {
  let failed = false;
  await page.route('**/assets/postal/frente.webp*', route => {
    failed = true;
    return route.abort('failed');
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect.poll(() => failed).toBe(true);
  await expect(page.locator(letter)).toBeHidden();
  await expect(page).toHaveURL('/');
  await page.locator('.lang button[data-lang="en"]').click();
  await expect(page.locator(openLetter)).toHaveAccessibleName(/open letter/i);
});

test.describe('Sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('Navegação móvel, portas e saída da carta funcionam por links', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/');
    await expect(page.locator('h1#name')).toBeVisible();
    await expect(page.locator('#nav-links a[href="/sobre"]')).toBeVisible();
    const doors = page.locator('.hero-panel a.door[href]');
    await expect(doors).toHaveCount(3);
    for (const door of await doors.all()) await expect(door).toBeVisible();
    await page.locator(openLetter).click();
    await expect(page).toHaveURL('/intro/');
    await expect(page.locator('.letter-skip[href="/readme"]')).toBeVisible();
    await page.locator('a[href="/"]:visible').first().click();
    await expect(page.locator('#name')).toBeVisible();
  });
});

test('Arrastar à esquerda muda o exemplar, arrastar para baixo mantém o selo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page, 390, { seen: false });
  const stamp = await page.locator('.postal-print').boundingBox();
  async function drag(dx,dy) {
    const x = stamp.x+stamp.width/2, y = stamp.y+stamp.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+dx,y+dy,{steps:4});
    await page.mouse.up();
  }
  await drag(-70,0);
  await expect(page.locator('#stamp-caption')).toContainText('Vigília');
  await drag(4,80);
  await expect(page.locator('#stamp-caption')).toContainText('Vigília');
});
