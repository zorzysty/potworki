import {
	type CSSProperties,
	type MouseEvent,
	type ReactNode,
	useCallback,
	useMemo,
	useRef,
	useState,
} from "react"
import { BigButton } from "../components/BigButton"
import { CatalogHeader } from "../components/CatalogHeader"
import { confetti } from "../components/confetti"
import { GoalProgressBar } from "../components/GoalProgressBar"
import { MonsterStage } from "../components/MonsterStage"
import { SparkWallet } from "../components/SparkWallet"
import { SpeechBubble } from "../components/SpeechBubble"
import { BuildingArt } from "../components/village/BuildingArt"
import { BuildReveal } from "../components/village/BuildReveal"
import { BuildSheet, type SheetView } from "../components/village/BuildSheet"
import { Herd, type HerdCall } from "../components/village/Herd"
import {
	type DecorSpot,
	depthZ,
	layoutDecor,
	layoutGate,
	layoutGreenery,
	layoutPlots,
	layoutResident,
	type Placed,
	type Plot,
	RESIDENT_SPOTS,
	type Scene,
} from "../components/village/layout"
import {
	AuroraArt,
	BirdsArt,
	BushArt,
	ButterflyArt,
	CloudArt,
	DuckArt,
	type FlowerKind,
	FlowerPatch,
	GrassTuft,
	MeadowTexture,
	MoonArt,
	PedestalArt,
	PlotGround,
	PondArt,
	RainbowArc,
	RoadArt,
	roadXAt,
	SparkleArt,
	SteppingStoneArt,
	SunArt,
	TentArt,
	Terrain,
	TreeArt,
} from "../components/village/Scenery"
import { VillageMonster } from "../components/village/VillageMonster"
import { obstacle } from "../components/village/wander"
import { firstHatched } from "../game/collection"
import type { CosmeticId } from "../game/cosmetics"
import { expeditionProgress } from "../game/expeditions"
import type {
	BuildingId,
	DecorationId,
	VillageGoal,
	VillageState,
} from "../game/village"
import {
	BUILDINGS,
	buildingLevel,
	currentGoal,
	DECORATIONS_BY_ID,
	MAX_BUILDING_LEVEL,
	nextLevelCost,
	villageRoster,
} from "../game/village"
import { monsterById } from "../monsters/catalog"
import { MonsterSvg } from "../monsters/MonsterSvg"
import { useGame } from "../store/store"

// ---------------------------------------------------------------------------
// Kompozycja sceny: niebo → Terrain (pasy wzgórz i łąki) → droga → wszystko,
// co STOI (budynki, drzewa, dekoracje, potworki). Stojące rzeczy dzielą jedną
// oś głębi: z-index = % wysokości stopy (`depthZ`), więc potworek przechodzący
// przed domkiem go zasłania, a za huśtawką — znika za pniem. Żadna z nich nie
// siedzi w kontenerze z własnym z-indexem. Pozycje liczy layout.ts.
// Każdy zakup ZMIENIA scenę (kwiaty, odnogi drogi, staw, światła), nie tylko
// dodaje obrazek — patrz plans/012 (zasada 2).
// ---------------------------------------------------------------------------

// rabaty ogródka na łące (3 na poziom): x = środek, y = stopa, w % sceny
const FLOWER_PATCHES = [
	{ x: 31, y: 77 },
	{ x: 68, y: 73 },
	{ x: 36, y: 95 },
	{ x: 72, y: 90 },
	{ x: 7, y: 74 },
	{ x: 57, y: 84 },
	{ x: 28, y: 87 },
	{ x: 93, y: 74 },
	{ x: 44, y: 73 },
]
const FLOWER_KINDS: Record<number, [FlowerKind, FlowerKind, FlowerKind]> = {
	1: ["tulip", "daisy", "tulip"],
	2: ["daisy", "sunflower", "tulip"],
	3: ["bell", "sunflower", "daisy"],
}

// kamienie Ścieżki: y w % sceny; x liczy `roadXAt` (oś drogi należy do
// Scenery), rozmiar rośnie ku dołowi jak szerokość drogi
const STEPPING_STONES = [57, 64, 71, 79, 87, 95]

// kępki trawy na łące (drobny wypełniacz pustych plam)
const GRASS_TUFTS = [
	{ l: 8, b: 25 },
	{ l: 21, b: 14 },
	{ l: 37, b: 30 },
	{ l: 60, b: 21 },
	{ l: 69, b: 8 },
	{ l: 84, b: 30 },
	{ l: 92, b: 21 },
]

