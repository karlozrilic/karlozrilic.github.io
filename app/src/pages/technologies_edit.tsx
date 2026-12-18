'use client'

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDispatch, useSelector } from 'react-redux';
import { z } from 'zod';
import EditList, { type PanelProps } from '@/app/src/components/custom/edit_list';
import FormPanel from '@/app/src/components/custom/form_panel';
import { TextField } from '@/app/src/components/custom/form_fields';
import ImageField, { Thumbnail } from '@/app/src/components/custom/image_field';
import { fetchTechnologies, technologiesReordered, technologyDeleted, technologySaved } from '@/app/src/store/slices/technologiesSlice';
import { AppDispatch, RootState } from '@/app/src/store/store';
import { Technologies } from '@/app/src/types/technologies/technologies';
import { technologyImageSrc } from '@/helpers/images';
import { technologySchema } from '@/helpers/schema';

type TechnologyValues = z.infer<typeof technologySchema>;

const ROWS = ['Top row', 'Bottom row'];
const LAST_ROW = ROWS.length - 1;

const load = (dispatch: AppDispatch) => dispatch(fetchTechnologies()).unwrap();

const toValues = (technology: Technologies): TechnologyValues => ({
    name: technology.name ?? '',
    image: technology.image ?? '',
});

// new ones go to the end of the bottom row, so also to the end of the list
const endOfList = (technologies: Technologies[]) => ({
    row: LAST_ROW,
    order: Math.max(-1, ...technologies.filter(technology => technology.row === LAST_ROW).map(technology => technology.order)) + 1,
});

function TechnologyPanel({ images, ...props }: PanelProps<Technologies> & { images: string[] }) {
    const { item } = props;
    const dispatch = useDispatch<AppDispatch>();
    const technologies = useSelector((state: RootState) => state.technologies.data);
    const form = useForm<TechnologyValues>({ resolver: zodResolver(technologySchema), defaultValues: toValues(item) });
    const { control } = form;
    // several panels are on the page at once, so ids need the technology in them
    const fieldId = (name: string) => `${item.id}-${name}`;

    return (
        <FormPanel
            {...props}
            form={form}
            title={form.watch('name') || 'New technology'}
            firebaseCollection='technologies'
            newItemData={endOfList(technologies)}
            onSaved={(technology) => dispatch(technologySaved(technology))}
            onDeleted={() => {
                dispatch(technologyDeleted(item.id));
                props.onDeleted();
            }}
            versionToValues={toValues}
            renderVersion={(version) =>
                <div className='mb-3 flex items-center gap-3 text-sm'>
                    {version.image && <Thumbnail folder='icons' src={technologyImageSrc(version.image)} className='size-10' />}
                    <p className='font-medium'>{version.name}</p>
                </div>
            }
        >
            <TextField control={control} name='name' id={fieldId('name')} label='Name' />
            <ImageField control={control} name='image' id={fieldId('image')} label='Icon' images={images} toSrc={technologyImageSrc} folder='icons' />
        </FormPanel>
    );
}

export default function TechnologiesEdit({ adminOnly, images }: { adminOnly?: boolean, images: string[] }) {
    const dispatch = useDispatch<AppDispatch>();
    const technologies = useSelector((state: RootState) => state.technologies.data);

    return (
        <EditList
            adminOnly={adminOnly}
            noun='technology'
            label='Technologies'
            items={[...technologies].sort((a, b) => a.row - b.row || a.order - b.order)}
            load={load}
            createDraft={(id): Technologies => ({
                id,
                name: '',
                image: '',
                ...endOfList(technologies),
                updated: '',
            })}
            describe={(technology) => ({ title: technology.name })}
            reorder={{
                firebaseCollection: 'technologies',
                groups: ROWS,
                groupOf: (technology) => technology.row,
                position: (order, row) => ({ order, row }),
                show: (items) => dispatch(technologiesReordered(items)),
            }}
            renderPanel={(props) => <TechnologyPanel {...props} images={images} />}
        />
    );
}
