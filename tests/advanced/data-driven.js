// tests/advanced/data-driven.js
// 4.6.2 Parameterization và Data-driven testing

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from 'https://jslib.k6.io/papaparse/5.1.1/index.js';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON } from '../../utils/helpers.js';

// ============================================
// 4.6.2 Parameterization và Data-driven testing
// ============================================

// Load data từ nhiều nguồn khác nhau
const users = new SharedArray('users', function() {
    return JSON.parse(open('../../data/users.json'));
});

const products = new SharedArray('products', function() {
    return JSON.parse(open('../../data/products.json'));
});

// Ví dụ load CSV data (nếu có)
// const csvData = new SharedArray('csv_data', function() {
//     const csvContent = open('../../data/test-data.csv');
//     return papaparse.parse(csvContent, { header: true }).data;
// });

// Test scenarios với nhiều variations
const testScenarios = new SharedArray('scenarios', function() {
    return [
        { name: 'low_quantity', quantity: 1, expectedTime: 500 },
        { name: 'medium_quantity', quantity: 5, expectedTime: 800 },
        { name: 'high_quantity', quantity: 10, expectedTime: 1000 },
        { name: 'bulk_order', quantity: 50, expectedTime: 2000 },
    ];
});

export const options = {
    scenarios: {
        // Data-driven scenario cho product search
        search_products: {
            executor: 'per-vu-iterations',
            vus: 10,
            iterations: products.length, // Mỗi product được test
            maxDuration: '2m',
            exec: 'testProductSearch',
        },
        
        // Data-driven scenario cho user registration
        register_users: {
            executor: 'per-vu-iterations',
            vus: 5,
            iterations: 20,
            maxDuration: '2m',
            exec: 'testUserRegistration',
            startTime: '10s',
        },
        
        // Parameterized cart testing
        cart_variations: {
            executor: 'per-vu-iterations',
            vus: 5,
            iterations: testScenarios.length * 5, // Mỗi scenario chạy 5 lần
            maxDuration: '3m',
            exec: 'testCartVariations',
            startTime: '20s',
        }
    },
    
    thresholds: {
        'http_req_duration': ['p(95)<2000'],
        'checks': ['rate>0.95'],
    }
};

// ============================================
// Test Function 1: Product Search với data-driven
// ============================================

export function testProductSearch() {
    const vuId = __VU;
    const iterationId = __ITER;
    
    // Mỗi iteration test một product khác nhau
    const productIndex = iterationId % products.length;
    const product = products[productIndex];
    
    group(`Search Product: ${product.name}`, function() {
        // 1. Search by product name
        const searchQuery = product.name.split(' ')[0]; // Lấy từ đầu tiên
        
        const searchResponse = http.get(
            `${ENDPOINTS.PRODUCTS.SEARCH}?q=${encodeURIComponent(searchQuery)}`,
            {
                headers: HEADERS.JSON,
                tags: { 
                    test_type: 'data_driven',
                    operation: 'search',
                    product_category: product.category
                }
            }
        );
        
        check(searchResponse, {
            [`search ${product.name}: status is 200`]: (r) => r.status === 200,
            [`search ${product.name}: has results`]: (r) => {
                const data = parseJSON(r);
                return data && data.results && data.results.length > 0;
            },
            [`search ${product.name}: contains expected product`]: (r) => {
                const data = parseJSON(r);
                if (!data || !data.results) return false;
                return data.results.some(p => p.id === product.id || p.name.includes(searchQuery));
            }
        });
        
        sleep(0.5);
        
        // 2. Get product detail by ID
        const detailResponse = http.get(ENDPOINTS.PRODUCTS.DETAIL(product.id), {
            headers: HEADERS.JSON,
            tags: { 
                test_type: 'data_driven',
                operation: 'detail',
                product_id: product.id.toString()
            }
        });
        
        check(detailResponse, {
            [`detail ${product.name}: status is 200`]: (r) => r.status === 200,
            [`detail ${product.name}: correct id`]: (r) => {
                const data = parseJSON(r);
                return data && data.id === product.id;
            },
            [`detail ${product.name}: correct price`]: (r) => {
                const data = parseJSON(r);
                return data && Math.abs(data.price - product.price) < 0.01;
            },
            [`detail ${product.name}: correct category`]: (r) => {
                const data = parseJSON(r);
                return data && data.category === product.category;
            }
        });
        
        sleep(1);
    });
}

// ============================================
// Test Function 2: User Registration với variations
// ============================================

