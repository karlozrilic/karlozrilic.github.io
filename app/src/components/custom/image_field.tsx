'use client'
import { Fragment, useRef, useState } from 'react';
import { Controller, type FieldValues } from 'react-hook-form';
import { ChevronsUpDown, Trash, Upload } from 'lucide-react';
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
import { Field, FieldError, FieldLabel } from '@/app/src/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/app/src/components/ui/popover';
import { Spinner } from '@/app/src/components/ui/spinner';
import type { FormFieldProps } from '@/app/src/components/custom/form_fields';
import { getImageUsers } from '@/app/src/service/firebase';
import { fallbackToDefault, fileName, isVideoUrl } from '@/helpers/images';
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';
import { deleteImage, listImages, uploadImage, type ImageFolder } from '@/lib/upload_image';
import { cn } from '@/lib/utils';

const IMAGES = '.svg,.png,.jpg,.jpeg,.webp,.gif,.avif';
// the camera folder also has videos
const PHOTOS_AND_VIDEOS = '.jpg,.jpeg,.png,.webp,.avif,.mp4,.webm';

// same background in both themes: the technology icons are white, the project logos are made for a light one
export function Thumbnail({ src, folder, className }: { src: string, folder: ImageFolder, className?: string }) {
    return (
        <span className={cn(
            'flex shrink-0 items-center justify-center rounded p-1',
            folder !== 'projects' ? 'bg-neutral-800' : 'bg-neutral-100 dark:bg-neutral-200',
            className
        )}>
            {isVideoUrl(src) ?
                <video key={src} src={src} muted playsInline preload='metadata' className='size-full object-contain' />
            :
                <img key={src} src={src} alt='' loading='lazy' onError={fallbackToDefault} className='size-full object-contain' />
            }
        </span>
    );
}

