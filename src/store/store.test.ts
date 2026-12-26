/// <reference types="bun-types" />

import { beforeEach, describe, expect, test } from "bun:test"
import { ACHIEVEMENTS } from "../achievements/catalog"
import type { FactStats } from "../game/adaptive"
import { emptyStats, stageFacts, VISIT_BONUS } from "../game/adaptive"
import { isCollectionComplete } from "../game/collection"
import { COSMETICS } from "../game/cosmetics"
import { withOwned } from "../game/debug"
import {
	EXPEDITIONS_BY_ID,
	type ExpeditionDef,
	FINDABLE_IDS,
	findChanceLabel,
} from "../game/expeditions"
import { divisorPairs, type FactKey, isMemoryMatch } from "../game/facts"
import {
	dupIskierki,
	ISKIERKI_CAP,
	ISKIERKI_FOR_DUP,
	LEGENDARY_PITY_EVERY,
	WISH_COST,
	WISH_COST_NO_DREAM,
	WISH_COST_STEP,
	WISH_MODE,
	WISH_PRICE_CAP,
	WISH_PRICE_FLOOR,
} from "../game/rewards"
import { feedAnswer } from "../game/round"
import { BUILDINGS, DECORATIONS } from "../game/village"
import { wishEgg } from "../game/wishEgg"
import {
	DIVISION_ONLY_IDS,
	FIRST_MONSTER_ID,
	GAP_ONLY_IDS,
	IDS_BY_RARITY,
	idsByRarityForMode,
	isDivisionOnly,
	isGapOnly,
	MONSTER_COUNT,
	MONSTERS,
	rarityOf,
	SECRET_MONSTER_ID,
} from "../monsters/catalog"
import { SAVE_KEYS } from "./schema"
import { mergePersisted, useGame } from "./store"

const game = () => useGame.getState()

function answer(correct: boolean) {
	const round = game().round
	if (!round) throw new Error("brak rundy")
	const product = round.question.a * round.question.b
	const value = correct ? product : product + 1
	for (const digit of String(value)) game().pressDigit(Number(digit))
	// pressDigit auto-submits at full digit count; pressConfirm is idempotent on empty
	game().pressConfirm()
}

function requireRound() {
	const r = game().round
	if (!r) throw new Error("brak rundy")
	return r
}

// odpowiada na bieżące pytanie zgodnie z trybem rundy
// (mnożenie a×b / dzielenie a÷b / luka: brakujący czynnik b÷a)
function answerByMode(correct: boolean) {
	const round = game().round
	if (!round) throw new Error("brak rundy")
	const expected =
		round.mode === "div"
			? round.question.a / round.question.b
			: round.mode === "gap"
				? round.question.b / round.question.a
				: round.question.a * round.question.b
	const value = correct ? expected : expected + 1
	for (const digit of String(value)) game().pressDigit(Number(digit))
	game().pressConfirm()
}

beforeEach(() => game().debugReset())

// Testy ekonomii (iskierki za duplikaty/Jajko Życzeń) izolujemy od nagród za
// osiągnięcia — pre-odblokowanie wszystkich sprawia, że checkAchievements nic nie
// dosypuje. Osiągnięcia mają własne testy w sekcji „osiągnięcia".
// Podupadłe starsze tabliczki na etapie 2: baza (etap 0) najsłabsza (0.2),
// ×3 (etap 1) mocniejsza (0.4) → visitStage wskazuje etap 0 (średnia starszych
// 4/15 ≈ 0.27 < MAINTAIN_THRESHOLD). Jedno źródło strojenia dla wszystkich
// testów rundy-wizyty — inaczej kopie rozjeżdżają się przy zmianie progu.
function seedDecayedFacts() {
	const facts: Partial<Record<FactKey, FactStats>> = {}
	for (const f of stageFacts(0))
		facts[f.key] = { ...emptyStats(), attempts: 1, mastery: 0.2 }
	for (const f of stageFacts(1))
		facts[f.key] = { ...emptyStats(), attempts: 1, mastery: 0.4 }
	useGame.setState({ facts, unlockedStage: 2 })
}

function playVisitRoundClean() {
	game().startVisitRound()
	for (let i = 0; i < 10; i++) {
		answer(true)
		game().nextQuestion()
	}
}

function suppressAchievements() {
	const all: Record<string, { unlockedAt: number; claimed: boolean }> = {}
	for (const a of ACHIEVEMENTS) all[a.id] = { unlockedAt: 0, claimed: true }
	useGame.setState({ achievements: all })
}

// ---------------------------------------------------------------------------
// Krok 2: Szczęśliwa ścieżka rundy
// ---------------------------------------------------------------------------

describe("startRound", () => {
	test("ustawia ekran, total, index i fazę", () => {
		game().startRound()
		const s = game()
		expect(s.screen).toBe("round")
		expect(s.round?.total).toBe(10)
		expect(s.round?.index).toBe(0)
		expect(s.round?.phase).toBe("answering")
	})
})

describe("szczęśliwa ścieżka — 10 poprawnych odpowiedzi", () => {
	test("po 10 poprawnych: faza summary, 1 jajko, zera fragmentów", () => {
		suppressAchievements()
		game().startRound()
		for (let i = 0; i < 9; i++) {
			answer(true)
			expect(game().round?.phase).toBe("correct")
			game().nextQuestion()
		}
		// dziesiąte pytanie
		answer(true)
		expect(game().round?.phase).toBe("correct")
		game().nextQuestion()

		const s = game()
		expect(s.round?.phase).toBe("summary")
		// 10 poprawnych = 3 gwiazdki każda = 30
		expect(s.round?.stars).toBe(30)
		expect(s.totalRounds).toBe(1)
		// fragmentsForEgg(0) === 10, więc dokładnie jedno jajko
		expect(s.pendingEggs.length).toBe(1)
		expect(s.eggFragments).toBe(0)
		expect(s.eggsEarned).toBe(1)
		expect(s.round?.eggsCreated.length).toBe(1)
		// jakość jest jedną z czterech dozwolonych
		const q = s.pendingEggs[0]?.quality
		expect(["normal", "silver", "gold", "rainbow"]).toContain(q as string)
		// żołd: baza 1 + dobra runda 1 + perfekcja 1 + pierwsza runda dnia 1
		// (świeży zapis: lastPlayedDay === ""), pusta wioska (zamek 0) = 4
		expect(s.round?.wageEarned).toBe(4)
		// iskierki = żołd + iskierka za tęczowe jajko (właściwość jajka)
		expect(s.iskierki).toBe(
			4 + (s.pendingEggs[0]?.quality === "rainbow" ? 1 : 0),
		)
		// bank gwiazdek zeruje się przy domknięciu jajka
		expect(s.eggStarBank).toBe(0)
	})

	test("po jednej poprawnej odpowiedzi eggFragments === 1, stats.attempts === 1", () => {
		game().startRound()
		answer(true)
		const s = game()
		expect(s.eggFragments).toBe(1)
		// bank == round.stars dopóki pierwsze jajko się buduje (oba zbierają `gained`)
		expect(s.eggStarBank).toBe(s.round?.stars ?? -1)
		// sprawdzamy statystyki pytanego działania
		const key = s.round?.question.key
		if (!key) throw new Error("brak pytania")
		expect(s.facts[key]?.attempts).toBe(1)
	})
})

// ---------------------------------------------------------------------------
// Krok 3: Błędna odpowiedź, rytuał przepisania, kolejka, cap gwiazdek, max-12
// ---------------------------------------------------------------------------

describe("błędna odpowiedź", () => {
	test("rejestruje pomyłkę, dodaje fragment, faza wrong, kolejka", () => {
		game().startRound()
		const wrongKey = requireRound().question.key
		const wrongIndex = requireRound().index
		answer(false)
		const s = game()
		expect(s.round?.phase).toBe("wrong")
		expect(s.round?.answer).toBe("")
		expect(s.round?.total).toBe(11)
		expect(s.round?.requeues[wrongIndex + 3]).toBe(wrongKey)
		expect(s.eggFragments).toBe(1) // fragment przyznany mimo pomyłki
		expect(s.facts[wrongKey]?.attempts).toBe(1)
		expect(s.facts[wrongKey]?.mastery).toBe(0)
		expect(s.round?.shakeNonce).toBe(1)
	})

	test("błędne przepisanie — faza zostaje wrong, shakeNonce rośnie, stats bez zmian", () => {
		game().startRound()
		answer(false)
		const fragBefore = game().eggFragments
		const key = requireRound().question.key
		const attemptsBefore = game().facts[key]?.attempts ?? 0
		answer(false) // kolejna próba przepisania (zła)
		const s = game()
		expect(s.round?.phase).toBe("wrong")
		expect(s.round?.shakeNonce).toBe(2)
		expect(s.facts[requireRound().question.key]?.attempts).toBe(attemptsBefore)
		expect(s.eggFragments).toBe(fragBefore)
	})

	test("poprawne przepisanie → faza correct, lastStars === 0", () => {
		game().startRound()
		answer(false)
		answer(true) // przepisanie poprawne
		expect(game().round?.phase).toBe("correct")
		expect(game().round?.lastStars).toBe(0)
	})

	test("powtórka jest serwowana na właściwym indeksie", () => {
		game().startRound()
		const wrongKey = requireRound().question.key
		const wrongIndex = requireRound().index
		const requeueAt = wrongIndex + 3
		answer(false)
		answer(true) // przepisanie
		game().nextQuestion()

		// przejdź przez pytania aż do requeueAt
		while (requireRound().index < requeueAt) {
			answer(true)
			game().nextQuestion()
		}

		expect(game().round?.question.key).toBe(wrongKey)
		expect(game().round?.question.isRequeue).toBe(true)
	})

	test("cap gwiazdek na powtórcze pytanie — instant answer → lastStars === 1", () => {
		game().startRound()
		answer(false)
		answer(true) // przepisanie
		game().nextQuestion()

		// przejdź do powtórki (wrongIndex było 0)
		const requeueAt = 0 + 3
		while (requireRound().index < requeueAt) {
			answer(true)
			game().nextQuestion()
		}

		// powtórka — odpowiedź natychmiastowa (wysoki czas = niskie gwiazdki), ale cap 1
		expect(game().round?.question.isRequeue).toBe(true)
		answer(true)
		// nawet jeśli byłoby 3 gwiazdki za szybkość, powtórka jest capowana do 1
		expect(game().round?.lastStars).toBe(1)
	})

	test("powtórka nie generuje kolejnej powtórki", () => {
		game().startRound()
		answer(false)
		answer(true) // przepisanie
		game().nextQuestion()

		const requeueAt = 0 + 3
		while (requireRound().index < requeueAt) {
			answer(true)
			game().nextQuestion()
		}

		// jesteśmy na powtórce
		expect(game().round?.question.isRequeue).toBe(true)
		const totalBefore = requireRound().total
		answer(false) // błąd na powtórcze pytanie
		expect(game().round?.total).toBe(totalBefore) // total się nie zwiększa
		// brak nowych wpisów w kolejce dla tego indeksu
	})

	test("max 12 pytań w rundzie", () => {
		game().startRound()
		// robimy błędy na kolejnych pytaniach, total rośnie do max 12
		while (game().round?.phase !== "summary") {
			const r = requireRound()
			if (r.phase === "answering") {
				if (r.question.isRequeue) {
					answer(true)
				} else {
					answer(false) // prowokuj kolejki
				}
			} else if (r.phase === "wrong") {
				answer(true) // przepisz
			} else if (r.phase === "correct") {
				// sprawdź cap
				expect(game().round?.total).toBeLessThanOrEqual(12)
				game().nextQuestion()
			}
		}
		expect(game().round?.phase).toBe("summary")
	})

	test("wolna odpowiedź — lastStars === 0, fragment przyznany", () => {
		game().startRound()
		// cofnij zegar o 60 sekund
		const currentRound = requireRound()
		useGame.setState({
			round: { ...currentRound, startedAt: Date.now() - 60_000 },
		})
		answer(true)
		expect(game().round?.lastStars).toBe(0)
		expect(game().eggFragments).toBe(1)
		expect(game().eggStarBank).toBe(0) // wolna odpowiedź: fragment tak, gwiazdki nie
	})
})

