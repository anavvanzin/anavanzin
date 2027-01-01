// @ts-check
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Mentoria PPG (Frente 1) E2E Test Suite
 * 
 * Tests the academic mentoring platform (mentoria.anavanzin.com / mentoria/index.html)
 * following the 4-tier opaque-box methodology:
 * - Tier 1: Feature Coverage & Route Integrity
 * - Tier 2: Boundary & Corner Cases + Ecosystem Bridges
 * - Tier 3: Content Fidelity & Pricing Verification
 * - Tier 4: Real-World Scenarios, Interaction & Responsive Audit
 */

const VIEWPORTS = [
  { name: 'Mobile SE (320px)', width: 320, height: 568 },
  { name: 'Mobile Standard (390px)', width: 390, height: 844 },
  { name: 'Tablet Portrait (768px)', width: 768, height: 1024 },
  { name: 'Tablet Landscape / Laptop (1024px)', width: 1024, height: 768 },
  { name: 'Desktop Large (1440px)', width: 1440, height: 900 },
];

// Exercise only the local release, including its own fonts and illustrations.
test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Mentoria tests require a local baseURL');
  const origin = new URL(baseURL).origin;
  await page.route(url => url.origin !== origin, route => route.abort('blockedbyclient'));
});

test.describe('Frente 1: Mentoria PPG — Tier 1: Route Integrity & Feature Coverage', () => {

  test('T1.1: /mentoria/ resolves with HTTP 200, valid canonical and metadata', async ({ page }) => {
    const response = await page.goto('/mentoria/');
    expect(response).not.toBeNull();
    expect(response?.status()).toBe(200);

    // Title verification
    const title = await page.title();
    expect(title).toMatch(/Mentoria.*Ana Vanzin|Ana Vanzin.*Mentoria/i);

    // Canonical link tag
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    const canonicalHref = await canonical.getAttribute('href');
    expect(canonicalHref).toMatch(/^https:\/\/mentoria\.anavanzin\.com\/?$/);

    const hero = 'https://anavanzin.com/assets/mentoria/engraving-hero.png';
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://mentoria.anavanzin.com/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', hero);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', hero);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');

    // Meta description verification
    const metaDesc = page.locator('meta[name="description"]');
    await expect(metaDesc).toHaveCount(1);
    const descContent = await metaDesc.getAttribute('content');
    expect(descContent).toBeTruthy();
    expect(descContent ? descContent.length : 0).toBeGreaterThan(20);

    // Meta viewport tag
    const metaViewport = page.locator('meta[name="viewport"]');
    await expect(metaViewport).toHaveCount(1);
  });

  test('T1.2: Local asset preservation in assets/mentoria/ with zero broken images', async ({ page }) => {
    // Collect network responses to detect broken images
    const failedImageUrls = [];
    page.on('response', response => {
      const url = response.url();
      if (url.match(/\.(png|jpg|jpeg|svg|webp)/i) && response.status() >= 400) {
        failedImageUrls.push({ url, status: response.status() });
      }
    });

    await page.goto('/mentoria/');

    // Include decorative images and those outside the initial viewport.
    const images = page.locator('img');
    await expect(images).toHaveCount(11);
    const loaded = await images.evaluateAll(nodes => Promise.all(nodes.map(async img => {
      if (!(img instanceof HTMLImageElement)) throw new Error('Expected an image');
      await img.decode();
      return img.currentSrc;
    })));
    const originals = ['edelweiss-seal', 'edelweiss-flourish', 'edelweiss-flower', 'engraving-hero', 'work-council'];
    expect(new Set(loaded)).toEqual(new Set(originals.map(name =>
      new URL('/assets/mentoria/' + name + '.png', page.url()).href
    )));
    expect(failedImageUrls).toEqual([]);
  });

  test('T1.3: Staging mirror av-os-staging/mentoria/index.html parity with canonical', async () => {
    const canonicalPath = path.resolve(__dirname, '../mentoria/index.html');
    const stagingPath = path.resolve(__dirname, '../av-os-staging/mentoria/index.html');

    expect(fs.existsSync(canonicalPath)).toBe(true);
    expect(fs.existsSync(stagingPath)).toBe(true);

    const canonicalContent = fs.readFileSync(canonicalPath, 'utf8');
    const stagingContent = fs.readFileSync(stagingPath, 'utf8');

    // Canonical and staging must be in sync
    expect(canonicalContent.length).toBeGreaterThan(500);
    expect(stagingContent.length).toBeGreaterThan(500);
    expect(stagingContent).toBe(canonicalContent);
  });
});

