import { useEffect } from "react"
import {
	ACHIEVEMENTS_BY_ID,
	REWARD_BY_DIFFICULTY,
} from "../achievements/catalog"
import { useGame } from "../store/store"
import { TIER_META } from "./achievementTier"

// jak długo jeden toast jest widoczny zanim ustąpi następnemu z kolejki
const TOAST_MS = 3200

// Powiadomienie „osiągnięcie zdobyte!" w stylu Xbox/Steam. Renderowane globalnie
// (App.tsx, nad ekranami). Kolejka w store (`achievementQueue`) jest zasilana przez
// checkAchievements; tu pokazujemy pierwszy element i po chwili sam ustępuje.
// Kontener ma pointer-events-none (nie psuje keypadu/gry) — dotyk łapie tylko sama
// karta: tap prowadzi na ekran osiągnięć (tam czekają iskierki do odbioru).
export function AchievementToast() {
	const queue = useGame((s) => s.achievementQueue)
	const shift = useGame((s) => s.shiftAchievementToast)
	const goTo = useGame((s) => s.goTo)
	const currentId = queue[0]

	useEffect(() => {
		if (!currentId) return
		const t = setTimeout(shift, TOAST_MS)
		return () => clearTimeout(t)
	}, [currentId, shift])

	if (!currentId) return null
	const def = ACHIEVEMENTS_BY_ID.get(currentId)
	if (!def) return null
	const tier = TIER_META[def.difficulty]

	return (
		<div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+8px)] z-[60] flex justify-center px-3">
			<button
				key={currentId}
				type="button"
				onClick={() => goTo("achievements")}
				className="achievement-toast anim-toast-in"
			>
				<div
					className={`achievement-toast-icon bg-gradient-to-br ${tier.tint}`}
				>
					{def.icon}
				</div>
				<div className="min-w-0 flex-1">
					<div className="achievement-toast-kicker">
						🏅 Osiągnięcie zdobyte!
					</div>
					<div className="truncate text-base font-extrabold leading-tight">
						{def.title}
					</div>
				</div>
				<div className={`achievement-reward ${tier.badge}`}>
					✨ {REWARD_BY_DIFFICULTY[def.difficulty]}
				</div>
			</button>
		</div>
	)
}