// ---------------------------------------------------------------------------
// eggStarBank — gwiazdki budujące kolor jajka
// ---------------------------------------------------------------------------

describe("eggStarBank", () => {
	test("rośnie o zdobyte gwiazdki, równe round.stars dopóki jajko się nie domknie", () => {
		game().startRound()
		answer(true) // szybka → 3★
		expect(game().eggStarBank).toBeGreaterThan(0)
		expect(game().eggStarBank).toBe(game().round?.stars ?? -1)
		game().nextQuestion()
		answer(true)
		expect(game().eggStarBank).toBe(game().round?.stars ?? -1)
	})

	test("zeruje się przy domknięciu jajka (round.stars rośnie dalej)", () => {
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
		expect(game().eggsEarned).toBe(1)
		expect(game().eggStarBank).toBe(0)
		expect(game().round?.stars).toBe(30)
	})
})

// ---------------------------------------------------------------------------
// eggStarBank — akumulacja między rundami
// ---------------------------------------------------------------------------

describe("eggStarBank — akumulacja między rundami", () => {
	// gra pełną rundę 10 poprawnych odpowiedzi (każda szybka → 3★)
	const playCleanRound = () => {
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
	}

	test("drugie jajko (próg 14) zbiera gwiazdki przez granicę rund; bank nie zeruje się przedwcześnie", () => {
		// runda 1: 10 fragmentów = pierwsze jajko (fragmentsForEgg(0) = 10)
		playCleanRound()
		expect(game().eggsEarned).toBe(1)
		expect(game().eggFragments).toBe(0)
		expect(game().eggStarBank).toBe(0)
		expect(game().pendingEggs.length).toBe(1)

		// runda 2: 10 kolejnych fragmentów, ale próg drugiego jajka to
		// fragmentsForEgg(1) = 14 → żadne jajko się nie domyka; bank ROŚNIE
		// i przeżywa koniec rundy
		playCleanRound()
		expect(game().eggsEarned).toBe(1) // wciąż 1 — brak przedwczesnego jajka
		expect(game().eggFragments).toBe(10)
		expect(game().eggStarBank).toBe(30) // 10×3★ z rundy 2, nie wyzerowane

		// runda 3: 4 poprawne odpowiedzi domykają drugie jajko (10 + 4 = 14)
		game().startRound()
		for (let i = 0; i < 4; i++) {
			answer(true)
			game().nextQuestion()
		}
		expect(game().eggsEarned).toBe(2)
		expect(game().eggFragments).toBe(0)
		expect(game().eggStarBank).toBe(0) // wyzerowany przy domknięciu
		expect(game().pendingEggs.length).toBe(2)
	})
})

// ---------------------------------------------------------------------------
// Krok 4: Gwarancje wyklucia, ekonomia życzeń, nawigacja
// ---------------------------------------------------------------------------

describe("hatchEgg — gwarancje", () => {
	test("hatchEgg(index) wykluwa i usuwa właściwe jajko z gniazda", () => {
		game().debugAddEgg("normal")
		game().debugAddEgg("silver")
		game().debugAddEgg("gold")
		expect(game().pendingEggs.map((e) => e.quality)).toEqual([
			"normal",
			"silver",
			"gold",
		])
		game().hatchEgg(1) // wykluj środkowe (silver)
		expect(game().pendingEggs.map((e) => e.quality)).toEqual(["normal", "gold"])
	})

	test("pierwsza inkubacja zawsze daje FIRST_MONSTER_ID", () => {
		game().debugAddEgg("normal")
		game().hatchEgg()
		const lh = game().lastHatch
		expect(lh?.monsterId).toBe(FIRST_MONSTER_ID)
		expect(lh?.isNew).toBe(true)
		expect(game().ownedMonsters[0]).toBeDefined()
		expect(game().pendingEggs.length).toBe(0)
	})

	test("duplikat — iskierki rosną o właściwą wartość, owned count bez zmian", () => {
		suppressAchievements()
		// posiadamy wszystkie cztery rzadkości
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		game().debugOwnRarity("legendary")
		const ownedBefore = Object.keys(game().ownedMonsters).length
		game().debugAddEgg("normal")
		game().hatchEgg()
		const lh = game().lastHatch
		if (!lh) throw new Error("brak wyniku wyklucia")
		expect(lh.isNew).toBe(false)
		const rarity = rarityOf(lh.monsterId)
		expect(game().iskierki).toBe(ISKIERKI_FOR_DUP[rarity])
		expect(Object.keys(game().ownedMonsters).length).toBe(ownedBefore)
		// jakość jajka mnoży nagrodę za duplikat (store przekazuje egg.quality)
		game().debugAddEgg("gold")
		game().hatchEgg()
		const gold = game().lastHatch
		if (!gold) throw new Error("brak wyniku wyklucia")
		expect(gold.iskierkiGained).toBe(
			dupIskierki(rarityOf(gold.monsterId), "gold"),
		)
		expect(gold.iskierkiGained).toBeGreaterThan(
			ISKIERKI_FOR_DUP[rarityOf(gold.monsterId)],
		)
	})

	test("iskierki nie przekraczają 999 przy duplikacie", () => {
		suppressAchievements()
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		game().debugOwnRarity("legendary")
		game().debugAddIskierki(999)
		game().debugAddEgg("normal")
		game().hatchEgg()
		expect(game().iskierki).toBe(999)
	})

	const full = () =>
		withOwned(
			{},
			MONSTERS.map((m) => m.id),
			true,
			1,
		)

	test("ostatni brakujący potworek: isNew i katalog domknięty (ekran liczy fanfary z ownedMonsters)", () => {
		suppressAchievements()
		const { 0: _, ...allButZero } = full()
		// Jajko Życzeń z wymarzonym = dokładnie on → deterministyczne domknięcie
		useGame.setState({
			ownedMonsters: allButZero,
			dreamMonsterId: 0,
			pendingEggs: [{ quality: "wish", mode: "mult" }],
		})
		game().hatchEgg()
		expect(game().lastHatch?.isNew).toBe(true)
		expect(isCollectionComplete(game().ownedMonsters)).toBe(true)
	})

	describe("tajny potworek", () => {
		test("domknięcie kolekcji: po ostatnim zwykłym od razu ekran tajnego, dokładnie raz", () => {
			suppressAchievements()
			const { 0: _, ...allButZero } = full()
			useGame.setState({
				ownedMonsters: allButZero,
				dreamMonsterId: 0,
				pendingEggs: [
					{ quality: "wish", mode: "mult" },
					{ quality: "normal", mode: "mult" },
				],
				screen: "hatch",
			})
			game().hatchEgg()
			expect(game().lastHatch?.monsterId).toBe(0)
			expect(SECRET_MONSTER_ID in game().ownedMonsters).toBe(false)
			game().clearLastHatch()
			expect(game().lastHatch?.monsterId).toBe(SECRET_MONSTER_ID)
			expect(SECRET_MONSTER_ID in game().ownedMonsters).toBe(true)
			expect(isCollectionComplete(game().ownedMonsters)).toBe(true)
			game().clearLastHatch()
			expect(game().lastHatch).toBeNull()
			game().goTo("home")
			expect(game().screen).toBe("home")
		})

		test("komplet spoza ekranu wyklucia (wyprawa, stary zapis): czeka na drodze do domku", () => {
			useGame.setState({ ownedMonsters: full(), screen: "round" })
			game().goTo("home")
			expect(game().screen).toBe("hatch")
			expect(game().lastHatch?.monsterId).toBe(SECRET_MONSTER_ID)
			game().goTo("home")
			expect(game().screen).toBe("home")
			expect(game().lastHatch).toBeNull()
		})

		test("komplet z wyprawy, potem kolejna runda przerwana w pauzie: też nie omija tajnego", () => {
			useGame.setState({ ownedMonsters: full() })
			game().startRound()
			game().exitRoundEarly()
			expect(game().round).toBeNull()
			expect(game().screen).toBe("hatch")
			expect(game().lastHatch?.monsterId).toBe(SECRET_MONSTER_ID)
		})

		test("niepełna kolekcja: nic się nie dzieje", () => {
			const { 5: _, ...partial } = full()
			useGame.setState({ ownedMonsters: partial })
			game().goTo("home")
			expect(game().screen).toBe("home")
			expect(SECRET_MONSTER_ID in game().ownedMonsters).toBe(false)
		})
	})

	test("duplikat przy prawie pełnym portfelu: ekran obiecuje tyle, ile dostał portfel", () => {
		suppressAchievements()
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		game().debugOwnRarity("legendary")
		game().debugAddIskierki(ISKIERKI_CAP - 1)
		game().debugAddEgg("rainbow")
		game().hatchEgg()
		expect(game().iskierki).toBe(ISKIERKI_CAP)
		expect(game().lastHatch?.iskierkiGained).toBe(1)
	})

	test("wyklucie wymarzonego czyści dreamMonsterId", () => {
		// pusta kolekcja, wymarzone = 0 (FIRST_MONSTER_ID)
		game().setDreamMonster(FIRST_MONSTER_ID)
		game().debugAddEgg("normal")
		game().hatchEgg()
		const lh = game().lastHatch
		expect(lh?.isDream).toBe(true)
		expect(game().dreamMonsterId).toBeNull()
	})
})

describe("pity legendarnych per tryb", () => {
	test("LEGENDARY_PITY_EVERY jajek z dzielenia bez legendarnego = gwarantowany legendarny tylko-dzielenie", () => {
		suppressAchievements()
		// pierwszy potworek (gwarantowany) poza licznikiem
		useGame.setState({
			ownedMonsters: { [FIRST_MONSTER_ID]: { hatchedAt: 1 } },
		})
		game().setMode("div")
		for (let i = 0; i < LEGENDARY_PITY_EVERY; i++) {
			game().debugAddEgg("normal")
			game().hatchEgg(0)
		}
		const legendaries = Object.keys(game().ownedMonsters)
			.map(Number)
			.filter((id) => rarityOf(id) === "legendary")
		expect(legendaries.length).toBeGreaterThanOrEqual(1)
		// jajka dzieleniowe widzą tylko legendarne bazowe + tylko-dzielenie
		for (const id of legendaries) expect(GAP_ONLY_IDS.has(id)).toBe(false)
	})

	test("Jajko Życzeń nie rusza licznika", () => {
		suppressAchievements()
		useGame.setState({
			ownedMonsters: { [FIRST_MONSTER_ID]: { hatchedAt: 1 } },
			legendaryPity: { mult: 4, div: 0, gap: 0, pairs: 0, feed: 0, memory: 0 },
			village: { buildings: { fontanna: 1 }, decorations: [], goalId: null },
		})
		game().debugAddIskierki(50)
		game().buyWishEgg()
		game().hatchEgg(0)
		expect(game().legendaryPity.mult).toBe(4)
	})
})

