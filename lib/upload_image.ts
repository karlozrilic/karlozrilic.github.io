// Not set up yet, so the upload button stays hidden until this is set.
// The endpoint gets POST ?folder=projects|icons&name=<file name> with the image as the body
// and a Firebase ID token as Bearer. It has to check the token like api/publish does in portfolio-proxy,
// put the file in the bucket and answer { url } or { error }.
const UPLOAD_URL = process.env.NEXT_PUBLIC_IMAGE_UPLOAD_URL;
const MAX_MB = 4; // Vercel functions refuse bodies over 4.5 MB

export type ImageFolder = 'projects' | 'icons';

export const canUpload = !!UPLOAD_URL;

export async function uploadImage(file: File, folder: ImageFolder): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('that\'s not an image');
    if (file.size > MAX_MB * 1024 * 1024) throw new Error(`the image is over ${MAX_MB} MB`);

    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(`${UPLOAD_URL}?folder=${folder}&name=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': file.type },
        body: file,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.url) throw new Error(body?.error ?? `the server answered ${response.status}`);
    return body.url;
}
