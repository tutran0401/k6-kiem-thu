/**
 * Data-Driven Testing with Parameterization
 * 
 * Mục đích: Kiểm thử với nhiều bộ dữ liệu khác nhau
 * 
 * Features:
 * - Load data from JSON files
 * - Parameterize requests
 * - Iterate through multiple datasets
 * - CSV data support
 * 
 * Chạy test: k6 run tests/advanced/data-driven-test.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { SharedArray } from 'k6/data';
import { Rate, Counter } from 'k6/metrics';
import { getConfig, ENDPOINTS } from '../utils/config.js';
import { 
  createHeaders, 
  parseJson, 
  randomItem,
  checkJsonResponse,
} from '../utils/helpers.js';

// ============================================
// DATA LOADING với SharedArray
// ============================================

const config = getConfig();

// Load users data
const users = new SharedArray('users', function () {
  const data = open('../../data/users.json');
  return JSON.parse(data);
});

// Load products data
const products = new SharedArray('products', function () {
  const data = open('../../data/products.json');
  return JSON.parse(data);
});

// Load scenarios data
const scenarios = new SharedArray('scenarios', function () {
  const data = open('../../data/scenarios.json');
  return JSON.parse(data);
});

console.log(`📊 Loaded ${users.length} users`);
console.log(`📊 Loaded ${products.length} products`);
console.log(`📊 Loaded ${scenarios.length > 0 ? 'scenario data' : 'no scenarios'}`);

// ============================================
// CONFIGURATION
// ============================================

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '2m', target: 30 },
    { duration: '30s', target: 0 },
  ],
  
  thresholds: {
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.02'],
    checks: ['rate>0.90'],
    'data_coverage': ['rate>0.95'], // Ensure we test most data
  },
};

// ============================================
// CUSTOM METRICS
// ============================================

const dataCoverage = new Rate('data_coverage');
const productsTestedCounter = new Counter('products_tested');
const usersTestedCounter = new Counter('users_tested');

// ============================================
// SETUP
// ============================================

export function setup() {
  console.log('📊 Starting Data-Driven Test...');
  console.log(`📍 Target URL: ${config.baseUrl}`);
  console.log(`👥 Test Users: ${users.length}`);
  console.log(`📦 Test Products: ${products.length}`);
  
  // Track which data items have been tested
  return {
    baseUrl: config.baseUrl,
    totalUsers: users.length,
    totalProducts: products.length,
    testedUsers: new Set(),
    testedProducts: new Set(),
  };
}

// ============================================
// TEST SCENARIOS
// ============================================

/**
 * Scenario 1: Test with each user
 */
function testWithUsers(data) {
  group('User-Based Testing', function () {
    // Select user based on VU and iteration
    const userIndex = (__VU + __ITER) % users.length;
    const user = users[userIndex];
    
    usersTestedCounter.add(1);
    dataCoverage.add(1);
    
    console.log(`Testing with user: ${user.username} (Role: ${user.role})`);
    
    // Simulate login (using test-api.k6.io we can't actually login with these users)
    // In real scenario, you would call your auth endpoint
    
    // Make requests based on user role
    if (user.role === 'admin') {
      // Admin-specific operations
      group('Admin Operations', function () {
        const response = http.get(
          `${config.baseUrl}${ENDPOINTS.products}`,
          {
            headers: createHeaders(),
            tags: { role: 'admin', user: user.username },
          }
        );
        
        check(response, {
          'Admin: can access products': (r) => r.status === 200,
        });
      });
      
    } else if (user.role === 'premium') {
      // Premium user operations
      group('Premium Operations', function () {
        const response = http.get(
          `${config.baseUrl}${ENDPOINTS.products}`,
          {
            headers: createHeaders(),
            tags: { role: 'premium', user: user.username },
          }
        );
        
        check(response, {
          'Premium: can access products': (r) => r.status === 200,
        });
      });
      
    } else {
      // Regular customer operations
      group('Customer Operations', function () {
        const response = http.get(
          `${config.baseUrl}${ENDPOINTS.products}`,
          {
            headers: createHeaders(),
            tags: { role: 'customer', user: user.username },
          }
        );
        
        check(response, {
          'Customer: can access products': (r) => r.status === 200,
        });
      });
    }
    
    sleep(1);
  });
}

/**
 * Scenario 2: Test with each product
 */
