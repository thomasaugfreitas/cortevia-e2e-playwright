import { test, expect } from '../fixtures/test';

const storeKey = 'cortevia-demo-v1';

test.describe('resiliência', () => {
  test('dados salvos corrompidos não quebram o agendamento', async ({ page, bookingPage }) => {
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    await page.addInitScript(key => localStorage.setItem(key, '{not json'), storeKey);
    await bookingPage.open();
    await bookingPage.selectDayAt(1);
    await bookingPage.selectFirstTime();
    await bookingPage.fillName('Alex Teste');
    await bookingPage.confirm();
    await expect(bookingPage.appointments).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('rede lenta: app.js com 3 s de atraso ainda permite agendar', async ({ page, bookingPage }) => {
    await page.route('**/app.js', async route => {
      await new Promise(resolve => setTimeout(resolve, 3000));
      await route.continue();
    });
    await bookingPage.open();
    await bookingPage.selectDayAt(1);
    await bookingPage.selectFirstTime();
    await bookingPage.fillName('Alex Teste');
    await bookingPage.confirm();
    await expect(bookingPage.appointments).toHaveCount(1);
  });

  test('armazenamento cheio: avisa o cliente em vez de falhar em silêncio', async ({ page, bookingPage }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Storage is full', 'QuotaExceededError');
      };
    });
    await bookingPage.open();
    await bookingPage.selectDayAt(1);
    await bookingPage.selectFirstTime();
    await bookingPage.fillName('Alex Teste');
    await bookingPage.confirm();
    await bookingPage.confirm();
    await expect(page.getByRole('status')).toContainText('Não foi possível salvar');
  });
});