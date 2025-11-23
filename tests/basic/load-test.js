/**
 * Load Testing - Kiểm thử với tải thông thường
 * 
 * Mục đích: Kiểm tra hiệu năng của hệ thống với số lượng người dùng thông thường
 * 
 * Scenario:
 * - Ramp up: 50 users trong 1 phút
 * - Sustained load: Duy trì 50 users trong 5 phút
 * - Ramp down: Giảm về 0 users trong 1 phút
 * 
 * Chạy test: k6 run tests/basic/load-test.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { getConfig, ENDPOINTS } from '../utils/config.js';
import { 
  randomSleep, 
  checkResponse, 
  parseJson,
  randomItem 
} from '../utils/helpers.js';

// ============================================
// CONFIGURATION
// ============================================

const config = getConfig();

export const options = {
  // Định nghĩa các giai đoạn của test
  stages: [
    { duration: '1m', target: 50 },   // Ramp up tới 50 users
    { duration: '5m', target: 50 },   // Duy trì 50 users
    { duration: '1m', target: 0 },    // Ramp down về 0
  ],
  
  // Thresholds - Định nghĩa tiêu chí pass/fail
  thresholds: {
    // HTTP request duration phải < 500ms cho 95% requests
    http_req_duration: ['p(95)<500'],
    
    // 99% requests phải < 1000ms
    'http_req_duration{type:api}': ['p(99)<1000'],
    
    // Error rate phải < 1%
    http_req_failed: ['rate<0.01'],
    
    // 95% checks phải pass
    checks: ['rate>0.95'],
  },
  
  // Cấu hình bổ sung
  noConnectionReuse: false,
  userAgent: 'K6LoadTest/1.0',
};

// ============================================
// CUSTOM METRICS
// ============================================

// Đo lường tỷ lệ lỗi
const errorRate = new Rate('errors');

// Đo lường thời gian waiting
const waitingTime = new Trend('waiting_time');

// Đếm số lượng requests thành công
const successfulRequests = new Counter('successful_requests');

// ============================================
// SETUP FUNCTION (chạy 1 lần trước khi test)
// ============================================

export function setup() {
  console.log('🚀 Starting Load Test...');
  console.log(`📍 Target URL: ${config.baseUrl}`);
  console.log(`👥 Target VUs: 50`);
  console.log(`⏱️  Duration: 7 minutes`);
  
  // Test kết nối trước khi bắt đầu
  const response = http.get(`${config.baseUrl}${ENDPOINTS.products}`);
  
  if (response.status !== 200) {
    throw new Error(`Setup failed: API not responding (Status: ${response.status})`);
  }
  
  console.log('✅ Setup completed successfully');
  
  return {
    baseUrl: config.baseUrl,
    startTime: new Date().toISOString(),
  };
}

// ============================================
// MAIN TEST FUNCTION (chạy cho mỗi VU)
// ============================================

export default function (data) {
  // Group 1: Browse Products
  group('Browse Products', function () {
    // 1. Get all products
    const productsResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        tags: { type: 'api', name: 'get_products' },
      }
    );
    
    // Check response
    const productsCheck = check(productsResponse, {
      'Products: status is 200': (r) => r.status === 200,
      'Products: response time < 500ms': (r) => r.timings.duration < 500,
      'Products: has data': (r) => {
        const body = parseJson(r);
        return body && Array.isArray(body) && body.length > 0;
      },
    });
    
    // Track metrics
    errorRate.add(!productsCheck);
    waitingTime.add(productsResponse.timings.waiting);
    
    if (productsCheck) {
      successfulRequests.add(1);
    }
    
    // Parse products
    const products = parseJson(productsResponse);
    
    // Think time - người dùng xem danh sách sản phẩm
    sleep(2);
    
    // 2. Get product detail (nếu có products)
    if (products && products.length > 0) {
      const randomProduct = randomItem(products);
      
      const detailResponse = http.get(
        `${config.baseUrl}${ENDPOINTS.productDetail(randomProduct.id)}`,
        {
          tags: { type: 'api', name: 'get_product_detail' },
        }
      );
      
      const detailCheck = check(detailResponse, {
        'Product Detail: status is 200': (r) => r.status === 200,
        'Product Detail: response time < 300ms': (r) => r.timings.duration < 300,
        'Product Detail: has product data': (r) => {
          const body = parseJson(r);
          return body && body.id;
        },
      });
      
      errorRate.add(!detailCheck);
      
      if (detailCheck) {
        successfulRequests.add(1);
      }
    }
    
    // Think time - người dùng đọc chi tiết sản phẩm
    randomSleep(1, 3);
  });
  
  // Group 2: Search functionality (giả lập)
  group('Search Products', function () {
    const searchResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        tags: { type: 'api', name: 'search_products' },
      }
    );
    
    check(searchResponse, {
      'Search: status is 200': (r) => r.status === 200,
      'Search: has results': (r) => parseJson(r) !== null,
    });
    
    sleep(1);
  });
  
  // Think time giữa các iterations
  randomSleep(config.thinkTime, config.thinkTime + 2);
}

// ============================================
// TEARDOWN FUNCTION (chạy 1 lần sau khi test)
// ============================================

export function teardown(data) {
  console.log('\n📊 Load Test Completed!');
  console.log(`⏱️  Start Time: ${data.startTime}`);
  console.log(`⏱️  End Time: ${new Date().toISOString()}`);
  console.log('\n💡 Tip: Check the summary metrics above for detailed results');
}

// ============================================
// HANDLE SUMMARY (tùy chỉnh output)
// ============================================

export function handleSummary(data) {
  // Tạo custom summary
  console.log('\n='.repeat(50));
  console.log('📈 LOAD TEST SUMMARY');
  console.log('='.repeat(50));
  
  return {
    'stdout': textSummary(data, { indent: ' ', enableColors: true }),
    'reports/load-test-summary.json': JSON.stringify(data, null, 2),
  };
}

// Helper function for text summary
function textSummary(data, options) {
  let summary = '\n';
  
  // HTTP metrics
  if (data.metrics.http_req_duration) {
    summary += `  ⏱️  HTTP Request Duration:\n`;
    summary += `     - Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    summary += `     - Min: ${data.metrics.http_req_duration.values.min.toFixed(2)}ms\n`;
    summary += `     - Max: ${data.metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    summary += `     - p(99): ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  
  // Request rate
  if (data.metrics.http_reqs) {
    summary += `\n  📊 HTTP Requests:\n`;
    summary += `     - Total: ${data.metrics.http_reqs.values.count}\n`;
    summary += `     - Rate: ${data.metrics.http_reqs.values.rate.toFixed(2)}/s\n`;
  }
  
  // Error rate
  if (data.metrics.http_req_failed) {
    const errorPct = (data.metrics.http_req_failed.values.rate * 100).toFixed(2);
    summary += `\n  ❌ Error Rate: ${errorPct}%\n`;
  }
  
  // Checks
  if (data.metrics.checks) {
    const checksPct = (data.metrics.checks.values.rate * 100).toFixed(2);
    summary += `\n  ✅ Checks Passed: ${checksPct}%\n`;
  }
  
  // VUs
  if (data.metrics.vus) {
    summary += `\n  👥 Virtual Users:\n`;
    summary += `     - Max: ${data.metrics.vus.values.max}\n`;
  }
  
  summary += '\n' + '='.repeat(50) + '\n';
  
  return summary;
}

