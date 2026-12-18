'use client'
import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Timestamp } from 'firebase/firestore';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@/app/src/components/ui/button';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/app/src/components/ui/field';
import { InputGroupInput } from '@/app/src/components/ui/input-group';
import { RadioGroup, RadioGroupItem } from '@/app/src/components/ui/radio-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/app/src/components/ui/popover';
import { Calendar } from '@/app/src/components/ui/calendar';
import {
    Combobox,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
    ComboboxSeparator
} from '@/app/src/components/ui/combobox';
import EditorWrapper from '@/app/src/wrappers/editor_wrapper';
import type { PanelProps } from '@/app/src/components/custom/edit_list';
import { CheckboxField, TextField, type FormFieldProps } from '@/app/src/components/custom/form_fields';
import { AppDispatch, RootState } from '@/app/src/store/store';
import { experienceDeleted, experienceSaved, fetchExperiencesHistory } from '@/app/src/store/slices/experienceSlice';
import { deleteDocument, getExperience } from '@/app/src/service/firebase';
import { Experience, ExperienceUpdate } from '@/app/src/types/experience/experience';
import { experienceSchema } from '@/helpers/schema';
import { formatDate } from '@/helpers/constants';

type ExperienceFormValues = z.infer<typeof experienceSchema>;

function toFormValues(experience: Experience): ExperienceFormValues {
    return {
        job_title: experience.job_title ?? '',
        company_name: experience.company_name ?? '',
        city: experience.city ?? '',
        country: experience.country ?? '',
        work_model: experience.work_model ?? 'on-site',
        currently_working: !experience.end_date,
        show: !!experience.show,
        start_date: new Date(experience.start_date),
        end_date: experience.end_date ? new Date(experience.end_date) : undefined,
    };
}

type FieldProps = FormFieldProps<ExperienceFormValues>;

function DateField({ control, name, id, label, present = false, after }: FieldProps & { present?: boolean, after?: Date }) {
    return (
        <Controller
            name={name}
            control={control}
            render={({ field, fieldState }) => {
                const value = field.value as Date | undefined;
                return (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={id}>{label}</FieldLabel>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    ref={field.ref}
                                    id={id}
                                    type='button'
                                    variant='outline'
                                    className='justify-between font-normal'
                                    disabled={present}
                                    aria-invalid={fieldState.invalid}
                                >
                                    {present ? 'Present' : value ? formatDate(value) : 'Pick a date'}
                                    <CalendarIcon className='text-muted-foreground' />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className='w-auto overflow-hidden p-0' align='start'>
                                <Calendar
                                    mode='single'
                                    required
                                    captionLayout='dropdown'
                                    selected={value}
                                    defaultMonth={value ?? after}
                                    disabled={after ? { before: after } : undefined}
                                    onSelect={field.onChange}
                                />
                            </PopoverContent>
                        </Popover>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                );
            }}
        />
    );
}

