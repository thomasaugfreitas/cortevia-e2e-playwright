import { test, expect } from '../fixtures/test';

test('horários de meia em meia hora respeitam duração e escolha automática do barbeiro', async ({ bookingPage }) => {
  await bookingPage.open();
  await bookingPage.selectDayAt(1);
  const date = await bookingPage.selectedDate();
  await expect(bookingPage.timeSlots.first()).toHaveText('09:00');
  await expect(bookingPage.timeSlots.nth(1)).toHaveText('09:30');
  await expect(bookingPage.timeSlots.nth(2)).toHaveText('10:00');
  await bookingPage.selectTime('09:00');
  await bookingPage.fillName('Alex Teste');
  await bookingPage.confirm();
  await bookingPage.newBooking();
  await bookingPage.selectDay(date);
  await expect(bookingPage.time('09:00')).toHaveCount(0);
  await expect(bookingPage.time('09:30')).toHaveCount(0);
  await expect(bookingPage.time('10:00')).toBeVisible();
  await bookingPage.selectProfessional('Sem preferência');
  await bookingPage.selectTime('09:30');
  await bookingPage.fillName('Dani Teste');
  await bookingPage.confirm();
  await expect(bookingPage.appointments.filter({ hasText: '09:30' })).toContainText('Com Rafa');
  await bookingPage.newBooking();
  await bookingPage.selectDay(date);
  await bookingPage.selectService('Barba');
  const closingHour = new Date(date + 'T12:00:00').getDay() === 6 ? 17 : 19;
  await expect(bookingPage.timeSlots.last()).toHaveText(`${closingHour - 1}:30`);
  await bookingPage.selectService('Corte + Barba');
  await expect(bookingPage.timeSlots.last()).toHaveText(`${closingHour - 1}:00`);
});

// Touch flow kept with tap() on purpose: it checks mobile interactions, not just layout.
test.describe('experiência com toque no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('contratar e agendar sem sair do fluxo mobile', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#navigation')).toBeInViewport();
    await page.getByRole('link', { name: 'Minha assinatura' }).tap();
    await page.locator('[data-subscribe="cut-premium"]').tap();
    await page.getByLabel('Nome de demonstração do titular').fill('Cliente Mobile');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Simular assinatura', exact: true }).tap();
  await page.getByRole('button', { name: 'Continuar simulação de pagamento' }).click();
  await page.getByRole('button', { name: 'Simular pagamento aprovado' }).click();
    await page.getByRole('link', { name: 'Agendar horário', exact: true }).tap();
    await page.locator('[data-date]').nth(1).tap();
    await page.locator('[data-time]').first().tap();
    await expect(page.locator('.summary')).toContainText('Incluído no plano');
    await page.getByRole('button', { name: 'Confirmar agendamento' }).tap();
    await expect(page.locator('.appointment')).toContainText('Confirmado');
    await expect(page.locator('#navigation')).toBeInViewport();
    await page.screenshot({ path: 'artifacts/cortevia-mobile-agendamento.png', fullPage: true });
    for(const width of [360, 390, 430]) {
      await page.setViewportSize({width,height:844});
      for(const route of ['inicio','agendar','assinatura','agendamentos','barbearia']) {
        await page.goto('/#'+route);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} em ${width}px`).toBeTruthy();
        const links=await page.locator('#navigation .nav-link').all();
        for(const link of links){
          await expect(link).toBeInViewport();
          const box=await link.boundingBox();
          expect(box!.height).toBeGreaterThanOrEqual(44);
        }
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto('/');
    await page.screenshot({path:'artifacts/cortevia-mobile-inicio.png'});
  });
});

test('assinatura Premium, reserva, persistência e cancelamento', async ({ page, plansPage, bookingPage }) => {
  await page.goto('/');
  await plansPage.startSubscription('combo-premium', 'Alex Teste');
  await expect(page.getByRole('heading', { name: 'Minha assinatura' })).toBeVisible();
  await expect(page.locator('.subscription')).toContainText('Alex Teste');
  await page.getByRole('link', { name: 'Usar meus benefícios' }).click();
  await bookingPage.selectDayAt(1);
  await bookingPage.selectFirstTime();
  await bookingPage.beneficiary.selectOption('Alex Teste');
  await expect(bookingPage.summary).toContainText('Incluído no plano');
  await bookingPage.confirm();
  await expect(bookingPage.appointments).toHaveCount(1);
  await page.reload();
  await expect(bookingPage.appointments).toContainText('Confirmado');
  await page.getByLabel('Visualizar como').selectOption('barber');
  await expect(bookingPage.appointments).toContainText('Alex Teste');
  await page.getByLabel('Visualizar como').selectOption('client');
  await page.getByRole('link', { name: 'Meus agendamentos' }).click();
  await page.getByRole('button', { name: 'Remarcar', exact: true }).click();
  await bookingPage.selectDayAt(2);
  await bookingPage.selectFirstTime();
  await expect(bookingPage.beneficiary).toHaveValue('Alex Teste');
  await bookingPage.confirm();
  await expect(bookingPage.appointments).toHaveCount(2);
  await bookingPage.appointments.filter({ has: page.getByRole('button', { name: 'Cancelar', exact: true }) }).getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.locator('.appointment .label-tag').filter({ hasText: 'Cancelado' })).toHaveCount(2);
  await page.getByRole('link', { name: 'Minha assinatura' }).click();
  await page.getByRole('button', { name: 'Cancelar renovação', exact: true }).click();
  await page.locator('dialog').getByRole('button', { name: 'Cancelar renovação', exact: true }).click();
  await expect(page.locator('.subscription')).toContainText('RENOVAÇÃO CANCELADA');
});

test('bloqueio de horários e apresentação responsiva', async ({ page, bookingPage }) => {
  await bookingPage.open();
  await bookingPage.selectDayAt(1);
  const selectedDate = await bookingPage.selectedDate();
  const selectedTime = (await bookingPage.timeSlots.first().getAttribute('data-time'))!;
  await bookingPage.selectFirstTime();
  await bookingPage.fillName('Alex Teste');
  await bookingPage.confirm();
  await bookingPage.newBooking();
  await bookingPage.selectDay(selectedDate);
  await expect(bookingPage.time(selectedTime)).toHaveCount(0);
  await bookingPage.selectProfessional('Sem preferência');
  await expect(bookingPage.time(selectedTime)).toHaveCount(1);
  await bookingPage.selectProfessional('Rafa');
  await bookingPage.selectTime(selectedTime);
  await bookingPage.fillName('Dani Teste');
  await bookingPage.confirm();
  await bookingPage.newBooking();
  await bookingPage.selectDay(selectedDate);
  await bookingPage.selectProfessional('Sem preferência');
  await expect(bookingPage.time(selectedTime)).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Seu estilo tem lugar aqui.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({path:'artifacts/cortevia-mobile.png',fullPage:true});
  await page.setViewportSize({width:1440,height:1100});
  await page.screenshot({path:'artifacts/cortevia-desktop.png',fullPage:true});
});