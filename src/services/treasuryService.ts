import api from './api';

const A = '/api/admin';
const d = (p: Promise<any>) => p.then((r) => r.data.data);

export const treasuryService = {
  dashboard: () => d(api.get(`${A}/dashboard`)),

  accounts: () => d(api.get(`${A}/accounts`)),
  createAccount: (body: any) => d(api.post(`${A}/accounts`, body)),
  updateAccount: (id: string, body: any) => d(api.put(`${A}/accounts/${id}`, body)),
  deleteAccount: (id: string) => d(api.delete(`${A}/accounts/${id}`)),

  categories: () => d(api.get(`${A}/categories`)),

  transactions: (params: any) => d(api.get(`${A}/transactions`, { params })),
  createTransaction: (body: any) => d(api.post(`${A}/transactions`, body)),
  updateTransaction: (id: string, body: any) => d(api.put(`${A}/transactions/${id}`, body)),
  deleteTransaction: (id: string) => d(api.delete(`${A}/transactions/${id}`)),
  suggestCategory: (body: any) => d(api.post(`${A}/transactions/suggest-category`, body)),
  importPreview: (csv: string) => d(api.post(`${A}/transactions/import/preview`, { csv })),
  importCommit: (account: string, rows: any[]) => d(api.post(`${A}/transactions/import`, { account, rows })),

  forecast: () => d(api.get(`${A}/forecast`)),
  forecastItems: () => d(api.get(`${A}/forecast/items`)),
  createForecastItem: (body: any) => d(api.post(`${A}/forecast/items`, body)),
  updateForecastItem: (id: string, body: any) => d(api.put(`${A}/forecast/items/${id}`, body)),
  deleteForecastItem: (id: string) => d(api.delete(`${A}/forecast/items/${id}`)),

  payments: (params: any) => d(api.get(`${A}/payments`, { params })),
  createPayment: (body: any) => d(api.post(`${A}/payments`, body)),
  updatePayment: (id: string, body: any) => d(api.put(`${A}/payments/${id}`, body)),
  deletePayment: (id: string) => d(api.delete(`${A}/payments/${id}`)),
  approvePayment: (id: string) => d(api.patch(`${A}/payments/${id}/approve`)),
  rejectPayment: (id: string) => d(api.patch(`${A}/payments/${id}/reject`)),
  payPayment: (id: string) => d(api.patch(`${A}/payments/${id}/pay`)),
  checkPayment: (body: any) => d(api.post(`${A}/ai/check-payment`, body)),

  reportSummary: (params: any) => d(api.get(`${A}/reports/summary`, { params })),
  async exportCsv(params: any) {
    const res = await api.get(`${A}/reports/export`, { params, responseType: 'blob' });
    return res.data as Blob;
  },

  alerts: () => d(api.get(`${A}/ai/alerts`)),
  anomalies: () => d(api.get(`${A}/ai/anomalies`)),

  users: () => d(api.get(`${A}/users`)),
  createUser: (body: any) => d(api.post(`${A}/users`, body)),
  updateUser: (id: string, body: any) => d(api.patch(`${A}/users/${id}`, body)),

  settings: () => d(api.get(`${A}/settings`)),
  saveSettings: (body: any) => d(api.put(`${A}/settings`, body)),
};
