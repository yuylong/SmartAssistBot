import axios from 'axios';

// 创建 axios 实例
const api = axios.create({
  baseURL: '/api', // 生产环境中通过 nginx 代理
  timeout: 10000,
});

// 请求拦截器 - 添加 token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器 - 处理错误
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token 过期，清除本地存储并重定向到登录页
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// 认证相关 API
export const authAPI = {
  login: (username: string, password: string) =>
    api.post('/auth/login', { username, password }),
    
  register: (userData: any) =>
    api.post('/auth/register', userData),
    
  getCurrentUser: () =>
    api.get('/auth/me'),
};

// 用户管理 API
export const userAPI = {
  getUsers: () =>
    api.get('/admin/users'),
    
  createUser: (userData: any) =>
    api.post('/admin/users', userData),
    
  updateUser: (userId: number, userData: any) =>
    api.put(`/admin/users/${userId}`, userData),
    
  deleteUser: (userId: number) =>
    api.delete(`/admin/users/${userId}`),
};

// 文档管理 API
export const documentAPI = {
  getDocuments: () =>
    api.get('/admin/documents'),
    
  createDocument: (data: FormData | any) => {
    if (data instanceof FormData) {
      // 让 axios 自动设置 multipart 边界，避免后端 request.files 为空
      return api.post('/admin/documents', data);
    } else {
      return api.post('/admin/documents', data);
    }
  },
    
  deleteDocument: (docId: number) =>
    api.delete(`/admin/documents/${docId}`),
};

// Token 管理 API
export const tokenAPI = {
  getTokens: () =>
    api.get('/admin/tokens'),
    
  createToken: (tokenData: any) =>
    api.post('/admin/tokens', tokenData),
    
  updateTokenStatus: (tokenId: number, isActive: boolean) =>
    api.patch(`/admin/tokens/${tokenId}/status`, { isActive }),
    
  deleteToken: (tokenId: number) =>
    api.delete(`/admin/tokens/${tokenId}`),
};

// 聊天相关 API
export const chatAPI = {
  // 旧的简单接口（保留兼容）
  sendMessage: (message: string) => api.post('/chat/message', { message }),
  getChatHistory: () => api.get('/chat/history'),
  // 新的多会话接口
  listSessions: () => api.get('/chat/sessions'),
  createSession: (title?: string) => api.post('/chat/sessions', title ? { title } : {}),
  deleteSession: (sessionId: number) => api.delete(`/chat/sessions/${sessionId}`),
  updateSession: (sessionId: number, title: string) => api.patch(`/chat/sessions/${sessionId}`, { title }),
  getMessages: (sessionId: number) => api.get(`/chat/sessions/${sessionId}/messages`),
  postMessage: (sessionId: number, message: string) => api.post(`/chat/sessions/${sessionId}/messages`, { message }),
  streamMessage: (sessionId: number, message: string) => {
    // 返回 EventSource-like 需要前端单独实现，用 fetch + ReadableStream 方式
    return fetch(`${api.defaults.baseURL}/chat/sessions/${sessionId}/messages/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
      },
      body: JSON.stringify({ message })
    });
  },
};

// 系统状态 API
export const systemAPI = {
  getStatus: () =>
    api.get('/system/status'),
  getDashboardSummary: () =>
    api.get('/dashboard/summary'),
};

export default api;
