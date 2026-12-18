'use client';
import { useEffect } from 'react';

// every editor with unsaved changes, shared so several editors on one page still ask only once
const dirtyEditors = new Set<symbol>();

// call before navigating from code, links are handled below
export function confirmLeave() {
    return !dirtyEditors.size || window.confirm('You haven\'t saved your changes. Leave anyway?');
}

function onBeforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault();
}

// Next has no way to block navigation, so stop the click before its Link sees it
function onLinkClick(event: MouseEvent) {
    const link = (event.target as Element).closest?.('a');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.target === '_blank' || link.hasAttribute('download')) return;
    // other sites are covered by beforeunload
    if (link.origin !== location.origin || link.pathname === location.pathname) return;
    if (!confirmLeave()) {
        event.preventDefault();
        event.stopPropagation();
    }
}

// shortcut: the browser's back button inside the app isn't caught, handle popstate if that ever loses work
export function useUnsavedWarning(dirty: boolean) {
    useEffect(() => {
        if (!dirty) return;
        const editor = Symbol();
        dirtyEditors.add(editor);
        // adding the same listener twice does nothing
        window.addEventListener('beforeunload', onBeforeUnload);
        document.addEventListener('click', onLinkClick, true);

        return () => {
            dirtyEditors.delete(editor);
            if (dirtyEditors.size) return;
            window.removeEventListener('beforeunload', onBeforeUnload);
            document.removeEventListener('click', onLinkClick, true);
        };
    }, [dirty]);
}
