/**
 * Checkout Flow - Complex API Workflow Testing
 * 
 * Mục đích: Kiểm thử luồng checkout phức tạp (end-to-end)
 * 
 * Flow:
 * 1. Register/Login
 * 2. Browse products
 * 3. Add items to cart
 * 4. View cart
 * 5. Apply coupon (optional)
 * 6. Checkout
 * 7. Payment
 * 8. Order confirmation
 * 
 * Chạy test: k6 run tests/advanced/checkout-flow.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { SharedArray } from 'k6/data';
import { getConfig, ENDPOINTS } from '../utils/config.js';
import { registerAndLogin, getProfile } from '../utils/auth.js';
import { 
  randomSleep, 
  createHeaders,
  parseJson,
  randomItem,
  randomInt,
} from '../utils/helpers.js';

// ============================================
// CONFIGURATION
// ============================================

const config = getConfig();

// Load products for cart
const products = new SharedArray('products', function () {
  try {
    const data = open('../../data/products.json');
    return JSON.parse(data);
  } catch (e) {
    console.warn('Could not load products.json');
    return [];
  }
});

export const options = {
  scenarios: {
    // Scenario 1: Normal checkout flow
    normal_checkout: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 20 },
        { duration: '3m', target: 20 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
      exec: 'checkoutFlow',
    },
    
    // Scenario 2: Abandoned cart
    abandoned_cart: {
      executor: 'constant-vus',
      vus: 5,
      duration: '4m',
      exec: 'abandonedCartFlow',
      startTime: '30s',
    },
  },
  
  thresholds: {
    // Checkout flow phải hoàn thành
    'checkout_success': ['rate>0.90'],
    
    // Thời gian complete flow
    'checkout_duration': ['p(95)<10000'], // 10s
    
    // Response time
    http_req_duration: ['p(95)<1000'],
    
    // Error rate
    http_req_failed: ['rate<0.02'],
    
    // Checks
    checks: ['rate>0.92'],
  },
};

// ============================================
// CUSTOM METRICS
// ============================================

const checkoutSuccess = new Rate('checkout_success');
const checkoutFailure = new Rate('checkout_failure');
const checkoutDuration = new Trend('checkout_duration');
const cartAbandonment = new Rate('cart_abandonment');
const itemsAddedToCart = new Counter('items_added_to_cart');
const ordersCompleted = new Counter('orders_completed');

// ============================================
// SETUP
// ============================================

export function setup() {
  console.log('🛒 Starting Checkout Flow Test...');
  console.log(`📍 Target URL: ${config.baseUrl}`);
  
  return {
    baseUrl: config.baseUrl,
    startTime: new Date().toISOString(),
  };
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Get available products from API
 */
function getProducts(token) {
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.products}`,
    {
      headers: createHeaders(token),
      tags: { flow: 'checkout', step: 'browse' },
    }
  );
  
  if (response.status === 200) {
    return parseJson(response) || [];
  }
  
  return [];
}

/**
 * Add item to cart (simulated)
 */
function addToCart(token, product, quantity = 1) {
  console.log(`🛒 Adding to cart: ${product.name || product.id} (Qty: ${quantity})`);
  
  // In real API, this would be POST request
  // For demo, we simulate with a GET request
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.products}`,
    {
      headers: createHeaders(token),
      tags: { flow: 'checkout', step: 'add_to_cart' },
    }
  );
  
  const success = response.status === 200;
  
  if (success) {
    itemsAddedToCart.add(quantity);
  }
  
  check(response, {
    'Add to cart: successful': (r) => r.status === 200,
  });
  
  return success;
}

/**
 * View cart (simulated)
 */
function viewCart(token) {
  console.log('🛒 Viewing cart...');
  
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.profile}`,
    {
      headers: createHeaders(token),
      tags: { flow: 'checkout', step: 'view_cart' },
    }
  );
  
  check(response, {
    'View cart: successful': (r) => r.status === 200,
  });
  
  return response.status === 200;
}

/**
 * Apply coupon (simulated)
 */
function applyCoupon(token, couponCode) {
  console.log(`🎫 Applying coupon: ${couponCode}`);
  
  // Simulated coupon application
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.profile}`,
    {
      headers: createHeaders(token),
      tags: { flow: 'checkout', step: 'apply_coupon' },
    }
  );
  
  check(response, {
    'Apply coupon: successful': (r) => r.status === 200,
  });
  
  return response.status === 200;
}

