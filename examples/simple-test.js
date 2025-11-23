/**
 * Simple K6 Test Example
 * 
 * Đây là example đơn giản nhất để bắt đầu với K6
 * 
 * Chạy: k6 run examples/simple-test.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

// Cấu hình test
export const options = {
  vus: 10,        // 10 virtual users
  duration: '30s', // Chạy trong 30 giây
};

// Hàm test chính
export default function () {
  // Gửi GET request
  const response = http.get('https://test-api.k6.io/public/crocodiles');
  
  // Kiểm tra response
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  // Think time - Nghỉ 1 giây giữa các iterations
  sleep(1);
}

