// auth.js - Authentication helpers

import http from 'k6/http';
import { check, sleep } from 'k6';
import { getConfig, ENDPOINTS } from './config.js';
import { randomEmail, randomPassword, createHeaders, parseJson } from './helpers.js';

/**
 * Đăng ký user mới
 */
export function register(username = null, password = null) {
  const config = getConfig();
  const user = {
    username: username || randomEmail(),
    password: password || randomPassword(),
  };
  
  const payload = JSON.stringify(user);
  const params = {
    headers: createHeaders(),
  };
  
  const response = http.post(
    `${config.baseUrl}${ENDPOINTS.register}`,
    payload,
    params
  );
  
  check(response, {
    'registration successful': (r) => r.status === 201 || r.status === 200,
    'response has user data': (r) => {
      const body = parseJson(r);
      return body && (body.id || body.username);
    },
  });
  
  if (response.status === 201 || response.status === 200) {
    console.log(`✅ Registered user: ${user.username}`);
    return { ...user, response };
  }
  
  console.error(`❌ Registration failed: ${response.status}`);
  return null;
}

/**
 * Đăng nhập user
 */
export function login(username, password) {
  const config = getConfig();
  const payload = JSON.stringify({
    username: username,
    password: password,
  });
  
  const params = {
    headers: createHeaders(),
  };
  
  const response = http.post(
    `${config.baseUrl}${ENDPOINTS.login}`,
    payload,
    params
  );
  
  const success = check(response, {
    'login successful': (r) => r.status === 200 || r.status === 201,
    'response has token': (r) => {
      const body = parseJson(r);
      return body && (body.token || body.access || body.access_token);
    },
  });
  
  if (success) {
    const body = parseJson(response);
    const token = body.token || body.access || body.access_token;
    console.log(`✅ Logged in: ${username}`);
    return token;
  }
  
  console.error(`❌ Login failed: ${response.status} - ${response.body}`);
  return null;
}

/**
 * Đăng ký và đăng nhập trong một flow
 */
export function registerAndLogin() {
  const user = register();
  
  if (!user) {
    throw new Error('Registration failed');
  }
  
  sleep(1); // Wait giữa register và login
  
  const token = login(user.username, user.password);
  
  if (!token) {
    throw new Error('Login failed after registration');
  }
  
  return {
    username: user.username,
    password: user.password,
    token: token,
  };
}

/**
 * Lấy user profile (authenticated request)
 */
export function getProfile(token) {
  const config = getConfig();
  const params = {
    headers: createHeaders(token),
  };
  
  const response = http.get(
    `${config.baseUrl}${ENDPOINTS.profile}`,
    params
  );
  
  check(response, {
    'profile retrieved': (r) => r.status === 200,
    'profile has data': (r) => {
      const body = parseJson(r);
      return body && Array.isArray(body);
    },
  });
  
  return response;
}

/**
 * Tạo authenticated session cho VU
 */
export function createAuthenticatedSession() {
  try {
    const auth = registerAndLogin();
    
    // Test profile access để verify token
    const profileResponse = getProfile(auth.token);
    
    if (profileResponse.status === 200) {
      console.log(`✅ Authenticated session created for ${auth.username}`);
      return auth;
    }
    
    throw new Error('Profile access failed');
  } catch (error) {
    console.error(`❌ Failed to create authenticated session: ${error.message}`);
    return null;
  }
}

/**
 * Refresh token (nếu API hỗ trợ)
 */
export function refreshToken(refreshToken) {
  const config = getConfig();
  const payload = JSON.stringify({
    refresh_token: refreshToken,
  });
  
  const params = {
    headers: createHeaders(),
  };
  
  const response = http.post(
    `${config.baseUrl}/auth/refresh`,
    payload,
    params
  );
  
  if (response.status === 200) {
    const body = parseJson(response);
    return body.access_token || body.token;
  }
  
  return null;
}

export default {
  register,
  login,
  registerAndLogin,
  getProfile,
  createAuthenticatedSession,
  refreshToken,
};