// chmury: pozycja + rozmiar + rytm dryfu (null = fallback 22s z klasy)
const CLOUDS: readonly {
	left: string
	top: string
	width: number
	opacity: number
	dur: string | null
	delay: string | null
}[] = [
	{ left: "27%", top: "8%", width: 84, opacity: 0.95, dur: null, delay: null },
	{
		left: "56%",
		top: "2.5%",
		width: 60,
		opacity: 0.7,
		dur: "34s",
		delay: "-9s",
	},
	{
		left: "82%",
		top: "8%",
		width: 100,
		opacity: 0.85,
		dur: "30s",
		delay: "-16s",
	},
]

// słońce/księżyc: przy maks latarniach to przycisk dzień/noc (ten sam
// przełącznik co tap w latarnie). z-[125] = nad nakładką nocy (z-120) i
// winietą (z-110), żeby klik trafiał w orb niezależnie od warstw sceny.
function SkyToggle({
	active,
	onToggle,
	children,
}: {
	active: boolean
	onToggle: () => void
	children: ReactNode
}) {
	if (!active) {
		return (
			<span className="pointer-events-none absolute left-[3%] top-[2%]">
				{children}
			</span>
		)
	}
	return (
		<button
			type="button"
			onClick={onToggle}
			aria-label="Przełącz dzień i noc"
			className="pointer-events-auto absolute left-[3%] top-[2%] z-[125] min-h-16 min-w-16 touch-manipulation active:scale-95"
		>
			{children}
		</button>
	)
}

const NIGHT_STARS = [
	{ l: "22%", t: "6%", s: "text-sm", d: "0s" },
	{ l: "36%", t: "12%", s: "text-xs", d: "0.5s" },
	{ l: "52%", t: "4%", s: "text-base", d: "1.1s" },
	{ l: "62%", t: "10%", s: "text-xs", d: "0.8s" },
	{ l: "78%", t: "5%", s: "text-sm", d: "1.6s" },
	{ l: "90%", t: "13%", s: "text-xs", d: "0.3s" },
]

// świetliki nad łąką nocą
const NIGHT_FIREFLIES = [
	{ l: 14, t: 71, d: 0 },
	{ l: 27, t: 60, d: 1.4 },
	{ l: 41, t: 82, d: 0.7 },
	{ l: 60, t: 68, d: 2.1 },
	{ l: 73, t: 80, d: 1.1 },
	{ l: 88, t: 63, d: 2.7 },
	{ l: 52, t: 92, d: 1.8 },
]

// kto świeci nocą: promień (ułamek szerokości działki), środek (ułamek
// wysokości artu nad stopą) i barwa światła
const NIGHT_LIGHTS: Record<BuildingId, { r: number; at: number; c: string }> = {
	latarnie: { r: 1.5, at: 0.6, c: "#fff0b8" },
	zamek: { r: 0.72, at: 0.35, c: "#ffd9a0" },
	domki: { r: 0.85, at: 0.3, c: "#ffdf9e" },
	sklepik: { r: 0.95, at: 0.35, c: "#ffdf9e" },
	fontanna: { r: 0.95, at: 0.35, c: "#a5ecff" },
	"plac-zabaw": { r: 0.6, at: 0.35, c: "#c9b6f5" },
	ogrodek: { r: 0.75, at: 0.35, c: "#e3c2ff" },
}
// Noc jako JEDNA warstwa `multiply`: granat przyciemnia dzień, a plamy światła
// (mnożenie przez prawie-biel) odsłaniają prawdziwe kolory wokół okien.
// Zorza wisi pod terenem, czyli POD tym filtrem: z nią górny pas przepuszcza
// światło (szczyty i dachy łapią poświatę), a niebo przyciemnia `NIGHT_SKY`.
const NIGHT_SKY =
	"linear-gradient(180deg, #0c1550 0%, #1b2f83 50%, #2c4a9e 78%, #2c4a9e00 100%)"
const nightFilter = (
	plots: Record<BuildingId, Plot>,
	village: VillageState,
	aurora: boolean,
) =>
	[
		...BUILDINGS.filter((b) => buildingLevel(village, b.id) > 0).map((b) => {
			const p = plots[b.id]
			const { r, at, c } = NIGHT_LIGHTS[b.id]
			const y = p.foot - p.height * at
			return `radial-gradient(circle ${p.width * r}px at ${p.left + p.width / 2}px ${y}px, ${c} 0%, ${c}cc 35%, ${c}00 100%)`
		}),
		`linear-gradient(180deg, ${aurora ? "#c4e6ea 0%, #a9cbe0 13%, #3f4f9d 27%" : "#1c2466 0%, #34408f 24%"}, #4a559f 45%, #5663ad 100%)`,
	].join(", ")

