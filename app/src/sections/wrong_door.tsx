'use client'
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWebHaptics } from 'web-haptics/react';
import { Button } from '@/app/src/components/ui/button';

// the beach cabins from the hero photo, in the same order. The one after the yellow has no door there either
const doors = [
    { name: 'About', href: '/#about', note: 'who I am', color: '#e2582d', slats: true },
    { name: 'Experience', href: '/#experience', note: "where I've worked", color: '#2f9cc9' },
    { name: 'Technologies', href: '/#technologies', note: 'what I use', color: '#c42b37', slats: true },
    { name: 'Projects', href: '/#projects', note: "what I've built", color: '#f0b62c' },
    null,
    { name: 'Contact', href: '/#contact', note: 'come say hi', color: '#1f7a4c' },
];

const echoes = ['your page was here', 'hello?', 'hello? hello?', 'still empty'];
const OPEN_MS = 400;

export default function WrongDoor() {
    const router = useRouter();
    const { trigger } = useWebHaptics();
    const [opened, setOpened] = useState<string | null>(null);
    const [echo, setEcho] = useState(0);
    const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(timerRef.current), []);

    // there's no hover on a phone, so the door opens first and then you go in
    function enter(event: React.MouseEvent, name: string, href: string) {
        trigger('success');
        if (event.metaKey || event.ctrlKey || event.shiftKey || !window.matchMedia('(hover: none)').matches) return;
        event.preventDefault();
        setOpened(name);
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => router.push(href), OPEN_MS);
    }

    return (
        <main id='hero' className='flex min-h-[calc(100svh-var(--header-height,68px))] flex-col justify-between overflow-hidden'>
            <div className='container mx-auto px-6 pt-14 pb-12 md:pt-16'>
                <h1 className='font-display text-6xl md:text-8xl font-semibold tracking-tight leading-[0.95]'>
                    Wrong door<span className='text-brand'>.</span>
                </h1>
                <p className='mt-6 max-w-xl text-lg text-muted-foreground leading-relaxed'>
                    The page you're looking for isn't here. I'm usually behind one of the other ones.
                </p>
                <Button asChild size='lg' className='mt-8 bg-brand text-black font-semibold hover:bg-brand/90'>
                    <Link href='/'>Back to home</Link>
                </Button>
            </div>

            <ul className='cabins'>
                {doors.map((door, index) =>
                    <li key={index} className='cabin' style={{ '--door': door?.color ?? '#8b8478', '--i': index } as React.CSSProperties}>
                        {!door &&
                            <div className='pointer-events-none absolute -top-20 left-1/2 hidden -translate-x-full -rotate-6 flex-col items-end font-hand text-3xl text-foreground/80 select-none md:flex' aria-hidden='true'>
                                <span className='whitespace-nowrap'>you are here</span>
                                <svg className='mr-1 h-10 w-14' viewBox='0 0 60 40' fill='none' stroke='currentColor' strokeWidth='2.5' strokeLinecap='round' strokeLinejoin='round'>
                                    <path d='M6 4 C 18 6, 34 14, 50 32' />
                                    <path d='M41 31 L 51 33 L 50 22' />
                                </svg>
                            </div>
                        }
                        <span className='cabin-vent' aria-hidden='true' />
                        {door ?
                            <Link
                                href={door.href}
                                className='cabin-room'
                                data-open={opened === door.name || undefined}
                                onClick={event => enter(event, door.name, door.href)}
                            >
                                <span className='cabin-note'>{door.note}</span>
                                <span className={`cabin-door ${door.slats ? 'cabin-door-slats' : ''}`}>
                                    <span className='cabin-sign'>{door.name}</span>
                                </span>
                            </Link>
                        :
                            <button
                                type='button'
                                className='cabin-room cabin-empty'
                                onClick={() => {
                                    trigger('warning');
                                    setEcho(current => (current + 1) % echoes.length);
                                }}
                            >
                                <span className='cabin-404'>404</span>
                                <span className='cabin-note' aria-live='polite'>{echoes[echo]}</span>
                            </button>
                        }
                    </li>
                )}
            </ul>
        </main>
    );
}
