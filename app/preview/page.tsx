'use client';
import LatexPdfPreview from '@/app/src/components/custom/latex_pdf_preview';
import { useSelector } from 'react-redux';
import { RootState } from '@/app/src/store/store';
import { useLatexPreview } from '@/hooks/useLatexPreview';

export default function EditorPage() {
    const cvData = useSelector((state: RootState) => state.cv);
    const { url, log, status } = useLatexPreview(cvData.data ?? '');

    return (
        <div className='grid h-screen grid-cols-1'>
            <LatexPdfPreview url={url} log={log} status={status} showLog={status === 'error'} />
        </div>
    );
}