// names are in the project_tags collection, projects only point to them
export type Tag = { id: string, name: string };

// zrilich.com only shows projects with this tag
export const PRIVATE_TAG = 'private_project';

// "Private project" -> "private_project"
export const toTagId = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');

// Firestore has references to tags, the app only needs their ids. Projects that aren't converted yet still have text
export const readTags = (tags: (string | { id: string })[] = []) =>
    [...new Set(tags.map(tag => typeof tag === 'string' ? toTagId(tag) : tag.id))];

// a tag from before the collection existed may not be in it yet, its id says enough
export function tagName(id: string, tags: Tag[]) {
    const saved = tags.find(tag => tag.id === id);
    return saved ? saved.name : id.charAt(0).toUpperCase() + id.slice(1).replaceAll('_', ' ');
}

// every tag there is, also the ones that are only on a project
export function listTags(tags: Tag[], projects: { tags: string[] }[]): Tag[] {
    const ids = new Set([...tags.map(tag => tag.id), ...projects.flatMap(project => project.tags)]);
    return [...ids].map(id => ({ id, name: tagName(id, tags) })).sort((first, second) => first.name.localeCompare(second.name));
}
