export type Shot = {
    id: string,
    // link to a photo or a video
    src: string,
    title: string,
    // the orange pencil, the note is only there with a circle
    circled: boolean,
    note: string,
    // row of film it's in, and its place there
    row: number,
    order: number,
    show: boolean,
    updated?: string;
}
