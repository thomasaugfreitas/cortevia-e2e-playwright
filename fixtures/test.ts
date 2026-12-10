import { test as base } from '@playwright/test';
import { PlansPage } from '../pages/plans-page';
import { BookingPage } from '../pages/booking-page';

type Pages = {
  plansPage: PlansPage;
  bookingPage: BookingPage;
};

export const test = base.extend<Pages>({
  plansPage: async ({ page }, use) => {
    await use(new PlansPage(page));
  },
  bookingPage: async ({ page }, use) => {
    await use(new BookingPage(page));
  },
});

export { expect } from '@playwright/test';