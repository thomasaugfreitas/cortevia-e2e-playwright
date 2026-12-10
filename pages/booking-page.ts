import type { Page, Locator } from '@playwright/test';

export class BookingPage {
  readonly page: Page;
  readonly summary: Locator;
  readonly appointments: Locator;
  readonly disabledDays: Locator;

  constructor(page: Page) {
    this.page = page;
    this.summary = page.locator('.summary');
    this.appointments = page.locator('.appointment');
    this.disabledDays = page.locator('[data-date]:disabled');
  }

  day(date: string): Locator {
    return this.page.locator(`[data-date="${date}"]`);
  }

  async selectDay(date: string) {
    await this.day(date).click();
  }

  async selectTime(time: string) {
    await this.page.locator(`[data-time="${time}"]`).click();
  }

  async choosePayAsYouGo() {
    await this.page.locator('[data-payg]').click();
  }

  async confirm() {
    await this.page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  }

  async newBooking() {
    await this.page.getByRole('link', { name: 'Agendar horário', exact: true }).click();
  }
}