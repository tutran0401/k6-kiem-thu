/**
 * Thresholds Configuration
 * 
 * Định nghĩa các ngưỡng pass/fail cho các loại test khác nhau
 * 
 * Sử dụng:
 * import { loadTestThresholds } from './config/thresholds.js';
 * export const options = {
 *   thresholds: loadTestThresholds,
 * };
 */

// ============================================
// LOAD TEST THRESHOLDS
// ============================================

export const loadTestThresholds = {
  // HTTP Request Duration
  // - 95% requests phải < 500ms
  // - 99% requests phải < 1000ms
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
  
  // HTTP Request Failed (Error Rate)
  // - Error rate phải < 1%
  http_req_failed: ['rate<0.01'],
  
  // Checks
  // - 95% checks phải pass
  checks: ['rate>0.95'],
  
  // HTTP Request Waiting Time
  // - Server processing time < 400ms
  http_req_waiting: ['p(95)<400'],
  
  // Iterations
  // - Mỗi VU phải complete ít nhất 1 iteration
  iterations: ['count>0'],
};

// ============================================
// STRESS TEST THRESHOLDS
// ============================================

export const stressTestThresholds = {
  // Response time có thể cao hơn
  http_req_duration: ['p(95)<2000', 'p(99)<5000'],
  
  // Cho phép error rate cao hơn
  http_req_failed: ['rate<0.05'], // 5%
  
  // Checks thấp hơn
  checks: ['rate>0.85'], // 85%
  
  // Breaking point detection
  'http_req_duration{stage:breaking}': ['p(95)<3000'],
  
  // Recovery time
  'http_req_duration{stage:recovery}': ['p(95)<1000'],
};

// ============================================
// SPIKE TEST THRESHOLDS
// ============================================

export const spikeTestThresholds = {
  // Response time trong spike
  http_req_duration: ['p(95)<3000'],
  
  // Recovery phải nhanh
  'http_req_duration{phase:recovery}': ['p(95)<1000'],
  
  // Error rate trong spike
  http_req_failed: ['rate<0.1'], // 10%
  
  // Checks
  checks: ['rate>0.80'], // 80%
  
  // System stability sau spike
  system_stable: ['rate>0.7'],
};

// ============================================
// SOAK TEST THRESHOLDS (Endurance Test)
// ============================================

export const soakTestThresholds = {
  // Response time phải ổn định
  http_req_duration: ['p(95)<600', 'p(99)<1200'],
  
  // Error rate rất thấp
  http_req_failed: ['rate<0.005'], // 0.5%
  
  // Checks cao
  checks: ['rate>0.98'],
  
  // Memory leak detection (custom metric)
  memory_usage: ['value<0.9'], // < 90% memory
};

// ============================================
// API-SPECIFIC THRESHOLDS
// ============================================

export const apiThresholds = {
  // Authentication endpoints (phải nhanh)
  'http_req_duration{name:login}': ['p(95)<300'],
  'http_req_duration{name:register}': ['p(95)<400'],
  
  // Product endpoints
  'http_req_duration{name:list_products}': ['p(95)<500'],
  'http_req_duration{name:get_product_detail}': ['p(95)<300'],
  
  // Cart endpoints
  'http_req_duration{name:add_to_cart}': ['p(95)<400'],
  'http_req_duration{name:get_cart}': ['p(95)<300'],
  
  // Order endpoints (có thể chậm hơn)
  'http_req_duration{name:create_order}': ['p(95)<1000'],
  'http_req_duration{name:checkout}': ['p(95)<2000'],
  
  // Search (có thể chậm)
  'http_req_duration{name:search}': ['p(95)<800'],
};

// ============================================
// CUSTOM METRIC THRESHOLDS
// ============================================

export const customMetricThresholds = {
  // Custom error rate
  errors: ['rate<0.01'],
  
  // Custom waiting time
  custom_wait_time: ['p(95)<400'],
  
  // Successful requests counter
  successful_requests: ['count>100'],
  
  // Custom response time trend
  custom_response_time: ['p(95)<500'],
};

// ============================================
// SLA THRESHOLDS (Production)
// ============================================

export const slaThresholds = {
  // SLA: 99.9% uptime
  http_req_failed: ['rate<0.001'], // 0.1% error rate
  
  // SLA: Response time
  http_req_duration: [
    'p(50)<200',   // 50% requests < 200ms
    'p(90)<500',   // 90% requests < 500ms
    'p(95)<800',   // 95% requests < 800ms
    'p(99)<2000',  // 99% requests < 2s
  ],
  
  // SLA: Availability
  checks: ['rate>0.999'], // 99.9% checks pass
  
  // SLA: Throughput
  http_reqs: ['rate>100'], // Min 100 req/s
};

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Combine multiple threshold configs
 */
export function combineThresholds(...thresholdConfigs) {
  return Object.assign({}, ...thresholdConfigs);
}

/**
 * Create custom thresholds for specific test
 */
export function createCustomThresholds(options = {}) {
  const defaults = {
    maxResponseTime: 500,
    maxErrorRate: 0.01,
    minCheckRate: 0.95,
  };
  
  const config = { ...defaults, ...options };
  
  return {
    http_req_duration: [`p(95)<${config.maxResponseTime}`],
    http_req_failed: [`rate<${config.maxErrorRate}`],
    checks: [`rate>${config.minCheckRate}`],
  };
}

/**
 * Get thresholds by test type
 */
export function getThresholdsByType(testType) {
  const thresholds = {
    load: loadTestThresholds,
    stress: stressTestThresholds,
    spike: spikeTestThresholds,
    soak: soakTestThresholds,
    sla: slaThresholds,
  };
  
  return thresholds[testType] || loadTestThresholds;
}

// ============================================
// THRESHOLD PRESETS
// ============================================

export const thresholdPresets = {
  // Strict thresholds (Production)
  strict: {
    http_req_duration: ['p(95)<300', 'p(99)<500'],
    http_req_failed: ['rate<0.001'],
    checks: ['rate>0.99'],
  },
  
  // Normal thresholds (Staging)
  normal: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.95'],
  },
  
  // Relaxed thresholds (Development)
  relaxed: {
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],
    http_req_failed: ['rate<0.05'],
    checks: ['rate>0.85'],
  },
  
  // Aggressive thresholds (High Performance)
  aggressive: {
    http_req_duration: ['p(95)<200', 'p(99)<300'],
    http_req_failed: ['rate<0.0001'],
    checks: ['rate>0.999'],
  },
};

// ============================================
// EXPORTS
// ============================================

export default {
  loadTestThresholds,
  stressTestThresholds,
  spikeTestThresholds,
  soakTestThresholds,
  apiThresholds,
  customMetricThresholds,
  slaThresholds,
  thresholdPresets,
  combineThresholds,
  createCustomThresholds,
  getThresholdsByType,
};

