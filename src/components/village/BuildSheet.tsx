import { useState } from "react"
import type {
	CosmeticDef,
	CosmeticId,
	CosmeticSlot,
	CosmeticsState,
} from "../../game/cosmetics"
import {
	COSMETIC_SLOTS,
	COSMETICS,
	isOwned,
	sklepikLevel,
} from "../../game/cosmetics"
import type { BuildingId, DecorationId, VillageState } from "../../game/village"
import {
	BUILDINGS,
	BUILDINGS_BY_ID,
	buildingLevel,
	DECORATIONS,
	DECORATIONS_BY_ID,
	MAX_BUILDING_LEVEL,
	nextLevelCost,
} from "../../game/village"
import { BigButton } from "../BigButton"
import { CardModal } from "../CardModal"
import { CosmeticArt } from "../CosmeticArt"
import { SparkWallet } from "../SparkWallet"
import { BuildingArt } from "./BuildingArt"
import { DecorationArt } from "./Scenery"

// `focus`: dekoracja, do której lista ma się od razu przewinąć (cel z paska)
export type SheetView =
	| { kind: "building"; id: BuildingId }
	| { kind: "list"; focus?: DecorationId }

// Brak środków to NIGDY nie błąd — dystans do celu pokazujemy jako postęp
// i zaproszenie do gry (motywacja, nie porażka).
function ProgressChip({ have, cost }: { have: number; cost: number }) {
	return (
		<div className="flex w-full flex-col items-center gap-1 rounded-3xl bg-violet-50 px-6 py-3">
			<div className="text-xl font-extrabold text-grape-dark">
				✨ {have}/{cost} — graj dalej!
			</div>
			<div className="h-2.5 w-full overflow-hidden rounded-full bg-white">
				<div
					className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-400 transition-[width]"
					style={{ width: `${Math.min(100, (have / cost) * 100)}%` }}
				/>
			</div>
		</div>
	)
}

// Wiersz asortymentu sklepiku (wzór DecorationRow). Zablokowany tier jest
// ZAJAWKĄ, nie błędem: przygaszony TYLKO art, nazwa w pełnym kontraście
// (dziecko musi umieć przeczytać, do czego aspiruje) + chip „Ulepsz Sklepik!".
function CosmeticRow({
	def,
	owned,
	unlocked,
	iskierki,
	onBuy,
}: {
	def: CosmeticDef
	owned: boolean
	unlocked: boolean
	iskierki: number
	onBuy: (id: CosmeticId) => void
}) {
	const affordable = iskierki >= def.cost
	return (
		<div className="village-stock-row">
			<div
				className={`flex w-16 shrink-0 justify-center ${
					unlocked ? "" : "opacity-35 grayscale"
				}`}
			>
				<CosmeticArt id={def.id} size={40} />
			</div>
			<div className="flex-1 text-left text-lg font-extrabold text-grape-dark">
				{def.name}
			</div>
			{owned ? (
				<div className="text-2xl">✅</div>
			) : !unlocked ? (
				<div className="whitespace-nowrap rounded-full bg-white px-3 py-1 text-sm font-extrabold text-grape-dark">
					Ulepsz Sklepik! 🔒
				</div>
			) : affordable ? (
				<button
					type="button"
					onClick={() => onBuy(def.id)}
					className="touch-manipulation whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-4 py-2 text-base font-extrabold text-white shadow active:scale-95"
				>
					Kup! ✨{def.cost}
				</button>
			) : (
				<div className="rounded-full bg-white px-3 py-1 text-base font-extrabold text-slate-400">
					✨{Math.min(iskierki, def.cost)}/{def.cost}
				</div>
			)}
		</div>
	)
}

// Asortyment w szczególe sklepiku: widoczny dopiero od L1 (szczegół L0
// sprzedaje samą budowę). Po udanym zakupie jedna linijka podpowiedzi
// prowadzi do garderoby.
function SklepikStock({
	village,
	cosmetics,
	iskierki,
	onBuyCosmetic,
}: {
	village: VillageState
	cosmetics: CosmeticsState
	iskierki: number
	onBuyCosmetic: (id: CosmeticId) => void
}) {
	const level = sklepikLevel(village)
	const [justBought, setJustBought] = useState(false)
	const [slot, setSlot] = useState<CosmeticSlot>("hat")
	if (level < 1) return null
	// od najtańszych i już dostępnych — zajawki wyższych poziomów na końcu
	const shelf = COSMETICS.filter((c) => c.slot === slot).sort(
		(a, b) => a.tier - b.tier || a.cost - b.cost,
	)
	return (
		<div className="village-stock">
			<div className="text-sm font-extrabold uppercase tracking-wide text-slate-400">
				Na półkach
			</div>
			<div
				className="village-stock-tabs"
				role="group"
				aria-label="Dział sklepiku"
			>
				{COSMETIC_SLOTS.map((tab) => (
					<button
						type="button"
						key={tab.slot}
						aria-pressed={slot === tab.slot}
						onClick={() => setSlot(tab.slot)}
						className="creature-wardrobe-tab active:scale-95"
					>
						{tab.label}
					</button>
				))}
			</div>
			{justBought && (
				// podpowiedź po zakupie
				<div className="anim-pop rounded-2xl bg-amber-50 px-4 py-2 text-center text-sm font-extrabold text-amber-600">
					Załóż w Moich Potworkach → Ubierz 🎩
				</div>
			)}
			{shelf.map((c) => (
				<CosmeticRow
					key={c.id}
					def={c}
					owned={isOwned(cosmetics, c.id)}
					unlocked={c.tier <= level}
					iskierki={iskierki}
					onBuy={(id) => {
						onBuyCosmetic(id)
						setJustBought(true)
					}}
				/>
			))}
		</div>
	)
}

