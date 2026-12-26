import { z } from 'zod';

export const experienceSchema = z.object({
    job_title: z.string().min(1, 'Job title is required'),
    company_name: z.string().min(1, 'Company name is required'),
    city: z.string().min(1, 'City is required'),
    country: z.string().min(1, 'Country is required'),
    work_model: z.string().min(1, 'Work model is required'),
    currently_working: z.boolean(),
    show: z.boolean(),
    start_date: z.date().min(1, 'Start date is required'),
    end_date: z.date().optional()
}).refine(
    (data) => data.currently_working || data.end_date !== undefined,
    { message: 'End date is required', path: ['end_date'] }
);

const link = z.string().trim().regex(/^https?:\/\/\S+$/, 'Use a full link, like https://example.com');

export const projectSchema = z.object({
    title: z.string().trim().min(1, 'Title is required'),
    content: z.string().trim().min(1, 'Description is required'),
    link,
    google_play_link: link.or(z.literal('')),
    app_store_link: link.or(z.literal('')),
    image: z.string().min(1, 'Image is required'),
    tags: z.array(z.string()),
    show: z.boolean(),
});

export const shotSchema = z.object({
    src: z.string().min(1, 'Pick a photo or a video'),
    title: z.string().trim().max(40, 'Keep it under 40 characters'),
    circled: z.boolean(),
    note: z.string().trim().max(25, 'Keep it under 25 characters, or it won\'t fit'),
    show: z.boolean(),
});

export const technologySchema = z.object({
    name: z.string().trim().min(1, 'Name is required'),
    image: z.string().min(1, 'Icon is required'),
});
