import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { documentsApi } from '../api/client';

export const fetchDocuments = createAsyncThunk('documents/fetchList', async (params = {}) => {
  return await documentsApi.list(params);
});

export const createDocument = createAsyncThunk('documents/create', async (payload) => {
  return await documentsApi.create(payload);
});

export const duplicateDocument = createAsyncThunk('documents/duplicate', async (id) => {
  return await documentsApi.duplicate(id);
});

export const deleteDocument = createAsyncThunk('documents/delete', async (id) => {
  await documentsApi.remove(id);
  return id;
});

const documentsSlice = createSlice({
  name: 'documents',
  initialState: {
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDocuments.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.items || [];
        state.total = action.payload.total || 0;
        state.page = action.payload.page || 1;
        state.pageSize = action.payload.pageSize || 10;
        state.totalPages = action.payload.totalPages || 1;
      })
      .addCase(fetchDocuments.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to load documents';
      })
      .addCase(duplicateDocument.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
        state.total += 1;
      })
      .addCase(deleteDocument.fulfilled, (state, action) => {
        state.items = state.items.filter((d) => d.id !== action.payload);
        state.total = Math.max(0, state.total - 1);
      });
  },
});

export default documentsSlice.reducer;