/**
 * Proceed to checkout (simulated)
 */
function proceedToCheckout(token) {
  console.log('💳 Proceeding to checkout...');
  
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.profile}`,
    {
      headers: createHeaders(token),
      tags: { flow: 'checkout', step: 'checkout' },
    }
  );
  
  check(response, {
    'Checkout: initiated': (r) => r.status === 200,
  });
  
  return response.status === 200;
}

/**
 * Process payment (simulated)
 */
function processPayment(token, paymentMethod = 'credit_card') {
  console.log(`💰 Processing payment: ${paymentMethod}`);
  
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.profile}`,
    {
      headers: createHeaders(token),
      tags: { flow: 'checkout', step: 'payment' },
    }
  );
  
  const success = response.status === 200;
  
  check(response, {
    'Payment: successful': (r) => r.status === 200,
  });
  
  if (success) {
    ordersCompleted.add(1);
  }
  
  return success;
}

// ============================================
// SCENARIO 1: Normal Checkout Flow
// ============================================

export function checkoutFlow(data) {
  const flowStart = Date.now();
  
  group('Complete Checkout Flow', function () {
    
    // Step 1: Authentication
    let auth;
    group('1. Authentication', function () {
      try {
        auth = registerAndLogin();
        check(auth, {
          'User authenticated': (a) => a && a.token,
        });
      } catch (error) {
        console.error(`Authentication failed: ${error.message}`);
        checkoutFailure.add(1);
        return;
      }
      sleep(1);
    });
    
    if (!auth || !auth.token) {
      checkoutFailure.add(1);
      return;
    }
    
    // Step 2: Browse products
    let availableProducts;
    group('2. Browse Products', function () {
      availableProducts = getProducts(auth.token);
      
      check(availableProducts, {
        'Products loaded': (p) => p && p.length > 0,
      });
      
      console.log(`📦 Found ${availableProducts.length} products`);
      randomSleep(2, 4); // User browses
    });
    
    if (!availableProducts || availableProducts.length === 0) {
      console.warn('No products available');
      checkoutFailure.add(1);
      return;
    }
    
    // Step 3: Add items to cart
    group('3. Add to Cart', function () {
      const numItems = randomInt(1, 3); // Add 1-3 items
      
      for (let i = 0; i < numItems; i++) {
        const product = randomItem(availableProducts);
        const quantity = randomInt(1, 2);
        
        const added = addToCart(auth.token, product, quantity);
        
        if (!added) {
          console.error('Failed to add item to cart');
        }
        
        sleep(1); // Think time between adds
      }
      
      randomSleep(1, 2);
    });
    
    // Step 4: View cart
    group('4. View Cart', function () {
      const viewed = viewCart(auth.token);
      
      if (!viewed) {
        console.error('Failed to view cart');
        checkoutFailure.add(1);
        return;
      }
      
      randomSleep(2, 3); // User reviews cart
    });
    
    // Step 5: Apply coupon (30% of users)
    if (Math.random() < 0.3) {
      group('5. Apply Coupon', function () {
        const coupons = ['SAVE10', 'WELCOME20', 'FREESHIP'];
        const coupon = randomItem(coupons);
        
        applyCoupon(auth.token, coupon);
        sleep(1);
      });
    }
    
    // Step 6: Checkout
    group('6. Checkout', function () {
      const checkoutSuccess = proceedToCheckout(auth.token);
      
      if (!checkoutSuccess) {
        console.error('Checkout failed');
        checkoutFailure.add(1);
        return;
      }
      
      randomSleep(2, 3); // Fill shipping info
    });
    
    // Step 7: Payment
    let paymentSuccess = false;
    group('7. Payment', function () {
      const paymentMethods = ['credit_card', 'paypal', 'bank_transfer'];
      const method = randomItem(paymentMethods);
      
      paymentSuccess = processPayment(auth.token, method);
      
      if (!paymentSuccess) {
        console.error('Payment failed');
        checkoutFailure.add(1);
        return;
      }
      
      sleep(2); // Wait for confirmation
    });
    
    // Step 8: Confirmation
    group('8. Order Confirmation', function () {
      if (paymentSuccess) {
        console.log('✅ Order completed successfully!');
        checkoutSuccess.add(1);
        
        // View order confirmation
        const confirmResponse = getProfile(auth.token);
        
        check(confirmResponse, {
          'Order confirmation: received': (r) => r.status === 200,
        });
      }
    });
    
  });
  
  // Track total checkout duration
  const flowDuration = Date.now() - flowStart;
  checkoutDuration.add(flowDuration);
  console.log(`⏱️  Checkout completed in ${(flowDuration / 1000).toFixed(2)}s`);
  
  sleep(1);
}

