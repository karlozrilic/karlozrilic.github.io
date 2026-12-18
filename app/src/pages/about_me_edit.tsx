'use client'

import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { fetchAboutMe, fetchAboutMeHistory } from '@/app/src/store/slices/aboutMeSlice';
import EditorWrapper from '@/app/src/wrappers/editor_wrapper';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/app/src/store/store';
import LoadingScreen from '@/app/src/sections/loading';

export default function AboutMeEdit({ adminOnly }: { adminOnly?: boolean }) {
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const dispatch = useDispatch<AppDispatch>();
    const aboutMe = useSelector((state: RootState) => state.aboutMe.data);

    useEffect(() => {
        if (authLoading) return;

        if (adminOnly && !user) {
            router.replace('/');
            return;
        }

        // the store starts with content from the last publish, editing that would overwrite newer changes
        dispatch(fetchAboutMe()).unwrap().then(() => setStatus('ready'), () => setStatus('failed'));
    }, [user, authLoading, adminOnly, router, dispatch]);

    if (status === 'loading') return <LoadingScreen />;
    if (status === 'failed') {
        return <main className='p-10 text-center text-muted-foreground'>Couldn't load the text, try refreshing.</main>;
    }

    return (
        <main className='mx-auto max-w-3xl px-6 py-6'>
            <EditorWrapper
                title='About me'
                firebaseCollection='about_me'
                id='main'
                initialContent={aboutMe?.jsonBlocks || null}
                updatedAt={aboutMe?.updated}
                fetchHistoryFunction={() => dispatch(fetchAboutMeHistory()).unwrap()}
                onSaved={() => dispatch(fetchAboutMe())}
            />
        </main>
    );
}
