// tests/scenarios/load-test.js
// 4.3.1 Load Testing - Kiểm thử với tải thông thường

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { ENDPOINTS, HEADERS, THRESHOLDS } from '../../utils/config.js';
import { randomSleep, parseJSON } from '../../utils/helpers.js';

// ============================================
// 4.4 Cấu hình Checks và Thresholds
// ============================================

// 4.4.1 Định nghĩa tiêu chí thành công
export const options = {
    // 4.3.1 Load Testing Configuration
    stages: [
        { duration: '2m', target: 50 },   // Ramp-up: Tăng dần lên 50 VUs trong 2 phút
        { duration: '5m', target: 100 },  // Peak load: Duy trì 100 VUs trong 5 phút
        { duration: '5m', target: 100 },  // Steady state: Giữ ổn định
        { duration: '2m', target: 0 },    // Ramp-down: Giảm về 0
    ],
    
    // 4.4.2 Thiết lập ngưỡng cảnh báo
    thresholds: {
        // Response time thresholds
        'http_req_duration': [
            'p(95)<500',    // 95% requests phải nhanh hơn 500ms
            'p(99)<1000',   // 99% requests phải nhanh hơn 1s
            'avg<300',      // Trung bình phải < 300ms
        ],
        
        // Error rate threshold
        'http_req_failed': [
            'rate<0.01',    // Tỷ lệ lỗi < 1%
        ],
        
        // Request throughput
        'http_reqs': [
            'rate>50',      // Ít nhất 50 requests/giây
        ],
        
        // Check success rate
        'checks': [
            'rate>0.99',    // 99% checks phải pass
        ],
        
        // Custom thresholds cho từng endpoint
        'http_req_duration{endpoint:products}': ['p(95)<400'],
        'http_req_duration{endpoint:cart}': ['p(95)<600'],
        'http_req_duration{endpoint:checkout}': ['p(95)<1000'],
    },
    
    // Tags để phân loại metrics
    tags: {
        test_type: 'load_test',
        environment: 'staging'
    }
};

// ============================================
// 4.5.1 Built-in Metrics (response time, throughput, error rate)
// ============================================
// K6 tự động thu thập các built-in metrics:
// - http_req_duration: Response time
// - http_reqs: Request rate (throughput)
// - http_req_failed: Error rate
// - vus: Virtual Users
// - iterations: Số lần chạy

// ============================================
// 4.5.2 Custom Metrics và Tags
// ============================================

// Custom metrics để tracking chi tiết hơn
const productViewCount = new Counter('product_views');
const cartOperationCount = new Counter('cart_operations');
const checkoutAttempts = new Counter('checkout_attempts');

const productLoadTime = new Trend('product_load_time');
const cartResponseTime = new Trend('cart_response_time');
const checkoutResponseTime = new Trend('checkout_response_time');

const successRate = new Rate('operation_success_rate');

// ============================================
// Main test scenario
// ============================================

export default function() {
    // Tag cho VU hiện tại
    const vuId = __VU;
    const iterationId = __ITER;
    
    // ========================================
    // Scenario 1: Browse Products (60% users)
    // ========================================
    if (Math.random() < 0.6) {
        browseProducts();
    }
    
    // ========================================
    // Scenario 2: Add to Cart (30% users)
    // ========================================
    else if (Math.random() < 0.9) {
        addToCartScenario();
    }
    
    // ========================================
    // Scenario 3: Complete Checkout (10% users)
    // ========================================
    else {
        completeCheckoutScenario();
    }
    
    // Think time - Thời gian user nghĩ giữa các actions
    randomSleep(1, 3);
}

/**
 * Scenario: Browse Products
 */
