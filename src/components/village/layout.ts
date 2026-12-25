import type { BuildingId } from "../../game/village"

// Geometria sceny wioski — czyste funkcje ze zmierzonego rozmiaru (px).
// Trzy stałe linie stóp w % wysokości (teren w Scenery jest rozciągany w %,
// więc uniesienie liczone w px lądowałoby w górach na niskich ekranach):
//   BACK_Y   — tylny rząd (sklepik, zamek, latarnie) na wzgórzach,
//   GROUND_Y — przedni rząd, zewnętrzne działki (domki, ogródek),
//   YARD_Y   — przedni rząd, wewnętrzne działki zsunięte na łąkę (plac, fontanna).
// Zygzak przedniego rzędu pozwala budynkom być DUŻYMI także na telefonie:
// sąsiedzi mogą dzielić oś X, bo dzieli ich linia gruntu.
export const BACK_Y = 37
export const GROUND_Y = 52
export const YARD_Y = 66

export interface Scene {
	w: number
	h: number
}

// punkt „stopy" i rozmiar w px; y rośnie w dół od góry sceny
export interface Placed {
	left: number
	foot: number
	width: number
	height: number
}
export interface Plot extends Placed {
	row: "back" | "front"
}

// Wspólna kolejność malowania sceny: im niżej stopa, tym bliżej widza —
// budynki, drzewa i potworki zasłaniają się jak w prawdziwej głębi.
export const depthZ = (foot: number, scene: Scene) =>
	Math.round((foot / scene.h) * 100)
// perspektywa potworków: na wzgórzach mniejsze, przy dolnej krawędzi większe
export const depthScale = (yPct: number) => 0.68 + ((yPct - BACK_Y) / 63) * 0.42

// bazowe szerokości (px przy skali 1) i proporcje h/w z viewBoxów artów
const BASE: Record<BuildingId, { w: number; ratio: number }> = {
	domki: { w: 150, ratio: 100 / 170 },
	"plac-zabaw": { w: 160, ratio: 104 / 170 },
	fontanna: { w: 130, ratio: 100 / 120 },
	ogrodek: { w: 120, ratio: 80 / 110 },
	sklepik: { w: 110, ratio: 116 / 150 },
	zamek: { w: 240, ratio: 192 / 190 },
	latarnie: { w: 100, ratio: 100 / 116 },
}
const GAP = 8
const TREE_RATIO = 80 / 64

// Test `layout.test.ts` pilnuje braku przecięć na telefonie/tablecie/laptopie.
export function layoutPlots(
	w: number,
	h: number,
	// ile px w bok od osi zostaje dla drogi
	corridor = Math.max(20, w * 0.055),
): Record<BuildingId, Plot> {
	const [back, ground, yard] = [BACK_Y, GROUND_Y, YARD_Y].map(
		(y) => (y / 100) * h,
	) as [number, number, number]
	const mid = w / 2
	const out = {} as Record<BuildingId, Plot>
	const put = (
		id: BuildingId,
		cx: number,
		foot: number,
		width: number,
		row: Plot["row"],
	) => {
		out[id] = {
			left: cx - width / 2,
			foot,
			width,
			height: width * BASE[id].ratio,
			row,
		}
	}
	// szerokość: sufit skali, miejsce w poziomie i miejsce nad stopą
	const fit = (id: BuildingId, scale: number, roomW: number, roomH: number) =>
		Math.min(BASE[id].w * scale, roomW, roomH / BASE[id].ratio)

	// tył: zamek w osi (od niego startuje droga), sąsiedzi w środkach połówek
	const zw = fit("zamek", 1.4, w * 0.48, back - h * 0.05)
	put("zamek", mid, back, zw, "back")
	const side = mid - zw / 2

	// Każda połówka sceny: sąsiad zamku (tył), działka zewnętrzna (GROUND_Y)
	// i wewnętrzna (YARD_Y).
	const half = mid - corridor - GAP
	for (const [behind, outer, inner, dir] of [
		["sklepik", "domki", "plac-zabaw", -1],
		["latarnie", "ogrodek", "fontanna", 1],
	] as const) {
		const sw = fit(behind, 1.3, side - GAP * 2, back - h * 0.12)
		// zewnętrzna: domyślnie chowa się POD tylnym rzędem; na szerokim, niskim
		// ekranie staje OBOK sąsiada zamku i może urosnąć w górę
		const under = fit(outer, 1.2, half, ground - back - GAP)
		const next = fit(outer, 1.2, side - sw - GAP * 4, ground - h * 0.22)
		const wide = next > under
		const ow = Math.max(under, next)
		const sideCx = wide ? (side + ow + GAP) / 2 : side / 2
		put(behind, mid + dir * (mid - sideCx), back, sw, "back")
		// wewnętrzna: obok zewnętrznej (wysoka aż pod tylny rząd) albo pod nią
		const tall = fit(inner, 1.35, half - ow - GAP, yard - back - GAP)
		const low = fit(inner, 1.35, half, yard - ground - GAP)
		const beside = tall >= low
		const iw = beside ? tall : low
		const slackIn = beside ? half - ow - iw - GAP : half - iw
		const slackOut = wide ? 0 : beside ? slackIn : half - ow
		// odległości od osi sceny
		put(
			inner,
			mid + dir * (corridor + slackIn * 0.2 + iw / 2),
			yard,
			iw,
			"front",
		)
		put(
			outer,
			mid + dir * (mid - GAP - slackOut * 0.3 - ow / 2),
			ground,
			ow,
			"front",
		)
	}
	return out
}

