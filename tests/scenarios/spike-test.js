// tests/scenarios/spike-test.js
// 4.3.3 Spike Testing - Kiểm thử với tải đột biến

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { randomSleep, parseJSON, randomProductId } from '../../utils/helpers.js';

// ============================================
// 4.3.3 Spike Testing Configuration
// ============================================
// Mục đích: Kiểm tra hệ thống xử lý tải đột biến
// Ví dụ: Flash sale, viral marketing, DDoS attack

export const options = {
    stages: [
        // Normal load
        { duration: '1m', target: 50 },     // Normal traffic
        
        // SPIKE 1: Flash sale
        { duration: '30s', target: 500 },   // Đột biến lên 500 users
        { duration: '1m', target: 500 },    // Duy trì spike
        
        // Recovery
        { duration: '1m', target: 50 },     // Quay về normal
        
        // Stable period
        { duration: '2m', target: 50 },     // Ổn định
        
        // SPIKE 2: Viral marketing campaign
        { duration: '20s', target: 1000 },  // Đột biến mạnh hơn
        { duration: '40s', target: 1000 },  // Hold peak
        
        // Recovery
        { duration: '2m', target: 50 },     // Quay về normal
        
        // Cool down
        { duration: '1m', target: 0 },      // Shutdown
    ],
    
    thresholds: {
        // During spike, response time có thể cao hơn
        'http_req_duration': [
            'p(95)<3000',   // 95% < 3s
            'p(99)<10000',  // 99% < 10s
        ],
        
        // Error rate có thể cao hơn trong spike
        'http_req_failed': [
            'rate<0.10',    // < 10% error rate
        ],
        
        // System should recover
        'http_req_duration{scenario:recovery}': ['p(95)<1000'],
        
        // Spike-specific thresholds
        'http_req_duration{scenario:spike}': [
            'p(95)<5000'    // During spike, accept slower response
        ],
    },
    
    tags: {
        test_type: 'spike_test',
        environment: 'staging'
    }
};

// Custom metrics for spike analysis
const spikeResponseTime = new Trend('spike_response_time');
const recoveryResponseTime = new Trend('recovery_response_time');
const spikeErrors = new Counter('spike_errors');
const recoverySuccess = new Rate('recovery_success_rate');
const requestsDropped = new Counter('requests_dropped');

// Track current load level
let currentLoadLevel = 'normal';

export default function() {
    // Determine load level based on VU count
    const vuCount = __VU;
    let scenario = 'normal';
    
    if (vuCount > 700) {
        scenario = 'spike';
        currentLoadLevel = 'extreme_spike';
    } else if (vuCount > 400) {
        scenario = 'spike';
        currentLoadLevel = 'spike';
    } else if (vuCount > 100) {
        scenario = 'recovery';
        currentLoadLevel = 'recovery';
    } else {
        scenario = 'normal';
        currentLoadLevel = 'normal';
    }
    
    // Execute scenario
    try {
        if (Math.random() < 0.7) {
            // 70% - Quick product view (common during flash sale)
            quickProductView(scenario);
        } else if (Math.random() < 0.95) {
            // 25% - Add to cart immediately
            quickAddToCart(scenario);
        } else {
            // 5% - Complete purchase
            quickCheckout(scenario);
        }
    } catch (error) {
        spikeErrors.add(1, { scenario: scenario });
        requestsDropped.add(1);
        console.error(`❌ Request failed during ${scenario}: ${error.message}`);
    }
    
    // Minimal sleep during spike
    if (currentLoadLevel === 'spike' || currentLoadLevel === 'extreme_spike') {
        sleep(Math.random() * 0.5); // Very short think time during spike
    } else {
        sleep(Math.random() * 2);    // Normal think time
    }
}

/**
 * Quick product view - Common during flash sale
 */
