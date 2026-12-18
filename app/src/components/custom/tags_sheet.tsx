'use client'
import { useState } from 'react';
import { Check, Lock, Pencil, Plus, Trash, X } from 'lucide-react';
import { toast } from 'sonner';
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
import { Button } from '@/app/src/components/ui/button';
import { Input } from '@/app/src/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/app/src/components/ui/sheet';
import { deleteTag, saveTag } from '@/app/src/service/firebase';
import { Project } from '@/app/src/types/project/project';
import { PRIVATE_TAG, type Tag } from '@/helpers/tags';

type TagsSheetProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    tags: Tag[];
    projects: Project[];
    // runs before anything is saved
    prepare: () => Promise<void>;
    onCreate: (name: string) => string | undefined;
    onRenamed: (tag: Tag) => void;
    // projects = all of them, without the tag
    onDeleted: (id: string, projects: Project[]) => void;
};

export default function TagsSheet({ open, onOpenChange, tags, projects, prepare, onCreate, onRenamed, onDeleted }: TagsSheetProps) {
    const [editing, setEditing] = useState<Tag | null>(null);
    const [toDelete, setToDelete] = useState<Tag | null>(null);
    const [saving, setSaving] = useState(false);
    const [newName, setNewName] = useState('');

    const countOf = (id: string) => projects.filter(project => project.tags.includes(id)).length;
    const onProjects = (id: string) => `${countOf(id)} ${countOf(id) === 1 ? 'project' : 'projects'}`;

    async function change(action: () => Promise<void>) {
        setSaving(true);
        try {
            await prepare();
            await action();
        } catch (error) {
            console.error('Error changing tag:', error);
            toast.error(`Couldn't change the tag: ${error instanceof Error ? error.message : error}`);
        } finally {
            setSaving(false);
        }
    }

    function add() {
        const name = newName.trim();
        if (!name) return;
        if (tags.some(tag => tag.name.toLowerCase() === name.toLowerCase())) {
            toast.error(`You already have a tag called ${name}`);
            return;
        }
        if (onCreate(name)) setNewName('');
    }

    function rename() {
        if (!editing || saving) return;
        const tag = { id: editing.id, name: editing.name.trim() };
        if (!tag.name || tags.some(({ id, name }) => id === tag.id && name === tag.name)) {
            setEditing(null);
            return;
        }
        if (tags.some(({ id, name }) => id !== tag.id && name.toLowerCase() === tag.name.toLowerCase())) {
            toast.error(`You already have a tag called ${tag.name}`);
            return;
        }
        change(async () => {
            await saveTag(tag);
            onRenamed(tag);
            setEditing(null);
            toast.success(`Renamed to ${tag.name}`);
        });
    }

    function remove({ id, name }: Tag) {
        change(async () => {
            const changed = projects
                .filter(project => project.tags.includes(id))
                .map(project => ({ ...project, tags: project.tags.filter(other => other !== id) }));
            await deleteTag(id, changed);
            onDeleted(id, projects.map(project => changed.find(other => other.id === project.id) ?? project));
            toast.success(`${name} deleted`);
        });
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(open) => {
                setEditing(null);
                setNewName('');
                onOpenChange(open);
            }}
        >
            <SheetContent
                className='w-11/12 gap-0'
                onEscapeKeyDown={(event) => {
                    // the first Escape only stops the renaming
                    if (!editing) return;
                    event.preventDefault();
                    setEditing(null);
                }}
            >
                <SheetHeader>
                    <SheetTitle>Tags</SheetTitle>
                    <SheetDescription>Changes here save right away, for all projects</SheetDescription>
                </SheetHeader>
                <form
                    className='flex gap-2 px-4 pb-3'
                    onSubmit={(event) => {
                        event.preventDefault();
                        add();
                    }}
                >
                    <Input
                        aria-label='Name of the new tag'
                        placeholder='New tag'
                        className='h-8 flex-1'
                        value={newName}
                        onChange={(event) => setNewName(event.target.value)}
                    />
                    <Button type='submit' variant='outline' size='sm' disabled={!newName.trim()}>
                        <Plus />
                        Add
                    </Button>
                </form>
                <ul className='flex flex-1 flex-col gap-1 overflow-y-auto px-4 pb-4'>
                    {tags.map(tag =>
                        <li key={tag.id} className='flex min-h-12 items-center gap-1'>
                            {editing?.id === tag.id ?
                                <>
                                    <Input
                                        autoFocus
                                        aria-label={`New name for ${tag.name}`}
                                        className='h-8 flex-1'
                                        value={editing.name}
                                        disabled={saving}
                                        onChange={(event) => setEditing({ id: tag.id, name: event.target.value })}
                                        onKeyDown={(event) => event.key === 'Enter' && rename()}
                                    />
                                    <Button variant='ghost' size='icon-sm' aria-label='Save name' disabled={saving} onClick={rename}>
                                        <Check />
                                    </Button>
                                    <Button variant='ghost' size='icon-sm' aria-label='Cancel' disabled={saving} onClick={() => setEditing(null)}>
                                        <X />
                                    </Button>
                                </>
                            :
                                <>
                                    <div className='min-w-0 flex-1 text-sm'>
                                        <p className='truncate font-medium'>{tag.name}</p>
                                        <p className='text-xs text-muted-foreground'>
                                            {onProjects(tag.id)}{tag.id === PRIVATE_TAG && ', zrilich.com needs this one'}
                                        </p>
                                    </div>
                                    <Button variant='ghost' size='icon-sm' aria-label={`Rename ${tag.name}`} disabled={saving} onClick={() => setEditing(tag)}>
                                        <Pencil />
                                    </Button>
                                    {tag.id === PRIVATE_TAG ?
                                        <Lock className='mx-2 size-4 text-muted-foreground' aria-hidden />
                                    :
                                        <Button variant='ghost' size='icon-sm' aria-label={`Delete ${tag.name}`} disabled={saving} onClick={() => setToDelete(tag)}>
                                            <Trash className='text-destructive' />
                                        </Button>
                                    }
                                </>
                            }
                        </li>
                    )}
                    {!tags.length && <li className='text-sm text-muted-foreground'>No tags yet.</li>}
                </ul>

                <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
                    <AlertDialogContent>
                        {toDelete &&
                            <AlertDialogHeader>
                                <AlertDialogTitle>Delete {toDelete.name}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    {countOf(toDelete.id) ?
                                        `Are you sure? It's on ${onProjects(toDelete.id)} and will be gone from there too.`
                                    :
                                        'Are you sure? No project uses it.'
                                    }
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                        }
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction variant='destructive' onClick={() => toDelete && remove(toDelete)}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </SheetContent>
        </Sheet>
    );
}
