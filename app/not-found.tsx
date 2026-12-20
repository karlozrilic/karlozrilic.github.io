import type { Metadata } from 'next';
import WrongDoor from '@/app/src/sections/wrong_door';
import Footer from '@/app/src/layout_components/footer';

export const metadata: Metadata = {
    title: 'Wrong door | Karlo Zrilić',
};

export default function NotFound() {
    return (
        <>
            <WrongDoor />
            <Footer />
        </>
    );
}