function browseProducts() {
    // 1. Get product list
    let response = http.get(ENDPOINTS.PRODUCTS.LIST, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'products', operation: 'list' }
    });
    
    // 4.4.1 Checks - Kiểm tra response
    const listChecks = check(response, {
        'product list status is 200': (r) => r.status === 200,
        'product list has body': (r) => r.body.length > 0,
        'product list response time < 500ms': (r) => r.timings.duration < 500,
    });
    
    // Record custom metrics
    productLoadTime.add(response.timings.duration);
    productViewCount.add(1);
    successRate.add(listChecks);
    
    sleep(1);
    
    // 2. View product detail
    const productId = Math.floor(Math.random() * 100) + 1;
    response = http.get(ENDPOINTS.PRODUCTS.DETAIL(productId), {
        headers: HEADERS.JSON,
        tags: { endpoint: 'products', operation: 'detail' }
    });
    
    const detailChecks = check(response, {
        'product detail status is 200': (r) => r.status === 200,
        'product detail has id': (r) => {
            const data = parseJSON(r);
            return data && data.id !== undefined;
        },
        'product detail response time < 400ms': (r) => r.timings.duration < 400,
    });
    
    productLoadTime.add(response.timings.duration);
    productViewCount.add(1);
    successRate.add(detailChecks);
}

/**
 * Scenario: Add to Cart
 */
function addToCartScenario() {
    // Browse first
    browseProducts();
    
    sleep(1);
    
    // Add to cart
    const payload = JSON.stringify({
        productId: Math.floor(Math.random() * 100) + 1,
        quantity: Math.floor(Math.random() * 3) + 1
    });
    
    const response = http.post(ENDPOINTS.CART.ADD, payload, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'cart', operation: 'add' }
    });
    
    const cartChecks = check(response, {
        'add to cart status is 200 or 201': (r) => [200, 201].includes(r.status),
        'add to cart response time < 600ms': (r) => r.timings.duration < 600,
        'cart has items': (r) => {
            const data = parseJSON(r);
            return data && data.items && data.items.length > 0;
        }
    });
    
    cartResponseTime.add(response.timings.duration);
    cartOperationCount.add(1);
    successRate.add(cartChecks);
}

/**
 * Scenario: Complete Checkout
 */
function completeCheckoutScenario() {
    // Add items to cart first
    addToCartScenario();
    
    sleep(2);
    
    // View cart
    let response = http.get(ENDPOINTS.CART.GET, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'cart', operation: 'view' }
    });
    
    check(response, {
        'view cart status is 200': (r) => r.status === 200,
    });
    
    sleep(1);
    
    // Checkout
    const orderPayload = JSON.stringify({
        shippingAddress: {
            street: '123 Test Street',
            city: 'Test City',
            zipCode: '12345',
            country: 'Vietnam'
        },
        paymentMethod: 'credit_card'
    });
    
    response = http.post(ENDPOINTS.ORDERS.CREATE, orderPayload, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'checkout', operation: 'create' }
    });
    
    const checkoutChecks = check(response, {
        'checkout status is 200 or 201': (r) => [200, 201].includes(r.status),
        'checkout response time < 1000ms': (r) => r.timings.duration < 1000,
        'order has id': (r) => {
            const data = parseJSON(r);
            return data && data.id !== undefined;
        }
    });
    
    checkoutResponseTime.add(response.timings.duration);
    checkoutAttempts.add(1);
    successRate.add(checkoutChecks);
}

// ============================================
// Setup và Teardown
// ============================================

export function setup() {
    console.log('🚀 Starting Load Test...');
    console.log(`Base URL: ${ENDPOINTS.PRODUCTS.LIST}`);
    return { startTime: Date.now() };
}

export function teardown(data) {
    console.log('✅ Load Test completed!');
    const duration = (Date.now() - data.startTime) / 1000;
    console.log(`Total duration: ${duration.toFixed(2)}s`);
}

// ============================================
// Hướng dẫn chạy test:
// ============================================
// 
// 1. Chạy cơ bản:
//    k6 run tests/scenarios/load-test.js
//
// 2. Chạy với custom environment:
//    k6 run -e BASE_URL=https://your-api.com tests/scenarios/load-test.js
//
// 3. Xuất kết quả ra JSON:
//    k6 run --out json=results/load-test.json tests/scenarios/load-test.js
//
// 4. Xuất kết quả ra InfluxDB:
//    k6 run --out influxdb=http://localhost:8086/k6 tests/scenarios/load-test.js
//
// 5. Chạy với summary export:
//    k6 run --summary-export=results/summary.json tests/scenarios/load-test.js
//

