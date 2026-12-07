import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('svg:')) {
    return url;
  }
  return `${API_BASE_URL}${url}`;
}

export const documentsApi = {
  list: (params) => apiClient.get('/api/documents', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/api/documents/${id}`).then((r) => r.data),
  create: (payload) => apiClient.post('/api/documents', payload).then((r) => r.data),
  update: (id, payload) => apiClient.put(`/api/documents/${id}`, payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/api/documents/${id}`).then((r) => r.data),
  duplicate: (id) => apiClient.post(`/api/documents/${id}/duplicate`).then((r) => r.data),
  versions: (id) => apiClient.get(`/api/documents/${id}/versions`).then((r) => r.data),
  switchTemplate: (id, payload) =>
    apiClient.post(`/api/documents/${id}/switch-template`, payload).then((r) => r.data),
  exportPdf: (id, payload) =>
    apiClient
      .post(`/api/documents/${id}/export/pdf`, payload, { responseType: 'blob' })
      .then((r) => r.data),
  exportDocx: (id, payload) =>
    apiClient
      .post(`/api/documents/${id}/export/docx`, payload, { responseType: 'blob' })
      .then((r) => r.data),
  exportHtml: (id, scope = 'all', download = true) =>
    apiClient
      .get(`/api/documents/${id}/export/html`, {
        params: { scope, download: download ? '1' : '0' },
        responseType: 'blob',
      })
      .then((r) => r.data),
};

export const templatesApi = {
  list: (params) => apiClient.get('/api/templates', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/api/templates/${id}`).then((r) => r.data),
  create: (payload) => apiClient.post('/api/templates', payload).then((r) => r.data),
  import: (payload) => apiClient.post('/api/templates/import', payload).then((r) => r.data),
  update: (id, payload) => apiClient.put(`/api/templates/${id}`, payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/api/templates/${id}`).then((r) => r.data),
  duplicate: (id) => apiClient.post(`/api/templates/${id}/duplicate`).then((r) => r.data),
  createDocument: (id, payload) =>
    apiClient.post(`/api/templates/${id}/create-document`, payload).then((r) => r.data),
};

export const assetsApi = {
  list: (params) => apiClient.get('/api/assets', { params }).then((r) => r.data),
  upload: (file, category) => {
    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    return apiClient
      .post('/api/assets/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  remove: (id) => apiClient.delete(`/api/assets/${id}`).then((r) => r.data),
};

export const settingsApi = {
  get: () => apiClient.get('/api/settings').then((r) => r.data),
  update: (payload) => apiClient.put('/api/settings', payload).then((r) => r.data),
};
