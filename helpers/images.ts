import type { SyntheticEvent } from 'react';

// an image is either a file from public/images or the full URL of an uploaded one
export const isImageUrl = (image: string) => /^https?:\/\//.test(image);

// projects are stored without an extension, technologies with one
export const projectImageSrc = (image: string) => isImageUrl(image) ? image : `/images/projects/${image}.svg`;
export const technologyImageSrc = (image: string) => isImageUrl(image) ? image : `/images/icons/${image}`;

// shown when an image is missing or can't be loaded
export const DEFAULT_IMAGE = '/images/default.svg';

export function fallbackToDefault({ currentTarget: img }: SyntheticEvent<HTMLImageElement>) {
    // or it would try forever if the default one is missing too
    if (!img.src.endsWith(DEFAULT_IMAGE)) img.src = DEFAULT_IMAGE;
}
