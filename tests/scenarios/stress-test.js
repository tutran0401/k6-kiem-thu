// tests/scenarios/stress-test.js
// 4.3.2 Stress Testing - Kiểm thử với tải vượt ngưỡng

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { randomSleep, parseJSON, randomProductId } from '../../utils/helpers.js';

// ============================================
// 4.3.2 Stress Testing Configuration
// ============================================
// Mục đích: Tìm ra breaking point của hệ thống
// Tăng dần tải cho đến khi hệ thống bắt đầu fail

export const options = {
    stages: [
        { duration: '2m', target: 100 },   // Warm up: Tăng lên mức bình thường
        { duration: '3m', target: 200 },   // Increase: Vượt mức bình thường
        { duration: '2m', target: 300 },   // Push further
        { duration: '3m', target: 300 },   // Stay at high load
        { duration: '2m', target: 400 },   // Push to breaking point
        { duration: '3m', target: 400 },   // Maintain stress
        { duration: '2m', target: 500 },   // Maximum load
        { duration: '3m', target: 500 },   // Hold maximum
        { duration: '5m', target: 0 },     // Cool down: Recovery time
    ],
    
    // Thresholds cho stress test - Dễ hơn load test
    thresholds: {
        'http_req_duration': [
            'p(95)<2000',   // Chấp nhận response time cao hơn
            'p(99)<5000',
        ],
        'http_req_failed': [
            'rate<0.05',    // Chấp nhận 5% error rate
        ],
        'checks': [
            'rate>0.90',    // 90% checks pass
        ],
    },
    
    tags: {
        test_type: 'stress_test',
        environment: 'staging'
    },
    
    // Không abort khi fail threshold - để xem hệ thống fail như thế nào
    thresholds: {
        'http_req_failed': [
            { threshold: 'rate<0.1', abortOnFail: false }
        ]
    }
};

// Custom metrics
const errorsByType = new Counter('errors_by_type');
const degradationRate = new Rate('performance_degradation_rate');
const systemOverload = new Counter('system_overload_events');

export default function() {
    const startTime = Date.now();
    
    // Random scenario distribution
    const scenario = Math.random();
    
    try {
        if (scenario < 0.4) {
            // 40% - Heavy product browsing
            heavyBrowsing();
        } else if (scenario < 0.7) {
            // 30% - Cart operations
            cartOperations();
        } else if (scenario < 0.9) {
            // 20% - Search operations
            searchOperations();
        } else {
            // 10% - Complete checkout flow
            checkoutFlow();
        }
        
        const duration = Date.now() - startTime;
        
        // Detect performance degradation
        if (duration > 5000) {
            degradationRate.add(1);
            console.warn(`⚠️ Slow response detected: ${duration}ms`);
        }
        
    } catch (error) {
        errorsByType.add(1, { error_type: 'exception' });
        console.error(`❌ Error: ${error.message}`);
    }
    
    // Shorter sleep during stress test
    sleep(Math.random() * 2);
}

/**
 * Heavy browsing scenario
 */
function heavyBrowsing() {
    // Multiple product list requests
    for (let i = 0; i < 3; i++) {
        const response = http.get(`${ENDPOINTS.PRODUCTS.LIST}?page=${i+1}`, {
            headers: HEADERS.JSON,
            tags: { endpoint: 'products', operation: 'list_page' }
        });
        
        const success = check(response, {
            'status is 2xx': (r) => r.status >= 200 && r.status < 300,
            'has products': (r) => r.body && r.body.length > 0,
        });
        
        if (!success) {
            errorsByType.add(1, { error_type: 'product_list_fail' });
        }
        
        if (response.status === 503 || response.status === 504) {
            systemOverload.add(1);
            console.warn('🔴 System overload detected!');
        }
        
        sleep(0.5);
    }
    
    // View multiple product details
    for (let i = 0; i < 5; i++) {
        const productId = randomProductId(1, 100);
        const response = http.get(ENDPOINTS.PRODUCTS.DETAIL(productId), {
            headers: HEADERS.JSON,
            tags: { endpoint: 'products', operation: 'detail' }
        });
        
        check(response, {
            'product detail loaded': (r) => r.status === 200,
        });
        
        sleep(0.3);
    }
}

/**
 * Cart operations scenario
 */
