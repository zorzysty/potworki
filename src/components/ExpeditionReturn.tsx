import { useEffect, useState } from "react"
import { EXPEDITIONS_BY_ID } from "../game/expeditions"
import type { RoundState } from "../game/round"
import { monsterById } from "../monsters/catalog"
import { confetti } from "./confetti"
import { MonsterStage } from "./MonsterStage"
import { RARITY_META } from "./rarity"
import { useScrollLock } from "./useScrollLock"

// Splash powrotu z wyprawy (wzór GateReveal): pełny ekran nad podsumowaniem
// rundy, zamykany tapem. Nagroda i znaleziony potworek są już zapisane przy
// finalizacji — ten komponent tylko pokazuje. Sekwencja: podróżnik → po chwili
// znalezisko (gdy jest) z konfetti.
export function ExpeditionReturn({
	back,
	onDone,
}: {
	back: NonNullable<RoundState["expeditionReturn"]>
	onDone: () => void
}) {
	const foundMonster =
		back.foundMonsterId === null ? undefined : monsterById(back.foundMonsterId)
	const [revealed, setRevealed] = useState(!foundMonster)
	useScrollLock()

	useEffect(() => {
		confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } })
		if (!foundMonster) return
		const t = setTimeout(() => {
			setRevealed(true)
			confetti({ particleCount: 160, spread: 120, origin: { y: 0.4 } })
		}, 1100)
		return () => clearTimeout(t)
	}, [foundMonster])

	return (
		// tap zamyka dopiero po odsłonięciu znaleziska — wczesny tap (odruch po
		// splashu bramy) nie może zgasić jedynej zapowiedzi nowego potworka
		<button
			type="button"
			onClick={revealed ? onDone : undefined}
			className="splash fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 p-6"
		>
			<div className="anim-pop text-3xl font-extrabold text-white">
				Powrót z wyprawy! 🎒
			</div>

			<div className="flex items-end justify-center gap-4">
				<div className="anim-float">
					<MonsterStage id={back.monsterId} size={130} />
				</div>
				{foundMonster && revealed && (
					<div className="anim-pop-in">
						<MonsterStage id={foundMonster.id} size={110} />
					</div>
				)}
			</div>

			<div className="anim-pop-in flex w-full max-w-sm flex-col items-center gap-2 rounded-[2.5rem] bg-[var(--paper)] p-5 shadow-[0_8px_0_#2a1766]">
				<div className="text-lg font-extrabold text-[var(--ink-soft)]">
					{EXPEDITIONS_BY_ID.get(back.typeId)?.name}
				</div>
				<div className="text-2xl font-extrabold text-amber-700">
					+{back.rewardIskierki} ✨
				</div>
				{foundMonster &&
					(revealed ? (
						<div className="anim-pop flex flex-col items-center gap-1 pt-1">
							<div className="text-xl font-extrabold text-[var(--ink)]">
								Nowy potworek: {foundMonster.name}!
							</div>
							<span
								className={`rounded-full px-4 py-1 text-base font-extrabold ${RARITY_META[foundMonster.rarity].badge}`}
							>
								{RARITY_META[foundMonster.rarity].label}
							</span>
						</div>
					) : (
						<div className="text-xl font-extrabold text-[var(--ink)]">
							Ktoś przyszedł razem z wyprawą…
						</div>
					))}
			</div>

			{revealed && (
				<div className="anim-bounce-slow text-xl font-extrabold text-white">
					Dotknij, aby kontynuować
				</div>
			)}
		</button>
	)
}
