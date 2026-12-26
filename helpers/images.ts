import type { SyntheticEvent } from 'react';

// images are links to the Cloudflare bucket. Old versions in History can still have the name of a file that's gone
export const isImageUrl = (image?: string) => /^https?:\/\//.test(image ?? '');

export const isVideoUrl = (link: string) => /\.(mp4|webm)$/i.test(link);

export const fileName = (link: string) => decodeURIComponent(link.split('/').pop()!);

export const DEFAULT_IMAGE = '/images/default.svg';

export function fallbackToDefault({ currentTarget: img }: SyntheticEvent<HTMLImageElement>) {
    // or it would try forever if the default one is missing too
    if (!img.src.endsWith(DEFAULT_IMAGE)) img.src = DEFAULT_IMAGE;
}
