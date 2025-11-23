// tests/api/products.js
// Product API tests - modular approach

import http from 'k6/http';
import { check } from 'k6';
import { ENDPOINTS, HEADERS } from '../../utils/config.js';
import { parseJSON } from '../../utils/helpers.js';

/**
 * Get product list
 */
export function getProductList(params = {}) {
    const queryString = Object.keys(params).length > 0 
        ? '?' + Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&')
        : '';
    
    const response = http.get(`${ENDPOINTS.PRODUCTS.LIST}${queryString}`, {
        headers: HEADERS.JSON,
        tags: { api: 'products', operation: 'list' }
    });
    
    const success = check(response, {
        'product list: status 200': (r) => r.status === 200,
        'product list: has data': (r) => r.body && r.body.length > 0,
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Get product detail by ID
 */
export function getProductDetail(productId) {
    const response = http.get(ENDPOINTS.PRODUCTS.DETAIL(productId), {
        headers: HEADERS.JSON,
        tags: { api: 'products', operation: 'detail', product_id: productId.toString() }
    });
    
    const success = check(response, {
        'product detail: status 200': (r) => r.status === 200,
        'product detail: has id': (r) => {
            const data = parseJSON(r);
            return data && data.id === productId;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Search products
 */
export function searchProducts(query, filters = {}) {
    const params = { q: query, ...filters };
    const queryString = Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&');
    
    const response = http.get(`${ENDPOINTS.PRODUCTS.SEARCH}?${queryString}`, {
        headers: HEADERS.JSON,
        tags: { api: 'products', operation: 'search' }
    });
    
    const success = check(response, {
        'product search: status 200': (r) => r.status === 200,
        'product search: has results': (r) => {
            const data = parseJSON(r);
            return data && data.results;
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

/**
 * Get product categories
 */
export function getCategories() {
    const response = http.get(ENDPOINTS.PRODUCTS.CATEGORIES, {
        headers: HEADERS.JSON,
        tags: { api: 'products', operation: 'categories' }
    });
    
    const success = check(response, {
        'categories: status 200': (r) => r.status === 200,
        'categories: is array': (r) => {
            const data = parseJSON(r);
            return data && Array.isArray(data);
        },
    });
    
    return { response, success, data: parseJSON(response) };
}

export default {
    getProductList,
    getProductDetail,
    searchProducts,
    getCategories
};

