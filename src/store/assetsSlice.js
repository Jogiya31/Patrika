import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { assetsApi } from '../api/client';

export const fetchAssets = createAsyncThunk('assets/fetchList', async (params = {}) => {
  const res = await assetsApi.list(params);
  return res.items || [];
});

export const uploadAsset = createAsyncThunk('assets/upload', async ({ file, category }) => {
  return await assetsApi.upload(file, category);
});

export const deleteAsset = createAsyncThunk('assets/delete', async (id) => {
  await assetsApi.remove(id);
  return id;
});

const assetsSlice = createSlice({
  name: 'assets',
  initialState: {
    items: [],
    loading: false,
    uploading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAssets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAssets.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to load assets';
      })
      .addCase(uploadAsset.pending, (state) => {
        state.uploading = true;
        state.error = null;
      })
      .addCase(uploadAsset.fulfilled, (state, action) => {
        state.uploading = false;
        state.items.unshift(action.payload);
      })
      .addCase(uploadAsset.rejected, (state, action) => {
        state.uploading = false;
        state.error = action.error.message || 'Asset upload failed';
      })
      .addCase(deleteAsset.fulfilled, (state, action) => {
        state.items = state.items.filter((a) => a.id !== action.payload);
      });
  },
});

export default assetsSlice.reducer;
