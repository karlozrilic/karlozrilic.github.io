'use client';
import { useState } from 'react';
import { ChevronRightIcon, HistoryIcon, Trash } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/app/src/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/app/src/components/ui/tooltip';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle
} from '@/app/src/components/ui/alert-dialog';
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger
} from '@/app/src/components/ui/sheet';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/app/src/components/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/app/src/components/ui/empty';
import { Spinner } from '@/app/src/components/ui/spinner';
import { deleteHistory } from '@/app/src/service/firebase';
import { formatDate } from '@/helpers/constants';

// shown next to the title while an old version is open and not edited yet
export function OldVersionLabel({ date }: { date: string }) {
    return (
        <span className='font-medium text-foreground'>
            <span className='mr-1.5 inline-block size-2 rounded-full bg-brand' aria-hidden />
            <span className='sm:hidden'>Old version, {formatDate(new Date(date))}</span>
            <span className='max-sm:hidden'>Old version from {formatDate(new Date(date), { time: true })}, not saved</span>
        </span>
    );
}

export type HistoryItem = {
    id: string;
    archived_at: string;
};

type HistorySheetProps<T extends HistoryItem> = {
    firebaseCollection: string;
    id: string;
    fetchHistory: () => Promise<T[]>;
    renderContent: (item: T) => React.ReactNode;
    // puts a version into the editor, nothing is saved until Save
    onUse: (item: T) => void;
    isDirty: boolean;
    // archived_at of the version that's in the editor right now
    inUse?: string | null;
};

export default function HistorySheet<T extends HistoryItem>({ firebaseCollection, id, fetchHistory, renderContent, onUse, isDirty, inUse }: HistorySheetProps<T>) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [items, setItems] = useState<T[]>([]);
    // what the confirm dialog is about
    const [toDelete, setToDelete] = useState<T | 'all' | null>(null);
    // only set when using it would replace unsaved changes
    const [toUse, setToUse] = useState<T | null>(null);

    async function load() {
        setLoading(true);
        try {
            setItems(await fetchHistory());
            setFailed(false);
        } catch (error) {
            console.error(error);
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }

    function loadVersion(item: T) {
        onUse(item);
        setOpen(false);
        toast.info('Old version loaded. Save to keep it.');
    }

    async function confirmDelete() {
        if (!toDelete) return;
        const all = toDelete === 'all';
        setLoading(true);
        try {
            await deleteHistory({ firebaseCollection, id, history_id: all ? undefined : toDelete.id });
            toast.success(all ? 'History cleared' : 'Version deleted');
        } catch (error) {
            console.error(error);
            toast.error(`Couldn't delete it: ${error instanceof Error ? error.message : error}`);
        }
        await load();
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(open) => {
                setOpen(open);
                if (open) load();
            }}
        >
            <Tooltip>
                <TooltipTrigger asChild>
                    <SheetTrigger asChild>
                        <Button variant='ghost' size='icon-sm' aria-label='History'>
                            <HistoryIcon />
                        </Button>
                    </SheetTrigger>
                </TooltipTrigger>
                <TooltipContent side='bottom'>
                    <p>History</p>
                </TooltipContent>
            </Tooltip>
            <SheetContent className='w-11/12 gap-0 lg:max-w-lg'>
                <SheetHeader>
                    <SheetTitle>History</SheetTitle>
                    <SheetDescription>Your older versions</SheetDescription>
                </SheetHeader>
                {loading ?
                    <div className='flex w-full h-full justify-center items-center'>
                        <Spinner className='size-8' />
                    </div>
                :
                    <div className='grid flex-1 auto-rows-min gap-1 px-4 overflow-auto'>
                        {items.map(item => {
                            const date = formatDate(new Date(item.archived_at), { time: true });
                            return (
                                <Collapsible key={item.id} className='min-w-0'>
                                    <div className='flex items-center gap-1'>
                                        <CollapsibleTrigger asChild>
                                            <Button variant='ghost' size='sm' className='group flex-1 justify-start'>
                                                <ChevronRightIcon className='transition-transform group-data-[state=open]:rotate-90' />
                                                {date}
                                            </Button>
                                        </CollapsibleTrigger>
                                        <Button
                                            variant='outline'
                                            size='sm'
                                            aria-label={item.archived_at === inUse ? `Version from ${date} is in use` : `Use version from ${date}`}
                                            disabled={item.archived_at === inUse}
                                            onClick={() => isDirty ? setToUse(item) : loadVersion(item)}
                                        >
                                            {item.archived_at === inUse ? 'In use' : 'Use'}
                                        </Button>
                                        <Button
                                            variant='ghost'
                                            size='icon-sm'
                                            aria-label={`Delete version from ${date}`}
                                            onClick={() => setToDelete(item)}
                                        >
                                            <Trash className='text-destructive' />
                                        </Button>
                                    </div>
                                    <CollapsibleContent
                                        className='
                                            overflow-hidden
                                            data-[state=closed]:animate-collapsible-up
                                            data-[state=open]:animate-collapsible-down
                                            mt-1 ml-5
                                        '
                                    >
                                        {renderContent(item)}
                                    </CollapsibleContent>
                                </Collapsible>
                            );
                        })}
                        {!items.length &&
                            <Empty>
                                <EmptyHeader>
                                    <EmptyMedia variant='icon'>
                                        <HistoryIcon />
                                    </EmptyMedia>
                                    <EmptyTitle>{failed ? 'Couldn\'t load history' : 'Nothing here yet'}</EmptyTitle>
                                    <EmptyDescription>
                                        {failed ? 'Close this and try again.' : 'Save a change and the old version will show up here.'}
                                    </EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        }
                    </div>
                }
                <SheetFooter>
                    <SheetClose asChild>
                        <Button variant='outline'>Close</Button>
                    </SheetClose>
                    {items.length > 0 &&
                        <Button variant='destructive' disabled={loading} onClick={() => setToDelete('all')}>Clear history</Button>
                    }
                </SheetFooter>

                <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>{toDelete === 'all' ? 'Delete all old versions?' : 'Delete this version?'}</AlertDialogTitle>
                            <AlertDialogDescription>
                                {toDelete === 'all' || !toDelete ?
                                    'Are you sure? Only the current version will be left.'
                                :
                                    `Are you sure? You can't get the one from ${formatDate(new Date(toDelete.archived_at), { time: true })} back after this.`
                                }
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction variant='destructive' onClick={confirmDelete}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

                <AlertDialog open={toUse !== null} onOpenChange={(open) => !open && setToUse(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Use this version?</AlertDialogTitle>
                            <AlertDialogDescription>
                                You haven't saved your changes, and this will replace them.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => toUse && loadVersion(toUse)}>Use it</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </SheetContent>
        </Sheet>
    );
}