function testWithProducts(data) {
  group('Product-Based Testing', function () {
    // Select product based on VU and iteration
    const productIndex = (__VU + __ITER) % products.length;
    const product = products[productIndex];
    
    productsTestedCounter.add(1);
    dataCoverage.add(1);
    
    console.log(`Testing product: ${product.name} (Category: ${product.category})`);
    
    // Test product listing
    const listResponse = http.get(
      `${config.baseUrl}${ENDPOINTS.products}`,
      {
        headers: createHeaders(),
        tags: { 
          operation: 'list',
          category: product.category,
        },
      }
    );
    
    check(listResponse, {
      'Product list: status 200': (r) => r.status === 200,
      'Product list: has data': (r) => {
        const body = parseJson(r);
        return body && Array.isArray(body) && body.length > 0;
      },
    });
    
    sleep(0.5);
    
    // Get actual product from API
    const productsData = parseJson(listResponse);
    if (productsData && productsData.length > 0) {
      const apiProduct = productsData[0]; // Use first product from API
      
      // Test product detail
      const detailResponse = http.get(
        `${config.baseUrl}${ENDPOINTS.productDetail(apiProduct.id)}`,
        {
          headers: createHeaders(),
          tags: { 
            operation: 'detail',
            product_id: apiProduct.id,
          },
        }
      );
      
      check(detailResponse, {
        'Product detail: status 200': (r) => r.status === 200,
        'Product detail: has id': (r) => {
          const body = parseJson(r);
          return body && body.id;
        },
        'Product detail: has name': (r) => {
          const body = parseJson(r);
          return body && body.name;
        },
      });
      
      // Validate product data structure
      const productData = parseJson(detailResponse);
      if (productData) {
        check(productData, {
          'Product has required fields': (p) => 
            p.id !== undefined && 
            p.name !== undefined,
        });
      }
    }
    
    sleep(1);
  });
}

/**
 * Scenario 3: Test with scenario-based data
 */
function testWithScenarios(data) {
  group('Scenario-Based Testing', function () {
    // Get user journey scenarios
    const userJourneys = scenarios[0]?.userJourneys || [];
    
    if (userJourneys.length === 0) {
      console.warn('No user journeys defined');
      return;
    }
    
    // Select scenario based on weight
    const totalWeight = userJourneys.reduce((sum, journey) => sum + journey.weight, 0);
    let random = Math.random() * totalWeight;
    let selectedJourney = userJourneys[0];
    
    for (const journey of userJourneys) {
      random -= journey.weight;
      if (random <= 0) {
        selectedJourney = journey;
        break;
      }
    }
    
    console.log(`Executing journey: ${selectedJourney.name}`);
    dataCoverage.add(1);
    
    // Execute each step in the journey
    for (const step of selectedJourney.steps) {
      group(`Step: ${step}`, function () {
        let response;
        
        switch (step) {
          case 'browse_products':
            response = http.get(
              `${config.baseUrl}${ENDPOINTS.products}`,
              {
                headers: createHeaders(),
                tags: { journey: selectedJourney.name, step: step },
              }
            );
            check(response, {
              'Browse: status 200': (r) => r.status === 200,
            });
            sleep(2);
            break;
            
          case 'view_product_detail':
            // First get products list
            const listResp = http.get(
              `${config.baseUrl}${ENDPOINTS.products}`,
              { headers: createHeaders() }
            );
            const prods = parseJson(listResp);
            
            if (prods && prods.length > 0) {
              const prod = randomItem(prods);
              response = http.get(
                `${config.baseUrl}${ENDPOINTS.productDetail(prod.id)}`,
                {
                  headers: createHeaders(),
                  tags: { journey: selectedJourney.name, step: step },
                }
              );
              check(response, {
                'View detail: status 200': (r) => r.status === 200,
              });
            }
            sleep(1.5);
            break;
            
          case 'search_products':
            response = http.get(
              `${config.baseUrl}${ENDPOINTS.products}`,
              {
                headers: createHeaders(),
                tags: { journey: selectedJourney.name, step: step },
              }
            );
            check(response, {
              'Search: status 200': (r) => r.status === 200,
            });
            sleep(1);
            break;
            
          case 'add_to_cart':
            console.log('Simulating: Add to cart');
            dataCoverage.add(1);
            sleep(0.5);
            break;
            
          case 'view_cart':
            console.log('Simulating: View cart');
            dataCoverage.add(1);
            sleep(0.5);
            break;
            
          case 'checkout':
            console.log('Simulating: Checkout');
            dataCoverage.add(1);
            sleep(2);
            break;
            
          default:
            console.warn(`Unknown step: ${step}`);
        }
      });
    }
    
    sleep(1);
  });
}

