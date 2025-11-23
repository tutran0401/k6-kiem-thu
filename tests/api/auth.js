// tests/api/auth.js
// Authentication API tests - modular approach

import http from 'k6/http';
import { check } from 'k6';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON } from '../../utils/helpers.js';

/**
 * User registration
 */
export function register(userData) {
    const payload = JSON.stringify(userData);
    
    const response = http.post(ENDPOINTS.AUTH.REGISTER, payload, {
        headers: HEADERS.JSON,
        tags: { api: 'auth', operation: 'register' }
    });
    
    const success = check(response, {
        'register: status 201': (r) => r.status === 201,
        'register: has user id': (r) => {
            const data = parseJSON(r);
            return data && data.id !== undefined;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * User login
 */
export function login(email, password) {
    const payload = JSON.stringify({ email, password });
    
    const response = http.post(ENDPOINTS.AUTH.LOGIN, payload, {
        headers: HEADERS.JSON,
        tags: { api: 'auth', operation: 'login' }
    });
    
    const success = check(response, {
        'login: status 200': (r) => r.status === 200,
        'login: has token': (r) => {
            const data = parseJSON(r);
            return data && data.accessToken !== undefined;
        },
    });
    
    const data = parseJSON(response);
    return { 
        response, 
        success, 
        data,
        token: data?.accessToken 
    };
}

/**
 * Get user profile
 */
export function getProfile(authToken) {
    const response = http.get(ENDPOINTS.AUTH.PROFILE, {
        headers: HEADERS.AUTH(authToken),
        tags: { api: 'auth', operation: 'profile' }
    });
    
    const success = check(response, {
        'profile: status 200': (r) => r.status === 200,
        'profile: has email': (r) => {
            const data = parseJSON(r);
            return data && data.email !== undefined;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Logout user
 */
export function logout(authToken) {
    const response = http.post(ENDPOINTS.AUTH.LOGOUT, null, {
        headers: HEADERS.AUTH(authToken),
        tags: { api: 'auth', operation: 'logout' }
    });
    
    const success = check(response, {
        'logout: status 200 or 204': (r) => [200, 204].includes(r.status),
    });
    
    return { response, success };
}

/**
 * Refresh auth token
 */
export function refreshToken(refreshToken) {
    const payload = JSON.stringify({ refreshToken });
    
    const response = http.post(ENDPOINTS.AUTH.REFRESH, payload, {
        headers: HEADERS.JSON,
        tags: { api: 'auth', operation: 'refresh' }
    });
    
    const success = check(response, {
        'refresh: status 200': (r) => r.status === 200,
        'refresh: has new token': (r) => {
            const data = parseJSON(r);
            return data && data.accessToken !== undefined;
        },
    });
    
    const data = parseJSON(response);
    return { 
        response, 
        success, 
        data,
        token: data?.accessToken 
    };
}

export default {
    register,
    login,
    getProfile,
    logout,
    refreshToken
};

