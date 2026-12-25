import { type RefObject, useEffect } from "react"

export const whenIdle = () =>
	new Promise<void>((done) => {
		// Safari nie ma requestIdleCallback
		if (window.requestIdleCallback)
			window.requestIdleCallback(() => done(), { timeout: 2000 })
		else setTimeout(done, 300)
	})

// Długie siatki (Kolekcja, Osiągnięcia) wchodzą z `content-visibility: auto`,
// bo to skraca wejście, ale przy scrollu każdy odsłaniany kafel kosztuje klatkę.
// Zaraz po pierwszej klatce malujemy więc całą resztę JEDNYM ruchem (partie
// kosztowały wielokrotnie więcej i gubiły klatki pod palcem) — dalej przewija
// sam kompozytor. `key` = filtr listy (nowe kafle trzeba odkryć od nowa).
export function usePaintInIdle(
	ref: RefObject<HTMLElement | null>,
	key: string,
) {
	// biome-ignore lint/correctness/useExhaustiveDependencies: `key` to wyzwalacz, nie odczyt
	useEffect(() => {
		let alive = true
		whenIdle().then(() => {
			if (!alive) return
			for (const el of ref.current?.children ?? [])
				(el as HTMLElement).style.contentVisibility = "visible"
		})
		return () => {
			alive = false
		}
	}, [ref, key])
}
