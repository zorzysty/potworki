import { useEffect, useState } from "react"
import { byRecency } from "../game/collection"
import { divisorPairs, expectedAnswer, FACTS_BY_KEY } from "../game/facts"
import { feedAnswer } from "../game/round"
import { FIRST_MONSTER_ID } from "../monsters/catalog"
import { MonsterSvg } from "../monsters/MonsterSvg"
import { useGame } from "../store/store"
import { AnswerReward } from "./AnswerReward"
import { MemoryBoard } from "./MemoryBoard"
import { MonsterStage } from "./MonsterStage"

// jak długo stuknięta para (pośrednia albo błędna) zostaje w okienkach
const PAIR_FLASH_MS = 700

export function QuestionCard() {
	const round = useGame((s) => s.round)
	const unlockedStage = useGame((s) => s.unlockedStage)
	if (!round) return null
	if (round.mode === "pairs")
		return <PairsCard round={round} unlockedStage={unlockedStage} />
	if (round.mode === "feed") return <FeedCard round={round} />
	if (round.mode === "memory") return <MemoryBoard round={round} />
	const { question, phase, answer, lastStars, shakeNonce, mode } = round
	const op = mode === "div" ? "÷" : "×"
	// dla luki: brakujący czynnik (podświetlany w rytuale przepisania)
	const result = expectedAnswer(question, mode)
	// „10 × 10" i „100 ÷ 10" potrzebują mniejszego stopnia niż „7 × 8"
	const long = question.a >= 10 || question.b >= 10
	const answerBox = (
		<span className="play-answer" data-filled={answer !== ""}>
			{answer || <span className="play-blank">_</span>}
		</span>
	)

	return (
		<div
			key={`q-${round.index}-${shakeNonce}`}
			data-phase={phase}
			className={`play-question ${phase === "wrong" && shakeNonce > 0 ? "anim-shake" : ""}`}
		>
			{phase === "wrong" ? (
				<>
					<div className="play-equation play-solution">
						{mode === "gap" ? (
							// rozwiązane równanie z podświetlonym brakującym czynnikiem
							<>
								{question.a} <span className="play-op">×</span>{" "}
								<span className="play-solution-value">{result}</span> ={" "}
								{question.b}
							</>
						) : (
							<>
								{question.a} <span className="play-op">{op}</span> {question.b}{" "}
								= <span className="play-solution-value">{result}</span>
							</>
						)}
					</div>
					<div className="play-copy">Przepisz wynik:</div>
				</>
			) : mode === "gap" ? (
				// luka w samym równaniu — okienko JEST polem odpowiedzi (wpisywane
				// cyfry pojawiają się w nim na żywo; osobnego pola poniżej nie ma)
				<div className="play-equation play-slots" data-long={long}>
					<span>{question.a}</span>
					<span className="play-op">×</span>
					{answerBox}
					<span>=</span>
					<span>{question.b}</span>
				</div>
			) : (
				<div className="play-equation" data-long={long}>
					{question.a} <span className="play-op">{op}</span> {question.b} ={" "}
					<span className="play-op">?</span>
				</div>
			)}

			{/* pole odpowiedzi pod równaniem — w luce (poza rytuałem przepisania)
			    ukryte: jedynym polem jest okienko w równaniu (nigdy dwa naraz) */}
			{(mode !== "gap" || phase === "wrong") && answerBox}

			{phase === "correct" && <AnswerReward stars={lastStars} />}
		</div>
	)
}

