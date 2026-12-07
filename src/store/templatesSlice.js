import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { templatesApi } from '../api/client';

export const fetchTemplates = createAsyncThunk('templates/fetchList', async (params = {}) => {
  const res = await templatesApi.list(params);
  return res.items || [];
});

export const createTemplate = createAsyncThunk('templates/create', async (payload) => {
  return await templatesApi.create(payload);
});

export const importTemplates = createAsyncThunk('templates/import', async (payload) => {
  return await templatesApi.import(payload);
});

export const updateTemplate = createAsyncThunk('templates/update', async ({ id, payload }) => {
  return await templatesApi.update(id, payload);
});

export const duplicateTemplate = createAsyncThunk('templates/duplicate', async (id) => {
  return await templatesApi.duplicate(id);
});

export const deleteTemplate = createAsyncThunk('templates/delete', async (id) => {
  await templatesApi.remove(id);
  return id;
});

const templatesSlice = createSlice({
  name: 'templates',
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTemplates.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTemplates.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchTemplates.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to load templates';
      })
      .addCase(createTemplate.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(importTemplates.fulfilled, (state, action) => {
        const imported = action.payload?.items || [];
        if (imported.some((t) => t.isDefault)) {
          state.items.forEach((t) => {
            t.isDefault = false;
          });
        }
        state.items.push(...imported);
      })
      .addCase(updateTemplate.fulfilled, (state, action) => {
        if (action.payload.isDefault) {
          state.items.forEach((t) => {
            t.isDefault = false;
          });
        }
        const idx = state.items.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) state.items[idx] = action.payload;
      })
      .addCase(duplicateTemplate.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(deleteTemplate.fulfilled, (state, action) => {
        state.items = state.items.filter((t) => t.id !== action.payload);
      });
  },
});

export default templatesSlice.reducer;
