import { type ComponentType, useEffect, useState } from "react"
import { AchievementToast } from "./components/AchievementToast"
import { whenIdle } from "./components/idle"
import { HatchScreen } from "./screens/HatchScreen"
import { HomeScreen } from "./screens/HomeScreen"
import { RoundScreen } from "./screens/RoundScreen"
import { useGame } from "./store/store"

const DEBUG_ENABLED = new URLSearchParams(window.location.search).has("debug")

// Home, runda i wyklucie są w głównym chunku; reszta dociąga się w idle zaraz po
// starcie. Wyklucie celowo NIE jest leniwe: potworek trafia do zapisu razem z
// wejściem na ekran, więc brak chunku zjadłby jednorazowe odsłonięcie (tajny!).
const LAZY = {
	map: () => import("./screens/MapScreen").then((m) => m.MapScreen),
	village: () => import("./screens/VillageScreen").then((m) => m.VillageScreen),
	collection: () =>
		import("./screens/CollectionScreen").then((m) => m.CollectionScreen),
	achievements: () =>
		import("./screens/AchievementsScreen").then((m) => m.AchievementsScreen),
	debug: () => import("./screens/DebugScreen").then((m) => m.DebugScreen),
} satisfies Record<string, () => Promise<ComponentType>>
type LazyName = keyof typeof LAZY

// Mapa gotowych ekranów zamiast React.lazy: lazy zawiesza się przy pierwszym
// renderze nawet na pobranym chunku, więc nawigacja mignęłaby fallbackiem.
const ready: Partial<Record<LazyName, ComponentType>> = {}
const load = async (name: LazyName) => {
	ready[name] ??= await LAZY[name]()
}

async function preloadScreens() {
	for (const name of Object.keys(LAZY) as LazyName[]) {
		if (name === "debug" && !DEBUG_ENABLED) continue
		await whenIdle()
		// błąd w tle nic nie znaczy — wejście na ekran spróbuje jeszcze raz
		await load(name).catch(() => {})
	}
	import("canvas-confetti").catch(() => {})
}

// Chunk nie istnieje (stara karta po deployu) albo nie ma sieci. Reload bierze
// świeży index, ale tylko gdy strona na pewno się wczyta — offline bez SW
// skończyłby się ekranem błędu przeglądarki. Pętli nie będzie: po reloadzie gra
// staje na Home, a próbę ponawia dopiero stuknięcie dziecka.
async function recover() {
	const online = await fetch(window.location.href, { cache: "no-store" }).then(
		(r) => r.ok,
		() => false,
	)
	if (online) window.location.reload()
	else useGame.getState().goTo("home")
}

function LazyScreen({ name }: { name: LazyName }) {
	const [, rerender] = useState(0)
	useEffect(() => {
		if (ready[name]) return
		let alive = true
		load(name)
			.then(() => {
				if (alive) rerender((n) => n + 1)
			})
			.catch(() => {
				if (alive) recover()
			})
		return () => {
			alive = false
		}
	}, [name])
	const Ready = ready[name]
	return Ready ? <Ready /> : null
}

export function App() {
	const screen = useGame((s) => s.screen)
	const lastHatch = useGame((s) => s.lastHatch)

	// fizyczna klawiatura → te same akcje store co keypad dotykowy
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.ctrlKey || event.metaKey || event.altKey) return
			// auto-repeat przytrzymanego klawisza wpisywałby „77" i auto-submit
			// zatwierdzałby pomyłkę — kara za czas trzymania klawisza
			if (event.repeat) return
			const state = useGame.getState()
			if (state.screen !== "round") return
			if (event.key >= "0" && event.key <= "9") {
				event.preventDefault()
				state.pressDigit(Number(event.key))
			} else if (event.key === "Backspace") {
				event.preventDefault()
				state.pressBackspace()
			} else if (event.key === "Enter") {
				event.preventDefault()
				state.pressConfirm()
			}
		}
		window.addEventListener("keydown", onKey)
		return () => window.removeEventListener("keydown", onKey)
	}, [])

	// Każdy nowy ekran zaczyna się od GÓRY. Ekrany to maszyna stanów bez
	// routera, więc przewijany jest CAŁY dokument i pozycja scrolla przeżywa
	// przełączenie — bez tego wejście z przewiniętego Home w „Moje Potworki"
	// odsłaniało środek listy zamiast nagłówka. Jedyne miejsce resetu: store
	// celowo NIE dotyka DOM-u (testy chodzą bez przeglądarki). `lastHatch` też wyzwala: tajny potworek wchodzi
	// po ostatnim zwykłym bez zmiany `screen`. Skok natychmiastowy — nowy ekran
	// nigdy nie „dojeżdża" na oczach dziecka.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `screen` i `lastHatch` to wyzwalacze, nie odczyty
	useEffect(() => {
		window.scrollTo(0, 0)
	}, [screen, lastHatch])

	useEffect(() => {
		preloadScreens()
	}, [])

	// przycisk Wstecz przeglądarki/Androida → zawsze do domku, nigdy poza grę
	useEffect(() => {
		history.pushState(null, "")
		const onPop = () => {
			useGame.getState().goTo("home")
			history.pushState(null, "")
		}
		window.addEventListener("popstate", onPop)
		return () => window.removeEventListener("popstate", onPop)
	}, [])

	const background =
		screen === "hatch"
			? "bg-gradient-to-b from-indigo-950 via-purple-900 to-indigo-900"
			: screen === "map"
				? "bg-gradient-to-b from-sky-200 via-violet-100 to-emerald-50"
				: screen === "achievements"
					? "bg-gradient-to-b from-amber-100 via-orange-50 to-violet-100"
					: "bg-gradient-to-b from-violet-200 via-fuchsia-100 to-amber-50"

	return (
		// min-h-dvh + padding insetów (border-box): tło maluje CAŁY ekran, także
		// pod paskiem gestów/notchem, a treść (content-box = --app-vh) ich unika
		<div
			className={`${screen === "home" ? "app-home" : screen === "map" ? "app-map" : screen === "round" ? "app-play" : screen === "achievements" || screen === "collection" || screen === "village" || screen === "hatch" ? "app-catalog" : ""} min-h-dvh ${background} pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]`}
		>
			<div className="mx-auto min-h-[var(--app-vh)] max-w-lg land:max-w-none">
				{screen === "home" && <HomeScreen debugEnabled={DEBUG_ENABLED} />}
				{screen === "round" && <RoundScreen debugEnabled={DEBUG_ENABLED} />}
				{screen === "hatch" && <HatchScreen />}
				{screen in LAZY && (screen !== "debug" || DEBUG_ENABLED) && (
					<LazyScreen name={screen as LazyName} />
				)}
			</div>
			<AchievementToast />
		</div>
	)
}
