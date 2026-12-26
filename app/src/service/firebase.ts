import { db } from '@/lib/firebase';
import { PartialBlock } from '@blocknote/core';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, Timestamp, writeBatch } from 'firebase/firestore';
import { Experience } from '@/app/src/types/experience/experience';
import { fileName } from '@/helpers/images';
import { capitalizeFirstLetter } from '@/helpers/string';
import type { Tag } from '@/helpers/tags';

export type UpdateFunctionType = {
    jsonBlocks: PartialBlock[];
    content: string;
    markdown: string;
};

export type AddOrUpdate = {
    firebaseCollection: string;
    id: string;
    data: Record<string, unknown>;
    saveHistory?: boolean;
    // fields that old versions don't keep
    notInHistory?: string[];
};

export type DeleteHistory = {
    firebaseCollection: string;
    id: string;
    history_id?: string;
};

export const addOrUpdateCollection = async ({ firebaseCollection, id, data, saveHistory = true, notInHistory = [] }: AddOrUpdate) => {
    const docRef = doc(db, firebaseCollection, id);

    const prevSnap = await getDoc(docRef);

    // Save old version (if exists)
    if (prevSnap.exists() && saveHistory) {
        const historyRef = collection(db, firebaseCollection, id, 'history');

        await addDoc(historyRef, {
            ...Object.fromEntries(Object.entries(prevSnap.data()).filter(([field]) => !notInHistory.includes(field))),
            archived_at: serverTimestamp(),
        });
    }

    await setDoc(
        docRef,
        {
            ...data,
            updated: serverTimestamp()
        },
        { merge: true }
    );
};

export const deleteHistory = async ({ firebaseCollection, id, history_id }: DeleteHistory) => {
    const docRef = doc(db, firebaseCollection, id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) throw 'Couldn\'t find document in collection';

    if (history_id) {
        const historyDoc = doc(db, firebaseCollection, id, 'history', history_id);
        await deleteDoc(historyDoc);
    } else {
        const historyCollection = collection(db, firebaseCollection, id, 'history');
        const snapshot = await getDocs(historyCollection);
        const deletions = snapshot.docs.map(doc => deleteDoc(doc.ref));
        await Promise.all(deletions);
    }
};

// Firestore keeps a document's history when only the document is deleted, so both go in one batch
export const deleteDocument = async (firebaseCollection: string, id: string) => {
    const history = await getDocs(collection(db, firebaseCollection, id, 'history'));
    const batch = writeBatch(db);
    history.docs.forEach(version => batch.delete(version.ref));
    batch.delete(doc(db, firebaseCollection, id));
    await batch.commit();
};

// for changes over many items, like their order. One batch, so it can't end up half done. Doesn't go into history
export const updateFields = async (firebaseCollection: string, changes: { id: string, fields: object }[]) => {
    const batch = writeBatch(db);
    changes.forEach(({ id, fields }) => batch.update(doc(db, firebaseCollection, id), { ...fields }));
    await batch.commit();
};

export const tagRef = (id: string) => doc(db, 'project_tags', id);

export const saveTag = ({ id, name }: Tag) => setDoc(tagRef(id), { name });

// makes the missing tags and points the projects to them, all or nothing
export const convertTags = async (missing: Tag[], projects: { id: string, tags: string[] }[]) => {
    const batch = writeBatch(db);
    missing.forEach(({ id, name }) => batch.set(tagRef(id), { name }));
    projects.forEach(project => batch.update(doc(db, 'projects', project.id), { tags: project.tags.map(tagRef) }));
    await batch.commit();
};

// together with the projects that had it, so none is left with a tag that's gone
export const deleteTag = async (id: string, projects: { id: string, tags: string[] }[]) => {
    const batch = writeBatch(db);
    projects.forEach(project => batch.update(doc(db, 'projects', project.id), { tags: project.tags.map(tagRef) }));
    batch.delete(tagRef(id));
    await batch.commit();
};

// everything that has an image from the bucket, also the hidden ones
export const getImageUsers = async (): Promise<{ image: string, title: string }[]> => {
    const users = await Promise.all(['projects', 'technologies', 'camera'].map(async section => {
        const snapshot = await getDocs(collection(db, section));
        return snapshot.docs.map(doc => {
            const { image, src, title, name } = doc.data();
            const link = image ?? src ?? '';
            return { image: link, title: `${title || name || fileName(link)} (${capitalizeFirstLetter(section)})` };
        });
    }));
    return users.flat();
};

export const getHistory = async <T extends { id: string, archived_at: string }>(firebaseCollection: string, id: string) => {
    const snapshot = await getDocs(
        query(collection(db, firebaseCollection, id, 'history'), orderBy('archived_at', 'desc'))
    );
    return snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
        archived_at: (doc.data().archived_at as Timestamp).toDate().toISOString(),
    }) as T);
};

export const getExperience = async (id: string) => {
    const experienceSnapshot = await getDoc(
        doc(db, 'experience', id)
    );
    if (!experienceSnapshot.exists()) {
        return null;
    }
     const data = experienceSnapshot.data() as
        Omit<Experience, 'start_date'> & 
        Omit<Experience, 'end_date'> & 
        Omit<Experience, 'updated'> & 
        {
            start_date: Timestamp;
            end_date: Timestamp;
            updated: Timestamp;
        };

    return {
        ...data,
        start_date: data.start_date.toDate().toISOString(),
        end_date: data.end_date?.toDate().toISOString() ?? null,
        updated: data.updated.toDate().toISOString(),
        id: experienceSnapshot.id
    } as Experience;
};