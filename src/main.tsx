import { registerSW } from "virtual:pwa-register"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import { type GameState, useGame } from "./store/store"
import "./styles.css"
// arkusze ekranów — kolejność = kaskada
import "./styles/home.css"
import "./styles/map.css"
import "./styles/catalog.css"
import "./styles/creature.css"
import "./styles/hatch.css"
import "./styles/play.css"
import "./styles/village.css"

// Wstrzyknięty przez plugin registerSW.js tylko rejestrował SW: nowy build
// instalował się w tle, ale strona jechała dalej na starym JS-ie, a przywrócona
// karta / wybudzony tablet w ogóle nie sprawdzały aktualizacji — dzieci
// tygodniami grały na starej wersji. Tu: autoUpdate = reload po aktywacji
// nowego SW, plus jawne sprawdzenie przy każdym powrocie do karty.
// Runda i wynik wyklucia nie są persystowane, więc reload w ich trakcie gubi
// żołd i bonusy albo zjada ekran „NOWY POTWOREK!" — odkładamy go, aż `round`
// i `lastHatch` wrócą do null.
registerSW({
	immediate: true,
	onRegisteredSW(_url, r) {
		document.addEventListener("visibilitychange", () => {
			// update() odrzuca promise offline — to nie błąd, tylko brak sieci
			if (document.visibilityState === "visible") r?.update().catch(() => {})
		})
	},
	onNeedReload() {
		const idle = (s: GameState) => s.round === null && s.lastHatch === null
		if (idle(useGame.getState())) return window.location.reload()
		const unsub = useGame.subscribe((s) => {
			if (!idle(s)) return
			unsub()
			window.location.reload()
		})
	},
})

// Realnie widoczna wysokość viewportu → --vvh. Firefox na Androidzie trzyma
// layout w rozmiarze „z ukrytym paskiem narzędzi" (bugzilla 1586144), więc
// jednostkom viewportu (dvh, bywa że i svh) nie można tam ufać — ekrany
// o min-h w tych jednostkach wystawały pod pasek (keypad rundy poza ekranem).
// visualViewport.height mierzy prawdę w każdej przeglądarce; styles.css bierze
// min(100svh, --vvh) do --app-vh. Pomiar pomijamy przy pinch-zoomie
// (scale > 1 zmniejsza visualViewport, a layout ma wtedy stać w miejscu).
const vv = window.visualViewport
if (vv) {
	// --vvh napędza --app-vh, więc każdy zapis unieważnia layout CAŁEGO
	// dokumentu — a resize strzela seriami z tą samą zaokrągloną wartością
	// podczas animacji paska; identyczne wartości odfiltrowujemy
	let lastVvh = ""
	const apply = () => {
		if (vv.scale > 1.05) return
		const h = `${Math.round(vv.height)}px`
		if (h === lastVvh) return
		lastVvh = h
		document.documentElement.style.setProperty("--vvh", h)
	}
	apply()
	vv.addEventListener("resize", apply)
}

// React nasłuchuje na korzeniu WSZYSTKICH zdarzeń, a sam nasłuch
// `animationiteration` każe Chrome budzić wątek główny (styl + commit) na
// granicy każdej iteracji każdej animacji, także tej z kompozytora — w Wiosce
// (~50 pętli) to kilkanaście zbędnych klatek na sekundę. Gra go nie używa.
const root = document.getElementById("root") as HTMLElement
const listen = root.addEventListener
root.addEventListener = (type: string, ...rest: [never, never?]) => {
	if (type !== "animationiteration") listen.call(root, type, ...rest)
}

createRoot(root).render(
	<StrictMode>
		<App />
	</StrictMode>,
)
