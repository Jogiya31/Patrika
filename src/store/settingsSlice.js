import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { settingsApi } from '../api/client';

export const fetchSettings = createAsyncThunk('settings/fetch', async () => {
  return await settingsApi.get();
});

export const saveSettings = createAsyncThunk('settings/save', async (payload) => {
  return await settingsApi.update(payload);
});

const settingsSlice = createSlice({
  name: 'settings',
  initialState: {
    data: {
      organizationName: 'Data Analytics Informatics Division',
      organizationNameHi: 'डेटा एनालिटिक्स इंफॉर्मेटिक्स डिवीजन',
      phone: '011-24305708',
      email: 'nic-davd@nic.in',
      defaultLanguageMode: 'bilingual',
      defaultPageSize: 'A4',
      autosaveIntervalMs: 2000,
      pdfDpi: 300,
      enableAuditLogging: true,
      customGradientPresets: [],
      auditLogs: [],
    },
    loading: false,
    saving: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSettings.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.data = action.payload;
      })
      .addCase(saveSettings.pending, (state) => {
        state.saving = true;
      })
      .addCase(saveSettings.fulfilled, (state, action) => {
        state.saving = false;
        state.data = action.payload;
      })
      .addCase(saveSettings.rejected, (state, action) => {
        state.saving = false;
        state.error = action.error.message || 'Failed to save settings';
      });
  },
});

export default settingsSlice.reducer;
