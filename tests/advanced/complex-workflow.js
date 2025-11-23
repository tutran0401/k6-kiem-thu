// tests/advanced/complex-workflow.js
// 4.6.3 Test API workflows phức tạp

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON, generateUserData, randomProductId } from '../../utils/helpers.js';

// ============================================
// 4.6.3 Test API workflows phức tạp
// ============================================

// Custom metrics cho complex workflows
const completeFlowDuration = new Trend('complete_flow_duration');
const flowSuccessRate = new Counter('flow_success_count');
const flowFailureRate = new Counter('flow_failure_count');
const checkoutAbandonmentRate = new Counter('checkout_abandonment');

export const options = {
    scenarios: {
        // Scenario 1: Complete e-commerce journey
        complete_purchase_flow: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '1m', target: 10 },
                { duration: '3m', target: 20 },
                { duration: '1m', target: 0 },
            ],
            gracefulRampDown: '30s',
            exec: 'completePurchaseJourney',
        },
        
        // Scenario 2: Browse and compare products
        product_comparison_flow: {
            executor: 'constant-vus',
            vus: 10,
            duration: '3m',
            exec: 'productComparisonFlow',
            startTime: '30s',
        },
        
        // Scenario 3: Cart abandonment scenario
        cart_abandonment_flow: {
            executor: 'constant-vus',
            vus: 5,
            duration: '2m',
            exec: 'cartAbandonmentFlow',
            startTime: '1m',
        },
    },
    
    thresholds: {
        'complete_flow_duration': ['p(95)<15000'], // Complete flow trong 15s
        'http_req_duration': ['p(95)<1000'],
        'checks': ['rate>0.95'],
    }
};

// ============================================
// Workflow 1: Complete Purchase Journey
// ============================================
// Register → Login → Browse → Add to Cart → Checkout → View Order

