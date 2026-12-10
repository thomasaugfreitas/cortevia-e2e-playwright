import { test, expect } from '../fixtures/test';

test.use({ timezoneId: 'America/Sao_Paulo' });

for (const plan of ['cut', 'combo']) {
  test(`${plan}: segunda a quarta incluídas e outros dias cobrados como avulso`, async ({ plansPage, bookingPage }) => {
    await plansPage.subscribe(plan);
    for (const date of ['2026-10-26', '2026-10-27', '2026-10-28']) {
      await expect(bookingPage.day(date)).toBeEnabled();
    }
    for (const date of ['2026-10-29', '2026-10-30', '2026-10-31']) {
      await expect(bookingPage.day(date)).toBeDisabled();
    }
    await bookingPage.selectTime('09:00');
    await expect(bookingPage.summary).toContainText('Incluído no plano');
    await bookingPage.confirm();
    // Sem limite mensal ou limite diário arbitrário: outro horário livre continua incluído.
    await bookingPage.newBooking();
    await bookingPage.selectTime('10:00');
    await bookingPage.confirm();
    await expect(bookingPage.appointments).toHaveCount(2);
    await bookingPage.newBooking();
    await bookingPage.choosePayAsYouGo();
    await bookingPage.selectDay('2026-10-29');
    await bookingPage.selectTime('09:00');
    await expect(bookingPage.summary).not.toContainText('Incluído no plano');
    await expect(bookingPage.summary).toContainText(plan === 'cut' ? '35,00' : '60,00');
    await bookingPage.confirm();
    await expect(bookingPage.appointments.filter({ hasText: '29' })).not.toContainText('Incluído no plano');
  });
}

for (const plan of ['cut-premium', 'combo-premium']) {
  test(`${plan}: dias de funcionamento incluídos e sem limite de atendimentos`, async ({ plansPage, bookingPage }) => {
    await plansPage.subscribe(plan);
    await expect(bookingPage.disabledDays).toHaveCount(0);
    await bookingPage.selectDay('2026-10-29');
    await bookingPage.selectTime('09:00');
    await expect(bookingPage.summary).toContainText('Incluído no plano');
    await bookingPage.confirm();
    await bookingPage.newBooking();
    await bookingPage.selectDay('2026-10-29');
    await bookingPage.selectTime('10:00');
    await bookingPage.confirm();
    await expect(bookingPage.appointments).toHaveCount(2);
    await expect(bookingPage.appointments.filter({ hasText: 'Incluído no plano' })).toHaveCount(2);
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