import type { Difficulty } from "../achievements/catalog"

// Oprawa wizualna osiągnięcia wg trudności (mirror RARITY_META): etykieta PL,
// medalion, pasek i plakietka nagrody. Logika nagród (ile iskierek) żyje w domenie
// `achievements/` (REWARD_BY_DIFFICULTY) — tu są tylko style.
export const TIER_META: Record<
	Difficulty,
	{
		label: string
		badge: string
		bar: string
		tint: string // gradient medalionu
		accent: string // kolor tekstu etykiety trudności
	}
> = {
	easy: {
		label: "Łatwe",
		badge: "bg-emerald-100 text-emerald-800",
		bar: "from-emerald-300 to-emerald-500",
		tint: "from-emerald-200 to-emerald-400",
		accent: "text-emerald-700",
	},
	medium: {
		label: "Średnie",
		badge: "bg-sky-100 text-sky-800",
		bar: "from-sky-300 to-sky-500",
		tint: "from-sky-200 to-sky-400",
		accent: "text-sky-700",
	},
	hard: {
		label: "Trudne",
		badge: "bg-amber-200 text-amber-900",
		bar: "from-amber-300 to-orange-400",
		tint: "from-amber-200 via-amber-300 to-orange-400",
		accent: "text-amber-800",
	},
	// Najwyższy tier (25 iskierek) — premium fiolet/fuksja, wizualnie ponad złotym „Trudne". Tylko endgame szczyty.
	legendary: {
		label: "Legendarne",
		badge: "bg-fuchsia-100 text-fuchsia-800",
		bar: "from-fuchsia-400 via-violet-400 to-purple-500",
		tint: "from-fuchsia-300 via-violet-300 to-purple-500",
		accent: "text-fuchsia-700",
	},
}
