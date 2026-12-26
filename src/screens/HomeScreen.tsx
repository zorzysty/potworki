import { useState } from "react"
import { ACHIEVEMENTS } from "../achievements/catalog"
import { BigButton } from "../components/BigButton"
import { CARD_SHELL, CardModal } from "../components/CardModal"
import { Companion } from "../components/Companion"
import { EquippedBackground } from "../components/CosmeticArt"
import { EggView } from "../components/EggView"
import { ExpeditionDetails } from "../components/ExpeditionDetails"
import { HelpTip } from "../components/HelpTip"
import { HomeArt } from "../components/HomeArt"
import { MonsterStage } from "../components/MonsterStage"
import { MODE_LABELS, MODE_ROWS } from "../components/modeLabels"
import { SparkWallet } from "../components/SparkWallet"
import { VISIT_BONUS, visitFactor, visitStage } from "../game/adaptive"
import * as collection from "../game/collection"
import { expeditionProgress } from "../game/expeditions"
import {
	fragmentsForEgg,
	isMaxStage,
	MODE_UNLOCK_STAGE,
	modeUnlocked,
	STAGES,
	unlockedFactors,
} from "../game/facts"
import { canAffordSomething } from "../game/village"
import { monsterById } from "../monsters/catalog"
import { MonsterSvg } from "../monsters/MonsterSvg"
import { REGIONS } from "../monsters/world"
import { useGame } from "../store/store"