describe("buyWishEgg — ekonomia", () => {
	// studnia życzeń: kupno wymaga fontanny L1+ (L1 = zniżka 0, ceny bazowe)
	const buildFontanna = (level = 1) =>
		useGame.setState({
			village: {
				buildings: { fontanna: level },
				decorations: [],
				goalId: null,
			},
		})

	test("bez fontanny kupno to ciche no-op (studnia życzeń zamknięta)", () => {
		game().debugAddIskierki(999)
		game().buyWishEgg()
		expect(game().iskierki).toBe(999)
		expect(game().pendingEggs.length).toBe(0)
	})

	test("zniżka fontanny: L2 −5, L3 −10 z podłogą ceny (nigdy za darmo)", () => {
		// bez wymarzonego: baza 10 — przy L3 podłoga łapie (10−10 → 5, nie 0)
		buildFontanna(2)
		expect(wishEgg(game()).cost).toBe(WISH_COST_NO_DREAM - 5)
		buildFontanna(3)
		expect(wishEgg(game()).cost).toBe(WISH_PRICE_FLOOR)
		// premia za rzadkość wymarzonego przeżywa zniżkę (20−10=10 > podłoga)
		const epicId = IDS_BY_RARITY.epic[0]
		if (epicId === undefined) throw new Error("brak epickich")
		game().setDreamMonster(epicId)
		expect(wishEgg(game()).cost).toBe(WISH_COST.epic - 10)
	})

	test("za mało iskierek — brak efektu", () => {
		buildFontanna()
		const epicId = IDS_BY_RARITY.epic[0]
		if (epicId === undefined) throw new Error("brak epickich")
		game().setDreamMonster(epicId)
		// koszt wymarzonego epickiego = 20
		game().debugAddIskierki(19)
		game().buyWishEgg()
		expect(game().iskierki).toBe(19)
		expect(game().pendingEggs.length).toBe(0)
	})

	// cała pula mnożeniowa posiadana (72 < 80: ekskluzywnych trybów brak)
	const ownAllMult = () =>
		Object.fromEntries(
			Object.values(idsByRarityForMode(WISH_MODE))
				.flat()
				.map((id) => [id, { hatchedAt: 1 }]),
		)

	test("komplet nielegendarnych (legendarne wciąż brakują) — kupno to ciche no-op", () => {
		buildFontanna()
		const ownedMonsters = Object.fromEntries(
			Object.entries(ownAllMult()).filter(
				([id]) => rarityOf(Number(id)) !== "legendary",
			),
		)
		useGame.setState({ ownedMonsters })
		expect(wishEgg(game()).available).toBe(false)
		expect(Object.keys(ownedMonsters).length).toBeLessThan(MONSTER_COUNT)
		game().debugAddIskierki(200)
		game().buyWishEgg()
		expect(game().iskierki).toBe(200)
		expect(game().pendingEggs.length).toBe(0)
		expect(game().achievementStats.wishEggsBought).toBe(0)
	})

	test("pula domknięta między kupnem a wykluciem — jajko życzeń wykluwa duplikat", () => {
		suppressAchievements()
		buildFontanna()
		game().debugAddIskierki(WISH_COST_NO_DREAM)
		game().buyWishEgg()
		expect(game().iskierki).toBe(0)
		// w międzyczasie ostatni brakujący z puli mnożeniowej wykluł się z innego jajka
		useGame.setState({ ownedMonsters: ownAllMult(), screen: "hatch" })
		game().hatchEgg(0)
		expect(game().pendingEggs.length).toBe(0)
		expect(game().lastHatch?.isNew).toBe(false)
		expect(game().iskierki).toBeGreaterThan(0)
		expect(game().achievementStats.wishEggsBought).toBe(1)
	})

	test("dokładna kwota — odejmuje koszt, pcha jajko wish, screen hatch", () => {
		suppressAchievements()
		buildFontanna()
		const epicId = IDS_BY_RARITY.epic[0]
		if (epicId === undefined) throw new Error("brak epickich")
		game().setDreamMonster(epicId)
		game().debugAddIskierki(WISH_COST.epic)
		game().buyWishEgg()
		expect(game().iskierki).toBe(0)
		expect(game().pendingEggs.length).toBe(1)
		expect(game().pendingEggs[0]?.quality).toBe("wish")
		expect(game().screen).toBe("hatch")
	})

	test("progresja ceny: każde kolejne jajko o WISH_COST_STEP droższe", () => {
		suppressAchievements()
		buildFontanna()
		const cena = () => wishEgg(game()).cost
		expect(cena()).toBe(WISH_COST_NO_DREAM)
		// trzy zakupy pod rząd — za każdym razem płacimy dokładnie tyle, ile
		// pokazuje wishEgg().cost, a stawka rośnie o krok
		for (let i = 0; i < 3; i++) {
			const oczekiwana = WISH_COST_NO_DREAM + WISH_COST_STEP * i
			expect(cena()).toBe(oczekiwana)
			useGame.setState({ iskierki: oczekiwana })
			game().buyWishEgg()
			expect(game().iskierki).toBe(0)
			expect(game().pendingEggs.length).toBe(i + 1)
		}
		expect(cena()).toBe(WISH_COST_NO_DREAM + WISH_COST_STEP * 3)
	})

	test("progresja dolicza się do bazy wymarzonego (rzadkość zostaje)", () => {
		suppressAchievements()
		const epicId = IDS_BY_RARITY.epic[0]
		if (epicId === undefined) throw new Error("brak epickich")
		game().setDreamMonster(epicId)
		expect(wishEgg(game()).cost).toBe(WISH_COST.epic)
		useGame.setState({
			achievementStats: { ...game().achievementStats, wishEggsBought: 2 },
		})
		expect(wishEgg(game()).cost).toBe(WISH_COST.epic + 2 * WISH_COST_STEP)
	})

	test("wymarzony legendarny nie dotyczy Jajka Życzeń: cena bez dreamu, wykluwa się nielegendarny", () => {
		suppressAchievements()
		buildFontanna()
		const legendaryId = IDS_BY_RARITY.legendary[0]
		if (legendaryId === undefined) throw new Error("brak legendarnych")
		game().setDreamMonster(legendaryId)
		expect(wishEgg(game()).dreamApplies).toBe(false)
		expect(wishEgg(game()).cost).toBe(WISH_COST_NO_DREAM)
		game().debugAddIskierki(30)
		game().buyWishEgg()
		game().hatchEgg()
		const id = game().lastHatch?.monsterId
		expect(id).toBeDefined()
		expect(rarityOf(id as number)).not.toBe("legendary")
	})

	test("cena ma sufit — nie przebija capu portfela (przycisk nie umiera)", () => {
		useGame.setState({
			achievementStats: { ...game().achievementStats, wishEggsBought: 500 },
		})
		expect(wishEgg(game()).cost).toBe(WISH_PRICE_CAP)
		expect(wishEgg(game()).cost).toBeLessThanOrEqual(ISKIERKI_CAP)
	})

	test("wish egg hatches unowned dream", () => {
		buildFontanna()
		const epicId = IDS_BY_RARITY.epic[0]
		if (epicId === undefined) throw new Error("brak epickich")
		game().setDreamMonster(epicId)
		game().debugAddIskierki(30)
		game().buyWishEgg()
		game().hatchEgg()
		expect(game().lastHatch?.monsterId).toBe(epicId)
	})
})

// ---------------------------------------------------------------------------
// Tryb dzielenia
// ---------------------------------------------------------------------------

describe("tryb dzielenia", () => {
	test("startRound w trybie div: runda.mode === div, pytanie to (a*b)÷dzielnik", () => {
		game().setMode("div")
		game().startRound()
		const r = requireRound()
		expect(r.mode).toBe("div")
		// dzielna = iloczyn faktu, dzielnik dzieli ją bez reszty, iloraz 1..10
		const fact = r.question.key.split("x").map(Number)
		const product = (fact[0] as number) * (fact[1] as number)
		expect(r.question.a).toBe(product)
		expect([fact[0], fact[1]]).toContain(r.question.b)
		const quotient = r.question.a / r.question.b
		expect(Number.isInteger(quotient)).toBe(true)
		expect(quotient).toBeGreaterThanOrEqual(1)
		expect(quotient).toBeLessThanOrEqual(10)
	})

	test("poprawna odpowiedź dzielenia: faza correct, fragment, mastery rośnie", () => {
		game().setMode("div")
		game().startRound()
		const key = requireRound().question.key
		answerByMode(true)
		const s = game()
		expect(s.round?.phase).toBe("correct")
		expect(s.eggFragments).toBe(1)
		expect(s.facts[key]?.attempts).toBe(1)
		expect((s.facts[key]?.mastery ?? 0) > 0).toBe(true)
	})

	test("jajko zdobyte w dzieleniu ma mode 'div'", () => {
		game().setMode("div")
		game().startRound()
		// 10 poprawnych = pierwsze jajko (próg fragmentsForEgg(0)=10)
		for (let i = 0; i < 10; i++) {
			answerByMode(true)
			game().nextQuestion()
		}
		const s = game()
		expect(s.pendingEggs.length).toBe(1)
		expect(s.pendingEggs[0]?.mode).toBe("div")
	})

	test("debugReset wraca do trybu mnożenia", () => {
		game().setMode("div")
		game().debugReset()
		expect(game().mode).toBe("mult")
	})

	test("pierwsza runda po odblokowaniu: 5/10 działań z nową cyfrą, w dzieleniu cyfra jest dzielnikiem", () => {
		game().debugOpenGate() // unlockedStage 0→1, nowa cyfra = 3, wszystkie 3-działania attempts 0
		expect(game().unlockedStage).toBe(1)
		game().setMode("div")
		game().startRound()
		expect(game().round?.introFactor).toBe(3)

		const keys: string[] = []
		for (let i = 0; i < 10; i++) {
			const q = requireRound().question
			keys.push(q.key)
			// w dzieleniu: pytanie z cyfrą 3 musi mieć 3 jako dzielnik (3 w działaniu, nie w wyniku)
			if (q.key.split("x").map(Number).includes(3)) {
				expect(q.b).toBe(3)
				// iloraz to drugi czynnik (nie 3), poza kwadratem 3×3 gdzie 9÷3=3
				if (q.key !== "3x3") expect(q.a / q.b).not.toBe(3)
			}
			answerByMode(true)
			game().nextQuestion()
		}
		const withThree = keys.filter((k) => k.split("x").map(Number).includes(3))
		expect(withThree.length).toBe(5)
		expect(keys.length).toBe(10)
		// wszystkie 10 pytań bazowych różne (plan bez powtórzeń)
		expect(new Set(keys).size).toBe(10)
	})

	test("zwykła runda (nie pierwsza po odblokowaniu) nie ma planu ani introFactor", () => {
		game().startRound() // stage 0 → nie intro
		expect(game().round?.introFactor).toBeNull()
		expect(game().round?.plan).toBeNull()
	})

	test("jajko mnożeniowe nigdy nie wykluwa legendarnego tylko-dzielenie", () => {
		// posiadamy wszystko oprócz legendarnych → losowanie legendarnego tieru
		// w trybie mnożenia musi trafić tylko w oryginalne (45,46,47,71)
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		// wymarzony = legendarny tylko-dzielenie (id 72) — w trybie mult nie ma priorytetu
		game().setDreamMonster(72)
		for (let i = 0; i < 200; i++) {
			game().debugAddEgg("rainbow") // mode = mult (domyślny)
			game().hatchEgg()
			const id = game().lastHatch?.monsterId
			if (id !== undefined) expect(DIVISION_ONLY_IDS.has(id)).toBe(false)
		}
	})

	test("jajko z dzielenia MOŻE wykluć legendarnego tylko-dzielenie (osiągalność nagrody)", () => {
		// posiadamy wszystko OPRÓCZ 4 legendarnych tylko-dzielenie (72–75):
		// common+rare+epic + oryginalne legendarne 45,46,47,71. Każde NOWE
		// wyklucie z jajka div musi więc być jednym z tylko-dzielenie.
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		const owned = { ...game().ownedMonsters }
		for (const id of [45, 46, 47, 71]) owned[id] = { hatchedAt: 0 }
		useGame.setState({ ownedMonsters: owned })

		game().setMode("div") // debugAddEgg ostempluje jajka mode = "div"

		let newCount = 0
		for (let i = 0; i < 300; i++) {
			game().debugAddEgg("rainbow") // 15% szans na legendarnego
			game().hatchEgg()
			const lh = game().lastHatch
			if (lh?.isNew) {
				newCount++
				expect(DIVISION_ONLY_IDS.has(lh.monsterId)).toBe(true)
			}
		}
		// invariant powyżej trzyma się zawsze; ten assert potwierdza osiągalność.
		// 300 tęczowych jajek × 15% legendary ⇒ trafienie praktycznie pewne
		// (P(0) ≈ 0.85^300 ≈ 10⁻²¹).
		expect(newCount).toBeGreaterThan(0)
	})
})

