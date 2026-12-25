import type { Rarity } from "../game/rewards"

// Etykieta i plakietka. Pełna paleta rzadkości (okno kafla, siedlisko karty,
// wersja dzienna i nocna) żyje w `[data-rarity]` w styles/creature.css.
export const RARITY_META: Record<
	Rarity,
	{ label: string; border: string; badge: string }
> = {
	common: {
		label: "Pospolity",
		border: "border-emerald-300",
		badge: "bg-emerald-100 text-emerald-800",
	},
	rare: {
		label: "Rzadki",
		border: "border-blue-400",
		badge: "bg-blue-100 text-blue-800",
	},
	epic: {
		label: "Epicki",
		border: "border-purple-400",
		badge: "bg-purple-100 text-purple-800",
	},
	legendary: {
		label: "Legendarny",
		border: "border-amber-400",
		badge: "bg-amber-200 text-amber-900",
	},
}
