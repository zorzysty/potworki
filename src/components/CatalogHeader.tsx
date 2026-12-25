import type { ReactNode } from "react"

// SVG zamiast glifu „←": znak z czcionki wychodził cienki i niewyśrodkowany.
export function BackArrow() {
	return (
		<svg
			viewBox="0 0 24 24"
			className="mx-auto h-7 w-7"
			fill="none"
			stroke="currentColor"
			strokeWidth="3.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d="M20 12H5m7-7-7 7 7 7" />
		</svg>
	)
}

// Shared navigation shell; callers own the wallet contents and reward animations.
export function CatalogHeader({
	title,
	onBack,
	children,
}: {
	title: string
	onBack: () => void
	children: ReactNode
}) {
	return (
		<header className="catalog-header">
			<button
				type="button"
				onClick={onBack}
				className="map-back touch-manipulation text-2xl font-extrabold text-grape-dark active:scale-90"
				aria-label="Wróć do domku"
			>
				<BackArrow />
			</button>
			<h1>{title}</h1>
			{children}
		</header>
	)
}
