import { type CSSProperties, useEffect, useState } from "react"
import type { GameMode } from "../game/facts"
import type { PendingEgg } from "../game/rewards"
import { EGG_LABELS, EggView } from "./EggView"
import { MODE_BADGES } from "./modeLabels"

interface Props {
	roundStars: number // gwiazdki tej rundy (0–30) — dla jajka JESZCZE w budowie
	completedEgg: PendingEgg | null // jajko domknięte w tej rundzie (≤1; kolor już finalny)
	threshold: number // próg fragmentów na bieżące jajko (fragmentsForEgg)
	fragmentsNow: number // fragmenty po rundzie
	fragmentsAdded: number // fragmenty dorzucone w tej rundzie (= liczba pytań)
	mode: GameMode // znacznik „÷" dla jajka z dzielenia
}

// Ile gwiazdek „sypie się" w gotowe jajko — oddaje JEGO klasę (blask z całej budowy,
// nie tylko rundy domykającej). Inaczej runda za 30★, która tylko domyka stare słabe
// jajko, sypałaby 30 gwiazdek nad „zwykłym" jajkiem — kolor zależy od banku z wielu rund.
const STARS_FOR_QUALITY: Record<PendingEgg["quality"], number> = {
	normal: 7,
	silver: 14,
	gold: 22,
	rainbow: 30,
	wish: 30,
}

// Koniec rundy: gwiazdki wlatują w jajko i je rozświetlają. Gotowe jajko odsłania finalny
// kolor (zależny od WSZYSTKICH gwiazdek włożonych w jego budowę) — liczba sypiących się
// gwiazdek oddaje tę klasę. Jajko w budowie pokazuje pasek fragmentów i to, że gwiazdki
// tej rundy czekają w środku na resztę (to one, nie liczba fragmentów, dają kolor).
export function EggReward({
	roundStars,
	completedEgg,
	threshold,
	fragmentsNow,
	fragmentsAdded,
	mode,
}: Props) {
	const isComplete = completedEgg !== null
	const quality = completedEgg?.quality ?? "normal"
	const starCount = isComplete
		? STARS_FOR_QUALITY[quality]
		: Math.max(0, Math.min(30, Math.round(roundStars)))
	// gwiazdki lądują kolejno; po ostatniej odsłaniamy jajko
	const showerMs = starCount > 0 ? (starCount - 1) * 50 + 700 : 250
	const [done, setDone] = useState(false)
	const [fill, setFill] = useState(false)

	useEffect(() => {
		const t = setTimeout(() => setDone(true), showerMs)
		return () => clearTimeout(t)
	}, [showerMs])

	useEffect(() => {
		const t = setTimeout(() => setFill(true), 120)
		return () => clearTimeout(t)
	}, [])

	return (
		<div className="egg-reward anim-fade-up">
			<div className="egg-reward-stage">
				{/* deszcz gwiazdek z paska wyniku; znika po odsłonie */}
				{!done && (
					<div className="pointer-events-none absolute inset-0 z-10">
						{Array.from({ length: starCount }, (_, i) => (
							<span
								key={i}
								className="anim-star-fall absolute bottom-12 left-1/2 text-2xl"
								style={
									{
										"--sx": `${((i % 7) - 3) * 24}px`,
										animationDelay: `${i * 0.05}s`,
										marginLeft: "-0.5em",
									} as CSSProperties
								}
							>
								⭐
							</span>
						))}
					</div>
				)}

				{!done ? (
					// jajko ładuje się gwiazdkami — ciepła poświata
					<div className="anim-glow rounded-[44%]">
						<EggView quality="normal" size={120} className="opacity-90" />
					</div>
				) : isComplete ? (
					// odsłona gotowego jajka w jego finalnym kolorze
					<div className="anim-egg-reveal relative">
						<EggView quality={quality} size={120} />
						<span className="anim-sparkle absolute top-1 -left-1 text-2xl">
							✨
						</span>
						<span
							className="anim-sparkle absolute top-7 -right-1 text-xl"
							style={{ animationDelay: "0.3s" }}
						>
							✨
						</span>
						<span
							className="anim-sparkle absolute right-4 -bottom-1 text-lg"
							style={{ animationDelay: "0.6s" }}
						>
							✨
						</span>
						{MODE_BADGES[mode] && (
							<span className="absolute -bottom-1 -left-1 rounded-full bg-grape px-2 py-0.5 text-sm font-extrabold text-white shadow">
								{MODE_BADGES[mode]}
							</span>
						)}
					</div>
				) : (
					// jajko jeszcze nie gotowe — gwiazdki czekają w środku
					<EggView quality="normal" size={120} className="opacity-90" />
				)}
			</div>

			<div className="egg-reward-caption">
				{!isComplete && (
					<>
						<div className="egg-reward-track">
							<div
								style={{
									transform: `translateX(${Math.min(0, ((fill ? fragmentsNow : Math.max(0, fragmentsNow - fragmentsAdded)) / threshold - 1) * 100)}%)`,
								}}
							/>
						</div>
						<strong>
							Fragmenty jajka: {fragmentsNow} / {threshold}
						</strong>
						<span>
							Gwiazdki czekają w jajku — uzbieraj resztę, a one zdecydują, jak
							będzie ładne! ✨
						</span>
					</>
				)}

				{/* nazwę/kolor jajka zdradzamy DOPIERO przy odsłonie (done), nie wcześniej */}
				{isComplete && !done && <span>Gwiazdki wlatują do jajka… ✨</span>}
				{isComplete && done && (
					<div className="anim-pop">
						<strong>{EGG_LABELS[quality]}!</strong>
						<div>Wszystkie gwiazdki włożone w to jajko rozświetliły je ✨</div>
					</div>
				)}
			</div>
		</div>
	)
}
