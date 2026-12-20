'use client'
import { useEffect, useRef, useState } from 'react';
import Polaroid from '@/app/src/components/custom/polaroid';

const captions = ['developing...', 'shaking it a bit', 'almost there'];
const MIN_MS = 1200;
const FLY_MS = 700;
const EASE = 'cubic-bezier(.65, 0, .35, 1)';

// set on a fresh load, inside the app (like from the 404 page) it's still in the address
const goesToSection = () => Boolean((window as { __pendingHash?: string }).__pendingHash || window.location.hash);

export default function HomeIntro({ ready, onDone }: { ready: boolean, onDone: () => void }) {
    const boxRef = useRef<HTMLDivElement>(null);
    const startedRef = useRef(false);
    const [step, setStep] = useState(0);
    const [minPassed, setMinPassed] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [flying, setFlying] = useState(false);
    const [boxStyle, setBoxStyle] = useState<React.CSSProperties>({
        left: '50%',
        top: '50%',
        width: 'min(70vw, 400px)',
        translate: '-50% -50%',
    });

    useEffect(() => {
        document.documentElement.classList.add('intro-running');

        // a reload restores the old scroll position, which leaves the polaroid nowhere to land
        if (!goesToSection()) {
            history.scrollRestoration = 'manual';
            window.scrollTo(0, 0);
        }

        const minTimer = setTimeout(() => setMinPassed(true), MIN_MS);
        const captionTimer = setInterval(() => setStep(s => (s + 1) % captions.length), 500);
        return () => {
            clearTimeout(minTimer);
            clearInterval(captionTimer);
            document.documentElement.classList.remove('intro-running', 'intro-landing');
        };
    }, []);

    useEffect(() => {
        if (!ready || !minPassed || startedRef.current) return;
        startedRef.current = true;
        setLeaving(true);

        const box = boxRef.current;
        const target = document.querySelector<HTMLElement>('.hero-polaroid')?.parentElement;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // the page is going to scroll somewhere else, so there's nowhere to land
        if (!box || !target || reduceMotion || goesToSection() || window.scrollY > 0) {
            // show the real photo now so it's already there while the cover fades
            document.documentElement.classList.remove('intro-running');
            const timer = setTimeout(onDone, reduceMotion ? 0 : FLY_MS);
            return () => clearTimeout(timer);
        }

        document.documentElement.classList.add('intro-landing');

        // switch from the centered % values to px, otherwise there's nothing to animate from
        // absolute so it scrolls with the page, otherwise scrolling mid-flight makes it miss the spot
        const from = box.getBoundingClientRect();
        setBoxStyle({ position: 'absolute', left: from.left + window.scrollX, top: from.top + window.scrollY, width: from.width, translate: '0 0' });

        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
                const to = target.getBoundingClientRect();
                setFlying(true);
                setBoxStyle({
                    position: 'absolute',
                    left: to.left + window.scrollX,
                    top: to.top + window.scrollY,
                    width: to.width,
                    translate: '0 0',
                    transition: `left ${FLY_MS}ms ${EASE}, top ${FLY_MS}ms ${EASE}, width ${FLY_MS}ms ${EASE}`,
                });
            });
        });
        const timer = setTimeout(onDone, FLY_MS + 50);

        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(timer);
        };
    }, [ready, minPassed, onDone]);

    const shaking = !leaving && step === 1;

    return (
        <>
            <div
                className='fixed inset-0 z-50 bg-background transition-opacity'
                style={{ opacity: leaving ? 0 : 1, transitionDuration: `${FLY_MS}ms` }}
                role='status'
                aria-live='polite'
            >
                <span className='sr-only'>Loading</span>
            </div>
            <div
                ref={boxRef}
                className={`fixed z-51 transition-opacity duration-500 ${leaving && !flying ? 'opacity-0' : ''}`}
                style={boxStyle}
                aria-hidden='true'
            >
                <Polaroid
                    caption={flying ? 'Šibenik, Croatia' : captions[step]}
                    className={`loading-polaroid w-full transition-[rotate] ${flying ? 'rotate-3' : '-rotate-3'} ${shaking ? 'is-shaking' : ''}`}
                    style={{ transitionDuration: `${FLY_MS}ms` }}
                    imgClassName='loading-develop'
                    priority
                />
            </div>
        </>
    );
}
