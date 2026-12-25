import {
	type CSSProperties,
	memo,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react"
import { HeartBurst } from "../Companion"
import { pickPhrase, VILLAGE_TAP } from "../companionPhrases"
import { MonsterStage } from "../MonsterStage"
import { SpeechBubble } from "../SpeechBubble"
import { depthScale, type Scene } from "./layout"

// Potworek w scenie wioski — wspólna postać wędrowca (Herd) i mieszkańca
// (Resident): stopa w punkcie (x, y) w % sceny, skala i kolejność malowania
// z głębi, cień pod stopami, reakcja na głaskanie. Kto i dokąd idzie, decyduje
// rodzic; tu ruch to jedna transition na `transform` (kompozytor, zero timerów
// na klatkę).
// memo + prymitywne propsy: krok jednego potworka nie rekonsyliuje reszty.
export const VillageMonster = memo(function VillageMonster({
	id,
	x,
	y,
	scene,
	size,
	walkMs = 0,
	idle = "",
	asleep = false,
	isCompanion = false,
	cheerNonce = 0,
	cheerDelayMs = 0,
}: {
	id: number
	x: number
	y: number
	scene: Scene
	size: number // px przy skali 1
	walkMs?: number // czas dojścia do (x, y); 0 = już tu stoi
	idle?: string // klasa animacji bezczynności (np. skoki na placu zabaw)
	asleep?: boolean
	isCompanion?: boolean
	// zmiana wartości (>0) → radość jak po dotyku, ale bez dymka (nowa budowla,
	// zawołanie); `cheerDelayMs` czeka, aż potworek dobiegnie
	cheerNonce?: number
	cheerDelayMs?: number
}) {
	const [react, setReact] = useState<{
		nonce: number
		bubble: string | null
	} | null>(null)
	const nonceRef = useRef(0)
	const lastRef = useRef<string | null>(null)
	const reactWith = useCallback((bubble: string | null) => {
		nonceRef.current += 1
		setReact({ nonce: nonceRef.current, bubble })
	}, [])

	useEffect(() => {
		if (!react) return
		const t = setTimeout(() => setReact(null), react.bubble ? 1500 : 1100)
		return () => clearTimeout(t)
	}, [react])

	// opóźnienie czytamy w chwili zawołania — późniejszy spacer (nowy walkMs)
	// nie może powtórzyć radości
	const delayRef = useRef(cheerDelayMs)
	delayRef.current = cheerDelayMs
	useEffect(() => {
		if (!cheerNonce) return
		const t = setTimeout(() => reactWith(null), delayRef.current)
		return () => clearTimeout(t)
	}, [cheerNonce, reactWith])

	// krok trwa tyle co transition; każdy nowy cel (x/y) zaczyna go od nowa
	const [walking, setWalking] = useState(false)
	// biome-ignore lint/correctness/useExhaustiveDependencies: x/y to wyzwalacz nowego marszu
	useEffect(() => {
		if (!walkMs) return
		setWalking(true)
		const t = setTimeout(() => setWalking(false), walkMs)
		return () => clearTimeout(t)
	}, [x, y, walkMs])

	const onTap = () => {
		const bubble = pickPhrase(VILLAGE_TAP, lastRef.current)
		lastRef.current = bubble
		reactWith(bubble)
	}

	const scale = depthScale(y)
	// dymek nie wychodzi poza ramę sceny: przy brzegach przesuwa się do środka
	const shift = x < 25 ? "-22%" : x > 75 ? "-78%" : "-50%"
	const gait = react
		? "anim-companion-hop"
		: walking
			? "anim-walk"
			: asleep
				? ""
				: idle
	return (
		<div
			className="village-monster"
			style={
				{
					transform: `translate(${(x / 100) * scene.w}px, ${(y / 100) * scene.h}px) scale(${scale})`,
					transitionDuration: `${walkMs}ms`,
					"--depth": Math.round(y),
				} as CSSProperties
			}
		>
			<span
				className="village-monster-shadow"
				style={{ width: size * 0.72, height: size * 0.2 }}
			/>
			<button
				type="button"
				onClick={onTap}
				aria-label="Pogłaszcz potworka"
				className="village-monster-body touch-manipulation active:scale-95"
			>
				<div key={react?.nonce ?? "rest"} className={gait}>
					{/* podskok na wrapperze HTML (kompozytor), nie w SVG — animacje
					    wewnątrz SVG przemalowują wioskę w każdej klatce */}
					<div className={asleep && !react ? "anim-snooze" : "anim-bob"}>
						<MonsterStage
							id={id}
							size={size}
							animate="outer"
							// kosmetyka komponuje się z reakcją/znacznikiem (fragment)
							overlay={
								react ? (
									<HeartBurst nonce={react.nonce} />
								) : isCompanion ? (
									// „to twój przyjaciel"
									<span className="anim-bounce-slow absolute -top-2 left-1/2 -ml-2 text-lg">
										💛
									</span>
								) : null
							}
						/>
					</div>
				</div>
				{asleep && !react && (
					<span className="anim-float pointer-events-none absolute -right-2 -top-2 text-base">
						💤
					</span>
				)}
			</button>
			{react?.bubble && (
				<div
					className="village-bubble"
					style={{ bottom: size + 4, transform: `translateX(${shift})` }}
				>
					<SpeechBubble key={react.nonce} text={react.bubble} />
				</div>
			)}
		</div>
	)
})
