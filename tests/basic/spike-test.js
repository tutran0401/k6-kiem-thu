/**
 * Spike Testing - Kiểm thử với tải đột biến
 * 
 * Mục đích: Kiểm tra hệ thống có thể xử lý tải tăng đột ngột không
 * 
 * Scenario:
 * - Bắt đầu với 50 users (normal load)
 * - Đột ngột tăng lên 500 users trong 30s (spike)
 * - Duy trì 500 users trong 1 phút
 * - Giảm về 50 users (recovery)
 * - Giảm về 0
 * 
 * Use cases: Flash sales, viral content, DDoS simulation
 * 
 * Chạy test: k6 run tests/basic/spike-test.js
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
  // Spike test stages
  stages: [
    { duration: '30s', target: 50 },    // Tải normal
    { duration: '30s', target: 500 },   // 🔥 SPIKE - Tăng đột ngột 10x
    { duration: '1m', target: 500 },    // Duy trì spike
    { duration: '30s', target: 50 },    // Recovery về normal
    { duration: '30s', target: 0 },     // Ramp down
  ],
  
  // Thresholds - Kiểm tra recovery
  thresholds: {
    // Response time trong spike có thể cao
    http_req_duration: ['p(95)<3000'],
    
    // Nhưng sau spike phải recovery
    'http_req_duration{phase:recovery}': ['p(95)<1000'],
    
    // Error rate không quá cao
    http_req_failed: ['rate<0.1'], // Cho phép 10% errors trong spike
    
    // Checks
    checks: ['rate>0.80'],
  },
  
  // Cấu hình
  noConnectionReuse: false,
  userAgent: 'K6SpikeTest/1.0',
};

// ============================================
// CUSTOM METRICS
// ============================================

const errorRate = new Rate('errors');
const successRate = new Rate('success');
const spikeResponseTime = new Trend('spike_response_time');
const recoveryResponseTime = new Trend('recovery_response_time');
const requestsInSpike = new Counter('requests_in_spike');
const systemStable = new Rate('system_stable');

// ============================================
// SETUP
// ============================================

export function setup() {
  console.log('⚡ Starting Spike Test...');
  console.log(`📍 Target URL: ${config.baseUrl}`);
  console.log(`👥 Normal Load: 50 VUs`);
  console.log(`🔥 Spike Load: 500 VUs (10x increase)`);
  console.log(`⏱️  Duration: ~3.5 minutes`);
  console.log('⚠️  This simulates sudden traffic surge (flash sales, viral content)');
  
  // Test connectivity
  const response = http.get(`${config.baseUrl}${ENDPOINTS.products}`);
  
  if (response.status !== 200) {
    throw new Error(`Setup failed: API not responding (Status: ${response.status})`);
  }
  
  console.log('✅ Setup completed - Preparing for spike...');
  
  return {
    baseUrl: config.baseUrl,
    startTime: new Date().toISOString(),
    spikeTarget: 500,
    normalTarget: 50,
  };
}

// ============================================
// MAIN TEST
// ============================================

export default function (data) {
  // Xác định phase dựa trên thời gian
  const iterationStart = __ITER;
  const currentVUs = __VU;
  
  let phase = 'normal';
  if (__ENV.K6_VUS >= 400) {
    phase = 'spike';
  } else if (__ENV.K6_VUS >= 100 && __ENV.K6_VUS < 400) {
    phase = 'spike'; // Đang trong spike
  } else if (iterationStart > 0 && __ENV.K6_VUS <= 100) {
    phase = 'recovery';
  }
  
  // Group 1: Critical Operations (phải hoạt động ngay cả trong spike)
  group('Critical Operations', function () {
    const startTime = Date.now();
    
    const criticalResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        tags: { 
          type: 'critical', 
          name: 'critical_endpoint',
          phase: phase,
        },
      }
    );
    
    const duration = Date.now() - startTime;
    
    const isSuccess = check(criticalResponse, {
      'Critical: API responding': (r) => r.status === 200 || r.status === 429, // Accept rate limiting
      'Critical: not timing out': (r) => r.timings.duration < 10000,
    });
    
    errorRate.add(!isSuccess);
    successRate.add(isSuccess);
    
    // Track metrics per phase
    if (phase === 'spike') {
      spikeResponseTime.add(criticalResponse.timings.duration);
      requestsInSpike.add(1);
      
      // Log spike behavior
      if (criticalResponse.status === 429) {
        console.log('⚠️  Rate limiting detected during spike');
      } else if (criticalResponse.timings.duration > 5000) {
        console.warn(`🔴 Severe degradation in spike: ${criticalResponse.timings.duration.toFixed(2)}ms`);
      }
    } else if (phase === 'recovery') {
      recoveryResponseTime.add(criticalResponse.timings.duration);
      
      // Check if system is recovering
      const isStable = criticalResponse.timings.duration < 1000 && criticalResponse.status === 200;
      systemStable.add(isStable);
      
      if (isStable) {
        console.log('✅ System recovering well');
      }
    }
    
    // Minimal think time
    sleep(0.3);
  });
  
  // Group 2: Product Operations
  group('Product Operations', function () {
    // List products
    const listResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        tags: { 
          type: 'api', 
          name: 'list_products',
          phase: phase,
        },
      }
    );
    
    const listSuccess = check(listResponse, {
      'List: status OK': (r) => r.status === 200 || r.status === 429 || r.status === 503,
      'List: has response': (r) => r.body.length > 0,
    });
    
    errorRate.add(!listSuccess);
    successRate.add(listSuccess);
    
    if (phase === 'spike') {
      requestsInSpike.add(1);
    }
    
    // Get detail (only if list succeeded)
    if (listSuccess && listResponse.status === 200) {
      const products = parseJson(listResponse);
      
      if (products && products.length > 0) {
        const product = randomItem(products);
        
        const detailResponse = http.get(
          `${config.baseUrl}${ENDPOINTS.productDetail(product.id)}`,
          {
            tags: { 
              type: 'api', 
              name: 'get_product_detail',
              phase: phase,
            },
          }
        );
        
        const detailSuccess = check(detailResponse, {
          'Detail: status OK': (r) => r.status === 200 || r.status === 429 || r.status === 503,
        });
        
        errorRate.add(!detailSuccess);
        successRate.add(detailSuccess);
        
        if (phase === 'spike') {
          requestsInSpike.add(1);
        }
      }
    }
    
    // Minimal sleep during spike
    const sleepTime = phase === 'spike' ? 0.2 : 1;
    sleep(sleepTime);
  });
  
  // Group 3: Batch requests (stress the system more)
  if (phase === 'spike') {
    group('Concurrent Spike Load', function () {
      const requests = [
        ['GET', `${config.baseUrl}${ENDPOINTS.products}`, null, { tags: { name: 'batch_1', phase: phase } }],
        ['GET', `${config.baseUrl}${ENDPOINTS.products}`, null, { tags: { name: 'batch_2', phase: phase } }],
      ];
      
      const responses = http.batch(requests);
      
      responses.forEach((response) => {
        const ok = response.status === 200 || response.status === 429;
        errorRate.add(!ok);
        successRate.add(ok);
        requestsInSpike.add(1);
      });
    });
  }
  
  // Adaptive think time
  const baseThinkTime = {
    'normal': 1,
    'spike': 0.1,
    'recovery': 0.5,
  };
  
  sleep(baseThinkTime[phase] || 1);
}

// ============================================
// TEARDOWN
// ============================================

export function teardown(data) {
  console.log('\n📊 Spike Test Completed!');
  console.log(`⏱️  Start Time: ${data.startTime}`);
  console.log(`⏱️  End Time: ${new Date().toISOString()}`);
  console.log(`\n🔍 Analysis:`);
  console.log(`  - Check if system handled ${data.spikeTarget} concurrent users`);
  console.log(`  - Verify recovery time after spike`);
  console.log(`  - Look for cascading failures or timeouts`);
}

// ============================================
// HANDLE SUMMARY
// ============================================

export function handleSummary(data) {
  console.log('\n' + '='.repeat(60));
  console.log('⚡ SPIKE TEST SUMMARY');
  console.log('='.repeat(60));
  
  let summary = '\n';
  
  // Spike Analysis
  summary += `  🎯 Spike Test Results:\n`;
  
  if (data.metrics.spike_response_time) {
    summary += `\n  🔥 During Spike (500 VUs):\n`;
    summary += `     - Average Response: ${data.metrics.spike_response_time.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.spike_response_time.values['p(95)'].toFixed(2)}ms\n`;
    summary += `     - Max: ${data.metrics.spike_response_time.values.max.toFixed(2)}ms\n`;
  }
  
  if (data.metrics.recovery_response_time) {
    summary += `\n  🔄 During Recovery:\n`;
    summary += `     - Average Response: ${data.metrics.recovery_response_time.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.recovery_response_time.values['p(95)'].toFixed(2)}ms\n`;
  }
  
  if (data.metrics.system_stable) {
    const stabilityRate = (data.metrics.system_stable.values.rate * 100).toFixed(2);
    const stabilityIcon = stabilityRate > 90 ? '🟢' : stabilityRate > 70 ? '🟡' : '🔴';
    summary += `\n  ${stabilityIcon} System Stability: ${stabilityRate}%\n`;
  }
  
  // Overall metrics
  if (data.metrics.http_req_duration) {
    summary += `\n  ⏱️  Overall Response Time:\n`;
    summary += `     - Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    summary += `     - p(99): ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  
  // Throughput
  if (data.metrics.http_reqs) {
    summary += `\n  📊 Throughput:\n`;
    summary += `     - Total Requests: ${data.metrics.http_reqs.values.count}\n`;
    summary += `     - Peak Rate: ${data.metrics.http_reqs.values.rate.toFixed(2)}/s\n`;
  }
  
  if (data.metrics.requests_in_spike) {
    summary += `     - Requests During Spike: ${data.metrics.requests_in_spike.values.count}\n`;
  }
  
  // Error rate
  if (data.metrics.http_req_failed) {
    const errorPct = (data.metrics.http_req_failed.values.rate * 100).toFixed(2);
    const errorIcon = errorPct > 10 ? '🔴' : errorPct > 5 ? '🟡' : '🟢';
    summary += `\n  ${errorIcon} Error Rate: ${errorPct}%\n`;
  }
  
  // Success rate
  if (data.metrics.success) {
    const successPct = (data.metrics.success.values.rate * 100).toFixed(2);
    summary += `  ✅ Success Rate: ${successPct}%\n`;
  }
  
  // Recommendations
  summary += `\n  💡 Recommendations:\n`;
  if (data.metrics.http_req_failed && data.metrics.http_req_failed.values.rate > 0.1) {
    summary += `     ⚠️  High error rate - Consider rate limiting or scaling\n`;
  }
  if (data.metrics.spike_response_time && data.metrics.spike_response_time.values['p(95)'] > 3000) {
    summary += `     ⚠️  Slow response during spike - Optimize caching or add capacity\n`;
  }
  if (data.metrics.system_stable && data.metrics.system_stable.values.rate < 0.7) {
    summary += `     ⚠️  Poor recovery - Check for resource leaks or cascading failures\n`;
  }
  if (!data.metrics.http_req_failed || data.metrics.http_req_failed.values.rate < 0.05) {
    summary += `     ✅ System handled spike well!\n`;
  }
  
  console.log(summary);
  console.log('='.repeat(60) + '\n');
  
  return {
    'stdout': summary,
    'reports/spike-test-summary.json': JSON.stringify(data, null, 2),
  };
}