// Tryb par: cel (iloczyn) = [pierwszy żeton] × [_]; znalezione pary lądują
// pod równaniem jako zielone pigułki. Pomyłka tylko trzęsie kartą — pytanie
// gra się dalej (fazy „wrong" tu nie ma).
function PairsCard({
	round,
	unlockedStage,
}: {
	round: NonNullable<ReturnType<typeof useGame.getState>["round"]>
	unlockedStage: number
}) {
	const {
		question,
		phase,
		picked,
		found,
		lastStars,
		shakeNonce,
		lastPair,
		answer,
	} = round
	const targets = divisorPairs(question.a, unlockedStage).length
	const left = targets - found.length
	// para pokazana w okienkach: w fazie „correct" do przejścia dalej, po parze
	// pośredniej/pomyłce przez chwilę; nowy stuknięty żeton przerywa pokaz
	const [flash, setFlash] = useState<[number, number] | null>(null)
	useEffect(() => {
		if (!lastPair) return
		setFlash(lastPair)
		const t = setTimeout(() => setFlash(null), PAIR_FLASH_MS)
		return () => clearTimeout(t)
	}, [lastPair])
	// „1" wpisana z klawiatury czeka na drugą cyfrę (store: pressDigit) — widać
	// ją w okienku jak pierwszą cyfrę wyniku w mnożeniu, żeby klawisz nie
	// wyglądał na zignorowany
	const typed: string | null = answer || null
	const shown: (number | string | null)[] =
		picked !== null
			? [picked, typed]
			: typed !== null
				? [typed, null]
				: phase === "correct"
					? (lastPair ?? [null, null])
					: (flash ?? [null, null])
	const slot = (value: number | string | null) => (
		<span className="play-answer" data-filled={value !== null}>
			{value ?? <span className="play-blank">_</span>}
		</span>
	)
	return (
		<div
			key={`q-${round.index}-${shakeNonce}`}
			data-phase={phase}
			className={`play-question ${shakeNonce > 0 ? "anim-shake" : ""}`}
		>
			<div className="play-equation play-slots" data-long={question.a >= 100}>
				<span>{question.a}</span>
				<span>=</span>
				{slot(shown[0] ?? null)}
				<span className="play-op">×</span>
				{slot(shown[1] ?? null)}
			</div>
			{/* „duchy" par: jeden slot na każdą parę do znalezienia (maks 2) —
			    znaleziona zamienia się w zieloną pigułkę; rząd o stałej wysokości,
			    więc karta nie zmienia rozmiaru między pytaniami ani fazami */}
			<div className="play-pairs-found">
				{found.map((key) => {
					const f = FACTS_BY_KEY.get(key)
					return (
						<span key={key} className="play-pair anim-pop">
							{f?.a} × {f?.b} ✓
						</span>
					)
				})}
				{Array.from({ length: left }, (_, i) => (
					<span key={`ghost-${i}`} className="play-pair" data-ghost="true">
						_ × _
					</span>
				))}
			</div>
			{phase === "correct" && <AnswerReward stars={lastStars} />}
		</div>
	)
}

// Tryb porównywania: dwa potworki (inna para z kolekcji co pytanie — rotacja
// po `round.index`, brakujące jako sylwetki) trzymają po działaniu — tap w tego z większą liczbą = ciastko.
// Faza „wrong": karta odsłania oba wyniki i podświetla większy; tap w niego to
// rytuał (store: feedSide). Faza „correct": nakarmiony dostaje ciastko.
function FeedCard({
	round,
}: {
	round: NonNullable<ReturnType<typeof useGame.getState>["round"]>
}) {
	const ownedMonsters = useGame((s) => s.ownedMonsters)
	const feedSide = useGame((s) => s.feedSide)
	const { question, phase, lastStars, shakeNonce } = round
	const own = { a: question.a, b: question.b }
	const rival = question.rival ?? own
	const sides = question.swap ? [rival, own] : [own, rival]
	const bigger = feedAnswer(question)
	const revealed = phase === "wrong" || phase === "correct"
	const owned = byRecency(ownedMonsters)
	const first = (2 * round.index) % Math.max(1, owned.length)
	const feeders: (number | null)[] = [
		owned[first] ?? null,
		owned.length > 1 ? (owned[(first + 1) % owned.length] ?? null) : null,
	]

	return (
		<div
			key={`q-${round.index}-${shakeNonce}`}
			data-phase={phase}
			className={`play-question play-feed ${phase === "wrong" && shakeNonce > 0 ? "anim-shake" : ""}`}
		>
			<div className="play-feed-prompt">
				Kto przyniósł większą liczbę?
				<br /> Daj mu ciastko!
			</div>
			<div className="play-feed-options">
				{sides.map((side, i) => {
					const isBigger = i === bigger
					const id = feeders[i] ?? null
					const fallbackId = i === 0 ? FIRST_MONSTER_ID : FIRST_MONSTER_ID + 1
					return (
						<button
							key={`${i}-${side.a}x${side.b}`}
							type="button"
							onClick={() => feedSide(i as 0 | 1)}
							disabled={phase === "correct"}
							data-highlighted={revealed && isBigger}
							className="play-feed-option"
						>
							{id !== null ? (
								<MonsterStage
									id={id}
									size="100%"
									animate={false}
									wrapClassName="play-feed-monster"
									overlay={
										phase === "correct" && isBigger ? (
											<span className="anim-pop absolute -top-2 right-0 text-5xl">
												🍪
											</span>
										) : null
									}
								/>
							) : (
								<div className="play-feed-monster">
									<MonsterSvg
										id={fallbackId}
										size="100%"
										animate={false}
										className="monster-silhouette"
									/>
								</div>
							)}
							<span className="play-feed-expression">
								{side.a} × {side.b}
							</span>
							{/* stałe miejsce na wynik — bez skoku karty przy odsłonie */}
							<span className="play-feed-result">
								{revealed ? `= ${side.a * side.b}` : ""}
							</span>
						</button>
					)
				})}
			</div>
			{phase === "correct" && <AnswerReward stars={lastStars} />}
		</div>
	)
}
