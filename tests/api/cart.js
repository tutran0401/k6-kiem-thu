// tests/api/cart.js
// Cart API tests - modular approach

import http from 'k6/http';
import { check } from 'k6';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON } from '../../utils/helpers.js';

/**
 * Get cart
 */
export function getCart(authToken = null) {
    const headers = authToken ? HEADERS.AUTH(authToken) : HEADERS.JSON;
    
    const response = http.get(ENDPOINTS.CART.GET, {
        headers: headers,
        tags: { api: 'cart', operation: 'get' }
    });
    
    const success = check(response, {
        'get cart: status 200': (r) => r.status === 200,
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Add item to cart
 */
export function addToCart(productId, quantity, authToken = null) {
    const payload = JSON.stringify({ productId, quantity });
    const headers = authToken ? HEADERS.AUTH(authToken) : HEADERS.JSON;
    
    const response = http.post(ENDPOINTS.CART.ADD, payload, {
        headers: headers,
        tags: { api: 'cart', operation: 'add' }
    });
    
    const success = check(response, {
        'add to cart: status 200 or 201': (r) => [200, 201].includes(r.status),
        'add to cart: has items': (r) => {
            const data = parseJSON(r);
            return data && data.items && data.items.length > 0;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Update cart item
 */
export function updateCartItem(itemId, quantity, authToken = null) {
    const payload = JSON.stringify({ quantity });
    const headers = authToken ? HEADERS.AUTH(authToken) : HEADERS.JSON;
    
    const response = http.patch(ENDPOINTS.CART.UPDATE(itemId), payload, {
        headers: headers,
        tags: { api: 'cart', operation: 'update' }
    });
    
    const success = check(response, {
        'update cart: status 200': (r) => r.status === 200,
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Remove item from cart
 */
export function removeFromCart(itemId, authToken = null) {
    const headers = authToken ? HEADERS.AUTH(authToken) : HEADERS.JSON;
    
    const response = http.del(ENDPOINTS.CART.REMOVE(itemId), null, {
        headers: headers,
        tags: { api: 'cart', operation: 'remove' }
    });
    
    const success = check(response, {
        'remove from cart: status 200 or 204': (r) => [200, 204].includes(r.status),
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Clear cart
 */
export function clearCart(authToken = null) {
    const headers = authToken ? HEADERS.AUTH(authToken) : HEADERS.JSON;
    
    const response = http.del(ENDPOINTS.CART.CLEAR, null, {
        headers: headers,
        tags: { api: 'cart', operation: 'clear' }
    });
    
    const success = check(response, {
        'clear cart: status 200 or 204': (r) => [200, 204].includes(r.status),
    });
    
    return { response, success };
}

export default {
    getCart,
    addToCart,
    updateCartItem,
    removeFromCart,
    clearCart
};