test.describe('Frente 1: Mentoria PPG — Tier 2: Boundary & Corner Cases + Ecosystem Cross-Navigation', () => {

  test('T2.1: Colophon bridge card before footer links to Studio (/studio)', async ({ page }) => {
    await page.goto('/mentoria/');

    // Locates the pre-footer colophon card
    const colophonLink = page.locator('a[href*="studio"]').first();
    await expect(colophonLink).toBeVisible();

    const colophonText = await page.locator('body').innerText();
    expect(colophonText).toMatch(/ARQUITETURA DIGITAL AUTORAL/i);

    const targetHref = await colophonLink.getAttribute('href');
    expect(targetHref).toBe('https://anavanzin.com/studio/');
    // A relative path passes on the main domain but fails on the canonical subdomain.
    const studioLinks = await page.locator('a[href*="studio"]').evaluateAll(
      links => links.map(link => new URL(link.getAttribute('href'), 'https://mentoria.anavanzin.com/').href)
    );
    expect(studioLinks).toHaveLength(2);
    expect(studioLinks.every(url => url === 'https://anavanzin.com/studio/')).toBe(true);
  });

  test('T2.2: Cross-navigation links to open methodology repositories /estudar/ and /metodologia/', async ({ page }) => {
    await page.goto('/mentoria/');

    // Must link to open repositories as living proof
    const estudarLink = page.locator('a[href*="/estudar/"], a[href*="anavanzin.com/estudar"]');
    const metodologiaLink = page.locator('a[href*="/metodologia/"], a[href*="anavanzin.com/metodologia"]');

    await expect(estudarLink.first()).toBeVisible();
    await expect(metodologiaLink.first()).toBeVisible();
  });

  test('T2.3: Security hygiene — External links have rel="noopener"', async ({ page }) => {
    await page.goto('/mentoria/');

    const externalBlankLinks = page.locator('a[target="_blank"]');
    const count = await externalBlankLinks.count();

    for (let i = 0; i < count; i++) {
      const rel = await externalBlankLinks.nth(i).getAttribute('rel');
      expect(rel).toMatch(/noopener/);
    }
  });
});

