import type { Placed, Scene } from "./layout"

// Ruch stada w wiosce — czysta geometria (losowość wstrzykiwana). Pozycje to
// STOPY potworków w % sceny, więc przeżywają obrót telefonu.
export interface Spot {
	x: number
	y: number
}
export interface Box {
	x0: number
	x1: number
	y0: number
	y1: number
}

// łąka, po której wolno chodzić (całe ciało zostaje w kadrze)
export const MEADOW: Box = { x0: 9, x1: 91, y0: 58, y1: 97 }
const CANDIDATES = 14

const clamp = (v: number, lo: number, hi: number) =>
	Math.max(lo, Math.min(hi, v))
const inBox = (p: Spot, b: Box) =>
	p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1
const distPx = (a: Spot, b: Spot, s: Scene) =>
	Math.hypot(((a.x - b.x) / 100) * s.w, ((a.y - b.y) / 100) * s.h)

// Przeszkoda w % sceny: nikt nie zatrzymuje się NA niej ani tuż ZA nią
// (zniknąłby z oczu); `pad` = pół szerokości potworka w px.
export function obstacle(p: Placed, scene: Scene, pad: number): Box {
	return {
		x0: ((p.left - pad) / scene.w) * 100,
		x1: ((p.left + p.width + pad) / scene.w) * 100,
		y0: ((p.foot - p.height) / scene.h) * 100,
		// miejsce na tabliczkę z ceną / próg budynku
		y1: ((p.foot + 24) / scene.h) * 100,
	}
}

// Następne miejsce: z kilkunastu losowych kandydatów ten najdalej od innych
// (best-candidate sampling) — stado samo się rozstępuje, zamiast zbijać w kupę.
// `from` ogranicza zasięg do spaceru; bez niego losuje z całej łąki.
export function roam(
	rand: () => number,
	scene: Scene,
	blocked: readonly Box[],
	taken: readonly Spot[],
	from?: Spot,
): Spot {
	const reach: Box = from
		? {
				x0: Math.max(MEADOW.x0, from.x - 30),
				x1: Math.min(MEADOW.x1, from.x + 30),
				y0: Math.max(MEADOW.y0, from.y - 14),
				y1: Math.min(MEADOW.y1, from.y + 14),
			}
		: MEADOW
	let best: Spot | null = null
	let bestRoom = -1
	for (let i = 0; i < CANDIDATES; i++) {
		const p = {
			x: reach.x0 + rand() * (reach.x1 - reach.x0),
			y: reach.y0 + rand() * (reach.y1 - reach.y0),
		}
		if (blocked.some((b) => inBox(p, b))) continue
		const room = Math.min(...taken.map((t) => distPx(p, t, scene)))
		if (room > bestRoom) {
			best = p
			bestRoom = room
		}
	}
	return best ?? from ?? { x: 50, y: 80 }
}

// Dokłada pozycje tym, którzy ich jeszcze nie mają (start, więcej domków);
// reszta stoi, gdzie stała.
export function scatter(
	ids: readonly number[],
	known: Readonly<Record<number, Spot>>,
	rand: () => number,
	scene: Scene,
	blocked: readonly Box[],
	residents: readonly Spot[] = [],
): Record<number, Spot> {
	const out: Record<number, Spot> = {}
	const taken = [...residents]
	for (const id of ids) {
		const spot = known[id]
		if (spot) {
			out[id] = spot
			taken.push(spot)
		}
	}
	for (const id of ids) {
		if (out[id]) continue
		const spot = roam(rand, scene, blocked, taken)
		out[id] = spot
		taken.push(spot)
	}
	return out
}

// Zawołanie: najbliżsi (maks 3) zbiegają się wokół punktu, każdy na swoim
// miejscu w kółku; `gap` = szerokość potworka w px. Miejsca zajęte przez
// przeszkody odpadają — nikt nie chowa się za namiotem.
const CALLED = 3
const RING: readonly [number, number][] = [
	[-0.75, 0],
	[0.75, 0.1],
	[0, 0.7],
	[-1.5, 0.4],
	[1.5, 0.4],
	[0, 1.5],
	[-1.9, -0.6],
	[1.9, -0.6],
	[0, -0.9],
]
export function gather(
	spots: Readonly<Record<number, Spot>>,
	ids: readonly number[],
	at: Spot,
	scene: Scene,
	gap: number,
	blocked: readonly Box[],
): Record<number, Spot> {
	const out: Record<number, Spot> = {}
	const seats = RING.map(([dx, dy]) => ({
		x: clamp(at.x + ((dx * gap) / scene.w) * 100, MEADOW.x0, MEADOW.x1),
		y: clamp(at.y + ((dy * gap) / scene.h) * 100, MEADOW.y0, MEADOW.y1),
	})).filter((p) => !blocked.some((b) => inBox(p, b)))
	const near = ids
		.flatMap((id) => {
			const spot = spots[id]
			return spot ? [{ id, d: distPx(spot, at, scene) }] : []
		})
		.sort((a, b) => a.d - b.d)
		.slice(0, CALLED)
	near.forEach(({ id }, i) => {
		const seat = seats[i]
		if (seat) out[id] = seat
	})
	return out
}

export const walkMs = (a: Spot, b: Spot, scene: Scene, pxPerS: number) =>
	Math.round((distPx(a, b, scene) / pxPerS) * 1000)