function quickProductView(scenario) {
    const startTime = Date.now();
    
    // Get product list
    const response = http.get(ENDPOINTS.PRODUCTS.LIST, {
        headers: HEADERS.JSON,
        tags: { 
            endpoint: 'products', 
            operation: 'list',
            scenario: scenario
        },
        timeout: '10s'
    });
    
    const duration = Date.now() - startTime;
    
    const success = check(response, {
        'product list available': (r) => r.status === 200,
        'response not timeout': (r) => r.status !== 0,
        'not rate limited': (r) => r.status !== 429,
        'not server error': (r) => r.status < 500,
    });
    
    // Record metrics based on scenario
    if (scenario === 'spike') {
        spikeResponseTime.add(duration, { operation: 'product_list' });
    } else if (scenario === 'recovery') {
        recoveryResponseTime.add(duration, { operation: 'product_list' });
        recoverySuccess.add(success);
    }
    
    if (!success) {
        spikeErrors.add(1, { scenario: scenario, operation: 'product_list' });
        
        if (response.status === 503 || response.status === 504) {
            console.warn('🔴 Service unavailable during spike!');
        } else if (response.status === 429) {
            console.warn('⚠️ Rate limited during spike');
        }
    }
    
    // Quick view of product detail
    if (success && response.status === 200) {
        sleep(0.2);
        
        const productId = randomProductId(1, 50); // Focus on popular products
        const detailResponse = http.get(ENDPOINTS.PRODUCTS.DETAIL(productId), {
            headers: HEADERS.JSON,
            tags: { 
                endpoint: 'products', 
                operation: 'detail',
                scenario: scenario
            },
            timeout: '10s'
        });
        
        check(detailResponse, {
            'product detail loaded': (r) => r.status === 200,
        });
        
        if (scenario === 'spike') {
            spikeResponseTime.add(detailResponse.timings.duration, { operation: 'product_detail' });
        }
    }
}

/**
 * Quick add to cart - Race to buy during flash sale
 */
function quickAddToCart(scenario) {
    const startTime = Date.now();
    
    // Directly add to cart without browsing
    const payload = JSON.stringify({
        productId: randomProductId(1, 10), // Focus on hot items
        quantity: Math.floor(Math.random() * 2) + 1
    });
    
    const response = http.post(ENDPOINTS.CART.ADD, payload, {
        headers: HEADERS.JSON,
        tags: { 
            endpoint: 'cart', 
            operation: 'add',
            scenario: scenario
        },
        timeout: '10s'
    });
    
    const duration = Date.now() - startTime;
    
    const success = check(response, {
        'cart add successful': (r) => [200, 201].includes(r.status),
        'cart not full': (r) => r.status !== 409,
        'product available': (r) => r.status !== 410,
        'response received': (r) => r.status !== 0,
    });
    
    if (scenario === 'spike') {
        spikeResponseTime.add(duration, { operation: 'add_to_cart' });
    } else if (scenario === 'recovery') {
        recoveryResponseTime.add(duration, { operation: 'add_to_cart' });
        recoverySuccess.add(success);
    }
    
    if (!success) {
        spikeErrors.add(1, { scenario: scenario, operation: 'add_to_cart' });
        
        if (response.status === 410) {
            console.warn('⚠️ Product sold out during spike!');
        } else if (response.status === 0) {
            requestsDropped.add(1);
            console.error('💥 Request dropped - system overloaded!');
        }
    }
}

/**
 * Quick checkout - Complete purchase as fast as possible
 */
