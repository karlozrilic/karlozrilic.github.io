'use client'

import { useEffect, useState } from 'react';
import { Tags } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { z } from 'zod';
import EditList, { type PanelProps } from '@/app/src/components/custom/edit_list';
import { Button } from '@/app/src/components/ui/button';
import FormPanel from '@/app/src/components/custom/form_panel';
import { CheckboxField, TagsField, TextField } from '@/app/src/components/custom/form_fields';
import ImageField, { Thumbnail } from '@/app/src/components/custom/image_field';
import TagsSheet from '@/app/src/components/custom/tags_sheet';
import { fetchProjects, projectDeleted, projectSaved, projectsChanged } from '@/app/src/store/slices/projectsSlice';
import { fetchTags, tagDeleted, tagSaved } from '@/app/src/store/slices/tagsSlice';
import { convertTags, saveTag, tagRef } from '@/app/src/service/firebase';
import { AppDispatch, RootState } from '@/app/src/store/store';
import { Project } from '@/app/src/types/project/project';
import { isImageUrl } from '@/helpers/images';
import { projectSchema } from '@/helpers/schema';
import { listTags, tagName, toTagId, type Tag } from '@/helpers/tags';

type ProjectValues = z.infer<typeof projectSchema>;

const load = (dispatch: AppDispatch) => Promise.all([dispatch(fetchProjects({ all: true })).unwrap(), dispatch(fetchTags()).unwrap()]);

const toValues = (project: Project): ProjectValues => ({
    title: project.title ?? '',
    content: project.content ?? '',
    link: project.link ?? '',
    google_play_link: project.google_play_link ?? '',
    app_store_link: project.app_store_link ?? '',
    image: project.image ?? '',
    tags: project.tags ?? [],
    show: !!project.show,
});

const lastOrder = (projects: Project[]) => Math.max(-1, ...projects.map(project => project.order_no));

type ProjectPanelProps = PanelProps<Project> & {
    allTags: Tag[];
    // an object, so deleting the same tag again still counts as a change
    deletedTag: { id: string } | null;
    onCreateTag: (name: string) => string | undefined;
    prepareTags: (used?: string[]) => Promise<void>;
};

function ProjectPanel({ allTags, deletedTag, onCreateTag, prepareTags, ...props }: ProjectPanelProps) {
    const { item } = props;
    const dispatch = useDispatch<AppDispatch>();
    const projects = useSelector((state: RootState) => state.projects.data);
    const form = useForm<ProjectValues>({ resolver: zodResolver(projectSchema), defaultValues: toValues(item) });
    const { control } = form;
    // the form has its own copy of the tags, without this saving it would bring the deleted one back
    useEffect(() => {
        if (!deletedTag) return;
        const tags = form.getValues('tags').filter(id => id !== deletedTag.id);
        form.resetField('tags', { defaultValue: item.tags });
        form.setValue('tags', tags, { shouldDirty: true });
        // only when a tag was deleted, item also changes on every save
    }, [deletedTag]);

    // several panels are on the page at once, so ids need the project in them
    const fieldId = (name: string) => `${item.id}-${name}`;

    return (
        <FormPanel
            {...props}
            form={form}
            title={form.watch('title') || 'New project'}
            firebaseCollection='projects'
            newItemData={{ order_no: lastOrder(projects) + 1 }}
            onSaved={(project) => dispatch(projectSaved(project))}
            onDeleted={() => {
                dispatch(projectDeleted(item.id));
                props.onDeleted();
            }}
            notInHistory={['tags']}
            toDocument={async ({ tags }) => {
                await prepareTags(tags);
                return { tags: tags.map(tagRef) };
            }}
            // tags aren't in old versions, and hiding a project isn't part of its content, so both stay as they are now
            versionToValues={(version) => ({
                ...toValues(version),
                image: isImageUrl(version.image) ? version.image : form.getValues('image'),
                tags: form.getValues('tags'),
                show: form.getValues('show'),
            })}
            renderVersion={(version) =>
                <div className='mb-3 flex gap-3 text-sm'>
                    {isImageUrl(version.image) && <Thumbnail folder='projects' src={version.image} className='h-12 w-20' />}
                    <div className='min-w-0'>
                        <p className='font-medium'>{version.title}</p>
                        <p>{version.content}</p>
                        {[version.link, version.google_play_link, version.app_store_link].filter(Boolean).map(link =>
                            <p key={link} className='truncate text-muted-foreground'>{link}</p>
                        )}
                    </div>
                </div>
            }
        >
            <TextField control={control} name='title' id={fieldId('title')} label='Title' />
            <ImageField control={control} name='image' id={fieldId('image')} label='Image' folder='projects' />
            <div className='sm:col-span-2'>
                <TextField control={control} name='content' id={fieldId('content')} label='Description' multiline />
            </div>
            <div className='sm:col-span-2'>
                <TextField control={control} name='link' id={fieldId('link')} label='Link' placeholder='https://' />
            </div>
            <TextField control={control} name='google_play_link' id={fieldId('google_play_link')} label='Google Play link (optional)' placeholder='https://' />
            <TextField control={control} name='app_store_link' id={fieldId('app_store_link')} label='App Store link (optional)' placeholder='https://' />
            <div className='sm:col-span-2'>
                <TagsField
                    control={control}
                    name='tags'
                    id={fieldId('tags')}
                    label='Tags'
                    allTags={allTags}
                    onCreate={onCreateTag}
                />
            </div>
            <CheckboxField control={control} name='show' id={fieldId('show')} label='Show on the site' />
        </FormPanel>
    );
}

