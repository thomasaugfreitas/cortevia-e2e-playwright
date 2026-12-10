import { test, expect } from '@playwright/test';

test.describe('Demo API', () => {
  test('health check responds ok', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  test('plans list has the 4 plans with prices', async ({ request }) => {
    const response = await request.get('/api/plans');
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toContain('application/json');
    const plans = await response.json();
    expect(plans.map((p: { id: string; price: number }) => [p.id, p.price])).toEqual([
      ['cut', 80], ['cut-premium', 100], ['combo', 130], ['combo-premium', 160],
    ]);
  });

  test('booking on a Monday is included in the cut plan', async ({ request }) => {
    const response = await request.post('/api/bookings', {
      data: { plan: 'cut', date: '2026-10-26', time: '09:00' },
    });
    expect(response.status()).toBe(201);
    const booking = await response.json();
    expect(booking).toMatchObject({ plan: 'cut', date: '2026-10-26', time: '09:00', included: true, price: 0 });
    expect(typeof booking.id).toBe('number');

    const fetched = await request.get(`/api/bookings/${booking.id}`);
    expect(fetched.status()).toBe(200);
    expect(await fetched.json()).toEqual(booking);
  });

  test('booking on a Thursday is charged as pay-as-you-go in the cut plan', async ({ request }) => {
    const response = await request.post('/api/bookings', {
      data: { plan: 'cut', date: '2026-10-29', time: '09:00' },
    });
    expect(response.status()).toBe(201);
    expect(await response.json()).toMatchObject({ included: false, price: 35 });
  });

  test('Wednesday is the last included day in the cut plan (boundary)', async ({ request }) => {
    const response = await request.post('/api/bookings', {
      data: { plan: 'cut', date: '2026-10-28', time: '09:00' },
    });
    expect(response.status()).toBe(201);
    expect(await response.json()).toMatchObject({ included: true, price: 0 });
  });

  test('premium plan includes Thursday', async ({ request }) => {
    const response = await request.post('/api/bookings', {
      data: { plan: 'cut-premium', date: '2026-10-29', time: '09:00' },
    });
    expect(response.status()).toBe(201);
    expect(await response.json()).toMatchObject({ included: true, price: 0 });
  });

  for (const [time, status] of [['00:00', 201], ['23:30', 201], ['24:00', 400]] as const) {
    test(`time boundary ${time} returns ${status}`, async ({ request }) => {
      const response = await request.post('/api/bookings', {
        data: { plan: 'cut', date: '2026-10-26', time },
      });
      expect(response.status()).toBe(status);
    });
  }

  test('invalid booking returns 400 with the invalid fields', async ({ request }) => {
    const response = await request.post('/api/bookings', {
      data: { plan: 'gold', date: '26/10/2026', time: '09:15' },
    });
    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid fields', fields: ['plan', 'date', 'time'] });
  });

  test('unknown booking returns 404', async ({ request }) => {
    const response = await request.get('/api/bookings/999999');
    expect(response.status()).toBe(404);
  });
});