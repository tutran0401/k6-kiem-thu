// tests/advanced/auth-session.js
// 4.6.1 Authentication và Session handling

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON, generateUserData } from '../../utils/helpers.js';

// ============================================
// 4.6.1 Authentication và Session handling
// ============================================

// Load test users từ file (efficient memory usage với SharedArray)
const users = new SharedArray('users', function() {
    return JSON.parse(open('../../data/users.json'));
});

export const options = {
    stages: [
        { duration: '30s', target: 20 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 0 },
    ],
    thresholds: {
        'http_req_duration': ['p(95)<1000'],
        'group_duration': ['avg<5000'],
        'checks': ['rate>0.95'],
    }
};

// Session storage (mỗi VU có session riêng)
let authToken = null;
let refreshToken = null;
let userId = null;

export default function() {
    // ========================================
    // Scenario 1: Register → Login → Use API → Logout
    // ========================================
    group('Complete Auth Flow', function() {
        // 1. Register new user
        const newUser = generateUserData();
        const registerSuccess = registerUser(newUser);
        
        if (registerSuccess) {
            sleep(1);
            
            // 2. Login with new credentials
            const loginSuccess = loginUser(newUser.email, newUser.password);
            
            if (loginSuccess && authToken) {
                sleep(1);
                
                // 3. Access protected resources
                accessProtectedResources();
                
                sleep(1);
                
                // 4. Refresh token
                refreshAuthToken();
                
                sleep(1);
                
                // 5. Logout
                logoutUser();
            }
        }
    });
    
    sleep(2);
    
    // ========================================
    // Scenario 2: Login with existing user
    // ========================================
    group('Existing User Login', function() {
        // Pick random user from test data
        const user = users[Math.floor(Math.random() * users.length)];
        
        const loginSuccess = loginUser(user.email, user.password);
        
        if (loginSuccess && authToken) {
            // Use the session
            accessProtectedResources();
            sleep(1);
            
            // Check token expiration handling
            testTokenExpiration();
        }
    });
    
    sleep(2);
}

/**
 * Register new user
 */
function registerUser(userData) {
    const payload = JSON.stringify({
        username: userData.username,
        email: userData.email,
        password: userData.password,
        firstName: userData.firstName,
        lastName: userData.lastName
    });
    
    const response = http.post(ENDPOINTS.AUTH.REGISTER, payload, {
        headers: HEADERS.JSON,
        tags: { auth_operation: 'register' }
    });
    
    const success = check(response, {
        'register: status is 201': (r) => r.status === 201,
        'register: has user id': (r) => {
            const data = parseJSON(r);
            return data && data.id !== undefined;
        },
        'register: email confirmed': (r) => {
            const data = parseJSON(r);
            return data && data.email === userData.email;
        }
    });
    
    if (success) {
        const data = parseJSON(response);
        userId = data.id;
        console.log(`✅ User registered: ${userData.email}`);
    } else {
        console.error(`❌ Registration failed: ${response.status}`);
    }
    
    return success;
}

/**
 * Login user và lưu auth token
 */
function loginUser(email, password) {
    const payload = JSON.stringify({
        email: email,
        password: password
    });
    
    const response = http.post(ENDPOINTS.AUTH.LOGIN, payload, {
        headers: HEADERS.JSON,
        tags: { auth_operation: 'login' }
    });
    
    const success = check(response, {
        'login: status is 200': (r) => r.status === 200,
        'login: has access token': (r) => {
            const data = parseJSON(r);
            return data && data.accessToken !== undefined;
        },
        'login: has refresh token': (r) => {
            const data = parseJSON(r);
            return data && data.refreshToken !== undefined;
        },
        'login: token not expired': (r) => {
            const data = parseJSON(r);
            if (!data || !data.expiresAt) return true;
            return new Date(data.expiresAt) > new Date();
        }
    });
    
    if (success) {
        const data = parseJSON(response);
        
        // Store tokens for subsequent requests
        authToken = data.accessToken;
        refreshToken = data.refreshToken;
        userId = data.user?.id;
        
        console.log(`✅ Login successful: ${email}`);
        
        // Verify token format
        if (authToken && authToken.split('.').length === 3) {
            console.log('✅ JWT token format valid');
        }
    } else {
        console.error(`❌ Login failed: ${response.status}`);
        authToken = null;
        refreshToken = null;
    }
    
    return success;
}

/**
 * Access protected resources với auth token
 */
