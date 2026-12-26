import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { loadFirestore } from '@/lib/load_firestore';
import type { Timestamp } from 'firebase/firestore';
import { FirebaseError } from 'firebase/app';
import { readTags } from '@/helpers/tags';
import { Project } from '@/app/src/types/project/project';

interface ProjectState {
    data: Project[];
    loading: boolean;
    loaded: boolean;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
};

const initialState: ProjectState = {
    data: [],
    loading: false,
    loaded: false,
    status: 'idle',
    error: null,
};

export type ProjectFetchParams = {
    all?: boolean;
};

export type ProjectHistoryFetchParams = {
    id?: string;
};

export const fetchProjects = createAsyncThunk<
    Project[],
    ProjectFetchParams | void
>('project/fetchProjects', async (params) => {
    const { db, collection, getDocs, orderBy, query } = await loadFirestore();
    const { all = false } = params ?? {};
    let projectsData: Project[] = [];

    try {
        const projectsSnapshot = await getDocs(query(collection(db, 'projects'), orderBy('order_no', 'asc')));
        // filtered here because where('show') + orderBy('order_no') would need a composite index
        projectsData = projectsSnapshot.docs.filter(doc => all || doc.data().show === true).map(doc => {
            const data = doc.data() as
                Omit<Project, 'updated'> & 
                {
                    updated: Timestamp;
                };

            return {
                ...data,
                tags: readTags(data.tags),
                updated: data.updated.toDate().toISOString(),
                id: doc.ref.id
            } as Project;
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
    
    return projectsData;
});

const projectsSlice = createSlice({
    name: 'projects',
    initialState,
    reducers: {
        projectSaved(state, action: PayloadAction<Project>) {
            state.data = [...state.data.filter(project => project.id !== action.payload.id), action.payload]
                .sort((first, second) => first.order_no - second.order_no);
        },
        projectsChanged(state, action: PayloadAction<Project[]>) {
            state.data = action.payload;
        },
        projectDeleted(state, action: PayloadAction<string>) {
            state.data = state.data.filter(project => project.id !== action.payload);
        },
    },
    extraReducers: (builder) => {
        builder
        .addCase(fetchProjects.pending, (state) => {
            state.loading = true;
            state.error = null;
            state.status = 'loading';
        })
        .addCase(fetchProjects.fulfilled, (state, action: PayloadAction<Project[]>) => {
            state.loading = false;
            state.loaded = true;
            state.status = 'succeeded';
            state.data = action.payload;
        })
        .addCase(fetchProjects.rejected, (state, action) => {
            state.loading = false;
            state.status = 'failed';
            state.error = action.error.message || 'Failed to fetch projects';
        });
    },
});

export const { projectSaved, projectDeleted, projectsChanged } = projectsSlice.actions;
export default projectsSlice.reducer;
