import { configureStore } from '@reduxjs/toolkit';
import documentsReducer from './documentsSlice';
import templatesReducer from './templatesSlice';
import assetsReducer from './assetsSlice';
import settingsReducer from './settingsSlice';
import editorReducer from './editorSlice';

export const store = configureStore({
  reducer: {
    documents: documentsReducer,
    templates: templatesReducer,
    assets: assetsReducer,
    settings: settingsReducer,
    editor: editorReducer,
  },
});
