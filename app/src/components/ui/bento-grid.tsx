import { ComponentPropsWithoutRef, ReactNode } from 'react'

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faAppStoreIos, faGooglePlay } from '@fortawesome/free-brands-svg-icons'
import { cn } from '@/lib/utils'
import { Badge } from './badge'

// runs during prerender too, so no window here
function isExternalLink(link: string): boolean {
	return /^https?:\/\//.test(link) && !link.includes('karlozrilic.github.io');
}

interface BentoGridProps extends ComponentPropsWithoutRef<'div'> {
    children: ReactNode
    className?: string
}

interface BentoCardProps extends ComponentPropsWithoutRef<'div'> {
    name: string
    className: string
    background: ReactNode
    description: string
    href: string
    googlePlayLink?: string
    appStoreLink?: string
	tags: string[]
}

const BentoGrid = ({ children, className, ...props }: BentoGridProps) => {
    return (
        <div
			className={cn(
				'grid auto-rows grid-cols-3 gap-4',
				className
			)}
			{...props}
        >
          	{children}
        </div>
    )
}

const BentoCard = ({
    name,
    className,
    background,
    description,
    href,
    googlePlayLink,
    appStoreLink,
	tags,
    ...props
}: BentoCardProps) => {
	const stores = [
		{ label: 'Google Play', icon: faGooglePlay, link: googlePlayLink },
		{ label: 'App Store', icon: faAppStoreIos, link: appStoreLink },
	].filter(store => store.link);

	return (
	<div
		key={name}
		className={cn(
			'group h-fit relative col-span-3 md:col-span-1 flex flex-col  justify-between md:justify-start overflow-hidden rounded-xl',
			// light styles
			'bg-background [box-shadow:0_0_0_1px_rgba(0,0,0,.03),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)]',
			// dark styles
			'dark:bg-background transform-gpu dark:[border:1px_solid_rgba(255,255,255,.1)]',
			className
		)}
		data-tags={tags}
		{...props}
	>
		<a 
			href={href}
			target={isExternalLink(href) ? '_blank' : '_self'}
			key={name}
			className='relative grow overflow-hidden'
		>
			<div>{background}</div>
			{/* solid bg so it slides over the logo panel instead of onto it */}
			<div className='relative z-10 bg-background p-3 md:p-4 transform-gpu transition-transform duration-300 lg:group-hover:-translate-y-12'>
				<div className='pointer-events-none flex flex-col gap-1 mb-2 md:mb-0'>
					<h3 className='text-xl font-semibold text-neutral-700 dark:text-neutral-300'>
						{name}
					</h3>
					<p className='max-w-lg text-neutral-400 line-clamp-2'>{description}</p>
				</div>

				<div
					className={cn(
						'pointer-events-none flex w-full translate-y-0 transform-gpu flex-row items-center transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 lg:hidden'
					)}
				>
					<div className='mt-auto pt-2'>
						{tags.map((tag, index) => 
							<Badge
								key={index}
								variant='default'
								className='inline-block text-xs font-semibold mr-2 px-3 py-1 rounded-full'
							>{tag}</Badge>
						)}
					</div>
				</div>
			</div>

			<div
				className={cn(
					'pointer-events-none absolute bottom-0 hidden w-full translate-y-10 transform-gpu flex-row items-center px-4 pb-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 lg:flex'
				)}
			>
				<div>
					{tags.map((tag, index) => 
						<Badge
							key={index}
							variant='default'
							className='inline-block text-xs font-semibold mr-2 px-3 py-1 rounded-full'
						>{tag}</Badge>
					)}
				</div>
			</div>

			<div className='pointer-events-none absolute inset-0 z-20 transform-gpu transition-all duration-300 group-hover:bg-black/[.03] group-hover:dark:bg-neutral-800/10' />
		</a>

		{/* outside the card link, links can't be nested */}
		{stores.length > 0 &&
			<div className='relative z-10 flex flex-wrap gap-2 border-t bg-background p-3 md:px-4'>
				{stores.map(({ label, icon, link }) =>
					<a
						key={label}
						href={link}
						target='_blank'
						rel='noopener'
						aria-label={`${name} on ${label}`}
						className='inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent'
					>
						<FontAwesomeIcon icon={icon} className='size-4' />
						{label}
					</a>
				)}
			</div>
		}
	</div>
	);
}

export { BentoCard, BentoGrid }