function BuildingDetail({
	id,
	village,
	cosmetics,
	iskierki,
	onBuild,
	onSetGoal,
	onBuyCosmetic,
}: {
	id: BuildingId
	village: VillageState
	cosmetics: CosmeticsState
	iskierki: number
	onBuild: (id: BuildingId) => void
	onSetGoal: (id: BuildingId | null) => void
	onBuyCosmetic: (id: CosmeticId) => void
}) {
	const def = BUILDINGS_BY_ID.get(id)
	if (!def) return null
	const level = buildingLevel(village, id)
	const maxed = level >= MAX_BUILDING_LEVEL
	const cost = nextLevelCost(village, id)
	const showLevel = maxed ? MAX_BUILDING_LEVEL : level + 1
	const isGoal = village.goalId === id

	return (
		<div className="village-building-detail">
			<div className="text-3xl font-extrabold text-grape-dark">
				{def.levelNames[showLevel - 1]}
			</div>
			<div className="rounded-full bg-violet-100 px-4 py-1 text-sm font-extrabold text-grape-dark">
				poziom {level}/{MAX_BUILDING_LEVEL}
			</div>

			{/* podgląd tego, co POWSTANIE (następny poziom) — w pełnym kolorze,
			    aspiracja ma pokazywać prawdziwą nagrodę */}
			<div className="village-building-preview">
				<BuildingArt id={id} level={showLevel} size="fill" />
			</div>

			<div className="village-building-description">
				{def.descriptions[showLevel - 1]}
			</div>

			{maxed ? (
				<div className="rounded-3xl bg-gradient-to-r from-amber-300 to-orange-400 px-6 py-3 text-xl font-extrabold text-white shadow">
					Maksymalny poziom! 🏆
				</div>
			) : cost !== null && iskierki >= cost ? (
				<BigButton
					onClick={() => onBuild(id)}
					className="village-primary w-full"
				>
					{level === 0 ? "Zbuduj!" : "Ulepsz!"} ✨{cost}
				</BigButton>
			) : (
				cost !== null && (
					<>
						<ProgressChip have={iskierki} cost={cost} />
						<button
							type="button"
							onClick={() => onSetGoal(isGoal ? null : id)}
							className={`touch-manipulation rounded-full px-5 py-2.5 text-lg font-extrabold shadow active:scale-95 ${
								isGoal
									? "bg-gradient-to-r from-amber-300 to-orange-400 text-white"
									: "bg-white text-grape-dark ring-2 ring-violet-200"
							}`}
						>
							{isGoal ? "To mój cel! ⭐" : "Mój cel! ⭐"}
						</button>
					</>
				)
			)}

			{/* asortyment kosmetyki — tylko w szczególe sklepiku, od L1 */}
			{id === "sklepik" && (
				<SklepikStock
					village={village}
					cosmetics={cosmetics}
					iskierki={iskierki}
					onBuyCosmetic={onBuyCosmetic}
				/>
			)}
		</div>
	)
}

function BuildingRow({
	id,
	village,
	iskierki,
	onOpen,
}: {
	id: BuildingId
	village: VillageState
	iskierki: number
	onOpen: (id: BuildingId) => void
}) {
	const def = BUILDINGS_BY_ID.get(id)
	if (!def) return null
	const level = buildingLevel(village, id)
	const maxed = level >= MAX_BUILDING_LEVEL
	const cost = nextLevelCost(village, id)
	return (
		<button
			type="button"
			onClick={() => onOpen(id)}
			className="village-building-row touch-manipulation active:scale-[0.98]"
		>
			<div className="h-14 w-16 shrink-0">
				<BuildingArt
					id={id}
					level={Math.max(1, level)}
					size="fill"
					silhouette={level === 0}
				/>
			</div>
			<div className="flex-1 text-left">
				<div className="text-lg font-extrabold text-grape-dark">
					{
						def.levelNames[
							Math.max(0, (maxed ? MAX_BUILDING_LEVEL : level + 1) - 1)
						]
					}
					{village.goalId === id && " ⭐"}
				</div>
				<div className="text-xs font-bold text-slate-400">
					poziom {level}/{MAX_BUILDING_LEVEL}
				</div>
			</div>
			{maxed ? (
				<div className="text-2xl">🏆</div>
			) : (
				cost !== null && (
					<div
						className={`rounded-full px-3 py-1 text-base font-extrabold ${
							iskierki >= cost
								? "bg-gradient-to-r from-amber-300 to-orange-400 text-white"
								: "bg-white text-slate-400"
						}`}
					>
						✨{cost}
					</div>
				)
			)}
		</button>
	)
}

