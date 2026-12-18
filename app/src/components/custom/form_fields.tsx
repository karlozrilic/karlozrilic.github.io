'use client'
import { useState } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Button } from '@/app/src/components/ui/button';
import { Checkbox } from '@/app/src/components/ui/checkbox';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/app/src/components/ui/field';
import { Input } from '@/app/src/components/ui/input';
import { Textarea } from '@/app/src/components/ui/textarea';
import { tagName, type Tag } from '@/helpers/tags';
import { cn } from '@/lib/utils';

export type FormFieldProps<V extends FieldValues> = {
    control: Control<V>;
    name: FieldPath<V>;
    id: string;
    label: string;
};

export function TextField<V extends FieldValues>({ control, name, id, label, multiline = false, placeholder }: FormFieldProps<V> & {
    multiline?: boolean;
    placeholder?: string;
}) {
    const Component = multiline ? Textarea : Input;
    return (
        <Controller
            name={name}
            control={control}
            render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={id}>{label}</FieldLabel>
                    <Component {...field} id={id} placeholder={placeholder} aria-invalid={fieldState.invalid} />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
            )}
        />
    );
}

export function CheckboxField<V extends FieldValues>({ control, name, id, label }: FormFieldProps<V>) {
    return (
        <Controller
            name={name}
            control={control}
            render={({ field }) => (
                <Field orientation='horizontal' className='w-auto'>
                    <Checkbox id={id} checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
                    <FieldLabel htmlFor={id} className='cursor-pointer font-normal'>{label}</FieldLabel>
                </Field>
            )}
        />
    );
}

export function TagsField<V extends FieldValues>({ control, name, id, label, allTags, onCreate, onManage }: FormFieldProps<V> & {
    allTags: Tag[];
    // gives back the id, or nothing if the name can't be used
    onCreate: (name: string) => string | undefined;
    onManage: () => void;
}) {
    const [text, setText] = useState('');
    return (
        <Controller
            name={name}
            control={control}
            render={({ field }) => {
                const tags: string[] = field.value;
                function add() {
                    const name = text.trim();
                    setText('');
                    const id = name && onCreate(name);
                    if (id && !tags.includes(id)) field.onChange([...tags, id]);
                }
                return (
                    <FieldSet>
                        <FieldLegend variant='label' className='flex w-full items-center justify-between'>
                            {label}
                            <Button type='button' variant='link' size='sm' className='h-auto p-0 text-muted-foreground' onClick={onManage}>Edit tags</Button>
                        </FieldLegend>
                        <div className='flex flex-wrap items-center gap-2'>
                            {[...new Set([...allTags.map(tag => tag.id), ...tags])].map(tag => {
                                const selected = tags.includes(tag);
                                return (
                                    <Button
                                        key={tag}
                                        type='button'
                                        size='sm'
                                        variant={selected ? 'default' : 'outline'}
                                        className={cn('rounded-full', !selected && 'text-muted-foreground')}
                                        aria-pressed={selected}
                                        onClick={() => field.onChange(selected ? tags.filter(other => other !== tag) : [...tags, tag])}
                                    >
                                        {tagName(tag, allTags)}
                                    </Button>
                                );
                            })}
                            <Input
                                id={id}
                                aria-label='New tag'
                                placeholder='New tag'
                                className='h-8 w-28'
                                value={text}
                                onChange={(event) => setText(event.target.value)}
                                onBlur={add}
                                onKeyDown={(event) => {
                                    if (event.key !== 'Enter') return;
                                    event.preventDefault();
                                    add();
                                }}
                            />
                        </div>
                    </FieldSet>
                );
            }}
        />
    );
}