export interface Green extends Placed {
	kind: "tree" | "bush"
	variant: "mint" | "spring" | "blossom"
}
// Zieleń w LUKACH działek (nigdy przed budynkiem): drzewo rośnie tylko tam,
// gdzie zmieści się w sensownym rozmiarze — miniaturowe psuły skalę sceny.
export function layoutGreenery(
	plots: Record<BuildingId, Plot>,
	scene: Scene,
): Green[] {
	const out: Green[] = []
	const tree = (
		x0: number,
		x1: number,
		foot: number,
		roomH: number,
		variant: Green["variant"],
	) => {
		const width = Math.min(96, (x1 - x0) * 0.8, roomH / TREE_RATIO)
		if (width < 40) return
		out.push({
			left: (x0 + x1 - width) / 2,
			foot,
			width,
			height: width * TREE_RATIO,
			kind: "tree",
			variant,
		})
	}
	const { sklepik, zamek, latarnie, domki, ogrodek, fontanna } = plots
	const plac = plots["plac-zabaw"]
	const right = (p: Plot) => p.left + p.width
	const { w, h } = scene
	const back = zamek.foot - 3
	const ground = domki.foot - 3
	const yard = plac.foot - 3
	tree(0, sklepik.left, back, h, "mint")
	tree(right(sklepik), zamek.left, back, h, "blossom")
	tree(right(zamek), latarnie.left, back, h, "spring")
	tree(right(latarnie), w, back, h, "mint")
	tree(0, domki.left, ground, ground - back, "spring")
	tree(right(ogrodek), w, ground, ground - back, "blossom")
	// pod zewnętrznymi działkami, przy brzegu sceny
	tree(0, plac.left, yard, yard - ground - 6, "blossom")
	tree(right(fontanna), w, yard, yard - ground - 6, "spring")
	for (const left of [-14, w - 40])
		out.push({
			left,
			foot: yard + 14,
			width: 54,
			height: 29,
			kind: "bush",
			variant: "spring",
		})
	return out
}

// Dekoracje stojące na łące + obóz wyprawy: jedno źródło pozycji dla ekranu
// i dla stada (potworki je obchodzą).
export type DecorSpot = "staw" | "pomnik" | "hustawka" | "kwiatki" | "oboz"
export function layoutDecor({ w, h }: Scene): Record<DecorSpot, Placed> {
	const at = (
		left: number,
		footPct: number,
		width: number,
		ratio: number,
	): Placed => ({
		left,
		foot: (footPct / 100) * h,
		width,
		height: width * ratio,
	})
	const pond = Math.min(190, Math.max(112, w * 0.17))
	const tree = Math.min(118, Math.max(72, w * 0.11), (h * 0.2) / TREE_RATIO)
	const statue = Math.min(84, Math.max(58, w * 0.08))
	const camp = Math.min(92, Math.max(68, w * 0.085))
	return {
		staw: at(w * 0.02, 98, pond, 52 / 120),
		pomnik: at(w * 0.045, 86, statue, 1.05),
		hustawka: at(w * 0.965 - tree, 85, tree, TREE_RATIO),
		kwiatki: at(w * 0.62, 97, 64, 0.5),
		oboz: at(w * 0.98 - camp, 98, camp, 1.1),
	}
}

// Brama zamku (px): początek drogi Ścieżki. 8 px zakładki chowa początek
// drogi POD artem zamku.
export function layoutGate(plots: Record<BuildingId, Plot>): {
	x: number
	y: number
} {
	const z = plots.zamek
	return { x: z.left + z.width / 2, y: z.foot - 8 }
}

// Mieszkańcy: zbudowany budynek przyciąga jednego z pokazywanych potworków
// (deterministycznie: najstarsi z listy). Stoi OBOK wejścia, nie zasłania
// budynku. dx = ułamek szerokości działki od jej środka.
export type ResidentMode = "doze" | "play" | "guard"
export const RESIDENT_SPOTS: readonly [
	BuildingId,
	{ dx: number; mode: ResidentMode },
][] = [
	["domki", { dx: -0.36, mode: "doze" }],
	["plac-zabaw", { dx: -0.3, mode: "play" }],
	["zamek", { dx: 0.27, mode: "guard" }],
	["fontanna", { dx: 0.42, mode: "doze" }],
]

// stopa mieszkańca w % sceny (ta sama jednostka co pozycje stada)
export function layoutResident(
	plot: Plot,
	dx: number,
	scene: Scene,
): { x: number; y: number } {
	return {
		x: ((plot.left + plot.width * (0.5 + dx)) / scene.w) * 100,
		y: ((plot.foot + 8) / scene.h) * 100,
	}
}