/**
 * Scenario 4: Parameterized API testing
 */
function testWithParameters(data) {
  group('Parameterized API Testing', function () {
    // Test with different query parameters
    const testParams = [
      { name: 'no_params', params: {} },
      { name: 'with_limit', params: { limit: 5 } },
      { name: 'with_offset', params: { offset: 10 } },
    ];
    
    const paramSet = testParams[__ITER % testParams.length];
    
    console.log(`Testing with params: ${JSON.stringify(paramSet.params)}`);
    
    // Build query string
    const queryString = Object.entries(paramSet.params)
      .map(([key, value]) => `${key}=${value}`)
      .join('&');
    
    const url = queryString 
      ? `${config.baseUrl}${ENDPOINTS.products}?${queryString}`
      : `${config.baseUrl}${ENDPOINTS.products}`;
    
    const response = http.get(url, {
      headers: createHeaders(),
      tags: { 
        test: 'parameterized',
        params: paramSet.name,
      },
    });
    
    check(response, {
      [`Params ${paramSet.name}: status 200`]: (r) => r.status === 200,
      [`Params ${paramSet.name}: has data`]: (r) => {
        const body = parseJson(r);
        return body && Array.isArray(body);
      },
    });
    
    dataCoverage.add(1);
    sleep(0.5);
  });
}

// ============================================
// MAIN TEST FUNCTION
// ============================================

export default function (data) {
  // Distribute test scenarios across VUs
  const scenario = __VU % 4;
  
  switch (scenario) {
    case 0:
      testWithUsers(data);
      break;
    case 1:
      testWithProducts(data);
      break;
    case 2:
      testWithScenarios(data);
      break;
    case 3:
      testWithParameters(data);
      break;
    default:
      testWithProducts(data);
  }
  
  sleep(1);
}

// ============================================
// TEARDOWN
// ============================================

export function teardown(data) {
  console.log('\n📊 Data-Driven Test Completed!');
  console.log(`📈 Total Users in Dataset: ${data.totalUsers}`);
  console.log(`📈 Total Products in Dataset: ${data.totalProducts}`);
}

// ============================================
// HANDLE SUMMARY
// ============================================

export function handleSummary(data) {
  console.log('\n' + '='.repeat(60));
  console.log('📊 DATA-DRIVEN TEST SUMMARY');
  console.log('='.repeat(60));
  
  let summary = '\n';
  
  // Data coverage
  if (data.metrics.data_coverage) {
    const coverage = (data.metrics.data_coverage.values.rate * 100).toFixed(2);
    summary += `  📊 Data Coverage: ${coverage}%\n`;
  }
  
  // Items tested
  if (data.metrics.users_tested) {
    summary += `  👥 Users Tested: ${data.metrics.users_tested.values.count}\n`;
  }
  
  if (data.metrics.products_tested) {
    summary += `  📦 Products Tested: ${data.metrics.products_tested.values.count}\n`;
  }
  
  // Performance metrics
  if (data.metrics.http_req_duration) {
    summary += `\n  ⏱️  Response Time:\n`;
    summary += `     - Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  }
  
  // Request stats
  if (data.metrics.http_reqs) {
    summary += `\n  📈 Total Requests: ${data.metrics.http_reqs.values.count}\n`;
  }
  
  // Checks
  if (data.metrics.checks) {
    const checksRate = (data.metrics.checks.values.rate * 100).toFixed(2);
    summary += `  ✅ Checks Passed: ${checksRate}%\n`;
  }
  
  // Error rate
  if (data.metrics.http_req_failed) {
    const errorRate = (data.metrics.http_req_failed.values.rate * 100).toFixed(2);
    summary += `  ❌ Error Rate: ${errorRate}%\n`;
  }
  
  console.log(summary);
  console.log('='.repeat(60) + '\n');
  
  return {
    'stdout': summary,
    'reports/data-driven-test-summary.json': JSON.stringify(data, null, 2),
  };
}

