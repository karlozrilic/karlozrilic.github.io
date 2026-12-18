'use client';

import { BlockNoteEditor, PartialBlock } from '@blocknote/core';
import { addOrUpdateCollection } from '@/app/src/service/firebase';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/app/src/components/ui/tooltip';
import { Button } from '@/app/src/components/ui/button';
import { Redo, Undo } from 'lucide-react';
import Editor from '@/app/src/components/editor/Editor';
import EditToolbar from '@/app/src/components/custom/edit_toolbar';
import HistorySheet, { type HistoryItem } from '@/app/src/components/custom/history_sheet';
import { ExperienceUpdate } from '@/app/src/types/experience/experience';

type HistoryVersion = HistoryItem & { content: string, jsonBlocks: PartialBlock[] };

type EditorWrapperProps<T extends HistoryVersion> = {
    title: string;
    firebaseCollection: string;
    id: string;
    initialContent: PartialBlock[] | null;
    updatedAt?: string;
    fetchHistoryFunction: (id: string) => Promise<T[]>;
    // puts an old version's own fields back, the text is handled here
    onUseVersion?: (version: T) => void;
    onSaved: () => Promise<unknown>;
    // shows a delete button next to Save
    onDelete?: () => Promise<unknown>;
    // only the visible editor should react to Ctrl+S
    active?: boolean;
    // fields shown above the text and saved together with it
    children?: React.ReactNode;
    extraDirty?: boolean;
    // goes up each time one of those fields is edited by hand
    extraEdits?: number;
    // returns null when the fields aren't valid
    getExtraData?: () => Promise<ExperienceUpdate | null>;
    onDirtyChange?: (id: string, dirty: boolean) => void;
};

export default function EditorWrapper<T extends HistoryVersion>({
    title,
    firebaseCollection,
    id,
    initialContent,
    updatedAt,
    fetchHistoryFunction,
    onUseVersion,
    onSaved,
    onDelete,
    active = true,
    children,
    extraDirty = false,
    extraEdits = 0,
    getExtraData,
    onDirtyChange,
}: EditorWrapperProps<T>) {
    const initialContentRef = useRef<PartialBlock[] | null>(initialContent);

    const [editor, setEditor] = useState<BlockNoteEditor | null>(null);
    const [textDirty, setTextDirty] = useState(false);
    const [historyState, setHistoryState] = useState<any>(null);
    const [submitting, setSubmitting] = useState(false);

    // date of the old version in the editor, any edit makes it a new version
    const [oldVersion, setOldVersion] = useState<string | null>(null);

    const isDirty = textDirty || extraDirty;

    useEffect(() => {
        if (!initialContent) {
            setEditor(BlockNoteEditor.create({ trailingBlock: false }));
            return;
        }
        try {
            setEditor(BlockNoteEditor.create({ initialContent, trailingBlock: false }));
        } catch (error) {
            console.error('Error creating editor:', error);
            toast.error(`Error creating editor: ${error}`);
            setEditor(BlockNoteEditor.create({ trailingBlock: false }));
        }
    }, []);

    useEffect(() => {
        onDirtyChange?.(id, isDirty);
    }, [id, isDirty, onDirtyChange]);

    useEffect(() => setOldVersion(null), [extraEdits]);

    async function handleEditorChange(jsonBlocks: PartialBlock[]) {
        if (!editor) return;
        setOldVersion(null);
        setHistoryState(getEditorsHistory());

        const currentInitial = initialContentRef.current;

        if (!currentInitial) {
            if (jsonBlocks.length === 0) {
                setTextDirty(false);
            } else if (
                jsonBlocks.length === 1 &&
                // @ts-ignore
                jsonBlocks[0].content?.length === 0 &&
                jsonBlocks[0].children?.length === 0) {
                setTextDirty(false);
            } else {
                const current = await editor.blocksToHTMLLossy(jsonBlocks).replace(/[\n\r\t]/gm, '');
                setTextDirty(!!current.length);
            }
        } else {
            const original = await editor.blocksToHTMLLossy(currentInitial).replace(/[\n\r\t]/gm, '');
            const current = await editor.blocksToHTMLLossy(jsonBlocks).replace(/[\n\r\t]/gm, '');
            setTextDirty(!(original === current));
        }
    }

    async function save() {
        if (!editor) return;

        setSubmitting(true);
        try {
            const extraData = getExtraData ? await getExtraData() : {};
            if (!extraData) {
                toast.error('Fill in the missing fields first');
                return;
            }

            const jsonBlocks = editor.document;
            await addOrUpdateCollection({
                firebaseCollection,
                id,
                data: {
                    ...extraData,
                    jsonBlocks,
                    content: editor.blocksToHTMLLossy(jsonBlocks),
                    markdown: editor.blocksToMarkdownLossy(jsonBlocks),
                }
            });
            initialContentRef.current = jsonBlocks;
            setTextDirty(false);
            setOldVersion(null);
            toast.success(`${title} saved`);
        } catch (error) {
            console.error('Error submitting changes:', error);
            toast.error(`Couldn't save: ${error instanceof Error ? error.message : error}`);
            return;
        } finally {
            setSubmitting(false);
        }

        // already saved, so a failed refresh isn't a failed save
        await onSaved().catch(console.error);
    }

    function getEditorsHistory() {
        if (!editor) return;
        const historyPlugin = editor._tiptapEditor.state.plugins.find((plugin: any) =>
            plugin.key.includes('history')
        )
        const state = historyPlugin?.getState(editor._tiptapEditor.state);
        return state;
    }

    function handleUndo() {
        if (!editor || !historyState) return;
        if (historyState.done.eventCount) {
            editor.undo();
        }
    }

    function handleRedo() {
        if (!editor || !historyState) return;
        if (historyState.undone.eventCount) {
            editor.redo();
        }
    }

    return (
        <div className='flex flex-col gap-6'>
            <EditToolbar
                title={title}
                updatedAt={updatedAt}
                isDirty={isDirty}
                oldVersion={oldVersion}
                active={active}
                submitting={submitting}
                setSubmitting={setSubmitting}
                onSave={save}
                onDelete={onDelete}
            >
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant='ghost'
                            size='icon-sm'
                            aria-label='Undo'
                            onClick={handleUndo}
                            disabled={!historyState?.done.eventCount}
                        >
                            <Undo />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent side={'bottom'}>
                        <p>Undo</p>
                    </TooltipContent>
                </Tooltip>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant='ghost'
                            size='icon-sm'
                            aria-label='Redo'
                            onClick={handleRedo}
                            disabled={!historyState?.undone.eventCount}
                        >
                            <Redo />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent side={'bottom'}>
                        <p>Redo</p>
                    </TooltipContent>
                </Tooltip>

                <HistorySheet
                    firebaseCollection={firebaseCollection}
                    id={id}
                    fetchHistory={() => fetchHistoryFunction(id)}
                    isDirty={isDirty}
                    inUse={oldVersion}
                    onUse={(version) => {
                        editor?.replaceBlocks(editor.document, version.jsonBlocks ?? []);
                        onUseVersion?.(version);
                        // after the text is replaced, since that counts as an edit too
                        setOldVersion(version.archived_at);
                    }}
                    renderContent={(item) => <div dangerouslySetInnerHTML={{ __html: item.content }}></div>}
                />
            </EditToolbar>

            {children}

            <div className='rounded-lg border py-4'>
                <Editor editor={editor} onChange={handleEditorChange} editable={!submitting} />
            </div>
        </div>
    );
}
