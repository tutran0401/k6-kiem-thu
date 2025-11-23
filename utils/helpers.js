// utils/helpers.js - Helper functions

import { sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

/**
 * Random sleep giữa min và max giây
 */
export function randomSleep(min = 1, max = 3) {
    sleep(randomIntBetween(min, max));
}

/**
 * Tạo random email
 */
export function randomEmail() {
    return `user_${Date.now()}_${randomIntBetween(1000, 9999)}@test.com`;
}

/**
 * Tạo random username
 */
export function randomUsername() {
    return `user_${Date.now()}_${randomIntBetween(1000, 9999)}`;
}

/**
 * Tạo random password
 */
export function randomPassword() {
    return `Pass${randomIntBetween(100000, 999999)}!`;
}

/**
 * Generate random user data
 */
export function generateUserData() {
    return {
        username: randomUsername(),
        email: randomEmail(),
        password: randomPassword(),
        firstName: `FirstName${randomIntBetween(1, 1000)}`,
        lastName: `LastName${randomIntBetween(1, 1000)}`
    };
}

/**
 * Parse JSON response an toàn
 */
export function parseJSON(response) {
    try {
        return JSON.parse(response.body);
    } catch (e) {
        console.error('Failed to parse JSON:', e);
        return null;
    }
}

/**
 * Kiểm tra response status code
 */
export function checkStatus(response, expectedStatus) {
    return response.status === expectedStatus;
}

/**
 * Kiểm tra response có chứa field không
 */
export function hasField(obj, field) {
    return obj && obj.hasOwnProperty(field);
}

/**
 * Log request details (for debugging)
 */
export function logRequest(name, response) {
    console.log(`[${name}] Status: ${response.status}, Duration: ${response.timings.duration}ms`);
}

/**
 * Generate random product ID
 */
export function randomProductId(min = 1, max = 100) {
    return randomIntBetween(min, max);
}

/**
 * Generate random quantity
 */
export function randomQuantity(min = 1, max = 5) {
    return randomIntBetween(min, max);
}

/**
 * Format duration từ milliseconds
 */
export function formatDuration(ms) {
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Generate random search query
 */
export function randomSearchQuery() {
    const queries = [
        'laptop', 'phone', 'tablet', 'headphone', 'camera',
        'watch', 'keyboard', 'mouse', 'monitor', 'speaker'
    ];
    return queries[randomIntBetween(0, queries.length - 1)];
}

/**
 * Tạo request với retry logic
 */
export function requestWithRetry(requestFunc, maxRetries = 3) {
    let lastError;
    
    for (let i = 0; i < maxRetries; i++) {
        try {
            const response = requestFunc();
            if (response.status < 500) {
                return response;
            }
            lastError = `Server error: ${response.status}`;
        } catch (e) {
            lastError = e.message;
        }
        
        if (i < maxRetries - 1) {
            sleep(1); // Wait before retry
        }
    }
    
    throw new Error(`Request failed after ${maxRetries} retries: ${lastError}`);
}

/**
 * Validate email format
 */
export function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Generate random date range
 */
export function randomDateRange(daysBack = 30) {
    const now = new Date();
    const from = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
    return {
        from: from.toISOString().split('T')[0],
        to: now.toISOString().split('T')[0]
    };
}

/**
 * Calculate percentile
 */
export function calculatePercentile(arr, percentile) {
    const sorted = arr.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
}

/**
 * Batch array into chunks
 */
export function batchArray(array, batchSize) {
    const batches = [];
    for (let i = 0; i < array.length; i += batchSize) {
        batches.push(array.slice(i, i + batchSize));
    }
    return batches;
}

/**
 * Wait với timeout
 */
export function waitFor(condition, timeout = 10000, interval = 100) {
    const startTime = Date.now();
    while (!condition()) {
        if (Date.now() - startTime > timeout) {
            throw new Error('Timeout waiting for condition');
        }
        sleep(interval / 1000);
    }
}

/**
 * Generate UUID v4
 */
export function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

/**
 * Deep clone object
 */
export function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Get random item from array
 */
export function randomItem(array) {
    return array[randomIntBetween(0, array.length - 1)];
}

/**
 * Shuffle array
 */
export function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = randomIntBetween(0, i);
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

export default {
    randomSleep,
    randomEmail,
    randomUsername,
    randomPassword,
    generateUserData,
    parseJSON,
    checkStatus,
    hasField,
    logRequest,
    randomProductId,
    randomQuantity,
    formatDuration,
    randomSearchQuery,
    requestWithRetry,
    isValidEmail,
    randomDateRange,
    calculatePercentile,
    batchArray,
    waitFor,
    generateUUID,
    deepClone,
    randomItem,
    shuffleArray
};

