import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { loadFirestore } from '@/lib/load_firestore';
import type { Tag } from '@/helpers/tags';

export const fetchTags = createAsyncThunk('tags/fetchTags', async () => {
    const { db, collection, getDocs } = await loadFirestore();
    const snapshot = await getDocs(collection(db, 'project_tags'));
    return snapshot.docs.map((doc): Tag => ({ id: doc.id, name: doc.data().name }));
});

const tagsSlice = createSlice({
    name: 'tags',
    initialState: { data: [] as Tag[] },
    reducers: {
        tagSaved(state, action: PayloadAction<Tag>) {
            state.data = [...state.data.filter(tag => tag.id !== action.payload.id), action.payload];
        },
        tagDeleted(state, action: PayloadAction<string>) {
            state.data = state.data.filter(tag => tag.id !== action.payload);
        },
    },
    extraReducers: (builder) => {
        builder.addCase(fetchTags.fulfilled, (state, action) => {
            state.data = action.payload;
        });
    },
});

export const { tagSaved, tagDeleted } = tagsSlice.actions;
export default tagsSlice.reducer;
