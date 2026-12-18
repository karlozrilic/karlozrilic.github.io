// puts the image in the Cloudflare bucket, see api/upload in portfolio-proxy
const UPLOAD_URL = 'https://portfolio-proxy-mocha.vercel.app/api/upload';
const MAX_MB = 4; // Vercel functions refuse bodies over 4.5 MB

export type ImageFolder = 'projects' | 'icons';

export async function uploadImage(file: File, folder: ImageFolder): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('that\'s not an image');
    if (file.size > MAX_MB * 1024 * 1024) throw new Error(`the image is over ${MAX_MB} MB`);

    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(`${UPLOAD_URL}?folder=${folder}&name=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
        body: file,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.url) throw new Error(body?.error ?? `the server answered ${response.status}`);
    return body.url;
}
