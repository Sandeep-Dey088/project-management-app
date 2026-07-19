import axios from 'axios';

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api/v1`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor to catch global 401s (expired session)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // If token expired, clear local states or handle gracefully
    if (error.response && error.response.status === 401) {
      // Avoid infinite redirects by only triggering logout actions on non-auth paths
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/signup')) {
        localStorage.removeItem('zenith_auth_status');
        // Let application context handle actual user state updates rather than hard reloads
      }
    }
    return Promise.reject(error);
  }
);

export default api;