function cartOperations() {
    // Rapid cart additions
    for (let i = 0; i < 5; i++) {
        const payload = JSON.stringify({
            productId: randomProductId(1, 100),
            quantity: Math.floor(Math.random() * 3) + 1
        });
        
        const response = http.post(ENDPOINTS.CART.ADD, payload, {
            headers: HEADERS.JSON,
            tags: { endpoint: 'cart', operation: 'add' }
        });
        
        const success = check(response, {
            'cart add successful': (r) => [200, 201].includes(r.status),
        });
        
        if (!success) {
            errorsByType.add(1, { error_type: 'cart_add_fail' });
        }
        
        sleep(0.3);
    }
    
    // View cart
    const cartResponse = http.get(ENDPOINTS.CART.GET, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'cart', operation: 'view' }
    });
    
    check(cartResponse, {
        'cart viewed': (r) => r.status === 200,
    });
}

/**
 * Search operations scenario
 */
function searchOperations() {
    const searchTerms = ['laptop', 'phone', 'tablet', 'headphone', 'camera'];
    
    for (const term of searchTerms) {
        const response = http.get(`${ENDPOINTS.PRODUCTS.SEARCH}?q=${term}`, {
            headers: HEADERS.JSON,
            tags: { endpoint: 'search', operation: 'query' }
        });
        
        const success = check(response, {
            'search successful': (r) => r.status === 200,
            'search has results': (r) => {
                const data = parseJSON(r);
                return data && Array.isArray(data.results);
            }
        });
        
        if (!success) {
            errorsByType.add(1, { error_type: 'search_fail' });
        }
        
        sleep(0.5);
    }
}

/**
 * Complete checkout flow
 */
function checkoutFlow() {
    // Add items to cart
    for (let i = 0; i < 3; i++) {
        const payload = JSON.stringify({
            productId: randomProductId(1, 100),
            quantity: 1
        });
        
        http.post(ENDPOINTS.CART.ADD, payload, {
            headers: HEADERS.JSON,
            tags: { endpoint: 'cart', operation: 'add' }
        });
        
        sleep(0.3);
    }
    
    sleep(1);
    
    // Checkout
    const orderPayload = JSON.stringify({
        shippingAddress: {
            street: `${Math.random() * 1000} Test Street`,
            city: 'Test City',
            zipCode: '12345',
            country: 'Vietnam'
        },
        paymentMethod: 'credit_card'
    });
    
    const checkoutResponse = http.post(ENDPOINTS.ORDERS.CREATE, orderPayload, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'checkout', operation: 'create' },
        timeout: '30s' // Longer timeout for stress conditions
    });
    
    const success = check(checkoutResponse, {
        'checkout completed': (r) => [200, 201].includes(r.status),
    });
    
    if (!success) {
        errorsByType.add(1, { error_type: 'checkout_fail' });
        
        if (checkoutResponse.status === 0) {
            console.error('💥 Checkout timeout - system under extreme stress');
            systemOverload.add(1);
        }
    }
}

// ============================================
// Setup và Teardown
// ============================================

export function setup() {
    console.log('🔥 Starting Stress Test...');
    console.log('⚠️  This test will push the system to its limits');
    console.log(`Base URL: ${ENDPOINTS.PRODUCTS.LIST}`);
    return { 
        startTime: Date.now(),
        initialCheck: checkSystemHealth()
    };
}

export function teardown(data) {
    console.log('✅ Stress Test completed!');
    const duration = (Date.now() - data.startTime) / 1000;
    console.log(`Total duration: ${duration.toFixed(2)}s`);
    
    // Final health check
    const finalHealth = checkSystemHealth();
    console.log('System health check:', finalHealth ? '✅ Healthy' : '❌ Degraded');
}

/**
 * Check system health
 */
function checkSystemHealth() {
    try {
        const response = http.get(ENDPOINTS.PRODUCTS.LIST, {
            timeout: '5s'
        });
        return response.status === 200;
    } catch (e) {
        return false;
    }
}

// ============================================
// Hướng dẫn chạy:
// ============================================
//
// k6 run tests/scenarios/stress-test.js
//
// Lưu ý:
// - Chỉ chạy trên môi trường test/staging
// - Thông báo team trước khi chạy
// - Monitor server resources trong quá trình test
// - Có kế hoạch rollback nếu cần
//