export function completePurchaseJourney() {
    const flowStartTime = Date.now();
    let flowSuccess = true;
    let authToken = null;
    let orderId = null;
    
    group('Complete Purchase Journey', function() {
        // Step 1: Register
        group('1. User Registration', function() {
            const userData = generateUserData();
            const payload = JSON.stringify(userData);
            
            const response = http.post(ENDPOINTS.AUTH.REGISTER, payload, {
                headers: HEADERS.JSON,
                tags: { workflow: 'purchase', step: 'register' }
            });
            
            const success = check(response, {
                'registration successful': (r) => r.status === 201,
            });
            
            if (!success) {
                flowSuccess = false;
                console.error('❌ Registration failed');
                return;
            }
            
            sleep(1);
            
            // Step 2: Login immediately after registration
            const loginPayload = JSON.stringify({
                email: userData.email,
                password: userData.password
            });
            
            const loginResponse = http.post(ENDPOINTS.AUTH.LOGIN, loginPayload, {
                headers: HEADERS.JSON,
                tags: { workflow: 'purchase', step: 'login' }
            });
            
            const loginSuccess = check(loginResponse, {
                'login successful': (r) => r.status === 200,
                'received token': (r) => {
                    const data = parseJSON(r);
                    return data && data.accessToken;
                }
            });
            
            if (loginSuccess) {
                const loginData = parseJSON(loginResponse);
                authToken = loginData.accessToken;
            } else {
                flowSuccess = false;
                console.error('❌ Login failed');
                return;
            }
        });
        
        sleep(2);
        
        // Step 3: Browse products
        group('2. Browse Products', function() {
            // View product list
            const listResponse = http.get(ENDPOINTS.PRODUCTS.LIST, {
                headers: HEADERS.JSON,
                tags: { workflow: 'purchase', step: 'browse_list' }
            });
            
            check(listResponse, {
                'product list loaded': (r) => r.status === 200,
            });
            
            sleep(1);
            
            // View multiple product details
            for (let i = 0; i < 3; i++) {
                const productId = randomProductId(1, 50);
                const detailResponse = http.get(ENDPOINTS.PRODUCTS.DETAIL(productId), {
                    headers: HEADERS.JSON,
                    tags: { workflow: 'purchase', step: 'browse_detail' }
                });
                
                check(detailResponse, {
                    [`product ${productId} loaded`]: (r) => r.status === 200,
                });
                
                sleep(1);
            }
        });
        
        sleep(2);
        
        // Step 4: Add multiple items to cart
        group('3. Build Shopping Cart', function() {
            const itemsToAdd = [
                { productId: randomProductId(1, 20), quantity: 1 },
                { productId: randomProductId(21, 40), quantity: 2 },
                { productId: randomProductId(41, 60), quantity: 1 },
            ];
            
            for (const item of itemsToAdd) {
                const payload = JSON.stringify(item);
                
                const response = http.post(ENDPOINTS.CART.ADD, payload, {
                    headers: HEADERS.AUTH(authToken),
                    tags: { workflow: 'purchase', step: 'add_to_cart' }
                });
                
                const success = check(response, {
                    [`added product ${item.productId}`]: (r) => [200, 201].includes(r.status),
                });
                
                if (!success) {
                    flowSuccess = false;
                }
                
                sleep(1);
            }
            
            // View cart summary
            const cartResponse = http.get(ENDPOINTS.CART.GET, {
                headers: HEADERS.AUTH(authToken),
                tags: { workflow: 'purchase', step: 'view_cart' }
            });
            
            check(cartResponse, {
                'cart has items': (r) => {
                    const data = parseJSON(r);
                    return data && data.items && data.items.length >= 3;
                },
                'cart total calculated': (r) => {
                    const data = parseJSON(r);
                    return data && data.total > 0;
                }
            });
        });
        
        sleep(3); // Think time before checkout
        
        // Step 5: Checkout
        group('4. Checkout Process', function() {
            const orderPayload = JSON.stringify({
                shippingAddress: {
                    street: '123 Main Street',
                    city: 'Ho Chi Minh City',
                    zipCode: '700000',
                    country: 'Vietnam',
                    phone: '+84901234567'
                },
                billingAddress: {
                    street: '123 Main Street',
                    city: 'Ho Chi Minh City',
                    zipCode: '700000',
                    country: 'Vietnam'
                },
                paymentMethod: 'credit_card',
                paymentDetails: {
                    cardNumber: '4111111111111111',
                    cardHolder: 'Test User',
                    expiryMonth: '12',
                    expiryYear: '2025',
                    cvv: '123'
                }
            });
            
            const checkoutResponse = http.post(ENDPOINTS.ORDERS.CREATE, orderPayload, {
                headers: HEADERS.AUTH(authToken),
                tags: { workflow: 'purchase', step: 'checkout' }
            });
            
            const checkoutSuccess = check(checkoutResponse, {
                'checkout successful': (r) => [200, 201].includes(r.status),
                'order created': (r) => {
                    const data = parseJSON(r);
                    return data && data.id;
                },
                'order has total': (r) => {
                    const data = parseJSON(r);
                    return data && data.total > 0;
                },
                'order status is confirmed': (r) => {
                    const data = parseJSON(r);
                    return data && data.status === 'confirmed';
                }
            });
            
            if (checkoutSuccess) {
                const orderData = parseJSON(checkoutResponse);
                orderId = orderData.id;
            } else {
                flowSuccess = false;
                console.error('❌ Checkout failed');
            }
        });
        
        sleep(2);
        
        // Step 6: View order confirmation
        if (orderId) {
            group('5. Order Confirmation', function() {
                const orderResponse = http.get(ENDPOINTS.ORDERS.DETAIL(orderId), {
                    headers: HEADERS.AUTH(authToken),
                    tags: { workflow: 'purchase', step: 'order_detail' }
                });
                
                check(orderResponse, {
                    'order detail retrieved': (r) => r.status === 200,
                    'order id matches': (r) => {
                        const data = parseJSON(r);
                        return data && data.id === orderId;
                    }
                });
                
                sleep(1);
                
                // View order history
                const historyResponse = http.get(ENDPOINTS.ORDERS.LIST, {
                    headers: HEADERS.AUTH(authToken),
                    tags: { workflow: 'purchase', step: 'order_history' }
                });
                
                check(historyResponse, {
                    'order history retrieved': (r) => r.status === 200,
                    'order in history': (r) => {
                        const data = parseJSON(r);
                        return data && Array.isArray(data) && data.some(o => o.id === orderId);
                    }
                });
            });
        }
    });
    
    // Record metrics
    const flowDuration = Date.now() - flowStartTime;
    completeFlowDuration.add(flowDuration);
    
    if (flowSuccess) {
        flowSuccessRate.add(1);
        console.log(`✅ Complete purchase journey: ${flowDuration}ms`);
    } else {
        flowFailureRate.add(1);
        console.error(`❌ Purchase journey failed: ${flowDuration}ms`);
    }
    
    sleep(3);
}