function quickCheckout(scenario) {
    // Add item to cart first
    const cartPayload = JSON.stringify({
        productId: randomProductId(1, 10),
        quantity: 1
    });
    
    http.post(ENDPOINTS.CART.ADD, cartPayload, {
        headers: HEADERS.JSON,
        tags: { endpoint: 'cart', operation: 'add', scenario: scenario }
    });
    
    sleep(0.5);
    
    // Immediate checkout
    const startTime = Date.now();
    
    const orderPayload = JSON.stringify({
        shippingAddress: {
            street: '123 Fast Lane',
            city: 'Speed City',
            zipCode: '12345',
            country: 'Vietnam'
        },
        paymentMethod: 'credit_card',
        expressCheckout: true
    });
    
    const response = http.post(ENDPOINTS.ORDERS.CREATE, orderPayload, {
        headers: HEADERS.JSON,
        tags: { 
            endpoint: 'checkout', 
            operation: 'create',
            scenario: scenario
        },
        timeout: '30s' // Longer timeout for checkout
    });
    
    const duration = Date.now() - startTime;
    
    const success = check(response, {
        'checkout successful': (r) => [200, 201].includes(r.status),
        'order created': (r) => {
            const data = parseJSON(r);
            return data && data.id !== undefined;
        },
        'payment processed': (r) => {
            const data = parseJSON(r);
            return data && data.paymentStatus === 'success';
        }
    });
    
    if (scenario === 'spike') {
        spikeResponseTime.add(duration, { operation: 'checkout' });
    } else if (scenario === 'recovery') {
        recoveryResponseTime.add(duration, { operation: 'checkout' });
        recoverySuccess.add(success);
    }
    
    if (success) {
        console.log('✅ Successful purchase during spike!');
    } else {
        spikeErrors.add(1, { scenario: scenario, operation: 'checkout' });
        
        if (response.status === 0) {
            requestsDropped.add(1);
            console.error('💥 Checkout timeout - critical failure!');
        }
    }
}

// ============================================
// Setup và Teardown
// ============================================

export function setup() {
    console.log('⚡ Starting Spike Test...');
    console.log('📊 This test simulates sudden traffic spikes (flash sale, viral campaign)');
    console.log(`Base URL: ${ENDPOINTS.PRODUCTS.LIST}`);
    
    // Health check before test
    const health = checkSystemHealth();
    console.log(`Initial system health: ${health ? '✅' : '❌'}`);
    
    return { 
        startTime: Date.now(),
        initialHealth: health
    };
}

export function teardown(data) {
    console.log('✅ Spike Test completed!');
    const duration = (Date.now() - data.startTime) / 1000;
    console.log(`Total duration: ${duration.toFixed(2)}s`);
    
    // Check if system recovered
    sleep(5); // Wait a bit for system to stabilize
    const finalHealth = checkSystemHealth();
    
    console.log('='.repeat(50));
    console.log('System Recovery Analysis:');
    console.log(`Initial health: ${data.initialHealth ? '✅ Healthy' : '❌ Unhealthy'}`);
    console.log(`Final health: ${finalHealth ? '✅ Healthy' : '❌ Unhealthy'}`);
    
    if (data.initialHealth && finalHealth) {
        console.log('✅ System successfully recovered from spike!');
    } else if (!finalHealth) {
        console.warn('⚠️ System did not fully recover - investigate!');
    }
    console.log('='.repeat(50));
}

function checkSystemHealth() {
    try {
        const response = http.get(ENDPOINTS.PRODUCTS.LIST, {
            timeout: '5s'
        });
        return response.status === 200 && response.timings.duration < 2000;
    } catch (e) {
        return false;
    }
}

// ============================================
// Hướng dẫn chạy:
// ============================================
//
// k6 run tests/scenarios/spike-test.js
//
// Lưu ý quan trọng:
// - Test này mô phỏng flash sale/viral campaign
// - Đảm bảo auto-scaling được enable trước khi test
// - Monitor logs và metrics real-time
// - Có sẵn incident response plan
// - Thông báo team operations trước khi chạy
//
// Phân tích kết quả:
// - Xem spike_response_time để biết performance trong spike
// - Xem recovery_response_time để biết tốc độ phục hồi
// - Xem requests_dropped để biết có bao nhiêu requests bị drop
// - Check recovery_success_rate để đảm bảo hệ thống phục hồi tốt
//