// styl rzeczy STOJĄCEJ w scenie: kotwica w stopie + wspólna oś głębi
const standing = (p: Placed, scene: Scene): CSSProperties => ({
	left: p.left,
	bottom: scene.h - p.foot,
	width: p.width,
	zIndex: depthZ(p.foot, scene),
})

// dekoracja-zabawka: tap = mała reakcja (kaczka podskakuje, drzewo się buja).
// `fresh` = właśnie kupiona: wskakuje na scenę z przytupem.
function Toy({
	label,
	style,
	anim,
	fresh,
	children,
}: {
	label: string
	style: CSSProperties
	anim: string
	fresh: boolean
	children: ReactNode
}) {
	const [nonce, setNonce] = useState(0)
	const motion = nonce > 0 ? anim : fresh ? "anim-pop-in" : ""
	return (
		<button
			type="button"
			onClick={() => setNonce((n) => n + 1)}
			aria-label={label}
			className="absolute touch-manipulation"
			style={style}
		>
			<span key={nonce} className={`block origin-bottom ${motion}`}>
				{children}
			</span>
		</button>
	)
}

// Działka: budynek albo jego jasna zapowiedź z tabliczką ceny. Zbudowany,
// na którego kolejny poziom już stać, dostaje zieloną strzałkę.
function PlotButton({
	id,
	name,
	plot,
	scene,
	level,
	cost,
	iskierki,
	fresh,
	onOpen,
	children,
}: {
	id: BuildingId
	name: string
	plot: Plot
	scene: Scene
	level: number
	cost: number | null
	iskierki: number
	fresh: boolean
	onOpen: (id: BuildingId) => void
	children: ReactNode
}) {
	const affordable = cost !== null && iskierki >= cost
	return (
		<button
			type="button"
			onClick={() => onOpen(id)}
			aria-label={`${name}${level === 0 ? " (do zbudowania)" : ""}`}
			className="absolute min-h-16 touch-manipulation active:scale-95"
			style={standing(plot, scene)}
		>
			<PlotGround empty={level === 0}>
				<span
					key={level}
					className={`block origin-bottom ${fresh ? "anim-pop-in" : ""}`}
				>
					<BuildingArt
						id={id}
						level={Math.max(1, level)}
						size="100%"
						silhouette={level === 0}
					/>
				</span>
			</PlotGround>
			{children}
			{level === 0 && cost !== null && (
				<span className="absolute inset-x-0 top-full flex justify-center">
					<span className="village-price" data-ready={affordable}>
						✨{cost}
					</span>
				</span>
			)}
			{level > 0 && affordable && (
				<span className="village-upgrade">
					<svg viewBox="0 0 22 22" aria-hidden="true">
						<path
							d="M11 17 V6 M6 10.5 L11 5.5 L16 10.5"
							fill="none"
							stroke="#fff"
							strokeWidth={3}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				</span>
			)}
		</button>
	)
}

// wezwanie na pasku celu, gdy już stać
function goalCta(goal: VillageGoal, level: number): string {
	if (goal.kind === "decoration") return "Kup!"
	return level === 0 ? "Zbuduj!" : "Ulepsz!"
}