// ---------------------------------------------------------------------------
// Tryb luki (brakujący czynnik: 7 × _ = 42) — lustro „trybu dzielenia"
// ---------------------------------------------------------------------------

describe("tryb luki", () => {
	test("startRound w trybie gap: runda.mode === gap, pytanie to znany×_=iloczyn", () => {
		game().setMode("gap")
		game().startRound()
		const r = requireRound()
		expect(r.mode).toBe("gap")
		// b = iloczyn faktu, a = jeden z czynników, brakujący czynnik 1..10
		const fact = r.question.key.split("x").map(Number)
		const product = (fact[0] as number) * (fact[1] as number)
		expect(r.question.b).toBe(product)
		expect([fact[0], fact[1]]).toContain(r.question.a)
		const missing = r.question.b / r.question.a
		expect(Number.isInteger(missing)).toBe(true)
		expect(missing).toBeGreaterThanOrEqual(1)
		expect(missing).toBeLessThanOrEqual(10)
	})

	test("poprawna odpowiedź luki: faza correct, fragment, mastery WSPÓLNEGO faktu rośnie", () => {
		game().setMode("gap")
		game().startRound()
		const key = requireRound().question.key
		answerByMode(true)
		const s = game()
		expect(s.round?.phase).toBe("correct")
		expect(s.eggFragments).toBe(1)
		expect(s.facts[key]?.attempts).toBe(1)
		expect((s.facts[key]?.mastery ?? 0) > 0).toBe(true)
	})

	test("jajko zdobyte w luce ma mode 'gap'", () => {
		game().setMode("gap")
		game().startRound()
		// 10 poprawnych = pierwsze jajko (próg fragmentsForEgg(0)=10)
		for (let i = 0; i < 10; i++) {
			answerByMode(true)
			game().nextQuestion()
		}
		const s = game()
		expect(s.pendingEggs.length).toBe(1)
		expect(s.pendingEggs[0]?.mode).toBe("gap")
	})

	test("debugReset wraca do trybu mnożenia (z gap)", () => {
		game().setMode("gap")
		game().debugReset()
		expect(game().mode).toBe("mult")
	})

	test("pierwsza runda po odblokowaniu: 5/10 działań z nową cyfrą, w luce cyfra jest ZNANYM czynnikiem", () => {
		game().debugOpenGate() // unlockedStage 0→1, nowa cyfra = 3
		expect(game().unlockedStage).toBe(1)
		game().setMode("gap")
		game().startRound()
		expect(game().round?.introFactor).toBe(3)

		const keys: string[] = []
		for (let i = 0; i < 10; i++) {
			const q = requireRound().question
			keys.push(q.key)
			// w luce: pytanie z cyfrą 3 musi mieć 3 jako ZNANY czynnik (3 × _ = iloczyn)
			if (q.key.split("x").map(Number).includes(3)) {
				expect(q.a).toBe(3)
				// brakujący czynnik to drugi czynnik (nie 3), poza kwadratem 3×3
				if (q.key !== "3x3") expect(q.b / q.a).not.toBe(3)
			}
			answerByMode(true)
			game().nextQuestion()
		}
		const withThree = keys.filter((k) => k.split("x").map(Number).includes(3))
		expect(withThree.length).toBe(5)
		expect(keys.length).toBe(10)
		expect(new Set(keys).size).toBe(10)
	})

	test("jajko z luki nigdy nie wykluwa legendarnego tylko-dzielenie", () => {
		// posiadamy wszystko oprócz legendarnych → losowanie legendarnego tieru
		// z jajka gap nie może trafić w tylko-dzielenie (72–75)
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		game().setMode("gap") // debugAddEgg ostempluje jajka mode = "gap"
		for (let i = 0; i < 200; i++) {
			game().debugAddEgg("rainbow")
			game().hatchEgg()
			const id = game().lastHatch?.monsterId
			if (id !== undefined) expect(DIVISION_ONLY_IDS.has(id)).toBe(false)
		}
	})

	test("wymarzony tylko-dzielenie NIE przecieka do jajka gap (regresja guardu dreamu)", () => {
		// posiadamy wszystko OPRÓCZ tylko-dzielenie; dream = 72 (div-only).
		// Bez pool-membership w rollContext dream miałby priorytet w tierze
		// legendary i jajko gap wykluwałoby 72 — ten test jest siecią regresji.
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		const owned = { ...game().ownedMonsters }
		for (const id of [45, 46, 47, 71]) owned[id] = { hatchedAt: 0 }
		useGame.setState({ ownedMonsters: owned })
		game().setDreamMonster(72)
		game().setMode("gap")
		for (let i = 0; i < 200; i++) {
			game().debugAddEgg("rainbow")
			game().hatchEgg()
			const id = game().lastHatch?.monsterId
			if (id !== undefined) expect(DIVISION_ONLY_IDS.has(id)).toBe(false)
		}
	})

	test("jajko z luki MOŻE wykluć legendarnego tylko-luka (osiągalność nagrody)", () => {
		// posiadamy wszystko OPRÓCZ 4 legendarnych tylko-luka (76–79):
		// common+rare+epic + legendarne bazowe i tylko-dzielenie. Każde NOWE
		// wyklucie z jajka gap musi więc być jednym z tylko-luka.
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		const owned = { ...game().ownedMonsters }
		for (const id of [45, 46, 47, 71, 72, 73, 74, 75])
			owned[id] = { hatchedAt: 0 }
		useGame.setState({ ownedMonsters: owned })

		game().setMode("gap") // debugAddEgg ostempluje jajka mode = "gap"

		let newCount = 0
		for (let i = 0; i < 300; i++) {
			game().debugAddEgg("rainbow") // 15% szans na legendarnego
			game().hatchEgg()
			const lh = game().lastHatch
			if (lh?.isNew) {
				newCount++
				expect(GAP_ONLY_IDS.has(lh.monsterId)).toBe(true)
			}
		}
		// 300 tęczowych × 15% legendary ⇒ trafienie praktycznie pewne (P(0)≈10⁻²¹)
		expect(newCount).toBeGreaterThan(0)
	})

	test("wymarzony tylko-luka nie podbija ceny Jajka Życzeń (liczony jak bez dreamu)", () => {
		// jajko życzeń losuje z puli mnożeniowej → tylko-luka go nie dotyczy
		game().setDreamMonster(76)
		const { dreamMonsterId, ownedMonsters, achievementStats, village } = game()
		expect(
			wishEgg({ dreamMonsterId, ownedMonsters, achievementStats, village })
				.cost,
		).toBe(WISH_COST_NO_DREAM)
	})

	test("jajka mult i div NIGDY nie wykluwają tylko-luka", () => {
		game().debugOwnRarity("common")
		game().debugOwnRarity("rare")
		game().debugOwnRarity("epic")
		for (const eggMode of ["mult", "div"] as const) {
			game().setMode(eggMode)
			for (let i = 0; i < 200; i++) {
				game().debugAddEgg("rainbow")
				game().hatchEgg()
				const id = game().lastHatch?.monsterId
				if (id !== undefined) expect(GAP_ONLY_IDS.has(id)).toBe(false)
			}
		}
	})
})

describe("nawigacja", () => {
	test("exitRoundEarly — round null, screen home, fragments/totalRounds zachowane", () => {
		game().startRound()
		answer(true)
		expect(game().eggFragments).toBe(1)
		game().exitRoundEarly()
		expect(game().round).toBeNull()
		expect(game().screen).toBe("home")
		expect(game().eggFragments).toBe(1)
		expect(game().totalRounds).toBe(0)
	})

	test("goTo collection mid-round — round null", () => {
		game().startRound()
		game().goTo("collection")
		expect(game().round).toBeNull()
	})
})

// ---------------------------------------------------------------------------
// Pauza: przerwa wycisza KAŻDE wejście (keypad zasłania nakładka, klawiaturę
// z App.tsx — te guardy). Przerwa nigdy nie może czegokolwiek kosztować.
// ---------------------------------------------------------------------------

describe("pauza", () => {
	test("w pauzie pressDigit/pressBackspace/pressConfirm nic nie robią", () => {
		game().startRound()
		// wpisana, jeszcze niezatwierdzona odpowiedź (setState, żeby auto-submit
		// nie zatwierdził jej sam przy jednocyfrowym wyniku)
		const r = requireRound()
		useGame.setState({ round: { ...r, answer: "7" } })
		const factsBefore = JSON.stringify(game().facts)
		game().setPaused(true)

		game().pressDigit(2)
		expect(requireRound().answer).toBe("7")
		game().pressBackspace()
		expect(requireRound().answer).toBe("7")
		game().pressConfirm()
		// żadnej oceny odpowiedzi: faza, gwiazdki i mastery nietknięte
		expect(requireRound().phase).toBe("answering")
		expect(requireRound().stars).toBe(0)
		expect(JSON.stringify(game().facts)).toBe(factsBefore)
		expect(game().eggFragments).toBe(0)
	})

	test("po wznowieniu wejście znów działa", () => {
		game().startRound()
		// backspace (nigdy nie zatwierdza) — asercja niezależna od tego, ile
		// cyfr ma wynik wylosowanego pytania, więc auto-submit nie zaburza testu
		const r = requireRound()
		useGame.setState({ round: { ...r, answer: "77" } })
		game().setPaused(true)
		game().pressBackspace()
		expect(requireRound().answer).toBe("77")
		game().setPaused(false)
		game().pressBackspace()
		expect(requireRound().answer).toBe("7")
	})

	test("pauza nie przecieka na następną rundę (ginie razem z rundą)", () => {
		// pauza jest polem RoundState, więc każde wyjście z rundy ją zabiera,
		// a każdy start buduje świeżą rundę — bez ręcznego zerowania
		game().startRound()
		game().setPaused(true)
		game().exitRoundEarly()
		expect(game().round).toBeNull()
		game().startRound()
		expect(requireRound().paused).toBe(false)

		game().setPaused(true)
		game().goTo("home")
		game().startVisitRound()
		expect(requireRound().paused).toBe(false)
	})

	test("setPaused poza rundą to no-op (nie tworzy stanu znikąd)", () => {
		game().goTo("home")
		game().setPaused(true)
		expect(game().round).toBeNull()
	})

	test("pauza jest efemeryczna — RoundState nie jest persystowany", () => {
		game().startRound()
		game().setPaused(true)
		expect(requireRound().paused).toBe(true)
		expect(SAVE_KEYS).not.toContain("round" as never)
	})
})

// ---------------------------------------------------------------------------
// Przyjaciel (ulubiony kompan)
// ---------------------------------------------------------------------------

describe("przyjaciel", () => {
	test("setCompanion ustawia i zeruje companionId", () => {
		expect(game().companionId).toBeNull()
		game().setCompanion(FIRST_MONSTER_ID)
		expect(game().companionId).toBe(FIRST_MONSTER_ID)
		game().setCompanion(null)
		expect(game().companionId).toBeNull()
	})

	test("companionId jest niezależny od dreamMonsterId", () => {
		game().setDreamMonster(5)
		game().setCompanion(FIRST_MONSTER_ID)
		expect(game().dreamMonsterId).toBe(5)
		expect(game().companionId).toBe(FIRST_MONSTER_ID)
	})

	test("debugReset czyści companionId", () => {
		game().setCompanion(FIRST_MONSTER_ID)
		game().debugReset()
		expect(game().companionId).toBeNull()
	})
})

