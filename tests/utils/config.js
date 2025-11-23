// config.js - Cấu hình môi trường và base URLs

export const ENV = {
  development: {
    baseUrl: 'https://test-api.k6.io',
    timeout: '30s',
    thinkTime: 1,
  },
  staging: {
    baseUrl: 'https://staging-api.example.com',
    timeout: '20s',
    thinkTime: 0.5,
  },
  production: {
    baseUrl: 'https://api.example.com',
    timeout: '10s',
    thinkTime: 0.3,
  }
};

// Lấy môi trường từ biến môi trường hoặc mặc định là development
export const getConfig = () => {
  const env = __ENV.ENVIRONMENT || 'development';
  return ENV[env];
};

// API Endpoints
export const ENDPOINTS = {
  // User endpoints
  login: '/auth/token',
  register: '/auth/register',
  profile: '/my/crocodiles',
  
  // Product endpoints
  products: '/public/crocodiles',
  productDetail: (id) => `/public/crocodiles/${id}`,
  
  // Cart endpoints (giả lập)
  cart: '/cart',
  addToCart: '/cart/add',
  
  // Order endpoints (giả lập)
  orders: '/orders',
  checkout: '/checkout',
};

// Cấu hình thông số test
export const TEST_CONFIG = {
  loadTest: {
    vus: 50,
    duration: '5m',
    rampUp: '1m',
    rampDown: '1m',
  },
  stressTest: {
    stages: [
      { duration: '2m', target: 100 },
      { duration: '5m', target: 200 },
      { duration: '2m', target: 300 },
      { duration: '5m', target: 400 },
      { duration: '2m', target: 0 },
    ],
  },
  spikeTest: {
    stages: [
      { duration: '10s', target: 50 },
      { duration: '30s', target: 500 }, // Spike
      { duration: '1m', target: 50 },
      { duration: '10s', target: 0 },
    ],
  },
};

export default {
  ENV,
  getConfig,
  ENDPOINTS,
  TEST_CONFIG,
};