test.describe('Frente 1: Mentoria PPG — Tier 3: Content Fidelity & Pricing Verification', () => {

  test('T3.1: All 4 pricing tiers are transparently displayed with exact figures', async ({ page }) => {
    await page.goto('/mentoria/');
    await expect(page.locator('.price-val')).toHaveText(['R$ 550', 'R$ 1.690', 'R$ 2.590', 'R$ 390']);
    const content = await page.locator('body').innerText();

    // 01. Leitura Crítica & Parecer de Projeto — R$ 550
    expect(content).toMatch(/R\$\s*550/);
    expect(content).toMatch(/Leitura Cr[íi]tica|Parecer de Projeto/i);

    // 02. Ciclo de Estruturação de Projeto — R$ 1.690
    expect(content).toMatch(/R\$\s*1\.?690/);
    expect(content).toMatch(/Ciclo de Estrutura[çc][ãa]o/i);

    // 03. Mentoria Completa de Candidatura — R$ 2.590
    expect(content).toMatch(/R\$\s*2\.?590/);
    expect(content).toMatch(/Mentoria Completa|Ponta a Ponta/i);

    // 04. Planejamento Pré-Banca: Arguição Simulada — R$ 390
    expect(content).toMatch(/R\$\s*390/);
    expect(content).toMatch(/Argui[çc][ãa]o Simulada|Pr[ée]-Banca/i);
  });

  test('T3.2: Absolute absence of forbidden placeholder "Depoimentos em verificação"', async ({ page }) => {
    await page.goto('/mentoria/');
    const rawHtml = await page.content();
    const bodyText = await page.locator('body').innerText();

    // Neither the text nor raw HTML may contain "Depoimentos em verificação"
    expect(rawHtml).not.toContain('Depoimentos em verificação');
    expect(rawHtml).not.toContain('Depoimento em verificação');
    expect(bodyText).not.toContain('Depoimentos em verificação');
  });

  test('T3.3: Presence of "NA PRÁTICA · O QUE A BANCA REALMENTE AVALIA" with 3 comparison cards', async ({ page }) => {
    await page.goto('/mentoria/');
    const content = await page.locator('body').innerText();

    // Section title
    expect(content).toMatch(/NA PR[ÁA]TICA.*O QUE A BANCA REALMENTE AVALIA/i);

    // Card 1: Tese Genérica -> Problema Delimitado
    expect(content).toMatch(/Tese Gen[ée]rica/i);
    expect(content).toMatch(/Problema Delimitado/i);

    // Card 2: Metodologia Decorativa -> Caminho Verificável
    expect(content).toMatch(/Metodologia Decorativa/i);
    expect(content).toMatch(/Caminho Verific[áa]vel/i);

    // Card 3: Contato no Escuro -> Alinhamento com a Linha
    expect(content).toMatch(/Contato no Escuro/i);
    expect(content).toMatch(/Alinhamento com a Linha/i);
  });

  test('T3.4: "Rigor sem Adoecimento · Método como Cuidado" and neurodiversity/depression awareness', async ({ page }) => {
    await page.goto('/mentoria/');
    const content = await page.locator('body').innerText();

    // Section heading
    expect(content).toMatch(/Rigor sem Adoecimento/i);
    expect(content).toMatch(/M[ée]todo como Cuidado/i);

    // Authentic human disclosure without academic terrorism
    expect(content).toMatch(/depress[ãa]o/i);
    expect(content).toMatch(/neuroatipicidade/i);
    expect(content).toMatch(/paralisia executiva/i);
  });

  test('T3.5: Movimento I explicit Lattes & barema audit + strategic entressafra trajectory', async ({ page }) => {
    await page.goto('/mentoria/');
    const content = await page.locator('body').innerText();

    // Lattes and barema audit in method
    expect(content).toMatch(/Curr[íi]culo Lattes|Lattes/i);
    expect(content).toMatch(/barema/i);

    // Trajectory details (OAB, mestrado na graduação, PPGD/UFSC entressafra)
    expect(content).toMatch(/OAB/i);
    expect(content).toMatch(/PPGD/i);
    expect(content).toMatch(/entressafra|edital/i);
  });

  test('T3.6: Section "Por que projetos promissores reprovam?" details the 3 capital flaws', async ({ page }) => {
    await page.goto('/mentoria/');
    const content = await page.locator('body').innerText();

    expect(content).toMatch(/Por que projetos promissores reprovam/i);
    // 3 flaws
    expect(content).toMatch(/resposta pronta|parecer/i);
    expect(content).toMatch(/metodologia decorativa/i);
    expect(content).toMatch(/desconex[ãa]o com a linha|desconex[ãa]o com o orientador/i);
  });
});

test.describe('Frente 1: Mentoria PPG — Tier 4: Real-World Scenarios, Interaction & Responsive Audit', () => {

  test('T4.1: Structured mailto: CTA links with pre-filled subject and body parameters', async ({ page }) => {
    await page.goto('/mentoria/');

    // Find all mailto: links
    const mailtoLinks = page.locator('a[href^="mailto:"]');
    const count = await mailtoLinks.count();
    expect(count).toBeGreaterThan(0);

    let hasSubjectParam = false;
    let hasBodyParam = false;

    for (let i = 0; i < count; i++) {
      const href = await mailtoLinks.nth(i).getAttribute('href');
      expect(href).toMatch(/^mailto:[\w.-]+@anavanzin\.com/);
      if (href?.includes('subject=')) hasSubjectParam = true;
      if (href?.includes('body=')) hasBodyParam = true;
    }

    expect(hasSubjectParam).toBe(true);
    expect(hasBodyParam).toBe(true);
  });

  for (const vp of VIEWPORTS) {
    test(`T4.2: Zero horizontal overflow on viewport ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/mentoria/');

      // Evaluate document element scrollWidth vs clientWidth
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          hasOverflow: doc.scrollWidth > doc.clientWidth + 1, // 1px subpixel tolerance
        };
      });

      expect(overflow.hasOverflow).toBe(false);
    });
  }
});