export default function ExperiencePanel({ item: experience, active, onDirtyChange, onDeleted }: PanelProps<Experience>) {
    const dispatch = useDispatch<AppDispatch>();
    const groupedCountries = useSelector((state: RootState) => state.countries.data?.groupedCountries);
    const form = useForm<ExperienceFormValues>({
        resolver: zodResolver(experienceSchema),
        defaultValues: toFormValues(experience),
    });
    const { control } = form;
    const [edits, setEdits] = useState(0);
    useEffect(() => {
        // loading an old version resets the form, which has no type here
        const subscription = form.watch((_, { type }) => {
            if (type === 'change') setEdits(edits => edits + 1);
        });
        return () => subscription.unsubscribe();
    }, [form]);
    // several panels are on the page at once, so ids need the experience in them
    const fieldId = (name: string) => `${experience.id}-${name}`;

    async function getDetails(): Promise<ExperienceUpdate | null> {
        if (!await form.trigger()) return null;
        const { currently_working, start_date, end_date, ...details } = form.getValues();
        return {
            ...details,
            start_date: Timestamp.fromDate(start_date),
            end_date: currently_working || !end_date ? null : Timestamp.fromDate(end_date),
        };
    }

    async function onSaved() {
        form.reset(form.getValues());
        const saved = await getExperience(experience.id);
        if (saved) dispatch(experienceSaved(saved));
    }

    async function onDelete() {
        await deleteDocument('experience', experience.id);
        dispatch(experienceDeleted(experience.id));
        onDeleted();
    }

    return (
        <div hidden={!active}>
            <EditorWrapper
                title={form.watch('job_title') || 'New experience'}
                firebaseCollection='experience'
                id={experience.id}
                initialContent={experience.jsonBlocks?.length ? experience.jsonBlocks : null}
                updatedAt={experience.updated}
                fetchHistoryFunction={(id) => dispatch(fetchExperiencesHistory({ id })).unwrap()}
                onUseVersion={(version) => form.reset(
                    // hiding a job isn't part of its text, so that stays as it is now
                    { ...toFormValues(version), show: form.getValues('show') },
                    { keepDefaultValues: true }
                )}
                onSaved={onSaved}
                onDelete={onDelete}
                active={active}
                extraDirty={form.formState.isDirty}
                extraEdits={edits}
                getExtraData={getDetails}
                onDirtyChange={onDirtyChange}
            >
                <div className='grid items-start gap-x-4 gap-y-5 sm:grid-cols-2'>
                    <TextField control={control} name='job_title' id={fieldId('job_title')} label='Job title' />
                    <TextField control={control} name='company_name' id={fieldId('company_name')} label='Company' />
                    <TextField control={control} name='city' id={fieldId('city')} label='City' />
                    <Controller
                        name='country'
                        control={control}
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={fieldId('country')}>Country</FieldLabel>
                                <Combobox
                                    value={field.value}
                                    onValueChange={(value) => field.onChange(value ?? '')}
                                    onOpenChange={(open) => {
                                        if (open && field.value) {
                                            requestAnimationFrame(() => {
                                                const selected = document.querySelector(`[data-slot='combobox-item'][aria-selected='true']`);
                                                const list = document.querySelector(`[data-slot='combobox-list']`);
                                                if (selected && list) {
                                                    list.scrollTop = (selected as HTMLElement).offsetTop;
                                                }
                                            });
                                        }
                                    }}
                                    items={groupedCountries}
                                    modal={true}
                                    autoHighlight
                                >
                                    <div className='relative'>
                                        <div className='pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 flex items-center'>
                                            {field.value && (
                                            <img
                                                src={
                                                    groupedCountries
                                                        ?.flatMap(group => group.items)
                                                        .find(country => country.name === field.value)?.flags.svg
                                                }
                                                alt={
                                                    groupedCountries
                                                        ?.flatMap(group => group.items)
                                                        .find(country => country.name === field.value)?.name
                                                }
                                                className='w-5 h-3.5 object-contain'
                                            />
                                            )}
                                        </div>
                                        <ComboboxInput
                                            id={fieldId('country')}
                                            placeholder='Select a country'
                                            showClear
                                            aria-invalid={fieldState.invalid}
                                            render={<InputGroupInput className={field.value ? 'pl-9' : ''} />} 
                                        />
                                    </div>
                                    <ComboboxContent>
                                        <ComboboxEmpty>No countries found.</ComboboxEmpty>
                                        <ComboboxList>
                                            {(group, index) => (
                                                <ComboboxGroup key={group.value} items={group.items}>
                                                    <ComboboxLabel>{group.value}</ComboboxLabel>
                                                    <ComboboxCollection>
                                                        {(country) => (
                                                            <ComboboxItem
                                                                key={country.name}
                                                                value={country.name}
                                                                aria-selected={country.name === field.value}
                                                                className='cursor-pointer'
                                                            >
                                                                <img
                                                                    src={country.flags.svg}
                                                                    alt={country.name}
                                                                    className='w-6 h-4 object-contain'
                                                                />
                                                                {country.name}
                                                            </ComboboxItem>
                                                        )}
                                                    </ComboboxCollection>
                                                    {groupedCountries && index < groupedCountries.length - 1 && <ComboboxSeparator />}
                                                </ComboboxGroup>
                                            )}
                                        </ComboboxList>
                                    </ComboboxContent>
                                </Combobox>
                                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />
                    <DateField control={control} name='start_date' id={fieldId('start_date')} label='Start date' />
                    <DateField
                        control={control}
                        name='end_date'
                        id={fieldId('end_date')}
                        label='End date'
                        present={form.watch('currently_working')}
                        after={form.watch('start_date')}
                    />
                    <Controller
                        name='work_model'
                        control={control}
                        render={({ field }) => (
                            <FieldSet>
                                <FieldLegend variant='label'>Work model</FieldLegend>
                                <RadioGroup value={field.value} onValueChange={field.onChange} className='flex flex-wrap gap-x-5 gap-y-2'>
                                    {[['on-site', 'On site'], ['hybrid', 'Hybrid'], ['remote', 'Remote']].map(([value, label]) =>
                                        <Field key={value} orientation='horizontal' className='w-auto gap-2'>
                                            <RadioGroupItem value={value} id={fieldId(value)} />
                                            <FieldLabel htmlFor={fieldId(value)} className='cursor-pointer font-normal'>{label}</FieldLabel>
                                        </Field>
                                    )}
                                </RadioGroup>
                            </FieldSet>
                        )}
                    />
                    <div className='flex flex-col gap-3'>
                        <CheckboxField control={control} name='currently_working' id={fieldId('currently_working')} label='I currently work here' />
                        <CheckboxField control={control} name='show' id={fieldId('show')} label='Show on the site' />
                    </div>
                </div>
                <h2 className='-mb-3 text-sm font-medium'>Description</h2>
            </EditorWrapper>
        </div>
    );
}
