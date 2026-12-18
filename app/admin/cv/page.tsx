'use client';
import LatexEditor from '@/app/src/components/custom/latex_editor';
import LatexPdfPreview from '@/app/src/components/custom/latex_pdf_preview';
import HistorySheet, { OldVersionLabel, type HistoryItem } from '@/app/src/components/custom/history_sheet';
import { Button } from '@/app/src/components/ui/button';
import { Spinner } from '@/app/src/components/ui/spinner';
import LoadingScreen from '@/app/src/sections/loading';
import { addOrUpdateCollection, getHistory } from '@/app/src/service/firebase';
import { fetchCV, setCV } from '@/app/src/store/slices/CVSlice';
import { AppDispatch } from '@/app/src/store/store';
import { useAuth } from '@/hooks/useAuth';
import { useLatexPreview } from '@/hooks/useLatexPreview';
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';
import { cn } from '@/lib/utils';
import { Download, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';

const pdfStatus = {
    idle: { text: 'No PDF yet', className: '' },
    compiling: { text: 'Building PDF...', className: '' },
    ok: { text: 'PDF is ready', className: 'text-green-600 dark:text-green-500' },
    error: { text: 'PDF is broken', className: 'text-destructive' },
};

export default function CV() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const dispatch = useDispatch<AppDispatch>();
    // text to put into the editor, a new object each time so the same version can be loaded twice
    const [loadedDoc, setLoadedDoc] = useState<{ text: string, archived_at?: string } | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [source, setSource] = useState('');
    const [savedSource, setSavedSource] = useState('');
    const [saving, setSaving] = useState(false);
    const [showLog, setShowLog] = useState(false);
    const [phoneView, setPhoneView] = useState<'code' | 'pdf'>('code');
    const { url, log, status } = useLatexPreview(source);

    const isDirty = source !== savedSource;
    useUnsavedWarning(isDirty);
    // editing an old version makes it a new one
    const oldVersion = isDirty && source === loadedDoc?.text ? loadedDoc.archived_at : undefined;

    useEffect(() => {
        if (authLoading) return;
        if (!user) {
            router.replace('/');
            return;
        }

        // the store starts with the CV from the last publish, editing that would overwrite newer changes
        dispatch(fetchCV()).unwrap().then(
            (cv) => {
                const text = cv ?? '';
                setSource(text);
                setSavedSource(text);
                setLoadedDoc({ text });
            },
            () => setLoadFailed(true)
        );
    }, [user, authLoading, router, dispatch]);

    // a failed build opens the log, a good one closes it again
    useEffect(() => {
        if (status === 'error') setShowLog(true);
        if (status === 'ok') setShowLog(false);
    }, [status]);

    async function save() {
        if (!loadedDoc || saving) return;
        if (!isDirty) {
            toast.info('No changes to save');
            return;
        }
        setSaving(true);
        try {
            await addOrUpdateCollection({
                firebaseCollection: 'latex_cv',
                id: 'cv',
                data: { content: source },
            });
            setSavedSource(source);
            dispatch(setCV(source));
            if (status === 'error') toast.warning('CV saved, but the PDF is broken. Fix it before you publish.');
            else toast.success('CV saved');
        } catch (error) {
            console.error(error);
            toast.error(`Couldn't save: ${error instanceof Error ? error.message : error}`);
        } finally {
            setSaving(false);
        }
    }

    const saveRef = useRef(save);
    saveRef.current = save;
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                event.preventDefault();
                saveRef.current();
            }
        }
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    if (loadFailed) {
        return <main className='p-10 text-center text-muted-foreground'>Couldn't load the CV, try refreshing.</main>;
    }
    if (!loadedDoc) return <LoadingScreen />;

    return (
        <main className='flex h-[calc(100svh-var(--header-height,68px))] flex-col'>
            <div className='flex flex-wrap items-center gap-1 border-b px-4 py-2'>
                <div className='mr-auto'>
                    <h1 className='font-semibold'>CV</h1>
                    <p className='text-xs text-muted-foreground' aria-live='polite'>
                        {oldVersion ? <OldVersionLabel date={oldVersion} /> : isDirty ? 'Unsaved changes' : 'Saved'}, <span className={pdfStatus[status].className}>{pdfStatus[status].text}</span>
                    </p>
                </div>
                <Button variant='ghost' size='sm' aria-pressed={showLog} onClick={() => setShowLog(show => !show)}>
                    {showLog ? 'Hide log' : 'Log'}
                </Button>
                <HistorySheet
                    firebaseCollection='latex_cv'
                    id='cv'
                    fetchHistory={() => getHistory<HistoryItem & { content: string }>('latex_cv', 'cv')}
                    isDirty={isDirty}
                    inUse={oldVersion}
                    onUse={(item) => setLoadedDoc({ text: item.content, archived_at: item.archived_at })}
                    renderContent={(item) =>
                        <pre className='mb-3 max-h-80 overflow-auto rounded-md border p-3 text-xs'>{item.content}</pre>
                    }
                />
                <Button variant='outline' size='sm' className='ml-1' disabled={status !== 'ok'} asChild={status === 'ok'}>
                    {status === 'ok' && url ?
                        <a href={url} download='Karlo_Zrilic_CV.pdf'><Download /><span className='max-sm:sr-only'>Download</span></a>
                    :
                        <><Download /><span className='max-sm:sr-only'>Download</span></>
                    }
                </Button>
                <Button size='sm' className='ml-1' disabled={!isDirty || saving} onClick={save} title='Ctrl + S'>
                    {saving ? <Spinner /> : <Save />}
                    Save
                </Button>
                <div className='mt-1 grid w-full grid-cols-2 gap-1 rounded-md bg-muted p-1 md:hidden' role='group' aria-label='View'>
                    {(['code', 'pdf'] as const).map(view =>
                        <button
                            key={view}
                            type='button'
                            aria-pressed={phoneView === view}
                            onClick={() => setPhoneView(view)}
                            className={cn('rounded-sm py-1 text-sm', phoneView === view ? 'bg-background shadow-sm' : 'text-muted-foreground')}
                        >
                            {view === 'code' ? 'Code' : 'PDF'}
                        </button>
                    )}
                </div>
            </div>
            <div className='grid min-h-0 flex-1 grid-rows-1 md:grid-cols-2'>
                <div className={cn('min-h-0 min-w-0 overflow-hidden md:border-r', phoneView !== 'code' && 'max-md:hidden')}>
                    <LatexEditor doc={loadedDoc} onChange={setSource} />
                </div>
                <div className={cn('min-h-0 min-w-0', phoneView !== 'pdf' && 'max-md:hidden')}>
                    <LatexPdfPreview url={url} log={log} status={status} showLog={showLog} />
                </div>
            </div>
        </main>
    );
}
