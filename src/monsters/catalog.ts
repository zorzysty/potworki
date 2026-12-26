import type { GameMode } from "../game/facts"
import type { Rarity } from "../game/rewards"
import { generateName } from "./names"

// UWAGA: NIGDY nie zmieniać seeda ani kodu generacji po wydaniu —
// zapisujemy tylko monsterId, więc zmiana = inna kolekcja na urządzeniu dziecka.
const GLOBAL_SEED = 0x9077_0421

export function mulberry32(seed: number): () => number {
	let s = seed
	return () => {
		s = (s + 0x6d2b79f5) | 0
		let t = Math.imul(s ^ (s >>> 15), 1 | s)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

export interface Dna {
	body: number // 0–5
	palette: number // 0–7 (6 = galaktyczna dla epickich, 7 = tęczowa dla legendarnych)
	eyes: number // 0–4
	mouth: number // 0–3
	topper: number // 0–4
	pattern: number // 0–3
	accessory: "none" | "wings" | "aura" | "crown"
}

export interface Monster {
	id: number
	rarity: Rarity
	name: string
}

// Potworek z katalogu: wygląd generowany z DNA (tajny DNA nie ma)
export interface CatalogMonster extends Monster {
	dna: Dna
}

export const MONSTER_COUNT = 92

// Legendarne zdobywalne WYŁĄCZNIE przez dzielenie (jajka z rundy dzielenia).
// Dołożone na końcu katalogu (id > dotychczasowego maks.), więc nie ruszają
// zamrożonego seeda. Pula losowania filtruje je poza trybem div — patrz niżej.
export const DIVISION_ONLY_IDS: ReadonlySet<number> = new Set([72, 73, 74, 75])

export function isDivisionOnly(id: number): boolean {
	return DIVISION_ONLY_IDS.has(id)
}

// Legendarne zdobywalne WYŁĄCZNIE przez tryb luki (brakujący czynnik, "gap").
// Analogicznie dołożone na końcu katalogu — zamrożony seed nietknięty.
export const GAP_ONLY_IDS: ReadonlySet<number> = new Set([76, 77, 78, 79])

export function isGapOnly(id: number): boolean {
	return GAP_ONLY_IDS.has(id)
}

// Legendarne zdobywalne WYŁĄCZNIE przez tryb par ("pairs", Dzielniki) —
// mieszkańcy Mostu Dzielników. Dołożone na końcu, seed nietknięty.
export const PAIRS_ONLY_IDS: ReadonlySet<number> = new Set([80, 81, 82, 83])

export function isPairsOnly(id: number): boolean {
	return PAIRS_ONLY_IDS.has(id)
}

// Legendarne zdobywalne WYŁĄCZNIE przez tryb porównywania ("feed") — z Sadu
// Łakomczuchów. Dołożone na końcu, seed nietknięty.
export const FEED_ONLY_IDS: ReadonlySet<number> = new Set([84, 85, 86, 87])

export function isFeedOnly(id: number): boolean {
	return FEED_ONLY_IDS.has(id)
}

// Legendarne zdobywalne WYŁĄCZNIE przez tryb memory ("memory") — z Zakątka
// Pamięci. Dołożone na końcu, seed nietknięty.
export const MEMORY_ONLY_IDS: ReadonlySet<number> = new Set([88, 89, 90, 91])

export function isMemoryOnly(id: number): boolean {
	return MEMORY_ONLY_IDS.has(id)
}

// Pula potworków do losowania zależna od trybu jajka: każdy blok ekskluzywny
// widoczny TYLKO dla swojego trybu (div → tylko-dzielenie, gap → tylko-luka,
// pairs → tylko-Dzielniki); mnożenie i Jajko Życzeń widzą bazę. Różni się
// wyłącznie tier legendary.
export function idsByRarityForMode(
	mode: GameMode,
): Record<Rarity, readonly number[]> {
	const excluded = (id: number) =>
		(mode !== "div" && isDivisionOnly(id)) ||
		(mode !== "gap" && isGapOnly(id)) ||
		(mode !== "pairs" && isPairsOnly(id)) ||
		(mode !== "feed" && isFeedOnly(id)) ||
		(mode !== "memory" && isMemoryOnly(id))
	return {
		...IDS_BY_RARITY,
		legendary: IDS_BY_RARITY.legendary.filter((id) => !excluded(id)),
	}
}

// Szerokość kroku salta w seedzie kolizji DNA — ZAMROŻONA na 48 (pierwotne
// MONSTER_COUNT). Odpięta od MONSTER_COUNT, by dodawanie potworków nie zmieniało
// DNA istniejących sztuk, które potrzebowały salt>0.
const SALT_STRIDE = 48

export function rarityOf(id: number): Rarity {
	if (id >= 76) {
		// 76–79: legendary tylko-luka (GAP_ONLY_IDS); 80–83: legendary
		// tylko-Dzielniki (PAIRS_ONLY_IDS); 84–87: legendary tylko-porównywanie
		// (FEED_ONLY_IDS); 88–91: legendary tylko-memory (MEMORY_ONLY_IDS)
		return "legendary"
	}
	if (id >= 48) {
		// nowe potworki 48–75: 48–59 common, 60–66 rare, 67–70 epic, 71 legendary,
		// 72–75 legendary tylko-dzielenie (DIVISION_ONLY_IDS)
		if (id >= 71) return "legendary" // 71–75
		if (id >= 67) return "epic" // 67–70
		if (id >= 60) return "rare" // 60–66
		return "common" // 48–59
	}
	// ZAMROŻONE granice 0–47
	if (id >= 45) return "legendary"
	if (id >= 38) return "epic"
	if (id >= 24) return "rare"
	return "common"
}

// Wyprowadzone z rarityOf — grupuje wszystkie id po rzadkości (niezbędnie
// niesąsiadujące zakresy po dodaniu nowych potworków).
export const IDS_BY_RARITY: Record<Rarity, readonly number[]> = (() => {
	const map: Record<Rarity, number[]> = {
		common: [],
		rare: [],
		epic: [],
		legendary: [],
	}
	for (let id = 0; id < MONSTER_COUNT; id++) map[rarityOf(id)].push(id)
	return map
})()

function rollDna(rand: () => number, rarity: Rarity, id: number): Dna {
	// paleta przydzielana po id (przekątna), nie losowo — równy rozkład kolorów
	const palette =
		rarity === "legendary"
			? 7
			: rarity === "epic"
				? 6
				: (id + Math.floor(id / 6)) % 6
	const accessory: Dna["accessory"] =
		rarity === "legendary"
			? "crown"
			: rarity === "epic"
				? rand() < 0.5
					? "wings"
					: "aura"
				: "none"
	return {
		body: Math.floor(rand() * 6),
		palette,
		eyes: Math.floor(rand() * 5),
		mouth: Math.floor(rand() * 4),
		topper: Math.floor(rand() * 5),
		pattern: Math.floor(rand() * 4),
		accessory,
	}
}

function dnaSignature(dna: Dna): string {
	return `${dna.body}-${dna.palette}-${dna.eyes}-${dna.mouth}-${dna.topper}-${dna.pattern}-${dna.accessory}`
}

function buildCatalog(): CatalogMonster[] {
	const usedNames = new Set<string>()
	const usedDna = new Set<string>()
	return Array.from({ length: MONSTER_COUNT }, (_, id) => {
		const rarity = rarityOf(id)
		// kolizja wyglądu → deterministyczny bump salta
		let salt = 0
		let dna: Dna
		do {
			const rng = mulberry32(
				GLOBAL_SEED ^ Math.imul(id + salt * SALT_STRIDE, 0x9e3779b9),
			)
			dna = rollDna(rng, rarity, id)
			salt++
		} while (usedDna.has(dnaSignature(dna)))
		usedDna.add(dnaSignature(dna))
		const nameRng = mulberry32(GLOBAL_SEED ^ Math.imul(id + 1000, 0x85ebca6b))
		const name = generateName(nameRng, rarity === "legendary", usedNames)
		return { id, rarity, dna, name }
	})
}

export const MONSTERS: readonly CatalogMonster[] = buildCatalog()

// Tajny potworek: nagroda za komplet, celowo POZA `MONSTERS`/`MONSTER_COUNT`
// (kontrakt w CLAUDE.md). Id ZAMROŻONE i daleko od ciągłych id katalogu, by
// przyszłe potworki na nie nie weszły; id % 7 === 0 daje pochodzenie z Wioski
// Startowej. Bez DNA — rysunek w secret.tsx.
export const SECRET_MONSTER_ID = 1001
export const SECRET_MONSTER: Monster = {
	id: SECRET_MONSTER_ID,
	rarity: "legendary",
	name: "Liberus Skrzydluś",
}

// Potworek po id, także tajny — `MONSTERS[id]` go nie zna.
export const monsterById = (id: number): Monster | undefined =>
	id === SECRET_MONSTER_ID ? SECRET_MONSTER : MONSTERS[id]

// Gwarantowany pierwszy potworek (gdy kolekcja pusta) — słodki pospolity
export const FIRST_MONSTER_ID = 0
