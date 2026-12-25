// Przypięte „✕" karty-modala (lewy górny róg) — JEDYNY przycisk zamykania
// kart (dawne „Zamknij" na dole długiej karty bywało poza viewportem);
// tap w tło nadal zamyka. Umieszczać na NIEPRZEWIJANYM elemencie
// (relative wrapper karty), nigdy wewnątrz kontenera z overflow —
// inaczej ✕ odpływa ze scrollem albo obcina go clip osi.
export function ModalCloseX({
	onClose,
	label = "Zamknij",
}: {
	onClose: () => void
	label?: string
}) {
	return (
		<button
			type="button"
			aria-label={label}
			onClick={onClose}
			className="absolute -left-3 -top-3 z-20 flex h-16 w-16 touch-manipulation items-center justify-center active:scale-90"
		>
			{/* cel 64 px, ale widoczny krążek mniejszy — nie zasłania artu */}
			<span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)] shadow-[0_3px_0_var(--lip)]">
				<svg
					viewBox="0 0 24 24"
					className="h-6 w-6"
					stroke="currentColor"
					strokeWidth="3.5"
					strokeLinecap="round"
					aria-hidden="true"
				>
					<path d="M6 6 18 18M18 6 6 18" />
				</svg>
			</span>
		</button>
	)
}
