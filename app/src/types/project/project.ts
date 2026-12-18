export type Project = {
    id: string;
    title: string;
    content: string;
    image: string;
    link: string;
    google_play_link?: string;
    app_store_link?: string;
    tags: string[];
    show: boolean;
    updated: string;
}