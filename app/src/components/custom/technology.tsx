import Image from 'next/image';
import { DEFAULT_IMAGE, fallbackToDefault } from '@/helpers/images';
import { cn } from '@/lib/utils';

export default function Technology({image, name}: {image: string, name: string}) {
    return (
        <figure
            className={
                cn(
                    'relative h-full overflow-hidden rounded-xl border p-2',
                    // light styles
                    'border-gray-950/[.1] bg-gray-950/[.01]',
                    // dark styles
                    'dark:border-gray-50/[.1] dark:bg-gray-50/[.10]'
                )
            }
        >
            <div className='flex flex-row items-center gap-2'>
                {/* the icons are drawn in white for the dark theme, inverted they work on the light one. hue-rotate keeps other colors as they are */}
                <Image
                    src={image || DEFAULT_IMAGE}
                    // decorative, the technology name is right next to it
                    alt=''
                    width={32}
                    height={32}
                    referrerPolicy='no-referrer'
                    onError={fallbackToDefault}
                    className='size-8 object-contain invert hue-rotate-180 dark:filter-none'
                />
                <div className='flex flex-col'>
                    <figcaption className='text-sm font-medium dark:text-white'>
                        {name}
                    </figcaption>
                </div>
            </div>
        </figure>
    );
};