export function VillageScreen() {
	const ownedMonsters = useGame((s) => s.ownedMonsters)
	const companionId = useGame((s) => s.companionId)
	const dreamMonsterId = useGame((s) => s.dreamMonsterId)
	const village = useGame((s) => s.village)
	const iskierki = useGame((s) => s.iskierki)
	const startRound = useGame((s) => s.startRound)
	const goTo = useGame((s) => s.goTo)
	const buildVillage = useGame((s) => s.buildVillage)
	const buyDecoration = useGame((s) => s.buyDecoration)
	const setVillageGoal = useGame((s) => s.setVillageGoal)
	const cosmetics = useGame((s) => s.cosmetics)
	const buyCosmetic = useGame((s) => s.buyCosmetic)
	const expedition = useGame((s) => s.expedition)
	const totalRounds = useGame((s) => s.totalRounds)

	const [sheet, setSheet] = useState<SheetView | null>(null)
	// dymek postępu wyprawy przy obozie 🏕️ (tap otwiera/zamyka)
	const [showCamp, setShowCamp] = useState(false)
	const [reveal, setReveal] = useState<{
		id: BuildingId
		level: number
	} | null>(null)
	const [cheerNonce, setCheerNonce] = useState(0)
	// zawołanie stada: tap w łąkę albo świeża budowla
	const [call, setCall] = useState<HerdCall | null>(null)
	// ostatni zakup — jego art wskakuje na scenę
	const [fresh, setFresh] = useState<BuildingId | DecorationId | null>(null)
	// wieczór to zabawka (maks latarnie): przełącznik w komponencie, nigdy nie
	// persystowany i nigdy automatyczny
	const [evening, setEvening] = useState(false)

	// pomiar sceny (px) → cała geometria z layout.ts. Callback ref, nie useEffect — scena
	// potrafi zamontować się PÓŹNIEJ (pusty stan → pierwszy potworek), a
	// callback łapie każdy montaż.
	// null do pomiaru: scena renderuje się RAZ, z prawdziwym rozmiarem — nie
	// „na zapas" z domyślnym i drugi raz po pomiarze (79 drzew SVG)
	const [measured, setScene] = useState<{ w: number; h: number } | null>(null)
	const scene = useMemo(() => measured ?? { w: 1024, h: 700 }, [measured])
	const sceneObserver = useRef<ResizeObserver | null>(null)
	const sceneEl = useRef<HTMLDivElement | null>(null)
	const sceneRef = useCallback((el: HTMLDivElement | null) => {
		sceneEl.current = el
		sceneObserver.current?.disconnect()
		sceneObserver.current = null
		if (!el) return
		const update = () => {
			const w = el.clientWidth
			const h = el.clientHeight
			// observer zawsze strzela zaraz po podpięciu — ten sam rozmiar nie
			// może dać nowego obiektu, bo renderowałby całą scenę drugi raz
			if (w && h) setScene((s) => (s?.w === w && s.h === h ? s : { w, h }))
		}
		update()
		const ro = new ResizeObserver(update)
		ro.observe(el)
		sceneObserver.current = ro
	}, [])
	const plots = useMemo(() => layoutPlots(scene.w, scene.h), [scene])
	const greenery = useMemo(() => layoutGreenery(plots, scene), [plots, scene])
	const decor = useMemo(() => layoutDecor(scene), [scene])
	const gate = useMemo(() => layoutGate(plots), [plots])
	const monsterSize = Math.min(
		66,
		Math.max(50, scene.w * 0.065),
		scene.w * 0.14,
	)

	// Skład wioski liczy CZYSTA `villageRoster` (src/game/village.ts — tam żyją
	// reguły i ich testy); ekran dokłada tylko to, co jest jego: które działki
	// mają mieszkańca. Deps = dokładnie te wycinki store, które łańcuch czyta.
	const { ownedCount, activeSpots, residentIds, wanderIds } = useMemo(() => {
		const activeSpots = RESIDENT_SPOTS.filter(
			([id]) => buildingLevel(village, id) >= 1,
		)
		const { ownedIds, residentIds, wanderIds } = villageRoster(
			ownedMonsters,
			village,
			{
				travelerId: expedition?.monsterId ?? null,
				companionId,
				residentSpots: activeSpots.length,
			},
		)
		return {
			ownedCount: ownedIds.length,
			activeSpots,
			residentIds,
			wanderIds,
		}
	}, [ownedMonsters, village, expedition, companionId])

	const ogrodek = buildingLevel(village, "ogrodek")
	const latarnie = buildingLevel(village, "latarnie")
	const fontanna = buildingLevel(village, "fontanna")
	// noc = wieczorna zabawka aktywna; słońce znika dokładnie wtedy, gdy
	// nakładka z księżycem wchodzi (nigdy oba naraz)
	const night = evening && latarnie >= MAX_BUILDING_LEVEL
	const has = (id: DecorationId) => village.decorations.includes(id)
	// odnogi drogi prowadzą tylko do tego, co już stoi (zamek jest na jej osi)
	const doors = useMemo(
		() =>
			BUILDINGS.filter(
				(b) => b.id !== "zamek" && buildingLevel(village, b.id) > 0,
			).map((b) => {
				const p = plots[b.id]
				return { x: p.left + p.width / 2, y: p.foot + 3 }
			}),
		[village, plots],
	)
	const residents = activeSpots
		.slice(0, residentIds.length)
		.map(([bid, spot], i) => ({
			id: residentIds[i] as number,
			mode: spot.mode,
			...layoutResident(plots[bid], spot.dx, scene),
		}))
	// stado omija budynki przedniego rzędu, drzewa i kupione dekoracje
	const blocked = [
		...Object.values(plots)
			.filter((p) => p.row === "front")
			.map((p) => obstacle(p, scene, monsterSize * 0.4)),
		...(Object.entries(decor) as [DecorSpot, Placed][])
			.filter(([id]) => (id === "oboz" ? expedition !== null : has(id)))
			.map(([, p]) => obstacle(p, scene, monsterSize * 0.2)),
		...greenery
			.filter((g) => g.kind === "tree")
			.map((g) => obstacle(g, scene, monsterSize * 0.2)),
	]
	const goal = currentGoal(village)
	const goalReady = goal !== null && iskierki >= goal.cost
	const openGoal = () => {
		if (!goal) return
		setSheet(
			goal.kind === "building"
				? { kind: "building", id: goal.id as BuildingId }
				: { kind: "list", focus: goal.id as DecorationId },
		)
	}
	// obóz wyprawy: postęp x/y rund + imię podróżnika (dymek po tapnięciu)
	const camp = expedition ? expeditionProgress(expedition, totalRounds) : null
	const travelerName = expedition
		? monsterById(expedition.monsterId)?.name
		: undefined
	// pomnik przedstawia PIERWSZEGO wyklutego potworka dziecka
	const firstHatchedId = firstHatched(ownedMonsters)

	const callHerd = (x: number, y: number) =>
		setCall((c) => ({
			x: (x / scene.w) * 100,
			y: (y / scene.h) * 100,
			n: (c?.n ?? 0) + 1,
		}))

	// świętowanie zakupu W MIEJSCU, gdzie stanął: art wskakuje, confetti
	// strzela z niego, a najbliższe potworki przybiegają podziwiać
	const celebrateAt = (id: BuildingId | DecorationId, at: Placed | null) => {
		setFresh(id)
		setCheerNonce((n) => n + 1)
		const box = sceneEl.current?.getBoundingClientRect()
		if (!box || !at) {
			confetti({ particleCount: 60, spread: 70, origin: { y: 0.45 } })
			return
		}
		const x = at.left + at.width / 2
		callHerd(x, at.foot + 24)
		confetti({
			particleCount: 70,
			spread: 75,
			origin: {
				x: (box.left + x) / window.innerWidth,
				y: (box.top + at.foot - at.height / 2) / window.innerHeight,
			},
		})
	}

	const handleBuild = (id: BuildingId) => {
		buildVillage(id)
		// store odrzuca cicho (brak środków, maks poziom) — celebrujemy tylko
		// faktycznie zbudowany poziom
		const newLevel = buildingLevel(useGame.getState().village, id)
		if (newLevel === buildingLevel(village, id)) return
		setSheet(null)
		// hierarchia celebracji: każdy poziom Zamku i każde L3 = pełny ekran
		// (scena świętuje po jego zamknięciu); reszta od razu w scenie
		if (id === "zamek" || newLevel >= MAX_BUILDING_LEVEL) {
			setReveal({ id, level: newLevel })
		} else {
			celebrateAt(id, plots[id])
		}
	}

	// arkusz się zamyka: dekorację kupuje się po to, żeby zobaczyć ją w wiosce
	const handleBuyDecoration = (id: DecorationId) => {
		buyDecoration(id)
		if (!useGame.getState().village.decorations.includes(id)) return
		setSheet(null)
		celebrateAt(id, id === "tecza" || id === "sciezka" ? null : decor[id])
	}

	// tap w łąkę woła najbliższe potworki
	const onMeadowTap = (e: MouseEvent) => {
		const box = sceneEl.current?.getBoundingClientRect()
		if (box) callHerd(e.clientX - box.left, e.clientY - box.top)
	}

	// zakup kosmetyki: małe confetti (podpowiedź garderoby pokazuje arkusz)
	const handleBuyCosmetic = (id: CosmeticId) => {
		buyCosmetic(id)
		confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } })
	}

	// maks latarnie stają się zabawką: tap w latarnie ALBO w słońce/księżyc
	// przełącza dzień/wieczór (arkusz latarni nadal dostępny z listy 🛠️)
	const canToggleEvening = latarnie >= MAX_BUILDING_LEVEL
	const toggleEvening = () => setEvening((e) => !e)
	const openPlot = (id: BuildingId) => {
		if (id === "latarnie" && canToggleEvening) {
			toggleEvening()
			return
		}
		setSheet({ kind: "building", id })
	}

	return (
		<main className="catalog-screen village-screen">
			<CatalogHeader title="Wioska 🏡" onBack={() => goTo("home")}>
				<SparkWallet iskierki={iskierki} />
			</CatalogHeader>

			{/* pasek budowniczego: następny cel + arkusz budowy + pomoc */}
			<div className="village-bar">
				{goal ? (
					<button
						type="button"
						onClick={openGoal}
						className={`village-goal touch-manipulation active:scale-[0.98] ${goalReady ? "village-goal-ready" : ""}`}
					>
						{goalReady ? (
							<>
								<span className="truncate text-base font-extrabold text-grape-dark">
									{goal.name}
									{village.goalId === goal.id && " ⭐"}
								</span>
								<span className="village-goal-cta">
									{goalCta(
										goal,
										goal.kind === "building"
											? buildingLevel(village, goal.id as BuildingId)
											: 0,
									)}{" "}
									✨{goal.cost}
								</span>
							</>
						) : (
							<GoalProgressBar
								goal={goal}
								iskierki={iskierki}
								goalId={village.goalId}
								prefix="Cel: "
							/>
						)}
					</button>
				) : (
					<div className="village-goal village-goal-done">
						🏆 Wioska w pełnej krasie!
					</div>
				)}
				<button
					type="button"
					onClick={() => setSheet({ kind: "list" })}
					aria-label="Otwórz budowanie"
					className="map-back touch-manipulation text-2xl active:scale-90"
				>
					🛠️
				</button>
			</div>

			{ownedCount === 0 ? (
				<div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
					<div className="text-6xl">🏡</div>
					<div className="max-w-xs text-lg font-extrabold text-grape-dark">
						Twoja wioska czeka na pierwszego mieszkańca!
					</div>
					<div className="max-w-xs text-sm font-bold text-slate-500">
						Zagraj rundę i wykluj potworka — zamieszka właśnie tu.
					</div>
					<BigButton
						onClick={startRound}
						className="w-full max-w-xs py-4 text-2xl"
					>
						Graj! 🚀
					</BigButton>
				</div>
			) : (
				// `isolation` w .village-scene: z-indexy sceny (do 125) zostają
				// WEWNĄTRZ niej — nie przebijają arkusza budowy ani revealów.
				<div ref={sceneRef} className="village-scene">
					{measured && (
						<>
							{/* niebo: słońce chowa się na wieczór (księżyc przejmuje jego
							    miejsce w nakładce wieczoru; nigdy oba naraz) */}
							{!night && (
								<SkyToggle active={canToggleEvening} onToggle={toggleEvening}>
									<SunArt />
								</SkyToggle>
							)}
							<span
								className="pointer-events-none absolute left-[11%] top-[21%]"
								style={{ width: "clamp(40px, 6%, 70px)" }}
							>
								<BirdsArt />
							</span>
							{CLOUDS.map((c) => (
								<span
									key={c.left}
									className="anim-cloud-drift pointer-events-none absolute"
									style={{
										left: c.left,
										top: c.top,
										width: c.width,
										opacity: c.opacity,
										animationDuration: c.dur ?? undefined,
										animationDelay: c.delay ?? undefined,
									}}
								>
									<CloudArt />
								</span>
							))}
							{/* tęcza POD terenem (z-1 < z-2): kotwiczona DOŁEM w paśmie gór,
							    więc nogi wyrastają zza gór, a łuk jest cały widoczny */}
							{has("tecza") && !night && (
								<span
									className={`pointer-events-none absolute bottom-[75%] left-[60%] z-[1] origin-bottom opacity-80 ${fresh === "tecza" ? "anim-pop-in" : ""}`}
									style={{
										width: Math.min(300, scene.w * 0.36, scene.h * 0.42),
									}}
								>
									<RainbowArc />
								</span>
							)}

							{/* nocą ta sama dekoracja jest zorzą: też POD terenem */}
							{has("tecza") && night && (
								<div
									className="anim-fade-in pointer-events-none absolute inset-x-0 top-0 z-[1] h-[30%]"
									style={{ background: NIGHT_SKY }}
								>
									<AuroraArt />
								</div>
							)}

							{/* teren + droga; tap w łąkę woła potworki */}
							<div className="absolute inset-0 z-[2]" onClick={onMeadowTap}>
								<Terrain />
								<MeadowTexture />
								{has("sciezka") && (
									<RoadArt scene={scene} gate={gate} doors={doors} />
								)}
								{has("sciezka") &&
									STEPPING_STONES.map((y) => {
										const width = 6 + y * 0.18
										return (
											<span
												key={y}
												className="pointer-events-none absolute"
												style={{
													left:
														roadXAt((y / 100) * scene.h, scene, gate) -
														width / 2 +
														(y % 2 ? 4 : -4),
													top: `${y}%`,
													width,
													height: width * 0.42,
													transform: `rotate(${y % 3 === 0 ? -8 : 7}deg)`,
												}}
											>
												<SteppingStoneArt />
											</span>
										)
									})}
								{GRASS_TUFTS.map((t) => (
									<span
										key={`${t.l}-${t.b}`}
										className="pointer-events-none absolute"
										style={{ left: `${t.l}%`, bottom: `${t.b}%`, width: 24 }}
									>
										<GrassTuft />
									</span>
								))}
							</div>

							{/* krąg w miejscu zawołania */}
							{call && (
								<span
									key={call.n}
									className="anim-call-ring pointer-events-none absolute z-[104] -ml-6 -mt-6 block w-12"
									style={{ left: `${call.x}%`, top: `${call.y}%` }}
								>
									<SparkleArt />
								</span>
							)}

							{/* rabaty i motyle ogródka */}
							{FLOWER_PATCHES.slice(0, ogrodek * 3).map((f, i) => (
								<span
									key={`${f.x}-${f.y}`}
									className={`pointer-events-none absolute block -translate-x-1/2 ${fresh === "ogrodek" ? "anim-fade-up" : ""}`}
									style={{
										left: `${f.x}%`,
										bottom: `${100 - f.y}%`,
										width: "clamp(38px, 5%, 54px)",
										zIndex: f.y,
									}}
								>
									<FlowerPatch
										kinds={
											FLOWER_KINDS[Math.floor(i / 3) + 1] ?? [
												"daisy",
												"daisy",
												"daisy",
											]
										}
									/>
								</span>
							))}
							{ogrodek >= 2 &&
								!night &&
								[
									{ l: 34, t: 57, w: 22, d: "0s", c: undefined },
									{ l: 71, t: 69, w: 18, d: "1.2s", c: "#9b7cf6" },
								].map((f) => (
									<span
										key={f.l}
										className="anim-float pointer-events-none absolute z-[103] block"
										style={{
											left: `${f.l}%`,
											top: `${f.t}%`,
											width: f.w,
											animationDelay: f.d,
										}}
									>
										<ButterflyArt color={f.c} />
									</span>
								))}

							{/* dekoracje: stoją w scenie i reagują na dotyk */}
							{has("kwiatki") && (
								<Toy
									label={DECORATIONS_BY_ID.get("kwiatki")?.name ?? ""}
									style={standing(decor.kwiatki, scene)}
									anim="anim-wobble"
									fresh={fresh === "kwiatki"}
								>
									<FlowerPatch kinds={["daisy", "tulip", "daisy"]} />
								</Toy>
							)}
							{has("staw") && (
								<Toy
									label={DECORATIONS_BY_ID.get("staw")?.name ?? ""}
									style={standing(decor.staw, scene)}
									anim="anim-duck-hop"
									fresh={fresh === "staw"}
								>
									<PondArt />
									<span className="anim-swim absolute left-[26%] top-[8%] block w-[22%]">
										<span className="village-duck block">
											<DuckArt />
										</span>
									</span>
								</Toy>
							)}
							{has("hustawka") && (
								<Toy
									label={DECORATIONS_BY_ID.get("hustawka")?.name ?? ""}
									style={standing(decor.hustawka, scene)}
									anim="anim-wobble"
									fresh={fresh === "hustawka"}
								>
									<TreeArt variant="spring" swing />
								</Toy>
							)}
							{has("pomnik") && firstHatchedId !== undefined && (
								<Toy
									label={DECORATIONS_BY_ID.get("pomnik")?.name ?? ""}
									style={standing(decor.pomnik, scene)}
									anim="anim-companion-hop"
									fresh={fresh === "pomnik"}
								>
									<span className="flex flex-col items-center">
										{/* złoty odlew — posąg, nie kolejny potworek na łące */}
										<span className="village-statue">
											<MonsterStage
												id={firstHatchedId}
												size={decor.pomnik.width * 0.72}
												animate={false}
											/>
										</span>
										<span className="-mt-1.5 block w-full">
											<PedestalArt />
										</span>
									</span>
								</Toy>
							)}

							{greenery.map((g, i) => (
								<span
									key={`${g.kind}-${i}`}
									aria-hidden="true"
									className="pointer-events-none absolute block"
									style={standing(g, scene)}
								>
									{g.kind === "tree" ? (
										<TreeArt variant={g.variant} />
									) : (
										<BushArt />
									)}
								</span>
							))}

							{BUILDINGS.map((b) => (
								<PlotButton
									key={b.id}
									id={b.id}
									name={b.name}
									plot={plots[b.id]}
									scene={scene}
									level={buildingLevel(village, b.id)}
									cost={nextLevelCost(village, b.id)}
									iskierki={iskierki}
									fresh={fresh === b.id}
									onOpen={openPlot}
								>
									{/* Fontanna Marzeń: odbicie wymarzonego potworka w wodzie
									    (dolna ćwiartka artu = basen) */}
									{b.id === "fontanna" &&
										fontanna >= MAX_BUILDING_LEVEL &&
										dreamMonsterId !== null && (
											<span
												className="pointer-events-none absolute left-1/2 opacity-30"
												style={{
													bottom: "12%",
													width: "26%",
													transform: "translateX(-50%) scaleY(-1)",
												}}
											>
												<MonsterSvg
													id={dreamMonsterId}
													size="100%"
													animate={false}
													className="monster-silhouette"
												/>
											</span>
										)}
								</PlotButton>
							))}

							{/* mieszkańcy przy budynkach */}
							{residents.map((r) => (
								<VillageMonster
									key={r.id}
									id={r.id}
									x={r.x}
									y={r.y}
									scene={scene}
									size={monsterSize}
									idle={r.mode === "play" ? "anim-bounce-slow" : ""}
									asleep={r.mode === "doze"}
									cheerNonce={cheerNonce}
								/>
							))}

							<Herd
								ids={wanderIds}
								scene={scene}
								size={monsterSize}
								blocked={blocked}
								residents={residents}
								companionId={companionId}
								night={night}
								call={call}
							/>

							{/* obóz wyprawy (WYMAGANY, gdy ktoś jest w drodze): namiot +
							    portret podróżnika — dziecko zawsze wie, GDZIE jest jego
							    potworek; pasek = postęp, tap → dymek z x/y rund */}
							{expedition && camp && (
								<div className="absolute" style={standing(decor.oboz, scene)}>
									{showCamp && (
										<div className="absolute bottom-full right-0 w-max pb-1">
											<SpeechBubble
												text={`🎒 ${travelerName}: ${camp.done}/${camp.total} rund`}
											/>
										</div>
									)}
									<button
										type="button"
										onClick={() => setShowCamp((v) => !v)}
										aria-label={`${travelerName} jest na wyprawie — pokaż postęp`}
										className="relative block w-full touch-manipulation pt-6 active:scale-95"
									>
										<TentArt />
										<span className="village-camp-portrait">
											<MonsterStage
												id={expedition.monsterId}
												size={34}
												animate={false}
											/>
										</span>
										<span className="village-camp-progress">
											<span
												style={{
													width: `${Math.max(8, (camp.done / camp.total) * 100)}%`,
												}}
											/>
										</span>
									</button>
								</div>
							)}

							{/* wieczór (zabawka maks latarni): okna, latarnie i fontanna
							    oświetlają scenę */}
							{night && (
								<div
									className="anim-fade-in pointer-events-none absolute inset-0 z-[119] mix-blend-multiply"
									style={{
										background: nightFilter(plots, village, has("tecza")),
									}}
								/>
							)}
							{night && (
								<div className="anim-fade-in pointer-events-none absolute inset-0 z-[120]">
									{/* księżyc w miejscu słońca (podmiana, nie duet) */}
									<SkyToggle active onToggle={toggleEvening}>
										<MoonArt />
									</SkyToggle>
									{NIGHT_STARS.map((star) => (
										<span
											key={star.l}
											className={`anim-sparkle absolute ${star.s} text-white`}
											style={{
												left: star.l,
												top: star.t,
												animationDelay: star.d,
											}}
										>
											✦
										</span>
									))}
									{NIGHT_FIREFLIES.map((f) => (
										<span
											key={f.l}
											className="anim-firefly village-firefly"
											style={{
												left: `${f.l}%`,
												top: `${f.t}%`,
												animationDelay: `-${f.d}s`,
											}}
										/>
									))}
								</div>
							)}

							{/* winieta: miękki cień przy krawędziach — scena jest dioramą */}
							<div className="pointer-events-none absolute inset-0 z-[110] rounded-3xl shadow-[inset_0_0_40px_rgba(30,58,42,0.14)]" />
						</>
					)}
				</div>
			)}

			{sheet && (
				<BuildSheet
					view={sheet}
					village={village}
					cosmetics={cosmetics}
					iskierki={iskierki}
					onClose={() => setSheet(null)}
					onShowList={() => setSheet({ kind: "list" })}
					onOpenBuilding={(id) => setSheet({ kind: "building", id })}
					onBuild={handleBuild}
					onBuyDecoration={handleBuyDecoration}
					onSetGoal={setVillageGoal}
					onBuyCosmetic={handleBuyCosmetic}
				/>
			)}

			{reveal && (
				<BuildReveal
					id={reveal.id}
					level={reveal.level}
					onDone={() => {
						setReveal(null)
						celebrateAt(reveal.id, plots[reveal.id])
					}}
				/>
			)}
		</main>
	)
}
