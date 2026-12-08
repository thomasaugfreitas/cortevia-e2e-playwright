import { test, expect } from '@playwright/test';

test('horários de meia em meia hora respeitam duração e escolha automática do barbeiro', async ({ page }) => {
  await page.goto('/#agendar');
  await page.locator('[data-date]').nth(1).click();
  const date = await page.locator('.date-choice.selected').getAttribute('data-date');
  await expect(page.locator('[data-time]').first()).toHaveText('09:00');
  await expect(page.locator('[data-time]').nth(1)).toHaveText('09:30');
  await expect(page.locator('[data-time]').nth(2)).toHaveText('10:00');
  await page.locator('[data-time="09:00"]').click();
  await page.getByLabel('Nome de demonstração', { exact: true }).fill('Alex Teste');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
  await page.locator(`[data-date="${date}"]`).click();
  await expect(page.locator('[data-time="09:00"]')).toHaveCount(0);
  await expect(page.locator('[data-time="09:30"]')).toHaveCount(0);
  await expect(page.locator('[data-time="10:00"]')).toBeVisible();
  await page.locator('[data-professional="Sem preferência"]').click();
  await page.locator('[data-time="09:30"]').click();
  await page.getByLabel('Nome de demonstração', { exact: true }).fill('Dani Teste');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await expect(page.locator('.appointment').filter({ hasText: '09:30' })).toContainText('Com Rafa');
  await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
  await page.locator(`[data-date="${date}"]`).click();
  await page.locator('[data-service="Barba"]').click();
  const closingHour = new Date(date+'T12:00:00').getDay() === 6 ? 17 : 19;
  await expect(page.locator('[data-time]').last()).toHaveText(`${closingHour-1}:30`);
  await page.locator('[data-service="Corte + Barba"]').click();
  await expect(page.locator('[data-time]').last()).toHaveText(`${closingHour-1}:00`);
});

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

test('assinatura Premium, reserva, persistência e cancelamento', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-subscribe="combo-premium"]').click();
  await page.getByLabel('Nome de demonstração do titular').fill('Alex Teste');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Simular assinatura', exact: true }).click();
  await page.getByRole('button', { name: 'Continuar simulação de pagamento' }).click();
  await page.getByRole('button', { name: 'Simular pagamento aprovado' }).click();
  await expect(page.getByRole('heading', { name: 'Minha assinatura' })).toBeVisible();
  await expect(page.locator('.subscription')).toContainText('Alex Teste');
  await page.getByRole('link', { name: 'Usar meus benefícios' }).click();
  await page.locator('[data-date]').nth(1).click();
  await page.locator('[data-time]').first().click();
  await page.getByLabel('Beneficiário').selectOption('Alex Teste');
  await expect(page.locator('.summary')).toContainText('Incluído no plano');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await expect(page.locator('.appointment')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.appointment')).toContainText('Confirmado');
  await page.getByLabel('Visualizar como').selectOption('barber');
  await expect(page.locator('.appointment')).toContainText('Alex Teste');
  await page.getByLabel('Visualizar como').selectOption('client');
  await page.getByRole('link', { name: 'Meus agendamentos' }).click();
  await page.getByRole('button', { name: 'Remarcar', exact: true }).click();
  await page.locator('[data-date]').nth(2).click();
  await page.locator('[data-time]').first().click();
  await expect(page.getByLabel('Beneficiário')).toHaveValue('Alex Teste');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await expect(page.locator('.appointment')).toHaveCount(2);
  await page.locator('.appointment').filter({ has: page.getByRole('button', { name: 'Cancelar', exact: true }) }).getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.locator('.appointment .label-tag').filter({ hasText: 'Cancelado' })).toHaveCount(2);
  await page.getByRole('link', { name: 'Minha assinatura' }).click();
  await page.getByRole('button', { name: 'Cancelar renovação', exact: true }).click();
  await page.locator('dialog').getByRole('button', { name: 'Cancelar renovação', exact: true }).click();
  await expect(page.locator('.subscription')).toContainText('RENOVAÇÃO CANCELADA');
});

test('bloqueio de horários e apresentação responsiva', async ({ page }) => {
  await page.goto('/#agendar');
  await page.locator('[data-date]').nth(1).click();
  const selectedDate = await page.locator('.date-choice.selected').getAttribute('data-date');
  const selectedTime = await page.locator('[data-time]').first().getAttribute('data-time');
  await page.locator('[data-time]').first().click();
  await page.getByLabel('Nome de demonstração', { exact: true }).fill('Alex Teste');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
  await page.locator(`[data-date="${selectedDate}"]`).click();
  await expect(page.locator(`[data-time="${selectedTime}"]`)).toHaveCount(0);
  await page.locator('[data-professional="Sem preferência"]').click();
  await expect(page.locator(`[data-time="${selectedTime}"]`)).toHaveCount(1);
  await page.locator('[data-professional="Rafa"]').click();
  await page.locator(`[data-time="${selectedTime}"]`).click();
  await page.getByLabel('Nome de demonstração', { exact: true }).fill('Dani Teste');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
  await page.locator(`[data-date="${selectedDate}"]`).click();
  await page.locator('[data-professional="Sem preferência"]').click();
  await expect(page.locator(`[data-time="${selectedTime}"]`)).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Seu estilo tem lugar aqui.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({path:'artifacts/cortevia-mobile.png',fullPage:true});
  await page.setViewportSize({width:1440,height:1100});
  await page.screenshot({path:'artifacts/cortevia-desktop.png',fullPage:true});
});
