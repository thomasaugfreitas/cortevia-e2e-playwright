import type { Page, Locator } from '@playwright/test';

export class PlansPage {
  readonly page: Page;
  readonly featuredCard: Locator;

  constructor(page: Page) {
    this.page = page;
    this.featuredCard = page.locator('.featured');
  }

  async open() {
    await this.page.goto('/#planos');
  }

  priceOf(plan: string): Locator {
    return this.page.locator(`[data-plan-card="${plan}"] .price`);
  }

  // From the plan card to an approved simulated payment.
  async startSubscription(plan: string, holder = 'Cliente Teste') {
    await this.page.locator(`[data-subscribe="${plan}"]`).click();
    await this.page.getByLabel('Nome de demonstração do titular').fill(holder);
    await this.page.getByRole('checkbox').check();
    await this.page.getByRole('button', { name: 'Simular assinatura', exact: true }).click();
    await this.page.getByRole('button', { name: 'Continuar simulação de pagamento' }).click();
    await this.page.getByRole('button', { name: 'Simular pagamento aprovado' }).click();
  }

  // Subscribes and lands on the booking screen.
  // The clock is fixed on a Monday so weekday rules are deterministic.
  async subscribe(plan: string) {
    await this.page.clock.install({ time: new Date('2026-10-26T08:00:00-03:00') });
    await this.open();
    await this.startSubscription(plan);
    await this.page.getByRole('link', { name: 'Usar meus benefícios' }).click();
  }
}