// stabilna referencja: przewija raz, przy montażu wiersza
const scrollToRow = (el: HTMLDivElement | null) =>
	el?.scrollIntoView({ block: "center" })

function DecorationRow({
	id,
	village,
	iskierki,
	focused,
	onBuy,
}: {
	id: DecorationId
	village: VillageState
	iskierki: number
	focused: boolean
	onBuy: (id: DecorationId) => void
}) {
	const def = DECORATIONS_BY_ID.get(id)
	if (!def) return null
	const owned = village.decorations.includes(id)
	const affordable = iskierki >= def.cost
	return (
		<div
			ref={focused ? scrollToRow : undefined}
			className={`village-stock-row ${focused ? "ring-3 ring-amber-300" : ""}`}
		>
			<div className="w-16 shrink-0">
				<DecorationArt id={id} />
			</div>
			<div className="flex-1 text-left text-lg font-extrabold text-grape-dark">
				{def.name}
			</div>
			{owned ? (
				<div className="text-2xl">✅</div>
			) : affordable ? (
				<button
					type="button"
					onClick={() => onBuy(id)}
					className="touch-manipulation rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-4 py-2 text-base font-extrabold text-white shadow active:scale-95"
				>
					Kup! ✨{def.cost}
				</button>
			) : (
				<div className="rounded-full bg-white px-3 py-1 text-base font-extrabold text-slate-400">
					✨{Math.min(iskierki, def.cost)}/{def.cost}
				</div>
			)}
		</div>
	)
}

// Modal budowy: szczegół budynku albo lista wszystkiego.
// Czysto prezentacyjny — stan i akcje przekazuje VillageScreen.
export function BuildSheet({
	view,
	village,
	cosmetics,
	iskierki,
	onClose,
	onShowList,
	onOpenBuilding,
	onBuild,
	onBuyDecoration,
	onSetGoal,
	onBuyCosmetic,
}: {
	view: SheetView
	village: VillageState
	cosmetics: CosmeticsState
	iskierki: number
	onClose: () => void
	onShowList: () => void
	onOpenBuilding: (id: BuildingId) => void
	onBuild: (id: BuildingId) => void
	onBuyDecoration: (id: DecorationId) => void
	onSetGoal: (id: BuildingId | null) => void
	onBuyCosmetic: (id: CosmeticId) => void
}) {
	return (
		<CardModal
			onClose={onClose}
			closeLabel="Zamknij arkusz"
			wrapperClassName="village-modal"
		>
			<div
				className="village-sheet"
				role="dialog"
				aria-modal="true"
				aria-label="Budowanie"
			>
				<div className="village-sheet-scroll">
					<div className="village-sheet-header">
						{view.kind === "building" ? (
							<button
								type="button"
								onClick={onShowList}
								className="touch-manipulation rounded-full bg-violet-100 px-4 py-2 text-base font-extrabold text-grape-dark active:scale-95"
							>
								‹ wszystko
							</button>
						) : (
							<div className="text-2xl font-extrabold text-grape-dark">
								🛠️ Budowanie
							</div>
						)}
						<SparkWallet iskierki={iskierki} />
					</div>

					{view.kind === "building" ? (
						<BuildingDetail
							id={view.id}
							village={village}
							cosmetics={cosmetics}
							iskierki={iskierki}
							onBuild={onBuild}
							onSetGoal={onSetGoal}
							onBuyCosmetic={onBuyCosmetic}
						/>
					) : (
						<div className="village-building-list">
							<div className="text-sm font-extrabold uppercase tracking-wide text-slate-400">
								Budynki
							</div>
							{BUILDINGS.map((b) => (
								<BuildingRow
									key={b.id}
									id={b.id}
									village={village}
									iskierki={iskierki}
									onOpen={onOpenBuilding}
								/>
							))}
							<div className="mt-2 text-sm font-extrabold uppercase tracking-wide text-slate-400">
								Dekoracje
							</div>
							{DECORATIONS.map((d) => (
								<DecorationRow
									key={d.id}
									id={d.id}
									village={village}
									iskierki={iskierki}
									focused={view.focus === d.id}
									onBuy={onBuyDecoration}
								/>
							))}
						</div>
					)}
				</div>
			</div>
		</CardModal>
	)
}
