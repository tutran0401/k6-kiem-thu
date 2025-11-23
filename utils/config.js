// utils/config.js - Cấu hình chung cho K6 tests

// Import environment variables
export const BASE_URL = __ENV.BASE_URL || 'https://test-api.k6.io';
export const API_VERSION = __ENV.API_VERSION || 'v1';
export const ENV = __ENV.ENV || 'staging';

// API Endpoints
export const ENDPOINTS = {
    // Authentication
    AUTH: {
        REGISTER: `${BASE_URL}/auth/register`,
        LOGIN: `${BASE_URL}/auth/login`,
        LOGOUT: `${BASE_URL}/auth/logout`,
        REFRESH: `${BASE_URL}/auth/refresh`,
        PROFILE: `${BASE_URL}/auth/profile`
    },
    
    // Products
    PRODUCTS: {
        LIST: `${BASE_URL}/products`,
        DETAIL: (id) => `${BASE_URL}/products/${id}`,
        SEARCH: `${BASE_URL}/products/search`,
        CATEGORIES: `${BASE_URL}/products/categories`
    },
    
    // Cart
    CART: {
        GET: `${BASE_URL}/cart`,
        ADD: `${BASE_URL}/cart/items`,
        UPDATE: (itemId) => `${BASE_URL}/cart/items/${itemId}`,
        REMOVE: (itemId) => `${BASE_URL}/cart/items/${itemId}`,
        CLEAR: `${BASE_URL}/cart/clear`
    },
    
    // Orders
    ORDERS: {
        CREATE: `${BASE_URL}/orders`,
        LIST: `${BASE_URL}/orders`,
        DETAIL: (orderId) => `${BASE_URL}/orders/${orderId}`,
        CANCEL: (orderId) => `${BASE_URL}/orders/${orderId}/cancel`
    }
};

// HTTP Headers
export const HEADERS = {
    JSON: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    },
    AUTH: (token) => ({
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`
    })
};

// Thresholds configuration - Ngưỡng cho các metrics
export const THRESHOLDS = {
    // Response time thresholds
    http_req_duration: [
        'p(95)<500',    // 95% requests phải < 500ms
        'p(99)<1000',   // 99% requests phải < 1000ms
        'avg<300'       // Trung bình < 300ms
    ],
    
    // Error rate threshold
    http_req_failed: [
        'rate<0.01'     // Error rate < 1%
    ],
    
    // Request rate threshold
    http_reqs: [
        'rate>100'      // > 100 requests/second
    ],
    
    // Check success rate
    checks: [
        'rate>0.99'     // 99% checks phải pass
    ]
};

// Load Testing Scenarios Configuration
export const SCENARIOS = {
    // Smoke Test - Kiểm tra cơ bản với tải nhỏ
    SMOKE: {
        executor: 'constant-vus',
        vus: 1,
        duration: '1m'
    },
    
    // Load Test - Tải thông thường
    LOAD: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '2m', target: 100 },  // Ramp up
            { duration: '5m', target: 100 },  // Stay at peak
            { duration: '2m', target: 0 }     // Ramp down
        ],
        gracefulRampDown: '30s'
    },
    
    // Stress Test - Vượt quá tải bình thường
    STRESS: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '2m', target: 100 },
            { duration: '5m', target: 200 },
            { duration: '2m', target: 300 },
            { duration: '5m', target: 300 },
            { duration: '2m', target: 400 },
            { duration: '5m', target: 400 },
            { duration: '5m', target: 0 }
        ]
    },
    
    // Spike Test - Tải đột biến
    SPIKE: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '1m', target: 100 },
            { duration: '30s', target: 500 },  // Spike!
            { duration: '1m', target: 100 },
            { duration: '30s', target: 0 }
        ]
    },
    
    // Soak Test - Chạy lâu dài
    SOAK: {
        executor: 'constant-vus',
        vus: 200,
        duration: '1h'
    }
};

// Test Data Configuration
export const TEST_DATA = {
    USERS: {
        TOTAL: 100,
        BATCH_SIZE: 10
    },
    PRODUCTS: {
        TOTAL: 1000,
        PER_PAGE: 20
    }
};

// Sleep times (think time) - Thời gian nghỉ giữa các requests
export const SLEEP_TIME = {
    MIN: 1,
    MAX: 3,
    BETWEEN_REQUESTS: 0.5
};

// Tags for better metrics organization
export const TAGS = {
    API_TYPE: {
        AUTH: 'auth',
        PRODUCT: 'product',
        CART: 'cart',
        ORDER: 'order'
    },
    OPERATION: {
        READ: 'read',
        WRITE: 'write',
        DELETE: 'delete'
    }
};

// Custom Metrics Names
export const CUSTOM_METRICS = {
    LOGIN_DURATION: 'custom_login_duration',
    CHECKOUT_DURATION: 'custom_checkout_duration',
    SEARCH_DURATION: 'custom_search_duration'
};

// Export default configuration object
export default {
    BASE_URL,
    ENDPOINTS,
    HEADERS,
    THRESHOLDS,
    SCENARIOS,
    TEST_DATA,
    SLEEP_TIME,
    TAGS,
    CUSTOM_METRICS
};

