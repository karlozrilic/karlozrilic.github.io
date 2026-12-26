export type Shot = {
    id: string,
    // link to a photo or a video
    src: string,
    title: string,
    // the orange pencil, the note is only there with a circle
    circled: boolean,
    note: string,
    order: number,
    show: boolean,
    updated?: string;
}
