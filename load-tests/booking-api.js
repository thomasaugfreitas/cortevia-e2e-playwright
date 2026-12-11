import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';

export const options = {
  stages: [
    { duration: '10s', target: 10 }, // ramp up to 10 virtual users
    { duration: '20s', target: 10 }, // hold the load
    { duration: '5s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],   // less than 1% errors
    http_req_duration: ['p(95)<200'], // 95% of requests under 200 ms
    checks: ['rate>0.99'],            // functional checks still pass under load
  },
};

export default function () {
  const plans = http.get(`${BASE_URL}/api/plans`);
  check(plans, { 'plans: status 200': r => r.status === 200 });

  const booking = http.post(
    `${BASE_URL}/api/bookings`,
    JSON.stringify({ plan: 'cut', date: '2026-12-14', time: '10:00' }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(booking, {
    'booking: status 201': r => r.status === 201,
    'booking: Monday is included': r => r.json('included') === true,
  });

  sleep(1); // think time between iterations
}