// ---------------------------------------------------------------------------
// Splash otwarcia bramy: markGatesCelebrated (jedyny writer celebratedStage)
// ---------------------------------------------------------------------------

describe("markGatesCelebrated", () => {
	test("dogania celebratedStage do unlockedStage", () => {
		useGame.setState({ unlockedStage: 2, celebratedStage: 0 })
		game().markGatesCelebrated()
		expect(game().celebratedStage).toBe(2)
		// idempotentne
		game().markGatesCelebrated()
		expect(game().celebratedStage).toBe(2)
	})
})

// ---------------------------------------------------------------------------
// Osiągnięcia
// ---------------------------------------------------------------------------

describe("osiągnięcia", () => {
	test("perfekcyjna runda 30/30 → perfectRounds++ i 'bez-pomylki' zdobyte, iskierki czekają na odbiór", () => {
		game().startRound()
		for (let i = 0; i < 9; i++) {
			answer(true)
			game().nextQuestion()
		}
		answer(true)
		game().nextQuestion()

		const s = game()
		expect(s.round?.stars).toBe(30)
		expect(s.achievementStats.perfectRounds).toBe(1)
		expect(s.achievements["bez-pomylki"]).toBeDefined()
		expect(s.achievements["bez-pomylki"]?.claimed).toBe(false)
		expect(s.achievements["pierwsza-runda"]).toBeDefined()
	})

	test("claimAchievement: wypłaca nagrodę raz, ignoruje niezdobyte i cap", () => {
		useGame.setState({ totalRounds: 1, achievements: {}, iskierki: 0 })
		game().checkAchievements()
		expect(game().achievements["pierwsza-runda"]?.claimed).toBe(false)
		game().claimAchievement("pierwsza-runda")
		expect(game().achievements["pierwsza-runda"]?.claimed).toBe(true)
		expect(game().iskierki).toBe(5)
		game().claimAchievement("pierwsza-runda") // drugi tap = nic
		expect(game().iskierki).toBe(5)
		game().claimAchievement("kolekcja-80") // niezdobyte = nic
		expect(game().iskierki).toBe(5)
		useGame.setState({ iskierki: ISKIERKI_CAP })
		useGame.setState({ totalRounds: 1, achievements: {} })
		game().checkAchievements()
		game().claimAchievement("pierwsza-runda")
		expect(game().iskierki).toBe(ISKIERKI_CAP)
	})

	test("claimAchievement: odbiór, który przekracza 100 ✨, od razu odblokowuje Skarbnicę", () => {
		useGame.setState({ totalRounds: 1, achievements: {}, iskierki: 96 })
		game().checkAchievements()
		expect(game().achievements["skarbnica-iskier"]).toBeUndefined()
		game().claimAchievement("pierwsza-runda") // +5 → 101
		expect(game().iskierki).toBe(101)
		expect(game().achievements["skarbnica-iskier"]?.claimed).toBe(false)
	})

	test("poprawna odpowiedź w dzieleniu → divCorrect++ i 'pierwsze-dzielenie'", () => {
		game().setMode("div")
		game().startRound()
		answerByMode(true)
		const s = game()
		expect(s.achievementStats.divCorrect).toBe(1)
		expect(s.achievements["pierwsze-dzielenie"]).toBeDefined()
	})

	test("poprawna odpowiedź w luce → gapCorrect++ i 'pierwsza-luka' (divCorrect stoi)", () => {
		game().setMode("gap")
		game().startRound()
		answerByMode(true)
		const s = game()
		expect(s.achievementStats.gapCorrect).toBe(1)
		expect(s.achievementStats.divCorrect).toBe(0)
		expect(s.achievements["pierwsza-luka"]).toBeDefined()
	})

	test("wyklucie tęczowego jajka → rainbowEggsHatched++ i 'teczowe-jajko'", () => {
		game().debugAddEgg("rainbow")
		game().hatchEgg(0)
		const s = game()
		expect(s.achievementStats.rainbowEggsHatched).toBe(1)
		expect(s.achievements["teczowe-jajko"]).toBeDefined()
	})

	test("checkAchievements jest idempotentne (brak podwójnej nagrody)", () => {
		game().startRound()
		for (let i = 0; i < 9; i++) {
			answer(true)
			game().nextQuestion()
		}
		answer(true)
		game().nextQuestion()
		const iskierki = game().iskierki
		const count = Object.keys(game().achievements).length
		game().checkAchievements()
		expect(game().iskierki).toBe(iskierki)
		expect(Object.keys(game().achievements).length).toBe(count)
	})

	test("reconcileAchievements: odblokowuje zasłużone po cichu, iskierki do odbioru", () => {
		// ustawiamy stan z pominięciem checkAchievements (bezpośredni setState)
		useGame.setState({ totalRounds: 1, achievements: {}, iskierki: 0 })
		game().reconcileAchievements()
		const s = game()
		expect(s.achievements["pierwsza-runda"]).toBeDefined()
		expect(s.achievements["pierwsza-runda"]?.claimed).toBe(false)
		expect(s.iskierki).toBe(0)
	})

	test("checkAchievements wrzuca zdobyte do kolejki toastów; shift je zdejmuje", () => {
		game().debugOwnRarity("common") // odblokowuje kilka osiągnięć
		const q = game().achievementQueue
		expect(q.length).toBeGreaterThan(0)
		expect(q).toContain("pierwszy-potwor")
		const len = q.length
		game().shiftAchievementToast()
		expect(game().achievementQueue.length).toBe(len - 1)
	})

	test("goTo('achievements') czyści kolejkę toastów (toast prowadzi właśnie tam)", () => {
		game().debugOwnRarity("common")
		expect(game().achievementQueue.length).toBeGreaterThan(0)
		game().goTo("achievements")
		expect(game().achievementQueue).toEqual([])
	})

	test("reconcileAchievements NIE wrzuca do kolejki toastów (ciche)", () => {
		useGame.setState({ totalRounds: 1, achievements: {}, achievementQueue: [] })
		game().reconcileAchievements()
		expect(game().achievements["pierwsza-runda"]).toBeDefined()
		expect(game().achievementQueue).toEqual([])
	})

	const playCleanRound = () => {
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
	}

	test("daysPlayed: pierwsza runda dnia podbija licznik, druga tego samego dnia nie", () => {
		playCleanRound()
		expect(game().achievementStats.daysPlayed).toBe(1)
		expect(game().achievementStats.lastPlayedDay).not.toBe("")
		playCleanRound()
		expect(game().achievementStats.daysPlayed).toBe(1) // ten sam dzień — bez zmian
	})

	test("'dni-grania' odblokowuje się przy 7. różnym dniu gry", () => {
		// 6 dni zaliczonych w przeszłości (lastPlayedDay z innego dnia niż dziś)
		useGame.setState({
			achievementStats: {
				...game().achievementStats,
				daysPlayed: 6,
				lastPlayedDay: "2000-1-1",
			},
		})
		playCleanRound() // runda dziś = 7. różny dzień
		expect(game().achievementStats.daysPlayed).toBe(7)
		expect(game().achievements["dni-grania"]).toBeDefined()
	})

	test("merge backfilluje brakujące liczniki w achievementStats (anti-NaN)", () => {
		const current = useGame.getState() // pełny achievementStats z INITIAL_SAVE
		// zapis bez daysPlayed/lastPlayedDay (np. ostemplowany nową wersją w dev-HMR)
		const persisted = {
			iskierki: 5,
			achievementStats: {
				perfectRounds: 1,
				divCorrect: 2,
				totalStars: 3,
				rainbowEggsHatched: 0,
				wishEggsBought: 0,
			},
		}
		const merged = mergePersisted(persisted, current)
		expect(merged.iskierki).toBe(5) // top-level z utrwalonego
		expect(merged.achievementStats.perfectRounds).toBe(1) // licznik utrwalony zachowany
		expect(merged.achievementStats.daysPlayed).toBe(0) // brak → backfill z INITIAL, nie NaN
		expect(merged.achievementStats.lastPlayedDay).toBe("")
		expect(Number.isNaN(merged.achievementStats.daysPlayed)).toBe(false)
	})
})

// ---------------------------------------------------------------------------
// Wioska budowniczych: budowa/ulepszanie, cel, dekoracje, żołd za rundę
// ---------------------------------------------------------------------------

describe("wioska budowniczych", () => {
	const playCleanRound = () => {
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
	}
	const costOf = (id: string, level: number) =>
		(BUILDINGS.find((b) => b.id === id) as (typeof BUILDINGS)[number]).costs[
			level
		] as number

	test("buildVillage: kupno L1 odejmuje koszt; brak środków = ciche no-op", () => {
		suppressAchievements()
		useGame.setState({ iskierki: costOf("ogrodek", 0) })
		game().buildVillage("ogrodek")
		expect(game().village.buildings.ogrodek).toBe(1)
		expect(game().iskierki).toBe(0)
		// L2 kosztuje więcej niż 0 → no-op, poziom bez zmian
		game().buildVillage("ogrodek")
		expect(game().village.buildings.ogrodek).toBe(1)
		expect(game().iskierki).toBe(0)
	})

	test("buildVillage: ulepszenie L1→L2 odejmuje koszt L2", () => {
		suppressAchievements()
		useGame.setState({
			iskierki: costOf("ogrodek", 1),
			village: { buildings: { ogrodek: 1 }, decorations: [], goalId: null },
		})
		game().buildVillage("ogrodek")
		expect(game().village.buildings.ogrodek).toBe(2)
		expect(game().iskierki).toBe(0)
	})

	test("buildVillage: maks poziom = no-op nawet z pełnym portfelem", () => {
		suppressAchievements()
		useGame.setState({
			iskierki: 999,
			village: { buildings: { ogrodek: 3 }, decorations: [], goalId: null },
		})
		game().buildVillage("ogrodek")
		expect(game().village.buildings.ogrodek).toBe(3)
		expect(game().iskierki).toBe(999)
	})

	test("cel: setVillageGoal ustawia; kupno celu go czyści, kupno innego nie", () => {
		suppressAchievements()
		game().setVillageGoal("zamek")
		expect(game().village.goalId).toBe("zamek")
		useGame.setState({ iskierki: costOf("ogrodek", 0) })
		game().buildVillage("ogrodek") // inny budynek — cel zostaje
		expect(game().village.goalId).toBe("zamek")
		useGame.setState({ iskierki: costOf("zamek", 0) })
		game().buildVillage("zamek") // cel osiągnięty — czyści się
		expect(game().village.buildings.zamek).toBe(1)
		expect(game().village.goalId).toBeNull()
	})

	test("buyDecoration: kupuje raz, odejmuje koszt; drugi raz = no-op", () => {
		suppressAchievements()
		const kwiatki = DECORATIONS.find(
			(d) => d.id === "kwiatki",
		) as (typeof DECORATIONS)[number]
		useGame.setState({ iskierki: kwiatki.cost + 1 })
		game().buyDecoration("kwiatki")
		expect(game().village.decorations).toEqual(["kwiatki"])
		expect(game().iskierki).toBe(1)
		game().buyDecoration("kwiatki")
		expect(game().village.decorations).toEqual(["kwiatki"])
		expect(game().iskierki).toBe(1)
	})

	test("żołd: pierwsza runda dnia z bonusem, druga bez; zamek dodaje poziom", () => {
		suppressAchievements()
		// runda 1 (perfekcyjna, świeży zapis → pierwsza runda dnia):
		// 1 baza + 1 dobra + 1 perfekcja + 1 dzień = 4
		playCleanRound()
		expect(game().round?.wageEarned).toBe(4)
		// żołd + ewentualna iskierka za tęczowe pierwsze jajko
		const rainbowBonus = game().pendingEggs[0]?.quality === "rainbow" ? 1 : 0
		expect(game().iskierki).toBe(4 + rainbowBonus)

		// runda 2 tego samego dnia: bez bonusu dnia = 3
		const before = game().iskierki
		playCleanRound()
		expect(game().round?.wageEarned).toBe(3)
		expect(game().iskierki).toBe(before + 3)

		// zamek L3: +3 do żołdu (runda 3, ten sam dzień) = 6. W tej rundzie domyka
		// się drugie jajko (próg 14) — jego ewentualna tęcza dodaje 1 iskierkę.
		useGame.setState({
			village: { buildings: { zamek: 3 }, decorations: [], goalId: null },
		})
		const before3 = game().iskierki
		playCleanRound()
		expect(game().round?.wageEarned).toBe(6)
		const rainbow3 = game().pendingEggs[1]?.quality === "rainbow" ? 1 : 0
		expect(game().iskierki).toBe(before3 + 6 + rainbow3)
	})

	test("żołd: wyjście w trakcie rundy nie wypłaca (jak totalRounds)", () => {
		suppressAchievements()
		game().startRound()
		answer(true)
		game().exitRoundEarly()
		expect(game().iskierki).toBe(0)
		expect(game().totalRounds).toBe(0)
	})

	test("żołd respektuje cap portfela (999)", () => {
		suppressAchievements()
		useGame.setState({ iskierki: 998 })
		playCleanRound()
		expect(game().iskierki).toBe(999)
	})

	test("villageVisited: false na starcie, true po wejściu do wioski, reset zeruje", () => {
		expect(game().villageVisited).toBe(false)
		game().goTo("village")
		expect(game().villageVisited).toBe(true)
		game().goTo("home") // wyjście nie gasi flagi (sesyjna)
		expect(game().villageVisited).toBe(true)
		game().debugReset()
		expect(game().villageVisited).toBe(false)
	})

	test("debugBuildAll: pełna wioska bez wydawania iskierek", () => {
		useGame.setState({ iskierki: 7 })
		game().debugBuildAll()
		for (const b of BUILDINGS) expect(game().village.buildings[b.id]).toBe(3)
		expect(game().village.decorations.length).toBe(DECORATIONS.length)
		expect(game().iskierki).toBe(7)
	})

	test("merge backfilluje brakującą wioskę (anti-undefined po dev-HMR)", () => {
		const current = useGame.getState()
		const merged = mergePersisted({ iskierki: 5 }, current)
		expect(merged.village).toEqual({
			buildings: {},
			decorations: [],
			goalId: null,
		})
		expect(merged.iskierki).toBe(5)
	})
})