// ============================================
// Workflow 2: Product Comparison Flow
// ============================================

export function productComparisonFlow() {
    group('Product Comparison Flow', function() {
        // Get products from different categories
        const categories = ['electronics', 'audio', 'wearables'];
        const productsToCompare = [];
        
        group('1. Search in Multiple Categories', function() {
            for (const category of categories) {
                const response = http.get(
                    `${ENDPOINTS.PRODUCTS.LIST}?category=${category}`,
                    {
                        headers: HEADERS.JSON,
                        tags: { workflow: 'comparison', step: 'category_search' }
                    }
                );
                
                check(response, {
                    [`${category} products found`]: (r) => r.status === 200,
                });
                
                sleep(1);
            }
        });
        
        group('2. View and Compare Products', function() {
            // View multiple products for comparison
            for (let i = 0; i < 5; i++) {
                const productId = randomProductId(1, 100);
                const response = http.get(ENDPOINTS.PRODUCTS.DETAIL(productId), {
                    headers: HEADERS.JSON,
                    tags: { workflow: 'comparison', step: 'view_detail' }
                });
                
                check(response, {
                    'product detail loaded': (r) => r.status === 200,
                });
                
                sleep(0.5);
            }
        });
        
        group('3. Search and Filter', function() {
            const searchTerms = ['laptop', 'phone', 'watch'];
            
            for (const term of searchTerms) {
                const response = http.get(
                    `${ENDPOINTS.PRODUCTS.SEARCH}?q=${term}&sort=price`,
                    {
                        headers: HEADERS.JSON,
                        tags: { workflow: 'comparison', step: 'search_filter' }
                    }
                );
                
                check(response, {
                    [`search ${term} successful`]: (r) => r.status === 200,
                });
                
                sleep(1);
            }
        });
    });
    
    sleep(2);
}

// ============================================
// Workflow 3: Cart Abandonment Flow
// ============================================

export function cartAbandonmentFlow() {
    group('Cart Abandonment Flow', function() {
        // Browse products
        group('1. Browse Products', function() {
            http.get(ENDPOINTS.PRODUCTS.LIST, {
                headers: HEADERS.JSON,
                tags: { workflow: 'abandonment', step: 'browse' }
            });
            sleep(2);
        });
        
        // Add items to cart
        group('2. Add Items to Cart', function() {
            for (let i = 0; i < 3; i++) {
                const payload = JSON.stringify({
                    productId: randomProductId(1, 50),
                    quantity: Math.floor(Math.random() * 3) + 1
                });
                
                http.post(ENDPOINTS.CART.ADD, payload, {
                    headers: HEADERS.JSON,
                    tags: { workflow: 'abandonment', step: 'add_to_cart' }
                });
                
                sleep(1);
            }
        });
        
        // View cart
        group('3. View Cart', function() {
            http.get(ENDPOINTS.CART.GET, {
                headers: HEADERS.JSON,
                tags: { workflow: 'abandonment', step: 'view_cart' }
            });
            sleep(2);
        });
        
        // Abandon! (không checkout)
        checkoutAbandonmentRate.add(1);
        console.log('⚠️ Cart abandoned');
    });
    
    sleep(5);
}

// ============================================
// Setup và Teardown
// ============================================

export function setup() {
    console.log('🔄 Starting Complex Workflow Tests...');
    console.log('Testing complete user journeys:');
    console.log('  ✓ Complete purchase journey');
    console.log('  ✓ Product comparison flow');
    console.log('  ✓ Cart abandonment scenario');
}

export function teardown(data) {
    console.log('✅ Complex workflow tests completed!');
}

// ============================================
// Hướng dẫn chạy:
// ============================================
//
// 1. Chạy tất cả workflows:
//    k6 run tests/advanced/complex-workflow.js
//
// 2. Chạy specific workflow:
//    k6 run --scenarios complete_purchase_flow tests/advanced/complex-workflow.js
//
// 3. Với detailed logs:
//    k6 run --verbose tests/advanced/complex-workflow.js
//
// Complex workflow testing giúp:
// ✅ Test end-to-end user journeys
// ✅ Phát hiện integration issues
// ✅ Đo lường real-world performance
// ✅ Validate business flows
// ✅ Test với realistic user behavior
//