const ALL_TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export function HomeScreen({ debugEnabled }: { debugEnabled: boolean }) {
	const ownedMonsters = useGame((s) => s.ownedMonsters)
	const pendingEggs = useGame((s) => s.pendingEggs)
	const eggFragments = useGame((s) => s.eggFragments)
	const eggsEarned = useGame((s) => s.eggsEarned)
	const dreamMonsterId = useGame((s) => s.dreamMonsterId)
	const companionId = useGame((s) => s.companionId)
	const unlockedStage = useGame((s) => s.unlockedStage)
	const celebratedStage = useGame((s) => s.celebratedStage)
	const achievements = useGame((s) => s.achievements)
	const village = useGame((s) => s.village)
	const iskierki = useGame((s) => s.iskierki)
	const villageVisited = useGame((s) => s.villageVisited)
	const facts = useGame((s) => s.facts)
	const expedition = useGame((s) => s.expedition)
	const totalRounds = useGame((s) => s.totalRounds)
	const mode = useGame((s) => s.mode)
	const setMode = useGame((s) => s.setMode)
	const startRound = useGame((s) => s.startRound)
	const startVisitRound = useGame((s) => s.startVisitRound)
	const goTo = useGame((s) => s.goTo)
	// modal szczegółów wyprawy (z chipa) — stan sesyjny ekranu, nie store
	const [expeditionOpen, setExpeditionOpen] = useState(false)

	const ownedCount = collection.ownedCount(ownedMonsters)
	const factors = unlockedFactors(unlockedStage)
	// bohater Home = przyjaciel (jeśli wybrany i posiadany), inaczej najnowszy potworek
	const newestOwned = collection.newestOwned(ownedMonsters)
	const companionPresent = companionId !== null && companionId in ownedMonsters
	const heroId = companionPresent ? (companionId as number) : newestOwned
	const firstEgg = pendingEggs[0]
	const eggThreshold = fragmentsForEgg(eggsEarned)
	const hasNewGate = unlockedStage > celebratedStage
	const allGatesOpen = isMaxStage(unlockedStage)
	const unlockedAchievements = Object.keys(achievements).length
	// badge trwa, dopóki są iskierki do odbioru (wyjątek od „gaśnie po zobaczeniu":
	// to odbiór nagrody, nie zajawka)
	const hasNewAchievements = Object.values(achievements).some((a) => !a.claimed)
	// badge sesyjny: znika po pierwszej wizycie w wiosce (nie może stać się
	// tapetą, gdy dochód przegoni wydatki), wraca w nowej sesji jeśli nadal stać
	const canBuild = !villageVisited && canAffordSomething(village, iskierki)
	// zaproszenie Strażnika: najsłabsza starsza tabliczka podupadła → ciepła
	// karta-oferta (nigdy obowiązek — bez badge'a i licznika, znika sama, gdy
	// mastery wróci). Zasada „maks jedna proaktywna karta na Home": zaproszenie
	// ma pierwszeństwo (plans/README.md, Shared-surface governance).
	const visited = visitStage(facts, unlockedStage)
	const visitRegion = visited !== null ? REGIONS[visited] : undefined
	const guardianOwned = collection.guardianOwned(visitRegion, ownedMonsters)
	// chip postępu wyprawy: pasywny status POD gniazdem; zasada „maks jedna
	// proaktywna karta na Home" — USTĘPUJE zaproszeniu Strażnika, gdy oba by
	// grały; „Graj!" nigdy nie spada niżej (plans/README.md, governance)
	const trip =
		expedition && !visitRegion
			? expeditionProgress(expedition, totalRounds)
			: null
	const travelerName = expedition
		? monsterById(expedition.monsterId)?.name
		: undefined

	return (
		<div className="home-screen">
			<header className="home-header">
				<h1 className="home-logo">Potworki</h1>
				<SparkWallet iskierki={iskierki} />
			</header>
			<section className="home-hero" aria-label="Twój potworek">
				<HomeArt kind="landscape" />
				{/* założone tło bohatera wypełnia całą scenę hero (pejzaż = placeholder) */}
				{heroId !== undefined && (
					<EquippedBackground monsterId={heroId} className="home-hero-bg" />
				)}

				{collection.isCollectionComplete(ownedMonsters) && (
					<div className="home-champion anim-pop">🏆 Mistrzyni Kolekcji!</div>
				)}

				<div className="home-hero-monsters">
					{companionPresent ? (
						<Companion size={150} />
					) : newestOwned !== undefined ? (
						<MonsterStage id={newestOwned} size={150} />
					) : (
						<div className="anim-float">
							<EggView quality="normal" size={110} />
						</div>
					)}
					{dreamMonsterId !== null && (
						<div className="relative">
							<button
								type="button"
								onClick={() => goTo("collection")}
								className="touch-manipulation flex flex-col items-center active:scale-95"
							>
								<div className="anim-glow rounded-3xl border-4 border-amber-300 bg-white/80 p-1.5">
									<MonsterSvg
										id={dreamMonsterId}
										size={84}
										animate={false}
										className="monster-silhouette"
									/>
								</div>
								<div className="mt-1 rounded-full bg-[var(--paper)] px-2 text-sm font-extrabold text-[var(--sun-ink)]">
									Wymarzony ✨
								</div>
							</button>
							<div className="absolute -right-2 -top-2">
								<HelpTip
									placement="bottom"
									align="right"
									text="To potworek, o którym marzysz. Teraz częściej będzie się wykluwał, a Jajko Życzeń (w „Moich Potworkach”, gdy zbudujesz Fontannę w Wiosce) da ci dokładnie jego. Stuknij obrazek, żeby go obejrzeć."
								/>
							</div>
						</div>
					)}
				</div>
				{heroId !== undefined && (
					<div className="home-hero-name">{monsterById(heroId)?.name}</div>
				)}
				{companionId === null && ownedCount >= 3 && (
					<button
						type="button"
						onClick={() => goTo("collection")}
						className="home-pick-friend anim-fade-up touch-manipulation"
					>
						Wybierz swojego przyjaciela 💛
					</button>
				)}
			</section>
			<section className="home-play" aria-label="Wybierz zabawę">
				<div className="relative w-full max-w-xs">
					<div className="home-modes">
						{/* etykiety trybów — tokeny mult/div/gap/pairs są KODEM i nie zmieniają się
					    (persystowane w jajkach). Rząd 1: bazowe widoki faktu; rząd 2: nowe
					    zabawy odblokowywane bramami (MODE_UNLOCK_STAGE) — zamknięta to
					    zajawka z chipem 🔒, nie wyszarzony przycisk */}
						{/* symbol i nazwa to ta sama etykieta MODE_LABELS, tylko rozłożona na
					    plakietkę i podpis; „ " między nimi zostaje dla czytnika i testów */}
						{MODE_ROWS.map((row) => (
							<div key={row[0]} className="home-mode-row">
								{row.map((value) => {
									const [symbol, name] = MODE_LABELS[value].split(" ")
									const label = (
										<>
											<span className="home-mode-symbol" data-mode={value}>
												{symbol}
											</span>{" "}
											<span className="whitespace-nowrap">{name}</span>
										</>
									)
									return modeUnlocked(value, unlockedStage) ? (
										<button
											key={value}
											type="button"
											onClick={() => setMode(value)}
											aria-pressed={mode === value}
											className="home-mode touch-manipulation"
										>
											{label}
										</button>
									) : (
										<div key={value} className="home-mode home-mode-locked">
											{label}
											<span className="home-mode-lock">
												🔒 za bramą ×{STAGES[MODE_UNLOCK_STAGE[value]]?.[0]}
											</span>
										</div>
									)
								})}
							</div>
						))}
					</div>
					<div className="absolute -right-2 -top-2">
						{/* tekst pomocy przełącznika trybów */}
						<HelpTip
							placement="bottom"
							align="right"
							text="Każdy rodzaj zabawy ma swoje wyjątkowe potworki. Nowe zabawy otwierają kolejne bramy."
						/>
					</div>
				</div>

				<BigButton onClick={startRound} className="home-start w-full max-w-xs">
					Graj! 🚀
				</BigButton>
			</section>

			{visited !== null && visitRegion && (
				<button
					type="button"
					onClick={startVisitRound}
					className="home-card anim-fade-up touch-manipulation flex w-full max-w-xs items-center gap-3 px-4 py-3 text-left"
				>
					<MonsterStage
						id={visitRegion.guardianId}
						size={44}
						className={guardianOwned ? undefined : "monster-silhouette"}
					/>
					<div className="min-w-0 flex-1">
						{/* teksty zaproszenia Strażnika */}
						<div className="text-base font-extrabold leading-tight">
							Strażnik {visitRegion.nameGenitive} zaprasza cię w odwiedziny!{" "}
							{visitRegion.emoji}
						</div>
						<div className="mt-0.5 text-sm font-bold text-[var(--ink-soft)]">
							Tabliczka ×{visitFactor(facts, visited)} — w nagrodę +
							{VISIT_BONUS} ✨
						</div>
						{!guardianOwned && (
							<div className="text-[13px] font-bold text-[var(--ink-soft)]">
								Poznasz go, gdy go wyklujesz!
							</div>
						)}
					</div>
				</button>
			)}

			{/* CTA wyklucia pojawia się TYLKO gdy czekają jajka (jedyna droga do
			    ekranu hatch z Home); stały status fragmentów jajka mieszka w
			    przycisku „Moje Potworki" poniżej */}
			{firstEgg && (
				<button
					type="button"
					onClick={() => goTo("hatch")}
					className="home-card home-hatch touch-manipulation flex w-full max-w-xs select-none items-center justify-center gap-3 px-5 text-2xl font-extrabold"
				>
					<div
						className="anim-wobble"
						style={{
							animationIterationCount: "infinite",
							animationDuration: "1.4s",
						}}
					>
						<EggView quality={firstEgg.quality} size={36} />
					</div>
					<span>Wykluj jajko!</span>
					{pendingEggs.length > 1 && (
						<span className="rounded-full bg-[var(--paper)] px-3 py-0.5 text-lg tabular-nums">
							{pendingEggs.length}
						</span>
					)}
				</button>
			)}

			{trip && (
				<button
					type="button"
					onClick={() => setExpeditionOpen(true)}
					className="home-card touch-manipulation flex w-full max-w-xs items-center gap-2 px-4 py-2"
				>
					<span className="text-xl">🎒</span>
					{/* chip postępu wyprawy */}
					<span className="truncate text-base font-extrabold">
						{travelerName}: {trip.done}/{trip.total} rund
					</span>
					<span className="home-bar h-3 min-w-8">
						<span
							className="block h-full rounded-full bg-gradient-to-r from-emerald-300 to-emerald-400 transition-[width]"
							style={{ width: `${(trip.done / trip.total) * 100}%` }}
						/>
					</span>
				</button>
			)}

			<nav className="home-nav" aria-label="Twój świat">
				<div className="relative w-full max-w-xs">
					<BigButton
						onClick={() => goTo("collection")}
						variant="secondary"
						className="home-destination home-destination-collection w-full"
					>
						<HomeArt kind="collection" />
						<div className="home-destination-label">
							Moje Potworki 👾 {ownedCount}/
							{collection.collectionSize(ownedMonsters)}
						</div>
						{/* stały status fragmentów jajka (🪺 + pasek + x/y) — zawsze
					    widoczny, także gdy jajka już czekają w gnieździe */}
						<div className="home-egg-status">
							<span className="text-base leading-none">🪺</span>
							<span className="home-bar h-2.5">
								<span
									className="block h-full rounded-full bg-amber-400 transition-[width]"
									style={{
										width: `${Math.min(100, (eggFragments / eggThreshold) * 100)}%`,
									}}
								/>
							</span>
							<span className="text-[13px] font-extrabold leading-none tabular-nums">
								{Math.min(eggFragments, eggThreshold)}/{eggThreshold}
							</span>
						</div>
					</BigButton>
					<div className="absolute -right-2 -top-2">
						<HelpTip
							placement="bottom"
							align="right"
							text="W środku znajdziesz wszystkie swoje potworki. Pasek na dole pokazuje, ile brakuje do nowego jajka — kiedy się zapełni, pojawi się przycisk do wyklucia!"
						/>
					</div>
				</div>

				<div className="relative w-full max-w-xs">
					<BigButton
						onClick={() => goTo("village")}
						variant="secondary"
						className="home-destination home-destination-village w-full"
					>
						<HomeArt kind="village" />
						<span className="home-destination-label">Wioska 🏡</span>
					</BigButton>
					{canBuild && (
						<div className="home-badge home-badge-build anim-pop">
							✨ stać cię na budowę!
						</div>
					)}
				</div>

				<div className="relative w-full max-w-xs">
					<BigButton
						onClick={() => goTo("map")}
						variant="secondary"
						className="home-destination home-destination-map w-full"
					>
						<HomeArt kind="map" />
						<span className="home-destination-label">
							Mapa Świata {allGatesOpen ? "👑" : "🗺️"}
						</span>
					</BigButton>
					{hasNewGate && (
						<div className="home-badge anim-pop">✨ nowa brama!</div>
					)}
				</div>

				<div className="relative w-full max-w-xs">
					<BigButton
						onClick={() => goTo("achievements")}
						variant="secondary"
						className="home-destination home-destination-achievements w-full"
					>
						<HomeArt kind="achievements" />
						<span className="home-destination-label">
							Osiągnięcia 🏅 {unlockedAchievements}/{ACHIEVEMENTS.length}
						</span>
					</BigButton>
					{hasNewAchievements && (
						<div className="home-badge anim-pop">✨ nowe osiągnięcie!</div>
					)}
				</div>
			</nav>
			<div className="home-tables">
				<HelpTip
					placement="top"
					align="left"
					text="To tabliczki mnożenia. Te z kłódką 🔒 jeszcze śpią. Kiedy dobrze opanujesz odblokowane liczby, kłódka pęknie i pojawi się nowa!"
				/>
				{ALL_TABLES.map((n) => (
					<div key={n} className="home-table" data-locked={!factors.has(n)}>
						{factors.has(n) ? `×${n}` : "🔒"}
					</div>
				))}
			</div>

			{debugEnabled && (
				<button
					type="button"
					onClick={() => goTo("debug")}
					className="text-[13px] font-bold text-[var(--ink-soft)]"
				>
					debug
				</button>
			)}

			{expeditionOpen && expedition && (
				<CardModal
					onClose={() => setExpeditionOpen(false)}
					closeLabel="Zamknij wyprawę"
				>
					<div className={`${CARD_SHELL} border-emerald-200`}>
						<div className="anim-float">
							<MonsterStage id={expedition.monsterId} size={150} />
						</div>
						<div className="text-2xl font-extrabold text-grape-dark">
							{travelerName}
						</div>
						<ExpeditionDetails onRecalled={() => setExpeditionOpen(false)} />
					</div>
				</CardModal>
			)}
		</div>
	)
}
