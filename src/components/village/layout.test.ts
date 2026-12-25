import { describe, expect, test } from "bun:test"
import { BUILDINGS } from "../../game/village"
import {
	BACK_Y,
	GROUND_Y,
	layoutDecor,
	layoutGate,
	layoutPlots,
	layoutResident,
	RESIDENT_SPOTS,
} from "./layout"

// prostokąty artów (stopa + wysokość) nie mogą się przecinać —
// na telefonie, tablecie w pionie/poziomie i laptopie
const SCENES: [number, number][] = [
	[340, 560], // wąski telefon
	[358, 700], // telefon
	[736, 900], // tablet pion
	[868, 580], // małe okno laptopa
	[1024, 620], // tablet poziom / laptop (max-w-5xl)
	[1024, 956], // wysoki desktop
]

function rects(w: number, h: number) {
	const plots = layoutPlots(w, h)
	return BUILDINGS.map((b) => {
		const p = plots[b.id]
		return {
			id: b.id,
			x0: p.left,
			x1: p.left + p.width,
			y0: p.foot - p.height, // px od góry sceny
			y1: p.foot,
		}
	})
}

describe("layoutPlots", () => {
	test.each(SCENES)("brak nakładania budynków na scenie %dx%d", (w, h) => {
		const rs = rects(w, h)
		for (const a of rs)
			for (const b of rs) {
				if (a.id >= b.id) continue
				const overlap =
					a.x0 < b.x1 - 0.5 &&
					b.x0 < a.x1 - 0.5 &&
					a.y0 < b.y1 - 0.5 &&
					b.y0 < a.y1 - 0.5
				expect(overlap, `${a.id} nachodzi na ${b.id}`).toBe(false)
			}
	})

	test.each(SCENES)("budynki mieszczą się w scenie %dx%d", (w, h) => {
		for (const r of rects(w, h)) {
			expect(r.x0).toBeGreaterThanOrEqual(0)
			expect(r.x1).toBeLessThanOrEqual(w + 0.5)
			// wierzchołek zostawia pasek nieba
			expect(r.y0).toBeGreaterThanOrEqual(0.04 * h)
		}
	})

	test.each(SCENES)("tylny rząd stoi na BACK_Y na scenie %dx%d", (w, h) => {
		const plots = layoutPlots(w, h)
		for (const id of ["sklepik", "zamek", "latarnie"] as const)
			expect(plots[id].foot).toBeCloseTo((BACK_Y / 100) * h, 5)
	})

	test.each(SCENES)("działki to cele dotykowe ≥64 px (%dx%d)", (w, h) => {
		for (const p of Object.values(layoutPlots(w, h)))
			expect(p.width).toBeGreaterThanOrEqual(64)
	})

	test.each(
		SCENES,
	)("dekoracje mieszczą się na łące pod budynkami (%dx%d)", (w, h) => {
		const decor = Object.values(layoutDecor({ w, h }))
		const yard = layoutPlots(w, h).fontanna.foot
		for (const d of decor) {
			expect(d.left).toBeGreaterThanOrEqual(0)
			expect(d.left + d.width).toBeLessThanOrEqual(w)
			expect(d.foot).toBeLessThanOrEqual(h)
			expect(d.foot - d.height).toBeGreaterThanOrEqual(yard - h * 0.02)
		}
	})

	test("zamek stoi na środku (brama = początek drogi)", () => {
		for (const [w, h] of SCENES) {
			const z = layoutPlots(w, h).zamek
			const cx = z.left + z.width / 2
			expect(Math.abs(cx - w / 2)).toBeLessThan(w * 0.08)
		}
	})

	test.each(SCENES)("brama w osi zamku i nad linią gruntu (%dx%d)", (w, h) => {
		const plots = layoutPlots(w, h)
		const gate = layoutGate(plots)
		expect(gate.x).toBeCloseTo(w / 2, 5)
		expect(gate.y).toBeLessThan((GROUND_Y / 100) * h)
		expect(gate.y).toBeGreaterThan(plots.zamek.foot - plots.zamek.height)
	})

	test.each(
		SCENES,
	)("mieszkańcy stoją w scenie, w obrysie swojej działki (%dx%d)", (w, h) => {
		const plots = layoutPlots(w, h)
		for (const [bid, spot] of RESIDENT_SPOTS) {
			const plot = plots[bid]
			const r = layoutResident(plot, spot.dx, { w, h })
			expect(r.y).toBeLessThan(100)
			expect((r.x / 100) * w).toBeGreaterThanOrEqual(plot.left)
			expect((r.x / 100) * w).toBeLessThanOrEqual(plot.left + plot.width)
		}
	})
})
