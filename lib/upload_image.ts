import { fileName, isVideoUrl } from '@/helpers/images';

// images are in the Cloudflare bucket, see api/upload in portfolio-proxy
const UPLOAD_URL = 'https://portfolio-proxy-mocha.vercel.app/api/upload';
const MAX_MB = 4; // Vercel functions refuse bodies over 4.5 MB
const MAX_VIDEO_MB = 200;
const PHOTO_SIZE = 2400;

export type ImageFolder = 'projects' | 'icons' | 'camera';

async function callProxy(query: string, init?: RequestInit) {
    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(UPLOAD_URL + query, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) throw new Error(body?.error ?? `the server answered ${response.status}`);
    return body;
}

export async function listImages(folder: ImageFolder): Promise<string[]> {
    return (await callProxy(`?folder=${folder}`)).images;
}

export async function deleteImage(image: string, folder: ImageFolder) {
    await callProxy(`?folder=${folder}&name=${encodeURIComponent(fileName(image))}`, { method: 'DELETE' });
}

// photos from a camera are around 10 MB. This also removes the location that phones save in them
async function shrinkPhoto(file: File) {
    const photo = await createImageBitmap(file).catch(() => {
        throw new Error('this browser can\'t open that photo, try a jpg');
    });
    const scale = Math.min(1, PHOTO_SIZE / Math.max(photo.width, photo.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(photo.width * scale);
    canvas.height = Math.round(photo.height * scale);
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    photo.close();

    const smaller = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!smaller) throw new Error('the photo couldn\'t be made smaller');
    return new File([smaller], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: smaller.type });
}

// too big for Vercel, so the proxy only signs a link and the browser sends it straight to the bucket
async function uploadVideo(file: File, folder: ImageFolder, onProgress?: (percent: number) => void): Promise<string> {
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`the video is over ${MAX_VIDEO_MB} MB`);

    const { uploadUrl, headers, url } = await callProxy(`?folder=${folder}&name=${encodeURIComponent(file.name)}`, { method: 'POST' });
    await new Promise<void>((resolve, reject) => {
        // fetch can't tell how much is already uploaded
        const request = new XMLHttpRequest();
        request.open('PUT', uploadUrl);
        Object.entries<string>(headers).forEach(([name, value]) => request.setRequestHeader(name, value));
        request.upload.onprogress = ({ loaded, total }) => onProgress?.(Math.round(loaded / total * 100));
        request.onload = () => request.status === 200 ? resolve() : reject(new Error(`Cloudflare answered ${request.status}`));
        request.onerror = () => reject(new Error('Cloudflare didn\'t accept it. Check your connection and the CORS policy of the bucket'));
        request.send(file);
    });
    return url;
}

export async function uploadImage(file: File, folder: ImageFolder, onProgress?: (percent: number) => void): Promise<string> {
    if (folder === 'camera') {
        if (isVideoUrl(file.name)) return uploadVideo(file, folder, onProgress);
        if (file.type.startsWith('video/')) throw new Error('only mp4 and webm videos play in every browser');
    }
    if (!file.type.startsWith('image/')) throw new Error('that\'s not an image');
    const image = folder === 'camera' ? await shrinkPhoto(file) : file;
    if (image.size > MAX_MB * 1024 * 1024) throw new Error(`the image is over ${MAX_MB} MB`);

    const { url } = await callProxy(`?folder=${folder}&name=${encodeURIComponent(image.name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: image,
    });
    return url;
}