export function testUserRegistration() {
    const iterationId = __ITER;
    
    // Generate user data với variations
    const userVariations = [
        { type: 'normal', firstName: 'Normal', lastName: 'User', valid: true },
        { type: 'long_name', firstName: 'VeryLongFirstNameWith50Characters123456789012345', lastName: 'Smith', valid: true },
        { type: 'special_chars', firstName: "O'Brien", lastName: 'Smith-Jones', valid: true },
        { type: 'unicode', firstName: 'Nguyễn Văn', lastName: 'Anh', valid: true },
    ];
    
    const variation = userVariations[iterationId % userVariations.length];
    
    group(`Register User: ${variation.type}`, function() {
        const userData = {
            username: `${variation.type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            email: `${variation.type}_${Date.now()}@test.com`,
            password: 'SecurePass123!',
            firstName: variation.firstName,
            lastName: variation.lastName
        };
        
        const payload = JSON.stringify(userData);
        
        const response = http.post(ENDPOINTS.AUTH.REGISTER, payload, {
            headers: HEADERS.JSON,
            tags: { 
                test_type: 'data_driven',
                operation: 'register',
                variation: variation.type
            }
        });
        
        if (variation.valid) {
            check(response, {
                [`register ${variation.type}: status is 201`]: (r) => r.status === 201,
                [`register ${variation.type}: has user id`]: (r) => {
                    const data = parseJSON(r);
                    return data && data.id !== undefined;
                },
                [`register ${variation.type}: correct email`]: (r) => {
                    const data = parseJSON(r);
                    return data && data.email === userData.email;
                },
                [`register ${variation.type}: correct name`]: (r) => {
                    const data = parseJSON(r);
                    return data && data.firstName === userData.firstName;
                }
            });
        }
        
        sleep(1);
    });
}

// ============================================
// Test Function 3: Cart với parameterized scenarios
// ============================================

export function testCartVariations() {
    const iterationId = __ITER;
    
    // Cycle through test scenarios
    const scenario = testScenarios[iterationId % testScenarios.length];
    
    group(`Cart Test: ${scenario.name}`, function() {
        // Pick random product
        const product = products[Math.floor(Math.random() * products.length)];
        
        const startTime = Date.now();
        
        // Add to cart với quantity khác nhau
        const payload = JSON.stringify({
            productId: product.id,
            quantity: scenario.quantity
        });
        
        const response = http.post(ENDPOINTS.CART.ADD, payload, {
            headers: HEADERS.JSON,
            tags: { 
                test_type: 'parameterized',
                operation: 'add_to_cart',
                scenario: scenario.name,
                quantity: scenario.quantity.toString()
            }
        });
        
        const duration = Date.now() - startTime;
        
        check(response, {
            [`${scenario.name}: status is 200 or 201`]: (r) => [200, 201].includes(r.status),
            [`${scenario.name}: has cart items`]: (r) => {
                const data = parseJSON(r);
                return data && data.items && data.items.length > 0;
            },
            [`${scenario.name}: correct quantity`]: (r) => {
                const data = parseJSON(r);
                if (!data || !data.items) return false;
                const item = data.items.find(i => i.productId === product.id);
                return item && item.quantity === scenario.quantity;
            },
            [`${scenario.name}: response time OK`]: (r) => duration < scenario.expectedTime,
            [`${scenario.name}: correct total price`]: (r) => {
                const data = parseJSON(r);
                if (!data) return false;
                const expectedTotal = product.price * scenario.quantity;
                return Math.abs(data.total - expectedTotal) < 0.01;
            }
        });
        
        // Verify cart state
        sleep(0.5);
        
        const cartResponse = http.get(ENDPOINTS.CART.GET, {
            headers: HEADERS.JSON,
            tags: { 
                test_type: 'parameterized',
                operation: 'verify_cart',
                scenario: scenario.name
            }
        });
        
        check(cartResponse, {
            [`${scenario.name}: cart verified`]: (r) => r.status === 200,
        });
        
        sleep(1);
    });
}

// ============================================
// Default function - Mixed data-driven tests
// ============================================

export default function() {
    // Random data-driven test
    const testType = Math.random();
    
    if (testType < 0.5) {
        // Test với data từ products array
        const product = products[Math.floor(Math.random() * products.length)];
        testProductByData(product);
    } else {
        // Test với data từ users array
        const user = users[Math.floor(Math.random() * users.length)];
        testUserLogin(user);
    }
    
    sleep(2);
}

/**
 * Test product với specific data
 */
function testProductByData(product) {
    group(`Product Test: ${product.name}`, function() {
        const response = http.get(ENDPOINTS.PRODUCTS.DETAIL(product.id), {
            headers: HEADERS.JSON
        });
        
        check(response, {
            'product exists': (r) => r.status === 200,
            'price matches': (r) => {
                const data = parseJSON(r);
                return data && data.price === product.price;
            },
            'category matches': (r) => {
                const data = parseJSON(r);
                return data && data.category === product.category;
            }
        });
    });
}

/**
 * Test user login với specific data
 */
function testUserLogin(user) {
    group(`User Login: ${user.username}`, function() {
        const payload = JSON.stringify({
            email: user.email,
            password: user.password
        });
        
        const response = http.post(ENDPOINTS.AUTH.LOGIN, payload, {
            headers: HEADERS.JSON
        });
        
        check(response, {
            'login successful': (r) => r.status === 200,
            'has token': (r) => {
                const data = parseJSON(r);
                return data && data.accessToken !== undefined;
            }
        });
    });
}

// ============================================
// Setup và Teardown
// ============================================

export function setup() {
    console.log('📊 Starting Data-Driven Tests...');
    console.log(`Users loaded: ${users.length}`);
    console.log(`Products loaded: ${products.length}`);
    console.log(`Test scenarios: ${testScenarios.length}`);
}

export function teardown(data) {
    console.log('✅ Data-driven tests completed!');
}

// ============================================
// Hướng dẫn chạy:
// ============================================
//
// 1. Chạy tất cả scenarios:
//    k6 run tests/advanced/data-driven.js
//
// 2. Chạy specific scenario:
//    k6 run --scenarios search_products tests/advanced/data-driven.js
//
// 3. Với custom data file:
//    k6 run -e DATA_FILE=custom-data.json tests/advanced/data-driven.js
//
// Lợi ích của Data-driven testing:
// ✅ Test nhiều variations với cùng một test logic
// ✅ Dễ dàng thêm/sửa test data
// ✅ Tách biệt test logic và test data
// ✅ Reusable và maintainable
// ✅ Coverage tốt hơn
//

