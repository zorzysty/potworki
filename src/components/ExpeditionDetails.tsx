import {
	EXPEDITIONS_BY_ID,
	expeditionProgress,
	findChanceLabel,
} from "../game/expeditions"
import { useGame } from "../store/store"
import { BigButton } from "./BigButton"

// Szczegóły trwającej wyprawy + „Zawróć potworka": jedna treść dla modala na
// Home i karty podróżnika w Kolekcji. Czyta store sam; null bez wyprawy.
export function ExpeditionDetails({ onRecalled }: { onRecalled?: () => void }) {
	const expedition = useGame((s) => s.expedition)
	const totalRounds = useGame((s) => s.totalRounds)
	const recallExpedition = useGame((s) => s.recallExpedition)
	const def = expedition ? EXPEDITIONS_BY_ID.get(expedition.typeId) : undefined
	const label = useGame((s) =>
		def ? findChanceLabel(def, s.ownedMonsters) : null,
	)
	if (!expedition || !def) return null
	const progress = expeditionProgress(expedition, totalRounds)

	return (
		<>
			<div className="flex w-full max-w-sm flex-col gap-3 rounded-3xl bg-[var(--paper)] p-4">
				<div className="text-xl font-extrabold text-[var(--ink)]">
					{def.name}
				</div>
				<div className="text-base font-semibold leading-snug text-[var(--ink-soft)]">
					{def.description}
				</div>
				<div className="flex items-center justify-between text-lg font-extrabold text-[var(--leaf-lip)]">
					<span>W drodze</span>
					<span>
						{progress.done}/{progress.total} rund
					</span>
				</div>
				<div className="h-3.5 w-full overflow-hidden rounded-full bg-emerald-100">
					<div
						className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-[width]"
						style={{ width: `${(progress.done / progress.total) * 100}%` }}
					/>
				</div>
				<div className="text-base font-semibold leading-snug text-[var(--ink-soft)]">
					Każda ukończona runda przybliża powrót — jeszcze{" "}
					{progress.total - progress.done}.
				</div>
				<div className="flex flex-wrap gap-2 pt-1">
					<span className="rounded-full bg-amber-200 px-3 py-1 text-base font-extrabold text-amber-900">
						+{def.rewardIskierki} ✨
					</span>
					{label && (
						<span className="rounded-full bg-violet-100 px-3 py-1 text-[15px] font-extrabold text-violet-800">
							{label}
						</span>
					)}
				</div>
			</div>
			<BigButton
				onClick={() => {
					recallExpedition()
					onRecalled?.()
				}}
				variant="secondary"
				className="min-h-16 w-full py-3 text-lg"
			>
				Zawróć potworka
			</BigButton>
		</>
	)
}
