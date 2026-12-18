'use client'
import { useEffect, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import EditToolbar from '@/app/src/components/custom/edit_toolbar';
import HistorySheet, { type HistoryItem } from '@/app/src/components/custom/history_sheet';
import type { PanelProps } from '@/app/src/components/custom/edit_list';
import { addOrUpdateCollection, deleteDocument, getHistory } from '@/app/src/service/firebase';

type FormPanelProps<T, V extends FieldValues> = PanelProps<T> & {
    form: UseFormReturn<V>;
    title: string;
    firebaseCollection: string;
    // saved together with a new item, like its place in the list
    newItemData?: Partial<T>;
    notInHistory?: string[];
    // when Firestore stores something differently than the form has it
    toDocument?: (values: V) => Promise<Record<string, unknown>>;
    versionToValues: (version: T) => V;
    renderVersion: (version: T) => React.ReactNode;
    onSaved: (item: T) => void;
    children: React.ReactNode;
};

// edits a document that's only fields, the ones with a text editor use EditorWrapper
export default function FormPanel<T extends { id: string, updated?: string }, V extends FieldValues>({
    item,
    active,
    onDirtyChange,
    onDeleted,
    form,
    title,
    firebaseCollection,
    newItemData,
    notInHistory = [],
    toDocument,
    versionToValues,
    renderVersion,
    onSaved,
    children,
}: FormPanelProps<T, V>) {
    const [submitting, setSubmitting] = useState(false);
    // date of the old version in the form, any edit makes it a new version
    const [oldVersion, setOldVersion] = useState<string | null>(null);
    const { isDirty, defaultValues } = form.formState;

    useEffect(() => {
        onDirtyChange(item.id, isDirty);
    }, [item.id, isDirty, onDirtyChange]);

    useEffect(() => {
        // loading an old version resets the form, which has no type here
        const subscription = form.watch((_, { type }) => {
            if (type === 'change') setOldVersion(null);
        });
        return () => subscription.unsubscribe();
    }, [form]);

    const save = form.handleSubmit(
        async (values) => {
            setSubmitting(true);
            try {
                const data = { ...(item.updated === '' && newItemData), ...values };
                // if only those fields changed, the old version would look the same as the new one
                const saveHistory = Object.keys(values).some(field => !notInHistory.includes(field) && values[field] !== defaultValues?.[field]);
                await addOrUpdateCollection({ firebaseCollection, id: item.id, data: { ...data, ...await toDocument?.(values) }, saveHistory, notInHistory });
                form.reset(values);
                setOldVersion(null);
                onSaved({ ...item, ...data, updated: new Date().toISOString() });
                toast.success(`${title} saved`);
            } catch (error) {
                console.error('Error submitting changes:', error);
                toast.error(`Couldn't save: ${error instanceof Error ? error.message : error}`);
            } finally {
                setSubmitting(false);
            }
        },
        () => {
            toast.error('Some fields need fixing first');
        }
    );

    return (
        <div hidden={!active}>
            <EditToolbar
                title={title}
                updatedAt={item.updated}
                isDirty={isDirty}
                oldVersion={oldVersion}
                active={active}
                submitting={submitting}
                setSubmitting={setSubmitting}
                onSave={save}
                onDelete={async () => {
                    await deleteDocument(firebaseCollection, item.id);
                    onDeleted();
                }}
            >
                <HistorySheet
                    firebaseCollection={firebaseCollection}
                    id={item.id}
                    fetchHistory={() => getHistory<T & HistoryItem>(firebaseCollection, item.id)}
                    isDirty={isDirty}
                    inUse={oldVersion}
                    onUse={(version) => {
                        form.reset(versionToValues(version), { keepDefaultValues: true });
                        setOldVersion(version.archived_at);
                    }}
                    renderContent={renderVersion}
                />
            </EditToolbar>
            <fieldset disabled={submitting} className='mt-6 grid min-w-0 items-start gap-x-4 gap-y-5 sm:grid-cols-2'>
                {children}
            </fieldset>
        </div>
    );
}