// ---------------------------------------------------------------------------
// Sklepik: kupno kosmetyki (tier lock, dedupe, fundusze) i garderoba (equip)
// ---------------------------------------------------------------------------

describe("sklepik — kosmetyka", () => {
	const tier1 = COSMETICS.find(
		(c) => c.tier === 1,
	) as (typeof COSMETICS)[number]
	const tier2 = COSMETICS.find(
		(c) => c.tier === 2,
	) as (typeof COSMETICS)[number]
	const villageWithSklepik = (level: number) => ({
		buildings: { sklepik: level },
		decorations: [],
		goalId: null,
	})

	test("buyCosmetic: tier-1 za dokładnie tyle iskierek → kupione, portfel 0", () => {
		suppressAchievements()
		useGame.setState({
			iskierki: tier1.cost,
			village: villageWithSklepik(1),
		})
		game().buyCosmetic(tier1.id)
		expect(game().cosmetics.owned).toEqual([tier1.id])
		expect(game().iskierki).toBe(0)
	})

	test("buyCosmetic: już kupiony → ciche no-op (nie płaci drugi raz)", () => {
		suppressAchievements()
		useGame.setState({
			iskierki: tier1.cost * 2,
			village: villageWithSklepik(1),
		})
		game().buyCosmetic(tier1.id)
		game().buyCosmetic(tier1.id)
		expect(game().cosmetics.owned).toEqual([tier1.id])
		expect(game().iskierki).toBe(tier1.cost)
	})

	test("buyCosmetic: tier 2 przy sklepiku L1 → no-op (blokada tieru)", () => {
		suppressAchievements()
		useGame.setState({ iskierki: 999, village: villageWithSklepik(1) })
		game().buyCosmetic(tier2.id)
		expect(game().cosmetics.owned).toEqual([])
		expect(game().iskierki).toBe(999)
	})

	test("buyCosmetic: sklepik niezbudowany (L0) → no-op nawet dla tier 1", () => {
		suppressAchievements()
		useGame.setState({ iskierki: 999 })
		game().buyCosmetic(tier1.id)
		expect(game().cosmetics.owned).toEqual([])
		expect(game().iskierki).toBe(999)
	})

	test("buyCosmetic: nieznane id / brak środków → no-op", () => {
		suppressAchievements()
		useGame.setState({
			iskierki: tier1.cost - 1,
			village: villageWithSklepik(3),
		})
		game().buyCosmetic("nie-ma-takiego")
		game().buyCosmetic(tier1.id) // za mało iskierek
		expect(game().cosmetics.owned).toEqual([])
		expect(game().iskierki).toBe(tier1.cost - 1)
	})

	test("equipCosmetic: kupiony kapelusz na posiadanym potworku; null zdejmuje", () => {
		suppressAchievements()
		useGame.setState({
			ownedMonsters: { [FIRST_MONSTER_ID]: { hatchedAt: 1 } },
			cosmetics: { owned: [tier1.id], equipped: {} },
		})
		game().equipCosmetic(FIRST_MONSTER_ID, "hat", tier1.id)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID]?.hat).toBe(tier1.id)
		game().equipCosmetic(FIRST_MONSTER_ID, "hat", null)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID]?.hat).toBeUndefined()
	})

	test("equipCosmetic: dwie rzeczy naraz odblokowują wystrojony-potworek od razu (bez czekania na inną akcję)", () => {
		const frame = COSMETICS.find(
			(c) => c.slot === "frame",
		) as (typeof COSMETICS)[number]
		useGame.setState({
			ownedMonsters: { [FIRST_MONSTER_ID]: { hatchedAt: 1 } },
			cosmetics: { owned: [tier1.id, frame.id], equipped: {} },
		})
		game().equipCosmetic(FIRST_MONSTER_ID, "hat", tier1.id)
		expect(game().achievements["wystrojony-potworek"]).toBeUndefined()
		game().equipCosmetic(FIRST_MONSTER_ID, "frame", frame.id)
		expect(game().achievements["wystrojony-potworek"]).toBeDefined()
	})

	test("equipCosmetic: ramka (slot frame, plan 014) per potworek; null zdejmuje; A nie rusza B", () => {
		suppressAchievements()
		const frame = COSMETICS.find(
			(c) => c.slot === "frame",
		) as (typeof COSMETICS)[number]
		const monsterB = FIRST_MONSTER_ID + 1
		useGame.setState({
			ownedMonsters: {
				[FIRST_MONSTER_ID]: { hatchedAt: 1 },
				[monsterB]: { hatchedAt: 2 },
			},
			cosmetics: { owned: [frame.id], equipped: {} },
		})
		game().equipCosmetic(FIRST_MONSTER_ID, "frame", frame.id)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID]?.frame).toBe(frame.id)
		// założenie na A nie dotyka B (ramka jest per potworek)
		expect(game().cosmetics.equipped[monsterB]?.frame).toBeUndefined()
		game().equipCosmetic(FIRST_MONSTER_ID, "frame", null)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID]?.frame).toBeUndefined()
	})

	test("equipCosmetic: NIEKUPIONY przedmiot / NIEPOSIADANY potworek / zły slot → no-op", () => {
		suppressAchievements()
		useGame.setState({
			ownedMonsters: { [FIRST_MONSTER_ID]: { hatchedAt: 1 } },
			cosmetics: { owned: [tier1.id], equipped: {} },
		})
		// niekupiony przedmiot
		game().equipCosmetic(FIRST_MONSTER_ID, "hat", tier2.id)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID]).toBeUndefined()
		// nieposiadany potworek
		game().equipCosmetic(FIRST_MONSTER_ID + 1, "hat", tier1.id)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID + 1]).toBeUndefined()
		// slot niezgodny z przedmiotem (kapelusz do slotu aury)
		game().equipCosmetic(FIRST_MONSTER_ID, "aura", tier1.id)
		expect(game().cosmetics.equipped[FIRST_MONSTER_ID]).toBeUndefined()
	})

	test("equipCosmetic: nie mutuje poprzedniego stanu equipped (nowe obiekty)", () => {
		suppressAchievements()
		useGame.setState({
			ownedMonsters: { [FIRST_MONSTER_ID]: { hatchedAt: 1 } },
			cosmetics: { owned: [tier1.id], equipped: {} },
		})
		const before = game().cosmetics.equipped
		game().equipCosmetic(FIRST_MONSTER_ID, "hat", tier1.id)
		expect(before).toEqual({})
		expect(game().cosmetics.equipped).not.toBe(before)
	})

	test("merge backfilluje brakującą garderobę (anti-undefined po dev-HMR)", () => {
		const current = useGame.getState()
		const merged = mergePersisted({ iskierki: 5 }, current)
		expect(merged.cosmetics).toEqual({ owned: [], equipped: {} })
		expect(merged.iskierki).toBe(5)
	})
})

// ---------------------------------------------------------------------------
// Odwiedziny u Strażnika: runda-wizyta (plan, przypięty tryb, bonus przy finalizacji)
// ---------------------------------------------------------------------------

