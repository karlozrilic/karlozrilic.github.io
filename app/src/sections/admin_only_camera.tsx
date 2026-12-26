'use client'
import dynamic from 'next/dynamic';
import { useAuth } from '@/hooks/useAuth';

// loaded on demand, so visitors don't download it either
const BehindTheCamera = dynamic(() => import('@/app/src/sections/behind_the_camera'), { ssr: false });

// "Behind the camera" while only admins can see it. To make it live:
// 1. in app/page.tsx and app/admin/[product]/[section]/page.tsx use BehindTheCamera instead, and delete this file
// 2. remove the user check on its link in header.tsx
// 3. add fetchCamera() to build_state.ts, so it's in the page like the other sections
// 4. delete the samples in behind_the_camera.tsx
export default function AdminOnlyCamera() {
    const { user } = useAuth();
    return user && <BehindTheCamera />;
}
