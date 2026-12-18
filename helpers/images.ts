import type { SyntheticEvent } from 'react';

// an image is either a file from public/images or the full URL of an uploaded one
export const isImageUrl = (image: string) => /^https?:\/\//.test(image);

// projects are stored without an extension, technologies with one
export const projectImageSrc = (image: string) => isImageUrl(image) ? image : `/images/projects/${image}.svg`;
export const technologyImageSrc = (image: string) => isImageUrl(image) ? image : `/images/icons/${image}`;

export function fallbackToPng({ currentTarget: img }: SyntheticEvent<HTMLImageElement>) {
    if (img.src.endsWith('.svg')) img.src = img.src.replace(/\.svg$/, '.png');
}
