import { describe, expect, test } from "bun:test"
import { layoutDecor, layoutPlots } from "./layout"
import { gather, MEADOW, obstacle, roam, scatter } from "./wander"

// deterministyczny generator (mulberry32)
function seeded(seed: number) {
	let a = seed
	return () => {
		a = (a + 0x6d2b79f5) | 0
		let t = Math.imul(a ^ (a >>> 15), 1 | a)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}
const phone = { w: 358, h: 660 }
const blocked = [
	...Object.values(layoutPlots(phone.w, phone.h)),
	...Object.values(layoutDecor(phone)),
].map((p) => obstacle(p, phone, 24))
const ids = Array.from({ length: 16 }, (_, i) => i + 1)
const inside = (p: { x: number; y: number }) =>
	p.x >= MEADOW.x0 && p.x <= MEADOW.x1 && p.y >= MEADOW.y0 && p.y <= MEADOW.y1
const free = (p: { x: number; y: number }) =>
	!blocked.some((b) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1)

describe("stado", () => {
	test("pełna wioska na telefonie: wszyscy w kadrze i poza przeszkodami, także po długim spacerze", () => {
		const rand = seeded(7)
		const spots = scatter(ids, {}, rand, phone, blocked)
		for (let i = 0; i < 300; i++) {
			const id = ids[i % ids.length] as number
			const others = ids.filter((o) => o !== id).map((o) => spots[o] as never)
			spots[id] = roam(rand, phone, blocked, others, spots[id])
		}
		for (const id of ids) {
			const p = spots[id] as { x: number; y: number }
			expect(inside(p)).toBe(true)
			expect(free(p)).toBe(true)
		}
		// nikt nie stoi na nikim
		for (const a of ids)
			for (const b of ids) {
				if (a >= b) continue
				const [p, q] = [spots[a], spots[b]] as [never, never]
				const { x, y } = p as { x: number; y: number }
				const o = q as { x: number; y: number }
				const d = Math.hypot(
					((x - o.x) / 100) * phone.w,
					((y - o.y) / 100) * phone.h,
				)
				expect(d).toBeGreaterThan(14)
			}
	})

	test("scatter nie rusza tych, którzy już są w wiosce", () => {
		const known = { 1: { x: 20, y: 70 } }
		const out = scatter([1, 2], known, seeded(1), phone, blocked)
		expect(out[1]).toEqual(known[1])
		expect(out[2]).toBeDefined()
	})

	test("gather woła najwyżej trzech najbliższych i zostaje na łące", () => {
		const spots = {
			1: { x: 10, y: 60 },
			2: { x: 50, y: 80 },
			3: { x: 60, y: 80 },
			4: { x: 55, y: 90 },
		}
		const out = gather(spots, [1, 2, 3, 4], { x: 99, y: 99 }, phone, 54, [])
		expect(Object.keys(out).map(Number)).toEqual([2, 3, 4])
		for (const p of Object.values(out)) expect(inside(p)).toBe(true)
	})

	test("zawołani pod huśtawkę nie chowają się za namiotem", () => {
		const { hustawka } = layoutDecor(phone)
		const at = {
			x: ((hustawka.left + hustawka.width / 2) / phone.w) * 100,
			y: ((hustawka.foot + 24) / phone.h) * 100,
		}
		const spots = scatter(ids, {}, seeded(3), phone, blocked)
		const out = Object.values(gather(spots, ids, at, phone, 50, blocked))
		expect(out.length).toBeGreaterThanOrEqual(2)
		for (const p of out) expect(free(p)).toBe(true)
	})
})
