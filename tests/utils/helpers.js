// helpers.js - Các hàm tiện ích chung

import { sleep, check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
export const errorRate = new Rate('errors');
export const customTrend = new Trend('custom_wait_time');

/**
 * Random sleep giữa min và max giây
 */
export function randomSleep(min = 1, max = 3) {
  const duration = Math.random() * (max - min) + min;
  sleep(duration);
}

/**
 * Lấy random item từ array
 */
export function randomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

/**
 * Generate random string
 */
export function randomString(length = 10) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate random email
 */
export function randomEmail() {
  return `user_${randomString(8)}@example.com`;
}

/**
 * Generate random password
 */
export function randomPassword() {
  return `Pass${randomString(12)}!`;
}

/**
 * Check HTTP response với logging
 */
export function checkResponse(response, expectedStatus = 200, testName = 'Request') {
  const checks = {
    [`${testName}: status is ${expectedStatus}`]: (r) => r.status === expectedStatus,
    [`${testName}: response has body`]: (r) => r.body && r.body.length > 0,
    [`${testName}: response time < 500ms`]: (r) => r.timings.duration < 500,
  };
  
  const result = check(response, checks);
  
  // Track error rate
  errorRate.add(!result);
  
  // Track custom trend
  if (response.timings && response.timings.waiting) {
    customTrend.add(response.timings.waiting);
  }
  
  return result;
}

/**
 * Check JSON response
 */
export function checkJsonResponse(response, checks = {}) {
  const baseChecks = {
    'status is 200': (r) => r.status === 200,
    'response is JSON': (r) => {
      try {
        JSON.parse(r.body);
        return true;
      } catch (e) {
        return false;
      }
    },
  };
  
  const allChecks = { ...baseChecks, ...checks };
  return check(response, allChecks);
}

/**
 * Parse JSON response an toàn
 */
export function parseJson(response) {
  try {
    return JSON.parse(response.body);
  } catch (e) {
    console.error(`Failed to parse JSON: ${e.message}`);
    return null;
  }
}

/**
 * Log thông tin request
 */
export function logRequest(method, url, status, duration) {
  console.log(`[${method}] ${url} - Status: ${status} - Duration: ${duration.toFixed(2)}ms`);
}

/**
 * Tạo HTTP headers với authentication
 */
export function createHeaders(token = null, additionalHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...additionalHeaders,
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
}

/**
 * Retry logic cho HTTP requests
 */
export function retryRequest(requestFn, maxRetries = 3, delayMs = 1000) {
  let lastError;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = requestFn();
      if (response.status >= 200 && response.status < 300) {
        return response;
      }
      lastError = response;
    } catch (error) {
      lastError = error;
      console.error(`Attempt ${i + 1} failed: ${error.message}`);
    }
    
    if (i < maxRetries - 1) {
      sleep(delayMs / 1000);
    }
  }
  
  throw new Error(`Request failed after ${maxRetries} retries: ${lastError}`);
}

/**
 * Generate random số trong khoảng
 */
export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Format số với dấu phẩy
 */
export function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Tính phần trăm
 */
export function percentage(value, total) {
  return total > 0 ? ((value / total) * 100).toFixed(2) : 0;
}

export default {
  randomSleep,
  randomItem,
  randomString,
  randomEmail,
  randomPassword,
  checkResponse,
  checkJsonResponse,
  parseJson,
  logRequest,
  createHeaders,
  retryRequest,
  randomInt,
  formatNumber,
  percentage,
  errorRate,
  customTrend,
};

