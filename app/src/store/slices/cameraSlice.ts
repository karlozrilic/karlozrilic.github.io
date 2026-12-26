import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { loadFirestore } from '@/lib/load_firestore';
import { Shot } from '@/app/src/types/camera/shot';
import { isVideoUrl } from '@/helpers/images';

interface CameraState {
    data: Shot[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
};

const initialState: CameraState = {
    data: [],
    status: 'idle',
    error: null,
};

// photos first, then videos
const inOrder = (shots: Shot[]) => [...shots].sort((first, second) =>
    Number(isVideoUrl(first.src)) - Number(isVideoUrl(second.src)) || first.order - second.order
);

export const fetchCamera = createAsyncThunk<Shot[], { all?: boolean } | void>('camera/fetchCamera', async (params) => {
    const { db, collection, getDocs } = await loadFirestore();
    const { all = false } = params ?? {};
    try {
        const snapshot = await getDocs(collection(db, 'camera'));
        return snapshot.docs.filter(doc => all || doc.data().show === true).map(doc => ({
            ...doc.data(),
            updated: doc.data().updated?.toDate().toISOString(),
            id: doc.id,
        }) as Shot);
    } catch (error) {
        console.error('Couldn\'t load the camera section:', error);
        throw error;
    }
});

const cameraSlice = createSlice({
    name: 'camera',
    initialState,
    reducers: {
        shotSaved(state, action: PayloadAction<Shot>) {
            state.data = inOrder([...state.data.filter(shot => shot.id !== action.payload.id), action.payload]);
        },
        shotsReordered(state, action: PayloadAction<Shot[]>) {
            state.data = inOrder(action.payload);
        },
        shotDeleted(state, action: PayloadAction<string>) {
            state.data = state.data.filter(shot => shot.id !== action.payload);
        },
    },
    extraReducers: (builder) => {
        builder
        .addCase(fetchCamera.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        })
        .addCase(fetchCamera.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.data = inOrder(action.payload);
        })
        .addCase(fetchCamera.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.error.message || 'Failed to fetch the camera section';
        });
    },
});

export const { shotSaved, shotsReordered, shotDeleted } = cameraSlice.actions;
export default cameraSlice.reducer;
