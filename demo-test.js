// demo-test.js - Test đơn giản để demo K6

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
    vus: 5,         // 5 virtual users
    duration: '10s', // chạy trong 10 giây
    
    thresholds: {
        http_req_duration: ['p(95)<500'], // 95% requests < 500ms
        http_req_failed: ['rate<0.01'],   // error rate < 1%
    }
};

export default function () {
    // Gọi API
    const res = http.get('https://test-api.k6.io/public/crocodiles/');
    
    // Kiểm tra response
    check(res, {
        'status is 200': (r) => r.status === 200,
        'response time < 500ms': (r) => r.timings.duration < 500,
        'has crocodiles': (r) => r.json().length > 0,
    });
    
    sleep(1);
}

