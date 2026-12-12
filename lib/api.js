// Legacy backend client: fail closed. Supabase is the primary auth provider.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

async function request(path, method, body, token) {
  const response = await fetch(API_BASE_URL + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok || data.success === false) throw new Error(data.message || 'Request failed');
  return data;
}

export const authAPI = {
  login: (email, password) => request('/auth/login', 'POST', { email, password }),
  register: (name, email, password, confirmPassword) => request('/auth/register', 'POST', { name, email, password, confirmPassword }),
  logout: () => request('/auth/logout', 'POST'),
  verify: token => request('/auth/verify', 'GET', undefined, token),
};
