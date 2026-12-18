'use client';
import { useEffect, useRef } from 'react';
import type { PreviewStatus } from '@/hooks/useLatexPreview';

type LatexPdfPreviewProps = {
    url: string | null;
    log: string;
    status: PreviewStatus;
    showLog: boolean;
};

// the LaTeX service reports errors as "error: main.tex:12: Undefined control sequence"
const ERROR_LINE = /^error: main\.tex:(\d+): (.*)$/m;

export default function LatexPdfPreview({ url, log, status, showLog }: LatexPdfPreviewProps) {
    const logRef = useRef<HTMLPreElement>(null);
    const errorRef = useRef<HTMLElement>(null);
    const error = status === 'error' ? log.match(ERROR_LINE) : null;

    useEffect(() => {
        if (showLog && logRef.current && errorRef.current) {
            logRef.current.scrollTop = errorRef.current.offsetTop;
        }
    }, [showLog, log]);

    return (
        <div className='flex h-full flex-col bg-muted'>
            <div className='relative min-h-0 flex-1'>
                {url ?
                    <iframe src={url} title='PDF preview' className='h-full w-full border-0' />
                :
                    <div className='flex h-full items-center justify-center text-sm text-muted-foreground'>
                        {status === 'compiling' ? 'Building PDF...' : 'No PDF yet'}
                    </div>
                }
                {status !== 'ok' && url &&
                    <div className='pointer-events-none absolute inset-0 bg-background/50' />
                }
            </div>

            {showLog &&
                <section className='flex max-h-1/2 flex-col border-t bg-background' aria-label='Build log'>
                    {status === 'error' &&
                        <p className='border-b px-3 py-2 text-sm font-medium text-destructive' role='alert'>
                            {error ? `Line ${error[1]}: ${error[2]}` : 'Something broke, check the log below'}
                        </p>
                    }
                    <pre ref={logRef} className='relative overflow-auto p-3 font-mono text-xs leading-relaxed text-muted-foreground'>
                        {error ?
                            <>
                                {log.slice(0, error.index)}
                                <mark ref={errorRef} className='bg-destructive/15 text-destructive'>{error[0]}</mark>
                                {log.slice(error.index! + error[0].length)}
                            </>
                        :
                            log || '(empty)'
                        }
                    </pre>
                </section>
            }
        </div>
    );
}
