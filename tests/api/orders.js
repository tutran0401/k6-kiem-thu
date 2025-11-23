// tests/api/orders.js
// Orders API tests - modular approach

import http from 'k6/http';
import { check } from 'k6';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON } from '../../utils/helpers.js';

/**
 * Create order (checkout)
 */
export function createOrder(orderData, authToken) {
    const payload = JSON.stringify(orderData);
    
    const response = http.post(ENDPOINTS.ORDERS.CREATE, payload, {
        headers: HEADERS.AUTH(authToken),
        tags: { api: 'orders', operation: 'create' }
    });
    
    const success = check(response, {
        'create order: status 200 or 201': (r) => [200, 201].includes(r.status),
        'create order: has order id': (r) => {
            const data = parseJSON(r);
            return data && data.id !== undefined;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Get order list
 */
export function getOrders(authToken, params = {}) {
    const queryString = Object.keys(params).length > 0 
        ? '?' + Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&')
        : '';
    
    const response = http.get(`${ENDPOINTS.ORDERS.LIST}${queryString}`, {
        headers: HEADERS.AUTH(authToken),
        tags: { api: 'orders', operation: 'list' }
    });
    
    const success = check(response, {
        'get orders: status 200': (r) => r.status === 200,
        'get orders: is array': (r) => {
            const data = parseJSON(r);
            return data && Array.isArray(data);
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Get order detail
 */
export function getOrderDetail(orderId, authToken) {
    const response = http.get(ENDPOINTS.ORDERS.DETAIL(orderId), {
        headers: HEADERS.AUTH(authToken),
        tags: { api: 'orders', operation: 'detail', order_id: orderId.toString() }
    });
    
    const success = check(response, {
        'order detail: status 200': (r) => r.status === 200,
        'order detail: has id': (r) => {
            const data = parseJSON(r);
            return data && data.id === orderId;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Cancel order
 */
export function cancelOrder(orderId, authToken) {
    const response = http.post(ENDPOINTS.ORDERS.CANCEL(orderId), null, {
        headers: HEADERS.AUTH(authToken),
        tags: { api: 'orders', operation: 'cancel', order_id: orderId.toString() }
    });
    
    const success = check(response, {
        'cancel order: status 200': (r) => r.status === 200,
        'cancel order: status updated': (r) => {
            const data = parseJSON(r);
            return data && data.status === 'cancelled';
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

export default {
    createOrder,
    getOrders,
    getOrderDetail,
    cancelOrder
};

