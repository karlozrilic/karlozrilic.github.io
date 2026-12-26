'use client'
import { useRef } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlay } from '@fortawesome/free-solid-svg-icons';
import type { Shot } from '@/app/src/types/camera/shot';
import { fallbackToDefault, isVideoUrl } from '@/helpers/images';

export type FilmShot = Pick<Shot, 'src' | 'title' | 'circled' | 'note'>;

export const shotName = ({ src, title }: FilmShot, number: number) => title || `${isVideoUrl(src) ? 'Video' : 'Photo'} ${number}`;

// one frame on a strip of film, has to be inside .film. Without onOpen it's only for looking at
export default function FilmFrame({ shot, number, wide = isVideoUrl(shot.src), onOpen }: {
    shot: FilmShot;
    number?: number;
    // shaped like a video. All frames in a row have to be the same
    wide?: boolean;
    onOpen?: React.MouseEventHandler<HTMLButtonElement>;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const isVideo = isVideoUrl(shot.src);
    const className = `film-picture ${wide ? 'aspect-video' : 'aspect-[3/2]'}`;

    const picture = isVideo ?
        <>
            <video
                ref={videoRef}
                src={shot.src}
                muted
                loop
                playsInline
                preload='metadata'
                tabIndex={-1}
                // iPhones show nothing until the video is moved. Don't use #t=0.1 in the link, Safari can fail to load it
                onLoadedMetadata={event => { event.currentTarget.currentTime = 0.1; }}
            />
            <span className='film-play'><FontAwesomeIcon icon={faPlay} /></span>
        </>
    :
        <img src={shot.src} alt='' loading='lazy' onError={fallbackToDefault} />;

    // rejects if the mouse leaves before it starts, nothing to do about that
    const play = () => { videoRef.current?.play().catch(() => {}); };
    const pause = () => videoRef.current?.pause();

    return (
        <li className='film-frame'>
            {onOpen ?
                <button
                    type='button'
                    className={className}
                    aria-label={`${isVideo ? 'Play video' : 'Open photo'}: ${shotName(shot, number ?? 1)}`}
                    onClick={onOpen}
                    onMouseEnter={play}
                    onMouseLeave={pause}
                >
                    {picture}
                </button>
            :
                <div className={className} onMouseEnter={play} onMouseLeave={pause}>{picture}</div>
            }
            <span className='film-edge' aria-hidden='true'>
                <span>{number}</span>
                <span className='truncate'>{shot.title}</span>
            </span>
            {shot.circled &&
                <>
                    {/* not all frames have the same shape, so the circle stretches */}
                    <svg className='film-circle' viewBox='0 0 300 200' preserveAspectRatio='none' fill='none' aria-hidden='true'>
                        <path pathLength='1' d='M 52 26 C 120 -14, 262 -14, 296 58 C 324 132, 236 212, 138 208 C 40 206, -18 152, 2 82 C 18 36, 84 -2, 186 0' />
                    </svg>
                    {shot.note && <span className='film-note font-hand'>{shot.note}</span>}
                </>
            }
        </li>
    );
}
