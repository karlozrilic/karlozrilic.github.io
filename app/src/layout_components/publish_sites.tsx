'use client'
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Rocket } from 'lucide-react';
import { toast } from 'sonner';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuAction,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/app/src/components/ui/sidebar';
import { Spinner } from '@/app/src/components/ui/spinner';
import { formatDate } from '@/helpers/constants';
import { cn } from '@/lib/utils';

const PUBLISH_URL = 'https://portfolio-proxy-mocha.vercel.app/api/publish';
const POLL_MS = 1000;

const SITES = {
    portfolio: { name: 'Portfolio', url: 'https://karlozrilic.github.io' },
    zrilich: { name: 'ZrilicH', url: 'https://zrilich.com' },
};
type Site = keyof typeof SITES;
const siteKeys = Object.keys(SITES) as Site[];

type Run = {
    id: number;
    status: string;
    conclusion: string | null;
    startedAt: string;
    finishedAt: string | null;
    commit: string;
    message: string;
    url: string;
};
type Status = Record<Site, {
    latest: Run | null;
    live: Run | null;
    // commits on master that aren't on the site, null if GitHub couldn't tell
    unpublished?: { count: number, messages: string[] } | null;
    up?: boolean;
    error?: string;
}>;

async function callProxy(method: 'GET' | 'POST', query = '') {
    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(PUBLISH_URL + query, { method, headers: { Authorization: `Bearer ${token}` } });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error ?? response.statusText);
    return body;
}

const formatTime = (date: string | null) => date ? formatDate(new Date(date), { time: true }) : '';

function announce(site: Site, run: Run) {
    const { name, url } = SITES[site];
    if (run.conclusion === 'success') {
        const seconds = Math.round((Date.parse(run.finishedAt!) - Date.parse(run.startedAt)) / 1000);
        toast.success(`${name} is live`, {
            description: `${formatTime(run.finishedAt)}, took ${seconds}s. ${run.commit} ${run.message}`,
            action: { label: 'Open', onClick: () => window.open(url, '_blank') },
            duration: Infinity,
            closeButton: true,
        });
    } else {
        toast.error(`${name} was not published`, {
            description: `The build ended as: ${run.conclusion}`,
            action: { label: 'Open log', onClick: () => window.open(run.url, '_blank') },
            duration: Infinity,
            closeButton: true,
        });
    }
}

export default function PublishSites() {
    const [status, setStatus] = useState<Status | null>(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState<Site[]>([]);
    // sites being published, with the run that was already there before (it isn't the one to wait for)
    const watching = useRef(new Map<Site, number | null>());

    const loading = useRef(false);

    const refresh = useCallback(async () => {
        if (loading.current) return;
        loading.current = true;
        let next: Status;
        try {
            next = await callProxy('GET');
        } catch {
            setFailed(true);
            return;
        } finally {
            loading.current = false;
        }

        for (const site of siteKeys) {
            const latest = next[site].latest;
            if (!latest) continue;
            if (latest.status !== 'completed') {
                // also picks up runs started on GitHub or before a reload
                if (!watching.current.has(site)) watching.current.set(site, null);
            } else if (watching.current.has(site) && watching.current.get(site) !== latest.id) {
                watching.current.delete(site);
                announce(site, latest);
            }
        }
        setFailed(false);
        setStatus(next);
        setBusy([...watching.current.keys()]);
    }, []);

    useEffect(() => {
        refresh();
        // you push in another window, so look again when you come back
        const onVisible = () => document.visibilityState === 'visible' && refresh();
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [refresh]);

    const polling = busy.length > 0;
    useEffect(() => {
        if (!polling) return;
        let timer: ReturnType<typeof setTimeout>;
        let stopped = false;
        // waits for each answer, they can take longer than the pause and would come back out of order
        const poll = async () => {
            await refresh();
            if (!stopped) timer = setTimeout(poll, POLL_MS);
        };
        timer = setTimeout(poll, POLL_MS);
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [polling, refresh]);

    async function publish(site: Site) {
        // set before the request so a poll in the meantime doesn't re-enable the button
        watching.current.set(site, status?.[site].latest?.id ?? null);
        setBusy([...watching.current.keys()]);
        try {
            const { previousRunId } = await callProxy('POST', `?site=${site}`);
            watching.current.set(site, previousRunId);
            toast.info(`Publishing ${SITES[site].name}, you'll get a message here when it's live`);
        } catch (error) {
            watching.current.delete(site);
            toast.error(`Publish failed: ${error instanceof Error ? error.message : error}`);
        }
        setBusy([...watching.current.keys()]);
    }

    function describe(site: Site) {
        if (busy.includes(site)) return 'Publishing...';
        if (!status) return failed ? 'Status unavailable' : 'Checking...';
        const { latest, live, up, error } = status[site];
        if (up === false) return "Site is down, can't reach it";
        if (error) return error;
        if (latest && latest.conclusion !== 'success') return `Last publish: ${latest.conclusion}`;
        return live ? `Live since ${formatTime(live.finishedAt)}` : 'Never published';
    }

    function dotColor(site: Site) {
        if (busy.includes(site)) return 'bg-orange-500 animate-pulse motion-reduce:animate-none';
        const up = failed ? undefined : status?.[site].up;
        if (up === undefined) return 'bg-muted-foreground/40';
        return up ? 'bg-green-500' : 'bg-red-500';
    }

    return (
        <SidebarGroup>
            <SidebarGroupLabel>Publish</SidebarGroupLabel>
            <SidebarMenu>
                {siteKeys.map(site => {
                    const isBusy = busy.includes(site);
                    const run = status?.[site].latest;
                    const unpublished = isBusy ? null : status?.[site].unpublished;
                    return (
                        <SidebarMenuItem key={site}>
                            <SidebarMenuButton
                                size='lg'
                                className='h-auto min-h-12'
                                onClick={() => publish(site)}
                                // an older proxy ignores the site and publishes the portfolio, so wait for a status first
                                disabled={isBusy || !status}
                                title={unpublished?.count ?
                                    `Not published yet:\n${unpublished.messages.join('\n')}${unpublished.count > unpublished.messages.length ? '\n...' : ''}`
                                : run ? `${run.commit} ${run.message}` : undefined}
                            >
                                {isBusy ? <Spinner /> : <Rocket />}
                                <span className='grid flex-1 leading-tight'>
                                    <span className='flex items-center gap-2 font-medium'>
                                        Publish {SITES[site].name}
                                        {/* the line below says the same in words */}
                                        <span aria-hidden className={cn('size-2 shrink-0 rounded-full', dotColor(site))} />
                                    </span>
                                    <span className='truncate text-xs text-muted-foreground' aria-live='polite'>{describe(site)}</span>
                                    {!!unpublished?.count &&
                                        <span className='truncate text-xs font-medium text-orange-700 dark:text-orange-400'>
                                            {unpublished.count} new {unpublished.count === 1 ? 'commit' : 'commits'} to publish
                                        </span>
                                    }
                                </span>
                            </SidebarMenuButton>
                            {run &&
                                <SidebarMenuAction asChild>
                                    <a href={run.url} target='_blank' rel='noopener' aria-label={`${SITES[site].name} publish log on GitHub`}>
                                        <ExternalLink />
                                    </a>
                                </SidebarMenuAction>
                            }
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
