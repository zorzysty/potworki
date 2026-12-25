import { MAX_STARS_PER_ROUND } from "../game/facts"

export function StarMeter({ stars }: { stars: number }) {
	const pct = Math.min(100, (stars / MAX_STARS_PER_ROUND) * 100)
	return (
		<div className="star-meter">
			<div
				className="star-meter-track"
				role="progressbar"
				aria-label="Gwiazdki"
				aria-valuenow={stars}
				aria-valuemin={0}
				aria-valuemax={MAX_STARS_PER_ROUND}
			>
				<div
					className="star-meter-fill"
					style={{ transform: `translateX(${pct - 100}%)` }}
				/>
			</div>
			{/* key: licznik podskakuje przy każdej nowej gwiazdce */}
			<div
				key={stars}
				className={`star-meter-count ${stars > 0 ? "anim-pop" : ""}`}
			>
				{stars} <span className="inline-block">⭐</span>
			</div>
		</div>
	)
}
