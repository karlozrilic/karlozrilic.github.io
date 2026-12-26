'use client'
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useWebHaptics } from 'web-haptics/react';
import { Button } from '@/app/src/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/app/src/components/ui/dialog';
import FilmFrame, { shotName, type FilmShot } from '@/app/src/components/custom/film_frame';
import SectionHeading from '@/app/src/components/custom/section_heading';
import { fetchCamera } from '@/app/src/store/slices/cameraSlice';
import type { AppDispatch, RootState } from '@/app/src/store/store';
import { fallbackToDefault, isVideoUrl } from '@/helpers/images';
import { cn } from '@/lib/utils';

// shown while there's nothing real to show, so until the first photo or video is saved in admin
const samples: FilmShot[] = [
    { src: 'https://picsum.photos/id/1050/1500/1000', title: 'Cliffs', circled: false, note: '' },
    { src: 'https://picsum.photos/id/177/1500/1000', title: 'Hiker', circled: true, note: 'this one!' },
    { src: 'https://picsum.photos/id/524/1500/1000', title: 'Station', circled: false, note: '' },
    { src: 'https://picsum.photos/id/401/1500/1000', title: 'Balloon', circled: false, note: '' },
    { src: 'https://picsum.photos/id/352/1500/1000', title: 'Night drive', circled: false, note: '' },
    { src: 'https://picsum.photos/id/164/1500/1000', title: 'Canal', circled: false, note: '' },
    { src: 'https://picsum.photos/id/1039/1000/1500', title: 'Waterfall', circled: false, note: '' },
    { src: 'https://picsum.photos/id/452/1500/1000', title: 'Concert', circled: true, note: 'loud' },
    { src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', title: 'Flower', circled: false, note: '' },
    { src: 'https://test-videos.co.uk/vids/jellyfish/mp4/h264/720/Jellyfish_720_10s_1MB.mp4', title: 'Jellyfish', circled: false, note: '' },
];

const PHOTOS_PER_STRIP = 4;
const VIDEOS_PER_STRIP = 2;

// photos and videos are never on the same strip, shots already come with the photos first
function cutIntoStrips(shots: FilmShot[]) {
    const videosStart = shots.filter(shot => !isVideoUrl(shot.src)).length;
    const strips: { start: number, perStrip: number, shots: FilmShot[] }[] = [];
    for (let start = 0; start < shots.length;) {
        const isVideo = start >= videosStart;
        const perStrip = isVideo ? VIDEOS_PER_STRIP : PHOTOS_PER_STRIP;
        const end = Math.min(start + perStrip, isVideo ? shots.length : videosStart);
        strips.push({ start, perStrip, shots: shots.slice(start, end) });
        start = end;
    }
    return strips;
}

export default function BehindTheCamera() {
    const { trigger } = useWebHaptics();
    const dispatch = useDispatch<AppDispatch>();
    const { data, status } = useSelector((state: RootState) => state.camera);
    const sectionRef = useRef<HTMLElement>(null);
    const openedFromRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const [current, setCurrent] = useState(0);

    // the edit page loads hidden ones into the store too
    const saved = data.filter(shot => shot.show);
    const loading = status === 'idle' || status === 'loading';
    const shots: FilmShot[] = saved.length || loading ? saved : samples;

    useEffect(() => {
        if (status === 'idle') dispatch(fetchCamera());
    }, [dispatch, status]);

    useEffect(() => {
        const section = sectionRef.current;
        if (!section) return;

        // the section loads after the page, so a link to it had nothing to scroll to yet
        if (window.location.hash === '#camera') section.scrollIntoView();

        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            section.classList.add('visible');
            observer.disconnect();
        }, { rootMargin: '0px 0px -15% 0px' });
        observer.observe(section);

        return () => observer.disconnect();
    }, []);

    function openShot(event: React.MouseEvent<HTMLButtonElement>, index: number) {
        trigger('success');
        openedFromRef.current = event.currentTarget;
        setCurrent(index);
        setOpen(true);
    }

    function move(step: number) {
        trigger('success');
        setCurrent(previous => (previous + step + shots.length) % shots.length);
    }

    function handleKeys(event: React.KeyboardEvent) {
        // the video player uses the arrows itself
        if (event.target instanceof HTMLVideoElement) return;
        if (event.key === 'ArrowLeft') move(-1);
        if (event.key === 'ArrowRight') move(1);
    }

    const shot: FilmShot | undefined = shots[current];

    return (
        <section ref={sectionRef} className='border-t scroll-mt-(--header-height) overflow-x-clip fade-in' id='camera'>
            <div className='container mx-auto px-6 py-16 md:py-28'>
                <div className='mb-6 md:mb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between'>
                    <SectionHeading>Behind the camera</SectionHeading>
                    <p className='max-w-sm text-lg leading-relaxed text-muted-foreground'>
                        I also take photos and make videos. These are a few of my favourites.
                    </p>
                </div>

                {cutIntoStrips(shots).map(strip =>
                    <div key={strip.start} className='film-scroll'>
                        <ul className='film' style={{ '--frames': strip.shots.length, '--per-strip': strip.perStrip } as React.CSSProperties}>
                            {strip.shots.map((stripShot, index) =>
                                <FilmFrame
                                    key={strip.start + index}
                                    shot={stripShot}
                                    number={strip.start + index + 1}
                                    onOpen={event => openShot(event, strip.start + index)}
                                />
                            )}
                        </ul>
                    </div>
                )}
            </div>

            {shot &&
                <Dialog open={open} onOpenChange={setOpen}>
                    <DialogContent
                        showCloseButton={false}
                        aria-describedby={undefined}
                        className='top-0 left-0 flex h-dvh w-full max-w-none translate-0 flex-col gap-0 rounded-none border-0 bg-[#0e0c0b] p-0 text-[#f4efe8] sm:max-w-none'
                        onKeyDown={handleKeys}
                        onCloseAutoFocus={event => {
                            event.preventDefault();
                            openedFromRef.current?.focus();
                        }}
                    >
                        <div className='flex min-h-0 flex-1 items-center justify-center p-3 md:p-8 md:pb-3'>
                            {isVideoUrl(shot.src) ?
                                <video key={shot.src} src={shot.src} controls autoPlay playsInline className='max-h-full max-w-full' />
                            :
                                <img key={shot.src} src={shot.src} alt={shotName(shot, current + 1)} onError={fallbackToDefault} className='max-h-full max-w-full object-contain' />
                            }
                        </div>
                        <div className='flex items-center gap-1 px-3 pb-4 md:px-8 md:pb-6'>
                            <DialogTitle className={cn('font-hand text-3xl font-normal', !shot.title && 'sr-only')}>{shotName(shot, current + 1)}</DialogTitle>
                            <span className='ml-auto mr-2 tabular-nums text-sm text-[#f4efe8]/70'>{current + 1} of {shots.length}</span>
                            <Button variant='ghost' size='icon-lg' className={controlStyle} aria-label='Previous' onClick={() => move(-1)}>
                                <ChevronLeft className='size-6' />
                            </Button>
                            <Button variant='ghost' size='icon-lg' className={controlStyle} aria-label='Next' onClick={() => move(1)}>
                                <ChevronRight className='size-6' />
                            </Button>
                            <DialogClose asChild>
                                <Button variant='ghost' size='icon-lg' className={controlStyle} aria-label='Close'>
                                    <X className='size-6' />
                                </Button>
                            </DialogClose>
                        </div>
                    </DialogContent>
                </Dialog>
            }
        </section>
    );
}

// always on the dark background, so no theme colors here
const controlStyle = 'hover:bg-white/15 hover:text-white dark:hover:bg-white/15';
