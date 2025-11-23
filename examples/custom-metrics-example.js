/**
 * Custom Metrics Example
 * 
 * Ví dụ về cách tạo và sử dụng custom metrics trong K6
 * 
 * Chạy: k6 run examples/custom-metrics-example.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Gauge, Trend } from 'k6/metrics';

// ============================================
// ĐỊNH NGHĨA CUSTOM METRICS
// ============================================

// Counter - Đếm số lần một sự kiện xảy ra
const successfulRequests = new Counter('successful_requests');
const failedRequests = new Counter('failed_requests');

// Rate - Tính tỷ lệ (0-1)
const errorRate = new Rate('custom_error_rate');
const slowRequestRate = new Rate('slow_request_rate');

// Gauge - Giá trị hiện tại (có thể lên xuống)
const activeUsers = new Gauge('active_users');
const queueSize = new Gauge('queue_size');

// Trend - Theo dõi xu hướng (min, max, avg, percentiles)
const waitingTime = new Trend('custom_waiting_time');
const processingTime = new Trend('custom_processing_time');

// ============================================
// CONFIGURATION
// ============================================

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 20 },
    { duration: '30s', target: 0 },
  ],
  
  thresholds: {
    // Thresholds cho custom metrics
    'successful_requests': ['count>50'],
    'custom_error_rate': ['rate<0.1'],
    'slow_request_rate': ['rate<0.2'],
    'custom_waiting_time': ['p(95)<400'],
  },
};

// ============================================
// MAIN TEST
// ============================================

export default function () {
  // Update gauge để track số users active
  activeUsers.add(__VU);
  
  // Simulate queue size
  const currentQueue = Math.floor(Math.random() * 100);
  queueSize.add(currentQueue);
  
  // Gửi request
  const startTime = Date.now();
  const response = http.get('https://test-api.k6.io/public/crocodiles');
  const endTime = Date.now();
  
  // Tính toán thời gian
  const totalTime = endTime - startTime;
  const waiting = response.timings.waiting;
  const processing = totalTime - waiting;
  
  // Track custom trends
  waitingTime.add(waiting);
  processingTime.add(processing);
  
  // Check success
  const success = check(response, {
    'status is 200': (r) => r.status === 200,
    'has data': (r) => r.body.length > 0,
  });
  
  // Update counters
  if (success) {
    successfulRequests.add(1);
  } else {
    failedRequests.add(1);
  }
  
  // Update error rate
  errorRate.add(!success);
  
  // Track slow requests (>500ms)
  const isSlow = totalTime > 500;
  slowRequestRate.add(isSlow);
  
  if (isSlow) {
    console.warn(`⚠️  Slow request detected: ${totalTime}ms`);
  }
  
  sleep(1);
}

// ============================================
// HANDLE SUMMARY
// ============================================

export function handleSummary(data) {
  console.log('\n' + '='.repeat(60));
  console.log('📊 CUSTOM METRICS SUMMARY');
  console.log('='.repeat(60));
  
  let summary = '\n';
  
  // Custom counters
  if (data.metrics.successful_requests) {
    summary += `  ✅ Successful Requests: ${data.metrics.successful_requests.values.count}\n`;
  }
  
  if (data.metrics.failed_requests) {
    summary += `  ❌ Failed Requests: ${data.metrics.failed_requests.values.count}\n`;
  }
  
  // Custom rates
  if (data.metrics.custom_error_rate) {
    const rate = (data.metrics.custom_error_rate.values.rate * 100).toFixed(2);
    summary += `\n  📈 Custom Error Rate: ${rate}%\n`;
  }
  
  if (data.metrics.slow_request_rate) {
    const rate = (data.metrics.slow_request_rate.values.rate * 100).toFixed(2);
    summary += `  🐌 Slow Request Rate: ${rate}%\n`;
  }
  
  // Custom trends
  if (data.metrics.custom_waiting_time) {
    summary += `\n  ⏱️  Custom Waiting Time:\n`;
    summary += `     - Average: ${data.metrics.custom_waiting_time.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.custom_waiting_time.values['p(95)'].toFixed(2)}ms\n`;
  }
  
  if (data.metrics.custom_processing_time) {
    summary += `\n  ⚙️  Custom Processing Time:\n`;
    summary += `     - Average: ${data.metrics.custom_processing_time.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.custom_processing_time.values['p(95)'].toFixed(2)}ms\n`;
  }
  
  // Custom gauges
  if (data.metrics.queue_size) {
    summary += `\n  📊 Queue Size:\n`;
    summary += `     - Average: ${data.metrics.queue_size.values.value.toFixed(0)}\n`;
  }
  
  console.log(summary);
  console.log('='.repeat(60) + '\n');
  
  return {
    'stdout': summary,
    'reports/custom-metrics-summary.json': JSON.stringify(data, null, 2),
  };
}