// ============================================
// SCENARIO 2: Abandoned Cart Flow
// ============================================

export function abandonedCartFlow(data) {
  group('Abandoned Cart Flow', function () {
    
    // Step 1: Authentication
    let auth;
    try {
      auth = registerAndLogin();
    } catch (error) {
      console.error('Authentication failed in abandoned cart flow');
      return;
    }
    
    if (!auth || !auth.token) {
      return;
    }
    
    sleep(1);
    
    // Step 2: Browse products
    const products = getProducts(auth.token);
    
    if (!products || products.length === 0) {
      return;
    }
    
    randomSleep(2, 4);
    
    // Step 3: Add items to cart
    const numItems = randomInt(1, 3);
    
    for (let i = 0; i < numItems; i++) {
      const product = randomItem(products);
      addToCart(auth.token, product, 1);
      sleep(1);
    }
    
    // Step 4: View cart
    viewCart(auth.token);
    randomSleep(2, 3);
    
    // Step 5: ABANDON (70% chance)
    if (Math.random() < 0.7) {
      console.log('⚠️  Cart abandoned!');
      cartAbandonment.add(1);
      // User leaves without completing checkout
      return;
    }
    
    // Step 6: Some users complete checkout
    proceedToCheckout(auth.token);
    sleep(2);
    
    const completed = processPayment(auth.token);
    
    if (completed) {
      console.log('✅ User returned and completed purchase');
      checkoutSuccess.add(1);
    } else {
      cartAbandonment.add(1);
    }
  });
  
  sleep(2);
}

// ============================================
// TEARDOWN
// ============================================

export function teardown(data) {
  console.log('\n📊 Checkout Flow Test Completed!');
  console.log(`⏱️  Duration: ${data.startTime} to ${new Date().toISOString()}`);
}

// ============================================
// HANDLE SUMMARY
// ============================================

export function handleSummary(data) {
  console.log('\n' + '='.repeat(60));
  console.log('🛒 CHECKOUT FLOW TEST SUMMARY');
  console.log('='.repeat(60));
  
  let summary = '\n';
  
  // Checkout metrics
  if (data.metrics.checkout_success) {
    const successRate = (data.metrics.checkout_success.values.rate * 100).toFixed(2);
    const icon = successRate > 90 ? '🟢' : successRate > 75 ? '🟡' : '🔴';
    summary += `  ${icon} Checkout Success Rate: ${successRate}%\n`;
  }
  
  if (data.metrics.checkout_duration) {
    summary += `\n  ⏱️  Checkout Duration:\n`;
    summary += `     - Average: ${(data.metrics.checkout_duration.values.avg / 1000).toFixed(2)}s\n`;
    summary += `     - p(95): ${(data.metrics.checkout_duration.values['p(95)'] / 1000).toFixed(2)}s\n`;
  }
  
  // Cart metrics
  if (data.metrics.items_added_to_cart) {
    summary += `\n  🛒 Cart Metrics:\n`;
    summary += `     - Items Added: ${data.metrics.items_added_to_cart.values.count}\n`;
  }
  
  if (data.metrics.cart_abandonment) {
    const abandonRate = (data.metrics.cart_abandonment.values.rate * 100).toFixed(2);
    summary += `     - Abandonment Rate: ${abandonRate}%\n`;
  }
  
  // Orders
  if (data.metrics.orders_completed) {
    summary += `\n  📦 Orders Completed: ${data.metrics.orders_completed.values.count}\n`;
  }
  
  // Performance
  if (data.metrics.http_req_duration) {
    summary += `\n  ⏱️  Response Time:\n`;
    summary += `     - Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    summary += `     - p(95): ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  }
  
  // Overall stats
  if (data.metrics.http_reqs) {
    summary += `\n  📊 Total Requests: ${data.metrics.http_reqs.values.count}\n`;
  }
  
  if (data.metrics.checks) {
    const checksRate = (data.metrics.checks.values.rate * 100).toFixed(2);
    summary += `  ✅ Checks Passed: ${checksRate}%\n`;
  }
  
  console.log(summary);
  console.log('='.repeat(60) + '\n');
  
  return {
    'stdout': summary,
    'reports/checkout-flow-summary.json': JSON.stringify(data, null, 2),
  };
}