export default function ProjectsEdit({ adminOnly }: { adminOnly?: boolean }) {
    const dispatch = useDispatch<AppDispatch>();
    const projects = useSelector((state: RootState) => state.projects.data);
    const [tagsOpen, setTagsOpen] = useState(false);
    const [deletedTag, setDeletedTag] = useState<{ id: string } | null>(null);
    const savedTags = useSelector((state: RootState) => state.tags.data);
    const allTags = listTags(savedTags, projects);

    // tags used to be text on each project. The first save moves all of them to the collection, after that there's nothing to do
    async function prepareTags(used: string[] = []) {
        const ids = new Set([...allTags.map(tag => tag.id), ...used]);
        const missing = [...ids].filter(id => !savedTags.some(tag => tag.id === id)).map(id => ({ id, name: tagName(id, savedTags) }));
        if (!missing.length) return;
        await convertTags(missing, projects);
        missing.forEach(tag => dispatch(tagSaved(tag)));
    }

    function createTag(name: string) {
        const existing = allTags.find(tag => tag.name.toLowerCase() === name.toLowerCase());
        if (existing) return existing.id;

        const base = toTagId(name);
        if (!base) {
            toast.error('A tag needs at least one letter or number');
            return;
        }
        // "C" and "C#" would get the same id, and a renamed tag keeps its old one
        let id = base;
        for (let i = 2; allTags.some(tag => tag.id === id); i++) id = `${base}_${i}`;

        dispatch(tagSaved({ id, name }));
        saveTag({ id, name }).catch((error) => {
            console.error('Error saving tag:', error);
            dispatch(tagDeleted(id));
            toast.error(`Couldn't save the tag ${name}: ${error instanceof Error ? error.message : error}`);
        });
        return id;
    }

    return (
        <>
            <EditList
                adminOnly={adminOnly}
                noun='project'
                label='Projects'
                actions={
                    <Button variant='outline' size='sm' onClick={() => setTagsOpen(true)}>
                        <Tags />
                        Tags
                    </Button>
                }
                items={projects}
                load={load}
                createDraft={(id): Project => ({
                    id,
                    title: '',
                    content: '',
                    image: '',
                    link: '',
                    tags: [],
                    order_no: lastOrder(projects) + 1,
                    show: true,
                    updated: '',
                })}
                describe={(project) => ({
                    title: project.title,
                    details: [...project.tags.map(id => tagName(id, savedTags)), ...(project.show ? [] : ['Hidden'])].join(', '),
                })}
                reorder={{
                    firebaseCollection: 'projects',
                    position: (index) => ({ order_no: index }),
                    show: (items) => dispatch(projectsChanged(items)),
                }}
                renderPanel={(props) =>
                    <ProjectPanel
                        {...props}
                        allTags={allTags}
                        deletedTag={deletedTag}
                        onCreateTag={createTag}
                        prepareTags={prepareTags}
                    />
                }
            />
            <TagsSheet
                open={tagsOpen}
                onOpenChange={setTagsOpen}
                tags={allTags}
                projects={projects}
                prepare={prepareTags}
                onCreate={createTag}
                onRenamed={(tag) => dispatch(tagSaved(tag))}
                onDeleted={(id, projects) => {
                    dispatch(projectsChanged(projects));
                    dispatch(tagDeleted(id));
                    setDeletedTag({ id });
                }}
            />
        </>
    );
}
