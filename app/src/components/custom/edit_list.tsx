'use client'
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { GripVertical, Plus } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/app/src/components/ui/button';
import LoadingScreen from '@/app/src/sections/loading';
import { updateFields } from '@/app/src/service/firebase';
import type { AppDispatch } from '@/app/src/store/store';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

export type PanelProps<T> = {
    item: T;
    active: boolean;
    onDirtyChange: (id: string, dirty: boolean) => void;
    onDeleted: () => void;
};

type EditListProps<T> = {
    adminOnly?: boolean;
    // what one item is called, like "project"
    noun: string;
    label: string;
    // next to the add button
    actions?: React.ReactNode;
    items: T[];
    // has to be defined outside of the component, a new function would load again
    load: (dispatch: AppDispatch) => Promise<unknown>;
    createDraft: (id: string) => T;
    describe: (item: T) => { title: string, details?: string };
    renderPanel: (props: PanelProps<T>) => React.ReactNode;
    // makes the list sortable, items have to come in the order they're shown on the site
    reorder?: {
        firebaseCollection: string;
        // headings to drag between, with the group an item is in
        groups?: string[];
        groupOf?: (item: T) => number;
        // dropping something in a full one swaps it with what's there
        maxPerGroup?: number;
        // the fields that store a position
        position: (index: number, group: number) => Partial<T>;
        show: (items: T[]) => void;
    };
};

// the headings are in the sorted list too, so what's under one belongs to it
const GROUP = 'group-';

function splitGroups(order: string[]) {
    const groups: string[][] = [[]];
    for (const id of order) {
        if (id.startsWith(GROUP)) groups.push([]);
        else groups.at(-1)!.push(id);
    }
    return groups;
}

const listClass = 'flex max-h-64 flex-col gap-1 overflow-y-auto md:max-h-none';
const groupClass = 'px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground';

function SortableRow({ id, name, onDrop, onMove, children }: {
    id: string;
    name: string;
    onDrop: () => void;
    onMove: (step: 1 | -1) => void;
    children: React.ReactNode;
}) {
    const controls = useDragControls();
    return (
        <Reorder.Item
            value={id}
            dragListener={false}
            dragControls={controls}
            onDragEnd={onDrop}
            className='group/row flex items-center rounded-md bg-background'
        >
            <button
                type='button'
                aria-label={`Move ${name}, use the up and down arrows`}
                title='Drag to move'
                // touch-none, or a phone scrolls the list instead
                className='flex h-9 shrink-0 cursor-grab touch-none items-center rounded-md px-0.5 text-muted-foreground/60 hover:text-foreground active:cursor-grabbing'
                onPointerDown={(event) => controls.start(event)}
                onKeyDown={(event) => {
                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                    event.preventDefault();
                    onMove(event.key === 'ArrowUp' ? -1 : 1);
                }}
            >
                <GripVertical className='size-4' />
            </button>
            <div className='min-w-0 flex-1'>{children}</div>
        </Reorder.Item>
    );
}

