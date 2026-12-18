import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { loadFirestore } from '@/lib/load_firestore';
import { FirebaseError } from 'firebase/app';
import { Technologies } from '@/app/src/types/technologies/technologies';

interface TechnologiesState {
    data: Technologies[];
    loading: boolean;
    loaded: boolean;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
};

const initialState: TechnologiesState = {
    data: [],
    loading: false,
    loaded: false,
    status: 'idle',
    error: null,
};

export type TechnologiesFetchParams = {
    all?: boolean;
};

export type TechnologiesHistoryFetchParams = {
    id?: string;
};

export const fetchTechnologies = createAsyncThunk<
    Technologies[],
    TechnologiesFetchParams | void
>('technologies/fetchTechnologies', async (params) => {
    const { db, collection, getDocs, query } = await loadFirestore();
    const { all = false } = params ?? {};
    let technologiesData: Technologies[] = [];
    
    try {
        const technologiesSnapshot = await getDocs(query(collection(db, 'technologies')));
        technologiesData = technologiesSnapshot.docs.map((doc) => {
            const data = doc.data() as Technologies;

            return {
                ...data,
                // only there once it was saved in the editor, and a Timestamp can't go into the page
                updated: doc.data().updated?.toDate().toISOString(),
                id: doc.ref.id
            } as Technologies;
        });
    } catch (error: unknown) {
        if (error instanceof FirebaseError) {
            console.error('FIRESTORE QUERY FAILED');
            console.error('code:', error.code);
            console.error('message:', error.message);
            console.error('customData:', error.customData);
        } else if (error instanceof Error) {
            console.error('UNKNOWN ERROR');
            console.error('name:', error.name);
            console.error('message:', error.message);
        } else {
            console.error('NON-ERROR THROWN:', error);
        }
        throw error;
    }

    return technologiesData;
});

const technologiesSlice = createSlice({
    name: 'technologies',
    initialState,
    reducers: {
        technologySaved(state, action: PayloadAction<Technologies>) {
            state.data = [...state.data.filter(technology => technology.id !== action.payload.id), action.payload];
        },
        technologiesReordered(state, action: PayloadAction<Technologies[]>) {
            state.data = action.payload;
        },
        technologyDeleted(state, action: PayloadAction<string>) {
            state.data = state.data.filter(technology => technology.id !== action.payload);
        },
    },
    extraReducers: (builder) => {
        builder
        .addCase(fetchTechnologies.pending, (state) => {
            state.loading = true;
            state.error = null;
            state.status = 'loading';
        })
        .addCase(fetchTechnologies.fulfilled, (state, action: PayloadAction<Technologies[]>) => {
            state.loading = false;
            state.loaded = true;
            state.status = 'succeeded';
            state.data = action.payload;
        })
        .addCase(fetchTechnologies.rejected, (state, action) => {
            state.loading = false;
            state.status = 'failed';
            state.error = action.error.message || 'Failed to fetch technologies';
        });
    },
});

export const { technologySaved, technologyDeleted, technologiesReordered } = technologiesSlice.actions;
export default technologiesSlice.reducer;
