import { test, expect, type Page } from '@playwright/test';

test.use({ timezoneId: 'America/Sao_Paulo' });

async function subscribe(page: Page, plan: string) {
  await page.clock.install({ time: new Date('2026-10-26T08:00:00-03:00') });
  await page.goto('/#planos');
  await page.locator(`[data-subscribe="${plan}"]`).click();
  await page.getByLabel('Nome de demonstração do titular').fill('Cliente Teste');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Simular assinatura', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar simulação de pagamento' }).click();
  await page.getByRole('button', { name: 'Simular pagamento aprovado' }).click();
  await page.getByRole('link', { name: 'Usar meus benefícios' }).click();
}

for (const plan of ['cut', 'combo']) {
  test(`${plan}: segunda a quarta incluídas e outros dias cobrados como avulso`, async ({ page }) => {
    await subscribe(page, plan);
    await expect(page.locator('[data-date="2026-10-26"]')).toBeEnabled();
    await expect(page.locator('[data-date="2026-10-27"]')).toBeEnabled();
    await expect(page.locator('[data-date="2026-10-28"]')).toBeEnabled();
    for (const date of ['2026-10-29', '2026-10-30', '2026-10-31']) {
      await expect(page.locator(`[data-date="${date}"]`)).toBeDisabled();
    }
    await page.locator('[data-time="09:00"]').click();
    await expect(page.locator('.summary')).toContainText('Incluído no plano');
    await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
    // Sem limite mensal ou limite diário arbitrário: outro horário livre continua incluído.
    await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
    await page.locator('[data-time="10:00"]').click();
    await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
    await expect(page.locator('.appointment')).toHaveCount(2);
    await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
    await page.locator('[data-payg]').click();
    await page.locator('[data-date="2026-10-29"]').click();
    await page.locator('[data-time="09:00"]').click();
    await expect(page.locator('.summary')).not.toContainText('Incluído no plano');
    await expect(page.locator('.summary')).toContainText(plan === 'cut' ? '35,00' : '60,00');
    await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
    await expect(page.locator('.appointment').filter({ hasText: '29' })).not.toContainText('Incluído no plano');
  });
}

for (const plan of ['cut-premium', 'combo-premium']) {
  test(`${plan}: dias de funcionamento incluídos e sem limite de atendimentos`, async ({ page }) => {
    await subscribe(page, plan);
    await expect(page.locator('[data-date]:disabled')).toHaveCount(0);
    await page.locator('[data-date="2026-10-29"]').click();
    await page.locator('[data-time="09:00"]').click();
    await expect(page.locator('.summary')).toContainText('Incluído no plano');
    await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
    await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
    await page.locator('[data-date="2026-10-29"]').click();
    await page.locator('[data-time="10:00"]').click();
    await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
    await expect(page.locator('.appointment')).toHaveCount(2);
    await expect(page.locator('.appointment').filter({ hasText: 'Incluído no plano' })).toHaveCount(2);
  });
}

test('catálogo com preços novos, logo da barbearia e cor somente no plano mais caro', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#planos');
  for (const [plan, price] of [['cut','80,00'],['cut-premium','100,00'],['combo','130,00'],['combo-premium','160,00']]) {
    await expect(page.locator(`[data-plan-card="${plan}"] .price`)).toContainText(price);
  }
  await expect(page.locator('.featured')).toHaveCount(1);
  await expect(page.locator('.featured')).toHaveAttribute('data-plan-card', 'combo-premium');
  await expect(page.locator('.featured')).toContainText('MAIS ESCOLHIDO');
  await expect(page.locator('#app')).not.toContainText('10%');
  await expect(page.locator('#app')).not.toContainText('vagas são limitadas');
  const colorful = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => {
    if (el.closest('.featured')) return false;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const style = getComputedStyle(el);
    return ['color','background-color','border-top-color'].some(prop => {
      const color=style.getPropertyValue(prop).match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return color && (color[1] !== color[2] || color[2] !== color[3]);
    });
  }).map(el => el.className));
  expect(colorful).toEqual([]);
  await page.locator('.featured').screenshot({ path: 'artifacts/cortevia-plano-premium.png' });
  await page.screenshot({ path: 'artifacts/cortevia-planos-novos-mobile.png', fullPage: true });
  await page.goto('/');
  await expect(page.locator('.logo-hero')).toHaveJSProperty('complete', true);
  expect(await page.locator('.logo-hero').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: 'artifacts/cortevia-nova-marca-mobile.png' });
});

test('uma assinatura antiga é arquivada sem perder as reservas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cortevia-demo-v1', JSON.stringify({
    subscription: { plan: 'duo', people: ['Alex', 'Dani'], until: '2026-11-23' },
    appointments: [{id:'old',service:'Corte',professional:'Léo',date:'2026-11-01',time:'09:00',person:'Alex',included:true,price:0,status:'confirmed'}],
  })));
  await page.goto('/');
  await expect(page.locator('.page-note')).toContainText('assinatura de teste anterior foi arquivada');
  await page.getByRole('link', { name: 'Meus agendamentos' }).click();
  await expect(page.locator('.appointment')).toHaveCount(1);
});