export default function ImageField<V extends FieldValues>({ control, name, id, label, folder }: FormFieldProps<V> & {
    folder: ImageFolder;
}) {
    const [open, setOpen] = useState(false);
    const [uploading, setUploading] = useState(false);
    // only videos have it, images are done right away
    const [percent, setPercent] = useState<number | null>(null);
    useUnsavedWarning(uploading);
    // null until they're loaded
    const [images, setImages] = useState<string[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [users, setUsers] = useState<{ image: string, title: string }[]>([]);
    const [toDelete, setToDelete] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<string | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const trashRef = useRef<HTMLButtonElement>(null);

    // every time it opens, the same image could have been uploaded from another project
    async function load() {
        setFailed(false);
        try {
            const [images, users] = await Promise.all([listImages(folder), getImageUsers()]);
            setImages(images);
            setUsers(users);
        } catch (error) {
            console.error(error);
            setFailed(true);
        }
    }

    async function upload(file: File, onChange: (image: string) => void) {
        setUploading(true);
        try {
            onChange(await uploadImage(file, folder, setPercent));
            setOpen(false);
        } catch (error) {
            console.error(error);
            toast.error(`Couldn't upload: ${error instanceof Error ? error.message : error}`);
        } finally {
            setUploading(false);
            setPercent(null);
        }
    }

    async function remove(image: string, value: string, onChange: (image: string) => void) {
        setDeleting(image);
        try {
            await deleteImage(image, folder);
            setImages(images => images && images.filter(other => other !== image));
            // picked here but not saved yet
            if (image === value) onChange('');
            toast.success(`${fileName(image)} deleted`);
        } catch (error) {
            console.error(error);
            toast.error(`Couldn't delete it: ${error instanceof Error ? error.message : error}`);
        } finally {
            setDeleting(null);
        }
    }

    const usedBy = users.filter(({ image }) => image === toDelete).map(({ title }) => title);
    const uploadText = percent === null ? 'Uploading' : `Uploading ${percent}%`;

    return (
        <Controller
            name={name}
            control={control}
            render={({ field, fieldState }) => {
                const value: string = field.value;
                // the current one is always there, also while the rest is loading
                const shown = value && !images?.includes(value) ? [value, ...images ?? []] : images ?? [];
                const groups = folder === 'camera' ? [
                    { label: 'Photos', images: shown.filter(image => !isVideoUrl(image)) },
                    { label: 'Videos', images: shown.filter(isVideoUrl) },
                ] : [{ label: 'Images', images: shown }];
                return (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={id}>{label}</FieldLabel>
                        <Popover
                            open={open}
                            onOpenChange={(open) => {
                                setOpen(open);
                                if (open) load();
                            }}
                        >
                            <PopoverTrigger asChild>
                                <Button
                                    ref={field.ref}
                                    id={id}
                                    type='button'
                                    variant='outline'
                                    className='justify-start px-2 font-normal'
                                    aria-invalid={fieldState.invalid}
                                >
                                    {value && <Thumbnail folder={folder} src={value} className='h-6 w-9' />}
                                    <span className='truncate'>
                                        {uploading ? uploadText : value ? fileName(value) : folder === 'camera' ? 'Pick a photo or video' : 'Pick an image'}
                                    </span>
                                    <ChevronsUpDown className='ml-auto text-muted-foreground' />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className='w-80 p-2' align='start'>
                                <div className='flex max-h-72 scroll-py-7 flex-col gap-1 overflow-y-auto'>
                                    {groups.map(group => group.images.length > 0 &&
                                        <Fragment key={group.label}>
                                            {/* stays at the edge, so you can see there are videos below the photos */}
                                            {folder === 'camera' &&
                                                <p className='sticky inset-y-0 z-10 bg-popover px-1.5 py-1 text-xs font-medium text-muted-foreground'>{group.label}</p>
                                            }
                                            <div className='grid grid-cols-3 gap-1'>
                                                {group.images.map(image =>
                                                <div key={image} className={cn('relative min-w-0', image === deleting && 'opacity-50')}>
                                                    <button
                                                        type='button'
                                                        aria-pressed={image === value}
                                                        disabled={image === deleting}
                                                        onClick={() => {
                                                            field.onChange(image);
                                                            setOpen(false);
                                                        }}
                                                        className={cn(
                                                            'flex w-full flex-col gap-1 rounded-md border border-transparent p-1.5 text-xs transition-colors hover:bg-muted',
                                                            image === value && 'border-brand'
                                                        )}
                                                    >
                                                        <Thumbnail folder={folder} src={image} className='h-12 w-full' />
                                                        <span className='w-full truncate'>{fileName(image)}</span>
                                                    </button>
                                                    {images?.includes(image) &&
                                                        <Button
                                                            type='button'
                                                            variant='secondary'
                                                            size='icon-xs'
                                                            className='absolute top-1 right-1'
                                                            aria-label={`Delete ${fileName(image)}`}
                                                            disabled={deleting !== null}
                                                            onClick={(event) => {
                                                                trashRef.current = event.currentTarget;
                                                                setToDelete(image);
                                                            }}
                                                        >
                                                            {image === deleting ? <Spinner /> : <Trash className='text-destructive' />}
                                                        </Button>
                                                    }
                                                </div>
                                                )}
                                            </div>
                                        </Fragment>
                                    )}
                                </div>
                                {failed ?
                                    <p className='p-2 text-sm text-destructive' role='alert'>Couldn't load your images, close this and try again.</p>
                                : !images ?
                                    <p className='flex items-center gap-2 p-2 text-sm text-muted-foreground'><Spinner /> Loading images</p>
                                : !images.length && !value &&
                                    <p className='p-2 text-sm text-muted-foreground'>Nothing here yet, upload the first one.</p>
                                }
                                <input
                                    ref={fileRef}
                                    type='file'
                                    accept={folder === 'camera' ? PHOTOS_AND_VIDEOS : IMAGES}
                                    hidden
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        // so picking the same file again after an error still counts as a change
                                        event.target.value = '';
                                        if (file) upload(file, field.onChange);
                                    }}
                                />
                                <Button
                                    type='button'
                                    variant='outline'
                                    size='sm'
                                    className='mt-2 w-full'
                                    disabled={uploading}
                                    onClick={() => fileRef.current?.click()}
                                >
                                    {uploading ? <Spinner /> : <Upload />}
                                    {uploading ? uploadText : 'Upload'}
                                </Button>
                                <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
                                    <AlertDialogContent
                                        onCloseAutoFocus={(event) => {
                                            event.preventDefault();
                                            trashRef.current?.focus();
                                        }}
                                    >
                                        {toDelete &&
                                            <>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle className='break-all'>
                                                        {usedBy.length ? `${fileName(toDelete)} is in use` : `Delete ${fileName(toDelete)}?`}
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        {usedBy.length ?
                                                            `Used by ${usedBy.join(', ')}. Pick another one there and save, then you can delete it.`
                                                        :
                                                            'Are you sure? You can\'t get it back after this.'
                                                        }
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>{usedBy.length ? 'Close' : 'Cancel'}</AlertDialogCancel>
                                                    {!usedBy.length &&
                                                        <AlertDialogAction variant='destructive' onClick={() => remove(toDelete, value, field.onChange)}>Delete</AlertDialogAction>
                                                    }
                                                </AlertDialogFooter>
                                            </>
                                        }
                                    </AlertDialogContent>
                                </AlertDialog>
                            </PopoverContent>
                        </Popover>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                );
            }}
        />
    );
}
