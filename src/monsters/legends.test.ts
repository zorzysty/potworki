import { expect, test } from "bun:test"
import { MONSTERS } from "./catalog"
import { legendOf } from "./legends"

// Dwa legendarne o tym samym tułowiu to powrót problemu, który rody rozwiązują.
test("wygląd rodu mają dokładnie legendarne, każdy z własnym gradientem", () => {
	const bodies = new Set<string>()
	let count = 0
	for (const { id, rarity } of MONSTERS) {
		const legend = legendOf(id)
		expect(legend !== undefined).toBe(rarity === "legendary")
		if (!legend) continue
		count++
		bodies.add(JSON.stringify(legend.stops))
	}
	expect(bodies.size).toBe(count)
})