describe("odwiedziny u Strażnika (startVisitRound)", () => {
	test("visitRoundsCompleted: rośnie po rundzie-wizycie, nie po zwykłej", () => {
		suppressAchievements()
		seedDecayedFacts()
		expect(game().achievementStats.visitRoundsCompleted).toBe(0)
		playVisitRoundClean()
		expect(game().achievementStats.visitRoundsCompleted).toBe(1)
		// zwykła runda nie liczy się jako wizyta
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
		expect(game().achievementStats.visitRoundsCompleted).toBe(1)
	})

	// ścieżka debug świadomie pomija licznik wizyt i bonus Strażnika — wizyty
	// są feature'em prawdziwej gry (kontrakt w src/store/CLAUDE.md)
	test("debugFinishRound nie liczy rundy-wizyty ani nie płaci bonusu Strażnika", () => {
		suppressAchievements()
		seedDecayedFacts()
		useGame.setState({ iskierki: 0 })
		game().startVisitRound()
		expect(requireRound().visitStage).toBe(0)
		game().debugFinishRound(30)
		const s = game()
		expect(s.round?.phase).toBe("summary")
		expect(s.achievementStats.visitRoundsCompleted).toBe(0)
		// portfel = sam żołd symulacji (+ ewentualne tęczowe), bez VISIT_BONUS
		const rainbow = s.pendingEggs.filter((e) => e.quality === "rainbow").length
		expect(s.iskierki).toBe((s.round?.wageEarned ?? 0) + rainbow)
	})

	test("startVisitRound: visitStage = najsłabszy etap, plan 10 kluczy, pierwsze pytanie z planu, introFactor null", () => {
		seedDecayedFacts()
		game().startVisitRound()
		const r = requireRound()
		expect(game().screen).toBe("round")
		expect(r.visitStage).toBe(0)
		expect(r.plan?.length).toBe(10)
		expect(r.question.key).toBe(r.plan?.[0] as FactKey)
		expect(r.introFactor).toBeNull()
	})

	test("tryb przypięty do mult: przełącznik ÷ nie zmienia rundy-wizyty, sam zostaje div", () => {
		seedDecayedFacts()
		game().setMode("div")
		game().startVisitRound()
		expect(game().round?.mode).toBe("mult")
		// efemeryczny przełącznik nietknięty — późniejsze zwykłe rundy dalej ÷
		expect(game().mode).toBe("div")
	})

	test("zwykły startRound: visitStage === null", () => {
		game().startRound()
		expect(game().round?.visitStage).toBeNull()
	})

	test("startVisitRound przy zdrowych tabliczkach = zwykła runda (visitStage null)", () => {
		// świeży zapis: etap 0, brak starszych tabliczek → defensywny fallback
		game().startVisitRound()
		expect(game().screen).toBe("round")
		expect(game().round?.visitStage).toBeNull()
	})

	test("finalizacja: czysta runda-wizyta płaci żołd + VISIT_BONUS (żołd osobno), pytania z planu", () => {
		suppressAchievements()
		seedDecayedFacts()
		game().startVisitRound()
		const plan = [...(requireRound().plan ?? [])]
		const asked: string[] = []
		for (let i = 0; i < 10; i++) {
			asked.push(requireRound().question.key)
			answer(true)
			game().nextQuestion()
		}
		// pytania bazowe konsumują plan pozycyjnie
		expect(asked).toEqual(plan)
		const s = game()
		expect(s.round?.phase).toBe("summary")
		expect(s.round?.visitStage).toBe(0)
		// żołd zostaje czystym żołdem: 1 baza + 1 dobra + 1 perfekcja + 1 pierwszy
		// dzień (świeży zapis), zamek 0 = 4; bonus Strażnika osobno w iskierkach
		expect(s.round?.wageEarned).toBe(4)
		const rainbow = s.pendingEggs[0]?.quality === "rainbow" ? 1 : 0
		expect(s.iskierki).toBe(4 + VISIT_BONUS + rainbow)
	})

	test("zwykła runda nie płaci bonusu Strażnika (sam żołd)", () => {
		suppressAchievements()
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
		expect(game().round?.visitStage).toBeNull()
		expect(game().round?.wageEarned).toBe(4)
		const rainbow = game().pendingEggs[0]?.quality === "rainbow" ? 1 : 0
		expect(game().iskierki).toBe(4 + rainbow)
	})

	test("bonus Strażnika respektuje cap portfela (998 → 999)", () => {
		suppressAchievements()
		seedDecayedFacts()
		useGame.setState({ iskierki: 998 })
		playVisitRoundClean()
		expect(game().iskierki).toBe(999)
	})
})

// ---------------------------------------------------------------------------
// Wyprawy potworków: wysłanie/zawrócenie (guardy), rozstrzygnięcie po rundach,
// nagroda + cap, licznik, parytet debugFinishRound
// ---------------------------------------------------------------------------

describe("wyprawy potworków", () => {
	const playCleanRound = () => {
		game().startRound()
		for (let i = 0; i < 10; i++) {
			answer(true)
			game().nextQuestion()
		}
	}
	// posiadane potworki + Mega Plac Zabaw (L3) — brama wypraw otwarta,
	// żeby testy mechaniki wysyłki/rozstrzygnięcia nie potykały się o gating
	const ownSome = () =>
		useGame.setState({
			ownedMonsters: { 0: { hatchedAt: 0 }, 1: { hatchedAt: 1 } },
			village: {
				buildings: { "plac-zabaw": 3 },
				decorations: [],
				goalId: null,
			},
		})
	const zwiadReward = EXPEDITIONS_BY_ID.get("zwiad")?.rewardIskierki as number

	test("sendExpedition: brama Placu Zabaw — typ ponad poziom budynku to no-op", () => {
		useGame.setState({
			ownedMonsters: { 0: { hatchedAt: 0 } },
			village: {
				buildings: { "plac-zabaw": 1 },
				decorations: [],
				goalId: null,
			},
		})
		// L1 otwiera tylko Zwiad
		game().sendExpedition(0, "wielka")
		expect(game().expedition).toBeNull()
		game().sendExpedition(0, "wyprawa")
		expect(game().expedition).toBeNull()
		game().sendExpedition(0, "zwiad")
		expect(game().expedition?.typeId).toBe("zwiad")
		// bez placu w ogóle — nawet Zwiad czeka na budowę
		useGame.setState({
			expedition: null,
			village: { buildings: {}, decorations: [], goalId: null },
		})
		game().sendExpedition(0, "zwiad")
		expect(game().expedition).toBeNull()
	})

	test("sendExpedition: ustawia stan z roundsAtStart === totalRounds", () => {
		suppressAchievements()
		ownSome()
		playCleanRound() // totalRounds = 1 → snapshot musi być z chwili wysłania
		game().sendExpedition(0, "zwiad")
		expect(game().expedition).toEqual({
			monsterId: 0,
			typeId: "zwiad",
			roundsAtStart: 1,
		})
	})

	test("sendExpedition: no-op gdy wyprawa już trwa (jedna naraz)", () => {
		ownSome()
		game().sendExpedition(0, "zwiad")
		game().sendExpedition(1, "wielka")
		expect(game().expedition?.monsterId).toBe(0)
		expect(game().expedition?.typeId).toBe("zwiad")
	})

	test("sendExpedition: no-op dla nieposiadanego potworka", () => {
		ownSome()
		game().sendExpedition(42, "zwiad")
		expect(game().expedition).toBeNull()
	})

	test("sendExpedition: no-op dla przyjaciela (zostaje w domu)", () => {
		ownSome()
		useGame.setState({ companionId: 0 })
		game().sendExpedition(0, "zwiad")
		expect(game().expedition).toBeNull()
		// inny posiadany potworek może iść
		game().sendExpedition(1, "zwiad")
		expect(game().expedition?.monsterId).toBe(1)
	})

	test("setCompanion: no-op dla podróżnika na wyprawie", () => {
		ownSome()
		game().sendExpedition(0, "zwiad")
		game().setCompanion(0)
		expect(game().companionId).toBeNull()
		// inny posiadany potworek może zostać przyjacielem
		game().setCompanion(1)
		expect(game().companionId).toBe(1)
		// null (zdjęcie przyjaciela) zawsze działa
		game().setCompanion(null)
		expect(game().companionId).toBeNull()
	})

	test("recallExpedition: czyści bez nagrody i bez kary; ponowne wysłanie działa od ręki", () => {
		suppressAchievements()
		ownSome()
		useGame.setState({ iskierki: 10 })
		game().sendExpedition(0, "zwiad")
		game().recallExpedition()
		expect(game().expedition).toBeNull()
		expect(game().iskierki).toBe(10)
		// bez cooldownu — misclick jest odwracalny w obie strony
		game().sendExpedition(0, "wyprawa")
		expect(game().expedition?.typeId).toBe("wyprawa")
	})

	test("rozstrzygnięcie: zwiad (3 rundy) wraca dokładnie po 3. ukończonej rundzie", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "zwiad")

		playCleanRound() // runda 1: żołd 4 (pierwsza dnia, perfekcja)
		expect(game().expedition).not.toBeNull()
		expect(game().round?.expeditionReturn).toBeNull()
		playCleanRound() // runda 2: żołd 3 — wciąż w drodze
		expect(game().expedition).not.toBeNull()
		expect(game().round?.expeditionReturn).toBeNull()

		playCleanRound() // runda 3: żołd 3 + powrót
		const s = game()
		expect(s.round?.expeditionReturn).toEqual({
			monsterId: 0,
			typeId: "zwiad",
			rewardIskierki: zwiadReward,
			foundMonsterId: null, // zwiad: findChance 0
		})
		expect(s.expedition).toBeNull()
		expect(s.achievementStats.expeditionsCompleted).toBe(1)
		// portfel = żołdy (4+3+3) + nagroda wyprawy + ewentualne tęcze jajek
		// (jajko nr 1 domyka się w rundzie 1 przy score 30 → ~40% tęczy; jajko
		// nr 2, próg 14, domyka się w rundzie 3) — wzór testów żołdu
		const rainbow1 = s.pendingEggs[0]?.quality === "rainbow" ? 1 : 0
		const rainbow2 = s.pendingEggs[1]?.quality === "rainbow" ? 1 : 0
		expect(s.iskierki).toBe(4 + 3 + 3 + zwiadReward + rainbow1 + rainbow2)
	})

	test("wielka: znaleziony potworek trafia do kolekcji przy finalizacji (nigdy ekskluzywny trybu)", () => {
		suppressAchievements()
		ownSome()
		useGame.setState({ dreamMonsterId: null })
		game().sendExpedition(0, "wielka")
		const duration = EXPEDITIONS_BY_ID.get("wielka")?.durationRounds as number
		for (let i = 0; i < duration; i++) playCleanRound()
		const s = game()
		const found = s.round?.expeditionReturn?.foundMonsterId
		expect(found).not.toBeNull()
		expect(found).not.toBeUndefined()
		expect(found).not.toBe(0)
		expect(found).not.toBe(1)
		expect(isDivisionOnly(found as number)).toBe(false)
		expect(isGapOnly(found as number)).toBe(false)
		expect(s.ownedMonsters[found as number]).toBeDefined()
		expect(Object.keys(s.ownedMonsters).length).toBe(3)
		expect(s.expedition).toBeNull()
	})

	test("znalezisko będące wymarzonym zwalnia slot wymarzonego (jak wyklucie)", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "wielka")
		const duration = EXPEDITIONS_BY_ID.get("wielka")?.durationRounds as number
		for (let i = 0; i < duration - 1; i++) playCleanRound()
		// pula znalezisk = wszystko posiadane oprócz id 2 → wielka (findChance 1)
		// MUSI znaleźć 2; deterministycznie bez podpinania Math.random
		const owned: Record<number, { hatchedAt: number }> = {}
		for (const id of FINDABLE_IDS) if (id !== 2) owned[id] = { hatchedAt: 0 }
		useGame.setState({ ownedMonsters: owned, dreamMonsterId: 2 })
		playCleanRound()
		const s = game()
		expect(s.round?.expeditionReturn?.foundMonsterId).toBe(2)
		expect(s.dreamMonsterId).toBeNull()
	})

	test("pula znalezisk skompletowana → wielka wraca z samymi iskierkami (bez obietnicy)", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "wielka")
		const duration = EXPEDITIONS_BY_ID.get("wielka")?.durationRounds as number
		for (let i = 0; i < duration - 1; i++) playCleanRound()
		const owned: Record<number, { hatchedAt: number }> = {}
		for (const id of FINDABLE_IDS) owned[id] = { hatchedAt: 0 }
		useGame.setState({ ownedMonsters: owned })
		const wielka = EXPEDITIONS_BY_ID.get("wielka") as ExpeditionDef
		expect(findChanceLabel(wielka, owned)).toBeNull()
		expect(findChanceLabel(wielka, {})).not.toBeNull()
		playCleanRound()
		expect(game().round?.expeditionReturn?.foundMonsterId).toBeNull()
		expect(Object.keys(game().ownedMonsters).length).toBe(
			Object.keys(owned).length,
		)
	})

	test("nagroda powrotu respektuje cap portfela (998 → 999)", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "zwiad")
		playCleanRound()
		playCleanRound()
		useGame.setState({ iskierki: 998 })
		playCleanRound() // żołd 3 + nagroda 4 → i tak 999
		expect(game().round?.expeditionReturn).not.toBeNull()
		expect(game().iskierki).toBe(999)
	})

	// Kanoniczny test „cały dochód końca rundy dzieli JEDEN cap": każde nowe
	// źródło dochodu w finalizacji (czwarty składnik Math.min) ma tu dojść.
	test("finalizacja: żołd + bonus Strażnika + nagroda wyprawy w jednej rundzie respektują wspólny cap (998 → 999)", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "zwiad")
		playCleanRound() // runda 1 — zwiad jeszcze w drodze
		playCleanRound() // runda 2 — zwiad jeszcze w drodze
		// stare tabliczki podupadły → visitStage != null
		seedDecayedFacts()
		useGame.setState({ iskierki: 998 })
		// runda 3: wizyta u Strażnika + rozstrzygnięcie zwiadu w JEDNEJ finalizacji
		playVisitRoundClean()
		const s = game()
		// wszystkie trzy źródła weszły do JEDNEGO Math.min:
		expect(s.round?.visitStage).not.toBeNull()
		expect(s.round?.expeditionReturn).not.toBeNull()
		expect(s.expedition).toBeNull()
		expect(s.iskierki).toBe(999)
		// żołd zostaje czystym żołdem mimo dwóch dodatkowych źródeł
		expect(s.round?.wageEarned).toBeGreaterThan(0)
	})

	test("debugFinishRound rozstrzyga powrót tak samo jak prawdziwa finalizacja", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "zwiad")
		playCleanRound()
		playCleanRound()
		game().startRound()
		game().debugFinishRound(30) // 3. ukończona runda
		const s = game()
		expect(s.round?.phase).toBe("summary")
		expect(s.round?.expeditionReturn?.monsterId).toBe(0)
		expect(s.round?.expeditionReturn?.rewardIskierki).toBe(zwiadReward)
		expect(s.expedition).toBeNull()
		expect(s.achievementStats.expeditionsCompleted).toBe(1)
	})

	test("debugSimulateRound rozstrzyga po cichu (licznik i nagroda bez rundy)", () => {
		suppressAchievements()
		ownSome()
		game().sendExpedition(0, "zwiad")
		const before = game().iskierki
		game().debugSimulateRound(30)
		game().debugSimulateRound(30)
		expect(game().expedition).not.toBeNull()
		game().debugSimulateRound(30)
		const s = game()
		expect(s.expedition).toBeNull()
		expect(s.achievementStats.expeditionsCompleted).toBe(1)
		expect(s.round).toBeNull()
		// portfel urósł co najmniej o nagrodę wyprawy (plus żołdy/tęcze symulacji)
		expect(s.iskierki).toBeGreaterThanOrEqual(before + zwiadReward)
	})

	test("debugReset czyści wyprawę (spread INITIAL_SAVE)", () => {
		ownSome()
		game().sendExpedition(0, "wielka")
		expect(game().expedition).not.toBeNull()
		game().debugReset()
		expect(game().expedition).toBeNull()
		expect(game().achievementStats.expeditionsCompleted).toBe(0)
	})
})

