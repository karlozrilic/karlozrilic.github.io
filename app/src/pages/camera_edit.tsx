'use client'

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDispatch, useSelector } from 'react-redux';
import { z } from 'zod';
import EditList, { type PanelProps } from '@/app/src/components/custom/edit_list';
import FilmFrame from '@/app/src/components/custom/film_frame';
import FormPanel from '@/app/src/components/custom/form_panel';
import { CheckboxField, TextField } from '@/app/src/components/custom/form_fields';
import ImageField, { Thumbnail } from '@/app/src/components/custom/image_field';
import { fetchCamera, shotDeleted, shotSaved, shotsReordered } from '@/app/src/store/slices/cameraSlice';
import { AppDispatch, RootState } from '@/app/src/store/store';
import { Shot } from '@/app/src/types/camera/shot';
import { MAX_PER_ROW, toRows } from '@/helpers/film';
import { fileName, isVideoUrl } from '@/helpers/images';
import { shotSchema } from '@/helpers/schema';

type ShotValues = z.infer<typeof shotSchema>;

const load = (dispatch: AppDispatch) => dispatch(fetchCamera({ all: true })).unwrap();

const toValues = (shot: Shot): ShotValues => ({
    src: shot.src ?? '',
    title: shot.title ?? '',
    circled: !!shot.circled,
    note: shot.note ?? '',
    show: !!shot.show,
});

// in the last row, or in a new one when that's full
const endOfList = (shots: Shot[]) => {
    const row = shots.at(-1)?.row ?? 0;
    const full = toRows(shots).at(-1)?.length === MAX_PER_ROW;
    return { row: full ? row + 1 : row, order: Math.max(-1, ...shots.map(shot => shot.order)) + 1 };
};

function ShotPanel(props: PanelProps<Shot>) {
    const { item } = props;
    const dispatch = useDispatch<AppDispatch>();
    const shots = useSelector((state: RootState) => state.camera.data);
    const form = useForm<ShotValues>({ resolver: zodResolver(shotSchema), defaultValues: toValues(item) });
    const { control } = form;
    const values = form.watch();
    // several panels are on the page at once, so ids need the shot in them
    const fieldId = (name: string) => `${item.id}-${name}`;

    return (
        <FormPanel
            {...props}
            form={form}
            title={values.title || (values.src ? fileName(values.src) : 'New photo or video')}
            firebaseCollection='camera'
            newItemData={endOfList(shots)}
            onSaved={(shot) => dispatch(shotSaved(shot))}
            onDeleted={() => {
                dispatch(shotDeleted(item.id));
                props.onDeleted();
            }}
            // hiding it isn't part of its content, so that stays as it is now
            versionToValues={(version) => ({ ...toValues(version), show: form.getValues('show') })}
            renderVersion={(version) =>
                <div className='mb-3 flex gap-3 text-sm'>
                    <Thumbnail folder='camera' src={version.src} className='h-12 w-20' />
                    <div className='min-w-0'>
                        <p className='font-medium'>{version.title || fileName(version.src)}</p>
                        {version.circled && <p>{version.note ? `Circled: ${version.note}` : 'Circled'}</p>}
                    </div>
                </div>
            }
        >
            <ImageField control={control} name='src' id={fieldId('src')} label='Photo or video' folder='camera' />
            <TextField control={control} name='title' id={fieldId('title')} label='Text below (optional)' />
            <CheckboxField control={control} name='circled' id={fieldId('circled')} label='Circle it' />
            {values.circled && <TextField control={control} name='note' id={fieldId('note')} label='Text by the circle (optional)' placeholder='this one!' />}
            <div className='sm:col-span-2'>
                <CheckboxField control={control} name='show' id={fieldId('show')} label='Show in the section' />
            </div>
            {values.src &&
                <ul className='film film-preview sm:col-span-2' aria-label='Preview'>
                    <FilmFrame key={values.src} shot={values} />
                </ul>
            }
        </FormPanel>
    );
}

export default function CameraEdit({ adminOnly }: { adminOnly?: boolean }) {
    const dispatch = useDispatch<AppDispatch>();
    const shots = useSelector((state: RootState) => state.camera.data);
    const rows = toRows(shots);

    return (
        <EditList
            adminOnly={adminOnly}
            noun='photo or video'
            label='Camera'
            items={shots}
            load={load}
            createDraft={(id): Shot => ({
                id,
                src: '',
                title: '',
                circled: false,
                note: '',
                ...endOfList(shots),
                show: true,
                updated: '',
            })}
            describe={(shot) => ({
                title: shot.title || (shot.src && fileName(shot.src)),
                details: [isVideoUrl(shot.src) && 'Video', shot.circled && 'Circled', !shot.show && 'Hidden'].filter(Boolean).join(', '),
            })}
            reorder={{
                firebaseCollection: 'camera',
                groups: rows.length ? [...rows.map((_, index) => `Row ${index + 1}`), 'New row, drag here'] : undefined,
                groupOf: (shot) => rows.findIndex(row => row.includes(shot)),
                maxPerGroup: MAX_PER_ROW,
                position: (order, row) => ({ order, row }),
                show: (items) => dispatch(shotsReordered(items)),
            }}
            renderPanel={(props) => <ShotPanel {...props} />}
        />
    );
}