function accessProtectedResources() {
    if (!authToken) {
        console.error('❌ No auth token available');
        return;
    }
    
    // 1. Get user profile
    const profileResponse = http.get(ENDPOINTS.AUTH.PROFILE, {
        headers: HEADERS.AUTH(authToken),
        tags: { auth_operation: 'get_profile' }
    });
    
    check(profileResponse, {
        'profile: status is 200': (r) => r.status === 200,
        'profile: has user data': (r) => {
            const data = parseJSON(r);
            return data && data.email !== undefined;
        },
        'profile: user id matches': (r) => {
            const data = parseJSON(r);
            return !userId || data.id === userId;
        }
    });
    
    sleep(0.5);
    
    // 2. Access cart (protected resource)
    const cartResponse = http.get(ENDPOINTS.CART.GET, {
        headers: HEADERS.AUTH(authToken),
        tags: { auth_operation: 'access_cart' }
    });
    
    check(cartResponse, {
        'cart: status is 200': (r) => r.status === 200,
        'cart: not unauthorized': (r) => r.status !== 401,
    });
    
    sleep(0.5);
    
    // 3. Access order history (protected resource)
    const ordersResponse = http.get(ENDPOINTS.ORDERS.LIST, {
        headers: HEADERS.AUTH(authToken),
        tags: { auth_operation: 'access_orders' }
    });
    
    check(ordersResponse, {
        'orders: status is 200': (r) => r.status === 200,
        'orders: has data': (r) => {
            const data = parseJSON(r);
            return data && Array.isArray(data);
        }
    });
}

/**
 * Refresh auth token
 */
function refreshAuthToken() {
    if (!refreshToken) {
        console.error('❌ No refresh token available');
        return false;
    }
    
    const payload = JSON.stringify({
        refreshToken: refreshToken
    });
    
    const response = http.post(ENDPOINTS.AUTH.REFRESH, payload, {
        headers: HEADERS.JSON,
        tags: { auth_operation: 'refresh_token' }
    });
    
    const success = check(response, {
        'refresh: status is 200': (r) => r.status === 200,
        'refresh: has new access token': (r) => {
            const data = parseJSON(r);
            return data && data.accessToken !== undefined;
        },
        'refresh: token is different': (r) => {
            const data = parseJSON(r);
            return data && data.accessToken !== authToken;
        }
    });
    
    if (success) {
        const data = parseJSON(response);
        
        // Update tokens
        const oldToken = authToken;
        authToken = data.accessToken;
        
        if (data.refreshToken) {
            refreshToken = data.refreshToken;
        }
        
        console.log('✅ Token refreshed successfully');
        
        // Verify old token is invalid
        sleep(0.5);
        verifyOldTokenInvalid(oldToken);
    } else {
        console.error(`❌ Token refresh failed: ${response.status}`);
    }
    
    return success;
}

/**
 * Verify old token không còn valid
 */
function verifyOldTokenInvalid(oldToken) {
    const response = http.get(ENDPOINTS.AUTH.PROFILE, {
        headers: HEADERS.AUTH(oldToken),
        tags: { auth_operation: 'verify_old_token' }
    });
    
    check(response, {
        'old token: should be invalid': (r) => r.status === 401,
    });
    
    if (response.status === 401) {
        console.log('✅ Old token correctly invalidated');
    }
}

/**
 * Test token expiration handling
 */
function testTokenExpiration() {
    // Try to access with expired token
    const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.invalid';
    
    const response = http.get(ENDPOINTS.AUTH.PROFILE, {
        headers: HEADERS.AUTH(expiredToken),
        tags: { auth_operation: 'test_expired_token' }
    });
    
    check(response, {
        'expired token: returns 401': (r) => r.status === 401,
        'expired token: has error message': (r) => {
            const data = parseJSON(r);
            return data && (data.error || data.message);
        }
    });
}

/**
 * Logout user
 */
function logoutUser() {
    if (!authToken) {
        console.error('❌ No auth token to logout');
        return false;
    }
    
    const response = http.post(ENDPOINTS.AUTH.LOGOUT, null, {
        headers: HEADERS.AUTH(authToken),
        tags: { auth_operation: 'logout' }
    });
    
    const success = check(response, {
        'logout: status is 200 or 204': (r) => [200, 204].includes(r.status),
    });
    
    if (success) {
        console.log('✅ Logout successful');
        
        // Clear tokens
        const oldToken = authToken;
        authToken = null;
        refreshToken = null;
        userId = null;
        
        // Verify token is invalid after logout
        sleep(0.5);
        verifyTokenInvalidAfterLogout(oldToken);
    } else {
        console.error(`❌ Logout failed: ${response.status}`);
    }
    
    return success;
}

/**
 * Verify token invalid sau khi logout
 */
function verifyTokenInvalidAfterLogout(token) {
    const response = http.get(ENDPOINTS.AUTH.PROFILE, {
        headers: HEADERS.AUTH(token),
        tags: { auth_operation: 'verify_after_logout' }
    });
    
    check(response, {
        'after logout: token should be invalid': (r) => r.status === 401,
    });
    
    if (response.status === 401) {
        console.log('✅ Token correctly invalidated after logout');
    }
}

// ============================================
// Setup và Teardown
// ============================================

export function setup() {
    console.log('🔐 Starting Authentication & Session Tests...');
    console.log(`Auth endpoint: ${ENDPOINTS.AUTH.LOGIN}`);
    console.log(`Test users loaded: ${users.length}`);
}

export function teardown(data) {
    console.log('✅ Authentication tests completed!');
}

// ============================================
// Hướng dẫn chạy:
// ============================================
//
// k6 run tests/advanced/auth-session.js
//
// Test coverage:
// ✅ User registration
// ✅ User login
// ✅ Access protected resources
// ✅ Token refresh
// ✅ Token expiration handling
// ✅ Logout
// ✅ Session invalidation
//