describe("tryb par (pairs) — store", () => {
	test("setMode odmawia zamkniętego trybu; po bramie etapu 2 wchodzi", () => {
		game().setMode("pairs")
		expect(game().mode).toBe("mult")
		useGame.setState({ unlockedStage: 2 })
		game().setMode("pairs")
		expect(game().mode).toBe("pairs")
	})

	test("pickFactor: żeton czeka, drugi zatwierdza; cyfry z klawiatury = żetony; backspace czyści", () => {
		useGame.setState({ unlockedStage: 3 })
		game().setMode("pairs")
		game().startRound()
		const target = requireRound().question.a
		const [p] = divisorPairs(target, 3)
		if (!p) throw new Error("brak pary")
		game().pickFactor(7) // 7 zamknięte → ignorowane
		expect(requireRound().picked).toBeNull()
		// większy czynnik: klawisz 1 celowo czeka na ewentualne 10
		game().pressDigit(p.b === 10 ? 0 : p.b)
		expect(requireRound().picked).toBe(p.b)
		game().pressBackspace()
		expect(requireRound().picked).toBeNull()
		game().pickFactor(p.a)
		game().pickFactor(p.b)
		const r = requireRound()
		expect(r.found).toEqual([p.key])
		expect(game().facts[p.key]?.correct).toBe(1)
		// ta sama para drugi raz: nic nie zapisuje i nie zawiesza wyboru
		game().pickFactor(p.a)
		game().pickFactor(p.b)
		expect(requireRound().picked).toBeNull()
		expect(requireRound().found).toEqual([p.key])
		// pressConfirm w trybie par to no-op
		game().pressConfirm()
		expect(requireRound()).toEqual(r)
	})

	test('klawiatura: „1"+„0" = żeton 10 w każdym pytaniu z dziesiątką; bez limitu czasu', () => {
		useGame.setState({ unlockedStage: 6 })
		game().setMode("pairs")
		game().startRound()
		const withTarget = (a: number) => {
			const r = requireRound()
			useGame.setState({
				round: {
					...r,
					question: { ...r.question, a },
					phase: "answering" as const,
					found: [],
					missed: false,
					picked: null,
					answer: "",
				},
			})
		}
		// 40 = 4×10 i 5×8: „1" czeka (widać ją w okienku), „0" daje żeton 10
		withTarget(40)
		game().pressDigit(1)
		expect(requireRound().picked).toBeNull()
		expect(requireRound().answer).toBe("1")
		game().pressDigit(0)
		expect(requireRound().picked).toBe(10)
		expect(requireRound().answer).toBe("")
		game().pressDigit(4)
		expect(requireRound().found).toEqual(["4x10"])
		// druga kolejność: 4, potem „1"+„0"
		withTarget(40)
		game().pressDigit(4)
		game().pressDigit(1)
		expect(requireRound().picked).toBe(4) // „1" niczego nie zatwierdza
		game().pressDigit(0)
		expect(requireRound().found).toEqual(["4x10"])
		// żeton wybrany błędnie (4 przy 80) też nie psuje wpisywania 10
		withTarget(80)
		game().pressDigit(4)
		game().pressDigit(1)
		expect(requireRound().picked).toBe(4)
		game().pressDigit(0)
		expect(requireRound().found).toEqual([]) // 4×10 ≠ 80: pomyłka, ale ta wpisana
		expect(requireRound().missed).toBe(true)
		// druga cyfra inna niż 0: „1" leci jako żeton 1, następna jako kolejny żeton
		withTarget(40)
		game().pressDigit(4)
		game().pressDigit(1)
		game().pressDigit(5)
		expect(requireRound().missed).toBe(true) // zatwierdzone 4×1
		expect(requireRound().picked).toBe(5)
		// pytanie bez dziesiątki (16 = 2×8, 4×4): „1" zatwierdza od razu
		withTarget(16)
		game().pressDigit(4)
		game().pressDigit(1)
		expect(requireRound().picked).toBeNull()
		expect(requireRound().answer).toBe("")
		// żeton dotykowy i backspace kasują niedomkniętą „1"
		withTarget(40)
		game().pressDigit(1)
		game().pressBackspace()
		expect(requireRound().answer).toBe("")
		game().pressDigit(1)
		game().pickFactor(5)
		game().pickFactor(8)
		expect(requireRound().found).toEqual(["5x8"])
	})

	test("pauza wycisza żetony; pełna runda par kończy się jak zwykła (żołd, totalRounds)", () => {
		suppressAchievements()
		useGame.setState({ unlockedStage: 3 })
		game().setMode("pairs")
		game().startRound()
		game().setPaused(true)
		game().pickFactor(2)
		expect(requireRound().picked).toBeNull()
		game().setPaused(false)
		while (requireRound().phase !== "summary") {
			const r = requireRound()
			for (const t of divisorPairs(r.question.a, 3)) {
				if (r.found.includes(t.key)) continue
				game().pickFactor(t.a)
				game().pickFactor(t.b)
			}
			game().nextQuestion()
		}
		expect(game().totalRounds).toBe(1)
		expect(requireRound().wageEarned).toBeGreaterThan(0)
		expect(game().eggFragments + (game().pendingEggs.length ? 10 : 0)).toBe(10)
		expect(game().pendingEggs[0]?.mode).toBe("pairs")
	})
})

describe("tryb karmienia (feed) — store", () => {
	test("setMode odmawia karmienia przed etapem 4", () => {
		useGame.setState({ unlockedStage: 3 })
		game().setMode("feed")
		expect(game().mode).toBe("mult")
		useGame.setState({ unlockedStage: 4 })
		game().setMode("feed")
		expect(game().mode).toBe("feed")
	})

	test("feedSide + cyfry 1/2 z klawiatury; pauza wycisza; pełna runda kończy się jak zwykła", () => {
		suppressAchievements()
		useGame.setState({ unlockedStage: 4 })
		game().setMode("feed")
		game().startRound()
		game().setPaused(true)
		game().feedSide(0)
		expect(requireRound().phase).toBe("answering")
		game().setPaused(false)
		while (requireRound().phase !== "summary") {
			const r = requireRound()
			const side = feedAnswer(r.question)
			if (r.phase === "answering") game().pressDigit(side === 0 ? 1 : 2)
			else if (r.phase === "wrong") game().feedSide(side)
			game().nextQuestion()
		}
		expect(game().totalRounds).toBe(1)
		expect(requireRound().stars).toBe(30)
		expect(game().achievementStats.feedCorrect).toBe(10)
		expect(game().pendingEggs[0]?.mode).toBe("feed")
	})
})

describe("tryb memory — store", () => {
	test("setMode odmawia memory przed etapem 6", () => {
		useGame.setState({ unlockedStage: 5 })
		game().setMode("memory")
		expect(game().mode).toBe("mult")
		useGame.setState({ unlockedStage: 6 })
		game().setMode("memory")
		expect(game().mode).toBe("memory")
	})

	test("flipCard: pauza wycisza, cyfry nic nie robią, pełna plansza kończy rundę jak zwykłą", () => {
		suppressAchievements()
		useGame.setState({ unlockedStage: 6 })
		game().setMode("memory")
		game().startRound()
		const board = requireRound().board
		expect(board).toHaveLength(20)
		game().setPaused(true)
		game().flipCard(0)
		expect(requireRound().open).toEqual([])
		game().setPaused(false)
		game().pressDigit(3)
		game().pressConfirm()
		expect(requireRound().open).toEqual([])
		// pomyłka bez wiedzy (obie nowe): nic nie kosztuje; hideCards jej nie
		// chowa (to timer pary), chowa ją dopiero następne stuknięcie
		const first = board[0]
		const wrong = board.findIndex(
			(c, i) => i > 0 && !isMemoryMatch(first as never, c),
		)
		game().flipCard(0)
		game().flipCard(wrong)
		expect(requireRound().open).toEqual([0, wrong])
		game().hideCards()
		expect(requireRound().open).toEqual([0, wrong])
		expect(requireRound().debt).toBe(0)
		// dopasuj wszystko po kolei
		while (requireRound().phase === "answering") {
			const r = requireRound()
			// pierwsza karta spoza zaległej pomyłki (odkrytej nie da się odkryć)
			const a = r.board.findIndex(
				(_, i) => !r.matched.includes(i) && !r.open.includes(i),
			)
			const b = r.board.findIndex(
				(c, i) =>
					i !== a &&
					!r.matched.includes(i) &&
					isMemoryMatch(r.board[a] as never, c),
			)
			game().flipCard(a)
			game().flipCard(b)
			expect(requireRound().lastMatched).toEqual([a, b])
			game().hideCards()
			expect(requireRound().lastMatched).toBeNull()
		}
		expect(requireRound().phase).toBe("correct")
		game().nextQuestion()
		expect(requireRound().phase).toBe("summary")
		expect(game().totalRounds).toBe(1)
		expect(requireRound().stars).toBe(30)
		expect(game().achievementStats.memoryCorrect).toBe(10)
		expect(game().pendingEggs[0]?.mode).toBe("memory")
	})
})
