import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { loadFirestore } from '@/lib/load_firestore';
import type { QueryConstraint, Timestamp } from 'firebase/firestore';
import { FirebaseError } from 'firebase/app';
import { Experience } from '@/app/src/types/experience/experience';
import { ExperienceHistory } from '@/app/src/types/experience/experience_history';

type ExperiencesState = {
    data: Experience[];
    loading: boolean;
    loaded: boolean;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
};

const initialState: ExperiencesState = {
    data: [],
    loading: false,
    loaded: false,
    status: 'idle',
    error: null,
};

type ExperienceHistoryState = {
    data: ExperienceHistory[];
    loading: boolean;
    loaded: boolean;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
};

const initialHistoryState: ExperienceHistoryState = {
    data: [],
    loading: false,
    loaded: false,
    status: 'idle',
    error: null,
};

export type ExperiencesFetchParams = {
    all?: boolean;
};

export type ExperienceFetchParams = {
    id: string;
};

export type ExperienceHistoryFetchParams = {
    id?: string;
};

export const fetchExperiences = createAsyncThunk<
    Experience[],
    ExperiencesFetchParams | void
>('experience/fetchExperiences', async (params) => {
    const { db, collection, getDocs, orderBy, query, where } = await loadFirestore();
    const { all = false } = params ?? {};
    let experiencesData: Experience[] = [];

    try {
        const experiencesSnapshot = await getDocs(
            query(
                collection(db, 'experience'),
                orderBy('start_date', 'desc')
            )
        );
        experiencesData = experiencesSnapshot.docs.map(doc => {
            const data = doc.data() as
                Omit<Experience, 'start_date'> & 
                Omit<Experience, 'end_date'> & 
                Omit<Experience, 'updated'> & 
                {
                    start_date: Timestamp;
                    end_date: Timestamp;
                    updated: Timestamp;
                };

            return {
                ...data,
                start_date: data.start_date.toDate().toISOString(),
                end_date: data.end_date?.toDate().toISOString() ?? null,
                updated: data.updated.toDate().toISOString(),
                id: doc.ref.id
            } as Experience;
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
    
    return experiencesData;
});

export const fetchExperiencesHistory = createAsyncThunk<
    ExperienceHistory[],
    ExperienceHistoryFetchParams | void
>('experience/fetchExperiencesHistory', async (params) => {
    const { db, collection, getDocs, orderBy, query, where } = await loadFirestore();
    const { id } = params ?? {};
    if (!id) return [];
    let experiencesData: ExperienceHistory[] = [];

    try {
        const experiencesSnapshot = await getDocs(
            query(
                collection(db, 'experience', id, 'history'),
                orderBy('archived_at', 'desc')
            )
        );
        experiencesData = experiencesSnapshot.docs.map(doc => {
            const data = doc.data() as
                Omit<ExperienceHistory, 'start_date'> & 
                Omit<ExperienceHistory, 'end_date'> & 
                Omit<Experience, 'updated'> &
                Omit<Experience, 'archived_at'> & 
                {
                    start_date: Timestamp;
                    end_date: Timestamp;
                    updated: Timestamp;
                    archived_at: Timestamp;
                };

            return {
                ...data,
                start_date: data.start_date.toDate().toISOString(),
                end_date: data.end_date?.toDate().toISOString() ?? null,
                updated: data.updated.toDate().toISOString(),
                archived_at: data.archived_at.toDate().toISOString(),
                id: doc.ref.id
            } as ExperienceHistory;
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
    
    return experiencesData;
});

const experiencesSlice = createSlice({
    name: 'experiences',
    initialState,
    reducers: {
        // updates one entry without a refetch, which would cover the editor with the loading screen
        experienceSaved(state, action: PayloadAction<Experience>) {
            state.data = [...state.data.filter(experience => experience.id !== action.payload.id), action.payload]
                .sort((first, second) => second.start_date.localeCompare(first.start_date));
        },
        experienceDeleted(state, action: PayloadAction<string>) {
            state.data = state.data.filter(experience => experience.id !== action.payload);
        },
    },
    extraReducers: (builder) => {
        builder
        .addCase(fetchExperiences.pending, (state) => {
            state.loading = true;
            state.error = null;
            state.status = 'loading';
        })
        .addCase(fetchExperiences.fulfilled, (state, action: PayloadAction<Experience[]>) => {
            state.loading = false;
            state.loaded = true;
            state.status = 'succeeded';
            state.data = action.payload;
        })
        .addCase(fetchExperiences.rejected, (state, action) => {
            state.loading = false;
            state.status = 'failed';
            state.error = action.error.message || 'Failed to fetch experience';
        });
    },
});

const experienceHistorySlice = createSlice({
    name: 'experience_history',
    initialState: initialHistoryState,
    reducers: {},
    extraReducers: (builder) => {
        builder
        .addCase(fetchExperiencesHistory.pending, (state) => {
            state.loading = true;
            state.error = null;
            state.status = 'loading';
        })
        .addCase(fetchExperiencesHistory.fulfilled, (state, action: PayloadAction<ExperienceHistory[]>) => {
            state.loading = false;
            state.loaded = true;
            state.status = 'succeeded';
            state.data = action.payload;
        })
        .addCase(fetchExperiencesHistory.rejected, (state, action) => {
            state.loading = false;
            state.status = 'failed';
            state.error = action.error.message || 'Failed to fetch experience';
        });
    },
});

export const { experienceSaved, experienceDeleted } = experiencesSlice.actions;
export const experiencesReducer = experiencesSlice.reducer;
export const experiencesHistoryReducer = experienceHistorySlice.reducer;