// the list on the left with one item open at a time
export default function EditList<T extends { id: string }>({
    adminOnly,
    noun,
    label,
    actions,
    items: saved,
    load,
    createDraft,
    describe,
    renderPanel,
    reorder,
}: EditListProps<T>) {
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const dispatch = useDispatch<AppDispatch>();
    const [draft, setDraft] = useState<T | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [dirtyIds, setDirtyIds] = useState<string[]>([]);
    // ids while something is being dragged
    const [dragOrder, setDragOrder] = useState<string[] | null>(null);

    useEffect(() => {
        if (authLoading) return;

        if (adminOnly && !user) {
            router.replace('/');
            return;
        }

        // the store starts with content from the last publish, editing that would overwrite newer changes
        load(dispatch).then(() => setStatus('ready'), () => setStatus('failed'));
    }, [user, authLoading, adminOnly, router, dispatch, load]);

    const onDirtyChange = useCallback((id: string, dirty: boolean) => {
        setDirtyIds(ids => [...ids.filter(other => other !== id), ...(dirty ? [id] : [])]);
        // the first one is open by default, keep it open when saving moves it in the list
        if (dirty) setSelectedId(selected => selected ?? id);
    }, []);

    if (status === 'loading') return <LoadingScreen />;
    if (status === 'failed') {
        return <main className='p-10 text-center text-muted-foreground'>Couldn't load this page, try refreshing.</main>;
    }

    const unsavedDraft = draft && !saved.some(item => item.id === draft.id) ? draft : null;
    const items = unsavedDraft ? [unsavedDraft, ...saved] : saved;
    const activeId = selectedId ?? items[0]?.id;

    function add() {
        if (unsavedDraft) {
            setSelectedId(unsavedDraft.id);
            return;
        }
        const id = crypto.randomUUID();
        setDraft(createDraft(id));
        setSelectedId(id);
    }

    const savedOrder = (reorder?.groups ?? ['']).flatMap((_, group) => [
        ...(group ? [GROUP + group] : []),
        ...saved.filter(item => (reorder?.groupOf?.(item) ?? 0) === group).map(item => item.id),
    ]);
    const order = dragOrder ?? savedOrder;

    async function saveOrder(next: string[], moved: string) {
        setDragOrder(null);
        if (!reorder || next.join() === savedOrder.join()) return;

        const full = splitGroups(next).find(ids => ids.length > (reorder.maxPerGroup ?? Infinity));
        if (full) {
            const place = full.indexOf(moved);
            const other = full[place + 1] ?? full[place - 1];
            next = savedOrder.map(id => id === moved ? other : id === other ? moved : id);
        }

        // the first one is open by default, moving it shouldn't open another
        setSelectedId(activeId);

        const positions = splitGroups(next).flatMap((ids, group) =>
            ids.map((id, index) => ({ id, fields: reorder.position(index, group) }))
        );

        reorder.show(positions.map(({ id, fields }) => ({ ...saved.find(item => item.id === id)!, ...fields })));
        try {
            await updateFields(reorder.firebaseCollection, positions);
        } catch (error) {
            console.error('Error saving order:', error);
            toast.error(`Couldn't save the order: ${error instanceof Error ? error.message : error}`);
            // back to what's really saved
            load(dispatch).catch(console.error);
        }
    }

    function renderRow(item: T) {
        const { title, details } = describe(item);
        return (
            <button
                type='button'
                aria-current={item.id === activeId}
                onClick={() => setSelectedId(item.id)}
                className={cn(
                    'w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-muted',
                    item.id === activeId && 'bg-muted'
                )}
            >
                <span className='flex items-center gap-2 font-medium'>
                    <span className='truncate'>{title || `New ${noun}`}</span>
                    {dirtyIds.includes(item.id) &&
                        <span className='ml-auto size-2 shrink-0 rounded-full bg-brand' role='img' aria-label='Unsaved changes' title='Unsaved changes' />
                    }
                </span>
                <span className='block truncate text-xs text-muted-foreground'>
                    {item === unsavedDraft ? 'Not saved yet' : details}
                </span>
            </button>
        );
    }

    return (
        <main className='container mx-auto grid items-start gap-8 px-6 py-6 md:grid-cols-[15rem_1fr] md:gap-12'>
            <nav
                aria-label={label}
                className='flex min-w-0 flex-col md:sticky md:top-[calc(var(--header-height,68px)+1.5rem)] md:max-h-[calc(100svh-var(--header-height,68px)-3rem)]'
            >
                <div className='mb-3 flex shrink-0 gap-2'>
                    <Button variant='outline' size='sm' className='flex-1' onClick={add}>
                        <Plus />
                        Add {noun}
                    </Button>
                    {actions}
                </div>
                {reorder ?
                    <Reorder.Group
                        axis='y'
                        values={order}
                        onReorder={setDragOrder}
                        className={listClass}
                        // the list scrolls and is sticky, without these rows slide around after scrolling
                        layoutScroll
                        layoutRoot
                    >
                        {unsavedDraft && <li>{renderRow(unsavedDraft)}</li>}
                        {reorder.groups && <li className={groupClass}>{reorder.groups[0]}</li>}
                        {order.map(id => {
                            const item = saved.find(item => item.id === id);
                            if (!item) {
                                return (
                                    <Reorder.Item key={id} value={id} drag={false} className={groupClass}>
                                        {reorder.groups?.[Number(id.slice(GROUP.length))]}
                                    </Reorder.Item>
                                );
                            }
                            return (
                                <SortableRow
                                    key={id}
                                    id={id}
                                    name={describe(item).title}
                                    onDrop={() => saveOrder(order, id)}
                                    onMove={(step) => {
                                        const from = order.indexOf(id);
                                        const to = from + step;
                                        if (to < 0 || to >= order.length) return;
                                        const next = [...order];
                                        [next[from], next[to]] = [next[to], next[from]];
                                        saveOrder(next, id);
                                    }}
                                >
                                    {renderRow(item)}
                                </SortableRow>
                            );
                        })}
                    </Reorder.Group>
                :
                    <ul className={listClass}>
                        {items.map(item => <li key={item.id}>{renderRow(item)}</li>)}
                    </ul>
                }
            </nav>

            <div className='min-w-0 max-w-3xl'>
                {/* all stay mounted so switching between them keeps unsaved changes */}
                {items.map(item =>
                    <Fragment key={item.id}>
                        {renderPanel({
                            item,
                            active: item.id === activeId,
                            onDirtyChange,
                            onDeleted: () => {
                                if (item.id === draft?.id) setDraft(null);
                                setSelectedId(null);
                            },
                        })}
                    </Fragment>
                )}
                {!items.length && <p className='text-muted-foreground'>Nothing here yet.</p>}
            </div>
        </main>
    );
}
