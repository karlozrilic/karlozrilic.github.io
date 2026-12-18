import Image from 'next/image';
import { DEFAULT_IMAGE, fallbackToDefault, isImageUrl, technologyImageSrc } from '@/helpers/images';
import { cn } from '@/lib/utils';
import { ReactSVG } from 'react-svg';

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
                {/* icons from the folder are inlined so they follow the theme color, uploads are plain images */}
                {isImageUrl(image) ?
                    <Image src={image} alt='' width={32} height={32} onError={fallbackToDefault} className='size-8 object-contain' />
                :
                    <ReactSVG
                        style={{ width: 32, height: 32, display: 'inline-block' }}
                        src={technologyImageSrc(image)}
                        fallback={() => <img src={DEFAULT_IMAGE} alt='' className='size-8' />}
                        // decorative, the technology name is right next to it
                        beforeInjection={(svg) => {
                            svg.removeAttribute('role');
                            svg.setAttribute('aria-hidden', 'true');
                        }}
                        className='fill-foreground'
                    />
                }
                <div className='flex flex-col'>
                    <figcaption className='text-sm font-medium dark:text-white'>
                        {name}
                    </figcaption>
                </div>
            </div>
        </figure>
    );
};