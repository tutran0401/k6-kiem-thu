/**
 * Authentication Flow Test
 * 
 * Mục đích: Kiểm thử luồng authentication và session handling
 * 
 * Scenarios:
 * - User registration
 * - User login
 * - Authenticated requests
 * - Session management
 * - Token refresh (if applicable)
 * 
 * Chạy test: k6 run tests/advanced/auth-flow.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { SharedArray } from 'k6/data';
import { getConfig, ENDPOINTS } from '../utils/config.js';
import { 
  register, 
  login, 
  registerAndLogin,
  getProfile,
} from '../utils/auth.js';
import { 
  randomSleep, 
  createHeaders,
  parseJson,
  checkJsonResponse,
} from '../utils/helpers.js';

// ============================================
// CONFIGURATION
// ============================================

const config = getConfig();

// Load test users from data file
const users = new SharedArray('users', function () {
  try {
    const data = open('../../data/users.json');
    return JSON.parse(data);
  } catch (e) {
    console.warn('Could not load users.json, using defaults');
    return [
      { username: 'test@example.com', password: 'TestPass123!' }
    ];
  }
});

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '2m', target: 20 },
    { duration: '30s', target: 0 },
  ],
  
  thresholds: {
    // Authentication endpoints phải nhanh
    'http_req_duration{endpoint:register}': ['p(95)<400'],
    'http_req_duration{endpoint:login}': ['p(95)<300'],
    'http_req_duration{endpoint:profile}': ['p(95)<300'],
    
    // Error rate thấp
    http_req_failed: ['rate<0.01'],
    
    // Checks cao
    checks: ['rate>0.95'],
    
    // Auth success rate
    auth_success: ['rate>0.95'],
  },
};

// ============================================
// CUSTOM METRICS
// ============================================

const authSuccess = new Rate('auth_success');
const authFailure = new Rate('auth_failure');
const loginDuration = new Trend('login_duration');
const tokenValidations = new Counter('token_validations');

// ============================================
// SETUP
// ============================================

export function setup() {
  console.log('🔐 Starting Authentication Flow Test...');
  console.log(`📍 Target URL: ${config.baseUrl}`);
  
  return {
    baseUrl: config.baseUrl,
    startTime: new Date().toISOString(),
  };
}

// ============================================
// SCENARIO 1: New User Registration + Login
// ============================================

export function newUserFlow(data) {
  group('New User Registration Flow', function () {
    const startTime = Date.now();
    
    // Step 1: Register
    const registrationStart = Date.now();
    const user = register();
    const registrationTime = Date.now() - registrationStart;
    
    if (user) {
      authSuccess.add(1);
      console.log(`✅ Registration successful in ${registrationTime}ms`);
    } else {
      authFailure.add(1);
      console.error('❌ Registration failed');
      return; // Exit if registration fails
    }
    
    sleep(1); // Simulate user reading confirmation email
    
    // Step 2: Login with new credentials
    const loginStart = Date.now();
    const token = login(user.username, user.password);
    const loginTime = Date.now() - loginStart;
    
    loginDuration.add(loginTime);
    
    if (token) {
      authSuccess.add(1);
      console.log(`✅ Login successful in ${loginTime}ms`);
    } else {
      authFailure.add(1);
      console.error('❌ Login failed');
      return;
    }
    
    sleep(0.5);
    
    // Step 3: Access protected resource
    const profileResponse = getProfile(token);
    tokenValidations.add(1);
    
    check(profileResponse, {
      'Profile: accessed with valid token': (r) => r.status === 200,
      'Profile: has data': (r) => parseJson(r) !== null,
    });
    
    sleep(1);
    
    // Step 4: Multiple authenticated requests
    group('Authenticated Operations', function () {
      for (let i = 0; i < 3; i++) {
        const response = getProfile(token);
        tokenValidations.add(1);
        
        check(response, {
          [`Auth Request ${i + 1}: successful`]: (r) => r.status === 200,
        });
        
        sleep(0.5);
      }
    });
    
    const totalTime = Date.now() - startTime;
    console.log(`✅ Complete user journey in ${totalTime}ms`);
  });
  
  randomSleep(1, 3);
}

// ============================================
// SCENARIO 2: Existing User Login
// ============================================

export function existingUserFlow(data) {
  group('Existing User Login Flow', function () {
    // Use predefined test user
    const user = users[__VU % users.length];
    
    // Attempt login
    const loginStart = Date.now();
    const token = login(user.username, user.password);
    const loginTime = Date.now() - loginStart;
    
    loginDuration.add(loginTime);
    
    if (token) {
      authSuccess.add(1);
      console.log(`✅ Existing user logged in: ${user.username}`);
      
      // Perform authenticated actions
      sleep(1);
      
      const profileResponse = getProfile(token);
      tokenValidations.add(1);
      
      check(profileResponse, {
        'Existing user profile loaded': (r) => r.status === 200,
      });
      
      sleep(2);
      
      // Simulate user activity
      group('User Activity', function () {
        // Multiple profile checks
        for (let i = 0; i < 2; i++) {
          const response = getProfile(token);
          tokenValidations.add(1);
          check(response, {
            'Activity request successful': (r) => r.status === 200,
          });
          sleep(1);
        }
      });
      
    } else {
      authFailure.add(1);
      console.error(`❌ Login failed for: ${user.username}`);
    }
  });
  
  randomSleep(2, 4);
}

// ============================================
// SCENARIO 3: Invalid Authentication Attempts
// ============================================

export function invalidAuthFlow(data) {
  group('Invalid Authentication Flow', function () {
    // Invalid login attempt
    const invalidToken = login('invalid@example.com', 'wrongpassword');
    
    check(invalidToken, {
      'Invalid login returns null': (t) => t === null,
    });
    
    if (invalidToken === null) {
      authSuccess.add(1); // Success = correctly rejected
      console.log('✅ Invalid login correctly rejected');
    } else {
      authFailure.add(1);
      console.error('❌ Invalid login was accepted!');
    }
    
    sleep(1);
    
    // Access protected resource without token
    const unauthorizedResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.profile}`,
      {
        headers: createHeaders(),
        tags: { endpoint: 'profile', auth: 'none' },
      }
    );
    
    check(unauthorizedResponse, {
      'Unauthorized access rejected': (r) => r.status === 401 || r.status === 403,
    });
    
    if (unauthorizedResponse.status === 401 || unauthorizedResponse.status === 403) {
      authSuccess.add(1);
      console.log('✅ Unauthorized access correctly rejected');
    }
    
    sleep(1);
    
    // Access with invalid token
    const invalidTokenResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.profile}`,
      {
        headers: createHeaders('invalid_token_12345'),
        tags: { endpoint: 'profile', auth: 'invalid' },
      }
    );
    
    check(invalidTokenResponse, {
      'Invalid token rejected': (r) => r.status === 401 || r.status === 403,
    });
  });
  
  randomSleep(1, 2);
}

// ============================================
// MAIN TEST FUNCTION
// ============================================

export default function (data) {
  // Distribute scenarios across VUs
  const vuId = __VU;
  const scenario = vuId % 3;
  
  switch (scenario) {
    case 0:
      newUserFlow(data);
      break;
    case 1:
      existingUserFlow(data);
      break;
    case 2:
      invalidAuthFlow(data);
      break;
    default:
      existingUserFlow(data);
  }
}

// ============================================
// TEARDOWN
// ============================================

export function teardown(data) {
  console.log('\n📊 Authentication Test Completed!');
  console.log(`⏱️  Duration: ${data.startTime} to ${new Date().toISOString()}`);
}

// ============================================
// HANDLE SUMMARY
// ============================================

export function handleSummary(data) {
  console.log('\n' + '='.repeat(60));
  console.log('🔐 AUTHENTICATION TEST SUMMARY');
  console.log('='.repeat(60));
  
  let summary = '\n';
  
  // Auth success rate
  if (data.metrics.auth_success) {
    const successRate = (data.metrics.auth_success.values.rate * 100).toFixed(2);
    const icon = successRate > 95 ? '🟢' : successRate > 85 ? '🟡' : '🔴';
    summary += `  ${icon} Auth Success Rate: ${successRate}%\n`;
  }
  
  // Login duration
  if (data.metrics.login_duration) {
    summary += `\n  ⏱️  Login Performance:\n`;
    summary += `     - Average: ${data.metrics.login_duration.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.login_duration.values['p(95)'].toFixed(2)}ms\n`;
  }
  
  // Endpoint-specific metrics
  const endpoints = ['register', 'login', 'profile'];
  summary += `\n  📊 Endpoint Performance:\n`;
  
  endpoints.forEach(endpoint => {
    const metricKey = `http_req_duration{endpoint:${endpoint}}`;
    if (data.metrics[metricKey]) {
      const avg = data.metrics[metricKey].values.avg.toFixed(2);
      summary += `     - ${endpoint}: ${avg}ms\n`;
    }
  });
  
  // Token validations
  if (data.metrics.token_validations) {
    summary += `\n  🎫 Token Validations: ${data.metrics.token_validations.values.count}\n`;
  }
  
  // Overall metrics
  if (data.metrics.http_reqs) {
    summary += `\n  📈 Total Requests: ${data.metrics.http_reqs.values.count}\n`;
  }
  
  if (data.metrics.checks) {
    const checksRate = (data.metrics.checks.values.rate * 100).toFixed(2);
    summary += `  ✅ Checks Passed: ${checksRate}%\n`;
  }
  
  console.log(summary);
  console.log('='.repeat(60) + '\n');
  
  return {
    'stdout': summary,
    'reports/auth-flow-summary.json': JSON.stringify(data, null, 2),
  };
}

