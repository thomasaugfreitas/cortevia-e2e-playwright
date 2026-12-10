import type { Page, Locator } from '@playwright/test';

export class BookingPage {
  readonly page: Page;
  readonly summary: Locator;
  readonly appointments: Locator;
  readonly disabledDays: Locator;
  readonly timeSlots: Locator;
  readonly beneficiary: Locator;

  constructor(page: Page) {
    this.page = page;
    this.summary = page.locator('.summary');
    this.appointments = page.locator('.appointment');
    this.disabledDays = page.locator('[data-date]:disabled');
    this.timeSlots = page.locator('[data-time]');
    this.beneficiary = page.getByLabel('Beneficiário');
  }

  async open() {
    await this.page.goto('/#agendar');
  }

  day(date: string): Locator {
    return this.page.locator(`[data-date="${date}"]`);
  }

  time(time: string): Locator {
    return this.page.locator(`[data-time="${time}"]`);
  }

  async selectDay(date: string) {
    await this.day(date).click();
  }

  async selectDayAt(index: number) {
    await this.page.locator('[data-date]').nth(index).click();
  }

  async selectedDate(): Promise<string> {
    return (await this.page.locator('.date-choice.selected').getAttribute('data-date'))!;
  }

  async selectTime(time: string) {
    await this.time(time).click();
  }

  async selectFirstTime() {
    await this.timeSlots.first().click();
  }

  async selectProfessional(name: string) {
    await this.page.locator(`[data-professional="${name}"]`).click();
  }

  async selectService(name: string) {
    await this.page.locator(`[data-service="${name}"]`).click();
  }

  async fillName(name: string) {
    await this.page.getByLabel('Nome de demonstração', { exact: true }).fill(name);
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