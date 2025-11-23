/**
 * Stress Testing - Kiểm thử với tải vượt ngưỡng
 * 
 * Mục đích: Tìm giới hạn của hệ thống bằng cách tăng dần tải
 * 
 * Scenario:
 * - Tăng từ 0 → 100 users trong 2 phút
 * - Tăng từ 100 → 200 users trong 5 phút
 * - Tăng từ 200 → 300 users trong 2 phút
 * - Tăng từ 300 → 400 users trong 5 phút (breaking point)
 * - Giảm về 0 trong 2 phút (recovery)
 * 
 * Chạy test: k6 run tests/basic/stress-test.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter, Gauge } from 'k6/metrics';
import { getConfig, ENDPOINTS } from '../utils/config.js';
import { 
  randomSleep, 
  parseJson,
  randomItem,
  checkResponse 
} from '../utils/helpers.js';

// ============================================
// CONFIGURATION
// ============================================

const config = getConfig();

export const options = {
  // Stress test stages - Tăng dần tải
  stages: [
    { duration: '2m', target: 100 },   // Giai đoạn 1: Tải trung bình
    { duration: '5m', target: 200 },   // Giai đoạn 2: Tải cao
    { duration: '2m', target: 300 },   // Giai đoạn 3: Tải rất cao
    { duration: '5m', target: 400 },   // Giai đoạn 4: Tải cực cao (breaking point)
    { duration: '2m', target: 0 },     // Giai đoạn 5: Recovery
  ],
  
  // Thresholds - Linh hoạt hơn cho stress test
  thresholds: {
    // Cho phép response time cao hơn
    http_req_duration: ['p(95)<2000', 'p(99)<5000'],
    
    // Cho phép error rate cao hơn
    http_req_failed: ['rate<0.05'], // 5% error rate
    
    // Checks có thể thấp hơn
    checks: ['rate>0.85'],
    
    // Custom threshold cho breaking point detection
    'http_req_duration{stage:breaking}': ['p(95)<3000'],
  },
  
  // Cấu hình
  noConnectionReuse: false,
  userAgent: 'K6StressTest/1.0',
};

// ============================================
// CUSTOM METRICS
// ============================================

const errorRate = new Rate('errors');
const successRate = new Rate('success');
const waitingTime = new Trend('waiting_time');
const requestsPerSecond = new Counter('requests_per_second');
const currentLoad = new Gauge('current_load');

// ============================================
// SETUP
// ============================================

export function setup() {
  console.log('🔥 Starting Stress Test...');
  console.log(`📍 Target URL: ${config.baseUrl}`);
  console.log(`👥 Max VUs: 400`);
  console.log(`⏱️  Duration: ~16 minutes`);
  console.log('⚠️  Warning: This test will push the system to its limits!');
  
  // Test connectivity
  const response = http.get(`${config.baseUrl}${ENDPOINTS.products}`);
  
  if (response.status !== 200) {
    throw new Error(`Setup failed: API not responding (Status: ${response.status})`);
  }
  
  console.log('✅ Setup completed - Starting stress test...');
  
  return {
    baseUrl: config.baseUrl,
    startTime: new Date().toISOString(),
    stages: {
      stage1: { target: 100, duration: '2m' },
      stage2: { target: 200, duration: '5m' },
      stage3: { target: 300, duration: '2m' },
      stage4: { target: 400, duration: '5m' },
      stage5: { target: 0, duration: '2m' },
    },
  };
}

// ============================================
// MAIN TEST
// ============================================

export default function (data) {
  // Xác định stage hiện tại dựa trên số VUs
  const currentVUs = __VU;
  let stage = 'normal';
  
  if (__ENV.K6_VUS >= 300) {
    stage = 'breaking';
  } else if (__ENV.K6_VUS >= 200) {
    stage = 'high';
  } else if (__ENV.K6_VUS >= 100) {
    stage = 'medium';
  }
  
  currentLoad.add(__ENV.K6_VUS || currentVUs);
  
  // Group 1: API Health Check
  group('Health Check', function () {
    const healthResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        tags: { 
          type: 'health', 
          name: 'health_check',
          stage: stage,
        },
      }
    );
    
    const healthOk = check(healthResponse, {
      'Health: API is responding': (r) => r.status === 200,
      'Health: response time acceptable': (r) => r.timings.duration < 5000,
    });
    
    errorRate.add(!healthOk);
    successRate.add(healthOk);
    requestsPerSecond.add(1);
    
    sleep(0.5);
  });
  
  // Group 2: Product Operations (tải chính)
  group('Product Operations', function () {
    // 1. List products
    const listResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        tags: { 
          type: 'api', 
          name: 'list_products',
          stage: stage,
        },
      }
    );
    
    const listOk = check(listResponse, {
      'Products List: status is 200': (r) => r.status === 200,
      'Products List: has data': (r) => {
        const body = parseJson(r);
        return body && Array.isArray(body);
      },
    });
    
    errorRate.add(!listOk);
    successRate.add(listOk);
    waitingTime.add(listResponse.timings.waiting);
    requestsPerSecond.add(1);
    
    // Log nếu response time quá cao
    if (listResponse.timings.duration > 2000) {
      console.warn(`⚠️  Slow response detected: ${listResponse.timings.duration.toFixed(2)}ms (Stage: ${stage})`);
    }
    
    // Think time ngắn hơn trong stress test
    sleep(1);
    
    // 2. Get product detail
    if (listOk) {
      const products = parseJson(listResponse);
      
      if (products && products.length > 0) {
        const product = randomItem(products);
        
        const detailResponse = http.get(
          `${config.baseUrl}${ENDPOINTS.productDetail(product.id)}`,
          {
            tags: { 
              type: 'api', 
              name: 'get_product_detail',
              stage: stage,
            },
          }
        );
        
        const detailOk = check(detailResponse, {
          'Product Detail: status is 200': (r) => r.status === 200,
          'Product Detail: has product data': (r) => {
            const body = parseJson(r);
            return body && body.id;
          },
        });
        
        errorRate.add(!detailOk);
        successRate.add(detailOk);
        requestsPerSecond.add(1);
        
        // Detect system degradation
        if (detailResponse.timings.duration > 3000) {
          console.error(`🔴 System degradation detected: ${detailResponse.timings.duration.toFixed(2)}ms (Stage: ${stage}, VUs: ${__ENV.K6_VUS || currentVUs})`);
        }
      }
    }
    
    randomSleep(0.5, 2);
  });
  
  // Group 3: Concurrent operations
  group('Concurrent Load', function () {
    // Gửi nhiều requests đồng thời
    const requests = [
      ['GET', `${config.baseUrl}${ENDPOINTS.products}`, null, { tags: { name: 'concurrent_1', stage: stage } }],
      ['GET', `${config.baseUrl}${ENDPOINTS.products}`, null, { tags: { name: 'concurrent_2', stage: stage } }],
    ];
    
    const responses = http.batch(requests);
    
    responses.forEach((response, index) => {
      const ok = response.status === 200;
      errorRate.add(!ok);
      successRate.add(ok);
      requestsPerSecond.add(1);
    });
    
    randomSleep(0.5, 1.5);
  });
  
  // Adaptive think time dựa trên stage
  const thinkTime = stage === 'breaking' ? 0.5 : 1;
  sleep(thinkTime);
}

// ============================================
// TEARDOWN
// ============================================

export function teardown(data) {
  console.log('\n📊 Stress Test Completed!');
  console.log(`⏱️  Start Time: ${data.startTime}`);
  console.log(`⏱️  End Time: ${new Date().toISOString()}`);
  console.log('\n🔍 Analysis:');
  console.log('  - Check the metrics to identify the breaking point');
  console.log('  - Look for response time degradation patterns');
  console.log('  - Monitor error rate increases at high load');
}

// ============================================
// HANDLE SUMMARY
// ============================================

export function handleSummary(data) {
  console.log('\n' + '='.repeat(60));
  console.log('🔥 STRESS TEST SUMMARY');
  console.log('='.repeat(60));
  
  // Analyze breaking point
  let breakingPoint = 'Not reached';
  if (data.metrics.http_req_failed) {
    const errorRate = data.metrics.http_req_failed.values.rate;
    if (errorRate > 0.05) {
      breakingPoint = `Approximately at 5%+ error rate`;
    }
  }
  
  let summary = '\n';
  summary += `  🎯 Breaking Point: ${breakingPoint}\n\n`;
  
  // HTTP metrics
  if (data.metrics.http_req_duration) {
    summary += `  ⏱️  Response Time:\n`;
    summary += `     - Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    summary += `     - p(99): ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
    summary += `     - Max: ${data.metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
  }
  
  // Throughput
  if (data.metrics.http_reqs) {
    summary += `\n  📊 Throughput:\n`;
    summary += `     - Total Requests: ${data.metrics.http_reqs.values.count}\n`;
    summary += `     - Requests/sec: ${data.metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  
  // Error metrics
  if (data.metrics.http_req_failed) {
    const errorPct = (data.metrics.http_req_failed.values.rate * 100).toFixed(2);
    const errorIcon = errorPct > 5 ? '🔴' : errorPct > 1 ? '🟡' : '🟢';
    summary += `\n  ${errorIcon} Error Rate: ${errorPct}%\n`;
  }
  
  // VUs
  if (data.metrics.vus) {
    summary += `\n  👥 Virtual Users:\n`;
    summary += `     - Max Concurrent: ${data.metrics.vus.values.max}\n`;
  }
  
  console.log(summary);
  console.log('='.repeat(60) + '\n');
  
  return {
    'stdout': summary,
    'reports/stress-test-summary.json': JSON.stringify(data, null, 2),
  };
}

