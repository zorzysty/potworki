import type { ReactNode } from "react"

interface Props {
	onClick: () => void
	children: ReactNode
	variant?: "primary" | "secondary" | "ghost"
	className?: string
	disabled?: boolean
}

const STYLES = {
	primary:
		"bg-(image:--grape-fill) text-white shadow-[0_6px_0_var(--grape-lip)] active:shadow-[0_1px_0_var(--grape-lip)]",
	secondary:
		"bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--lip)] active:shadow-[0_1px_0_var(--lip)]",
	ghost: "bg-white/60 text-[var(--ink)]",
}

// Aktywacja na `click` (jeden, kanoniczny event). Wrażenie natychmiastowości daje CSS
// `:active` + `touch-manipulation` (reagują już na dotknięcie palcem), więc nie potrzebujemy
// `pointerdown` — patrz model wejścia w src/CLAUDE.md.
export function BigButton({
	onClick,
	children,
	variant = "primary",
	className = "",
	disabled,
}: Props) {
	return (
		<button
			type="button"
			disabled={disabled}
			onClick={onClick}
			className={`touch-manipulation select-none rounded-3xl px-7 py-4 text-2xl font-extrabold transition-transform duration-75 active:translate-y-[5px] disabled:opacity-40 ${STYLES[variant]} ${className}`}
		>
			{children}
		</button>
	)
}
