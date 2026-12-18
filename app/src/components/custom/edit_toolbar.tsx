'use client'
import { useEffect, useRef } from 'react';
import moment from 'moment';
import { Save, Trash } from 'lucide-react';
import { toast } from 'sonner';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger
} from '@/app/src/components/ui/alert-dialog';
import { Button } from '@/app/src/components/ui/button';
import { Spinner } from '@/app/src/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/app/src/components/ui/tooltip';
import { OldVersionLabel } from '@/app/src/components/custom/history_sheet';
import { formatDate } from '@/helpers/constants';
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';

type EditToolbarProps = {
    title: string;
    // empty for something that was never saved
    updatedAt?: string;
    isDirty: boolean;
    oldVersion: string | null;
    // only the visible editor should react to Ctrl+S
    active: boolean;
    submitting: boolean;
    setSubmitting: (submitting: boolean) => void;
    onSave: () => void;
    // shows a delete button next to Save
    onDelete?: () => Promise<unknown>;
    // more buttons, they go before Delete and Save
    children?: React.ReactNode;
};

export default function EditToolbar({
    title,
    updatedAt,
    isDirty,
    oldVersion,
    active,
    submitting,
    setSubmitting,
    onSave,
    onDelete,
    children,
}: EditToolbarProps) {
    useUnsavedWarning(isDirty);

    function save() {
        if (submitting) return;
        if (isDirty) onSave();
        else toast.info('No changes to save');
    }

    const saveRef = useRef(save);
    saveRef.current = save;
    useEffect(() => {
        if (!active) return;
        function onKeyDown(event: KeyboardEvent) {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                event.preventDefault();
                saveRef.current();
            }
        }
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [active]);

    async function handleDelete() {
        if (!onDelete) return;
        setSubmitting(true);
        try {
            await onDelete();
            toast.success(`${title} deleted`);
        } catch (error) {
            console.error('Error deleting:', error);
            toast.error(`Couldn't delete it: ${error instanceof Error ? error.message : error}`);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className='sticky top-(--header-height,68px) z-5 -mx-2 flex items-center gap-1 border-b bg-background/40 px-2 py-3 backdrop-blur-lg'>
            <div className='mr-auto min-w-0'>
                <h1 className='truncate text-lg font-semibold'>{title}</h1>
                <p className='text-xs text-muted-foreground' aria-live='polite'>
                    {isDirty && oldVersion ?
                        <OldVersionLabel date={oldVersion} />
                    : isDirty ?
                        'Unsaved changes'
                    : updatedAt ?
                        <span title={formatDate(new Date(updatedAt), { time: true })}>Saved {moment(updatedAt).fromNow()}</span>
                    : updatedAt === '' ?
                        'Not saved yet'
                    :
                        'Saved'
                    }
                </p>
            </div>

            {children}

            {onDelete &&
                <AlertDialog>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <AlertDialogTrigger asChild>
                                <Button variant='ghost' size='icon-sm' aria-label='Delete' disabled={submitting}>
                                    <Trash className='text-destructive' />
                                </Button>
                            </AlertDialogTrigger>
                        </TooltipTrigger>
                        <TooltipContent side='bottom'>
                            <p>Delete</p>
                        </TooltipContent>
                    </Tooltip>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Delete {title}?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Are you sure? You can't get it back after this.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction variant='destructive' onClick={handleDelete}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            }
            <Button size='sm' className='ml-2' onClick={save} disabled={!isDirty || submitting} title='Ctrl + S'>
                {submitting ? <Spinner /> : <Save />}
                Save
            </Button>
        </div>
    );
}
