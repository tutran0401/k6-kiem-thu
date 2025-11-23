// utils/custom-metrics.js - Custom metrics cho K6

import { Trend, Counter, Rate, Gauge } from 'k6/metrics';

// ============================================
// 4.5.2 Custom Metrics và Tags
// ============================================

/**
 * Trend Metrics - Đo lường thời gian và phân phối
 * Sử dụng để track response time của các operations cụ thể
 */

// Authentication metrics
export const loginDuration = new Trend('custom_login_duration', true);
export const registerDuration = new Trend('custom_register_duration', true);
export const logoutDuration = new Trend('custom_logout_duration', true);

// Product metrics
export const productListDuration = new Trend('custom_product_list_duration', true);
export const productDetailDuration = new Trend('custom_product_detail_duration', true);
export const productSearchDuration = new Trend('custom_product_search_duration', true);

// Cart metrics
export const addToCartDuration = new Trend('custom_add_to_cart_duration', true);
export const updateCartDuration = new Trend('custom_update_cart_duration', true);
export const removeFromCartDuration = new Trend('custom_remove_from_cart_duration', true);
export const viewCartDuration = new Trend('custom_view_cart_duration', true);

// Order metrics
export const checkoutDuration = new Trend('custom_checkout_duration', true);
export const orderHistoryDuration = new Trend('custom_order_history_duration', true);
export const orderDetailDuration = new Trend('custom_order_detail_duration', true);

// Complete user journey metrics
export const completeCheckoutFlowDuration = new Trend('custom_complete_checkout_flow_duration', true);
export const completeBrowsingFlowDuration = new Trend('custom_complete_browsing_flow_duration', true);

/**
 * Counter Metrics - Đếm số lần events xảy ra
 * Sử dụng để đếm số lượng operations hoặc errors
 */

// Success counters
export const successfulLogins = new Counter('successful_logins');
export const successfulCheckouts = new Counter('successful_checkouts');
export const productsViewed = new Counter('products_viewed');
export const itemsAddedToCart = new Counter('items_added_to_cart');

// Error counters
export const loginErrors = new Counter('login_errors');
export const checkoutErrors = new Counter('checkout_errors');
export const cartErrors = new Counter('cart_errors');
export const apiErrors = new Counter('api_errors');

// Business metrics counters
export const totalOrders = new Counter('total_orders');
export const totalRevenue = new Counter('total_revenue');

/**
 * Rate Metrics - Tính tỷ lệ success/failure
 * Sử dụng để track success rate của các operations
 */

export const authSuccessRate = new Rate('auth_success_rate');
export const checkoutSuccessRate = new Rate('checkout_success_rate');
export const cartOperationSuccessRate = new Rate('cart_operation_success_rate');
export const apiCallSuccessRate = new Rate('api_call_success_rate');

/**
 * Gauge Metrics - Đo lường giá trị tại thời điểm hiện tại
 * Sử dụng để track các giá trị real-time
 */

export const activeUsers = new Gauge('active_users');
export const cartSize = new Gauge('cart_size');
export const activeOrders = new Gauge('active_orders');

/**
 * Helper functions để record metrics
 */

/**
 * Record authentication metrics
 */
export function recordLogin(duration, success) {
    loginDuration.add(duration);
    authSuccessRate.add(success);
    if (success) {
        successfulLogins.add(1);
    } else {
        loginErrors.add(1);
    }
}

/**
 * Record product view metrics
 */
export function recordProductView(duration, type = 'list') {
    if (type === 'list') {
        productListDuration.add(duration);
    } else if (type === 'detail') {
        productDetailDuration.add(duration);
    } else if (type === 'search') {
        productSearchDuration.add(duration);
    }
    productsViewed.add(1);
}

/**
 * Record cart operation metrics
 */
export function recordCartOperation(duration, operation, success) {
    switch (operation) {
        case 'add':
            addToCartDuration.add(duration);
            if (success) itemsAddedToCart.add(1);
            break;
        case 'update':
            updateCartDuration.add(duration);
            break;
        case 'remove':
            removeFromCartDuration.add(duration);
            break;
        case 'view':
            viewCartDuration.add(duration);
            break;
    }
    
    cartOperationSuccessRate.add(success);
    if (!success) {
        cartErrors.add(1);
    }
}

/**
 * Record checkout metrics
 */
export function recordCheckout(duration, success, orderValue = 0) {
    checkoutDuration.add(duration);
    checkoutSuccessRate.add(success);
    
    if (success) {
        successfulCheckouts.add(1);
        totalOrders.add(1);
        if (orderValue > 0) {
            totalRevenue.add(orderValue);
        }
    } else {
        checkoutErrors.add(1);
    }
}

/**
 * Record complete user flow metrics
 */
export function recordCompleteFlow(duration, flowType) {
    if (flowType === 'checkout') {
        completeCheckoutFlowDuration.add(duration);
    } else if (flowType === 'browsing') {
        completeBrowsingFlowDuration.add(duration);
    }
}

/**
 * Record API call metrics
 */
export function recordAPICall(success) {
    apiCallSuccessRate.add(success);
    if (!success) {
        apiErrors.add(1);
    }
}

/**
 * Update gauge metrics
 */
export function updateActiveUsers(count) {
    activeUsers.add(count);
}

export function updateCartSize(size) {
    cartSize.add(size);
}

export function updateActiveOrders(count) {
    activeOrders.add(count);
}

/**
 * Export all metrics object for easy import
 */
export const customMetrics = {
    // Trends
    trends: {
        loginDuration,
        registerDuration,
        logoutDuration,
        productListDuration,
        productDetailDuration,
        productSearchDuration,
        addToCartDuration,
        updateCartDuration,
        removeFromCartDuration,
        viewCartDuration,
        checkoutDuration,
        orderHistoryDuration,
        orderDetailDuration,
        completeCheckoutFlowDuration,
        completeBrowsingFlowDuration
    },
    
    // Counters
    counters: {
        successfulLogins,
        successfulCheckouts,
        productsViewed,
        itemsAddedToCart,
        loginErrors,
        checkoutErrors,
        cartErrors,
        apiErrors,
        totalOrders,
        totalRevenue
    },
    
    // Rates
    rates: {
        authSuccessRate,
        checkoutSuccessRate,
        cartOperationSuccessRate,
        apiCallSuccessRate
    },
    
    // Gauges
    gauges: {
        activeUsers,
        cartSize,
        activeOrders
    },
    
    // Helper functions
    record: {
        recordLogin,
        recordProductView,
        recordCartOperation,
        recordCheckout,
        recordCompleteFlow,
        recordAPICall
    },
    
    // Update functions
    update: {
        updateActiveUsers,
        updateCartSize,
        updateActiveOrders
    }
};

export default customMetrics;

