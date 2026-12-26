import { memo, useId } from "react"
import { MONSTERS, monsterById } from "./catalog"
import { Crown, legendOf } from "./legends"
import {
	Arms,
	Aura,
	Belly,
	bodyPath,
	Cheeks,
	Eyes,
	Feet,
	GalaxyStars,
	Gloss,
	Mouth,
	PALETTES,
	PatternLayer,
	SkinGradient,
	Topper,
	Wings,
} from "./parts"
import { SecretArt } from "./secret"

interface Props {
	id: number
	size?: number | string
	animate?: boolean
	className?: string
}

// memo + prymitywne propsy: art zależy tylko od `id`, więc render ekranu nie
// rekonsyliuje kilkudziesięciu węzłów na potworka.
export const MonsterSvg = memo(function MonsterSvg({
	id,
	size = 160,
	animate = true,
	className = "",
}: Props) {
	const uid = useId()
	const monster = monsterById(id)
	if (!monster) return null
	const root = {
		viewBox: "0 0 200 200",
		width: size,
		height: size,
		// podskok na korzeniu <svg> (pudełko CSS → kompozytor), nie na <g>
		className: animate ? `monster-bob ${className}` : className || undefined,
		role: "img",
		"aria-label": monster.name,
	}
	const dna = MONSTERS[id]?.dna
	// tylko tajny potworek nie ma DNA — jest narysowany ręcznie
	if (!dna)
		return (
			<svg {...root}>
				<SecretArt uid={uid} animate={animate} />
			</svg>
		)
	const legend = legendOf(id)
	const pal =
		legend?.palette ??
		PALETTES[dna.palette] ??
		(PALETTES[0] as NonNullable<(typeof PALETTES)[0]>)
	const aura = legend !== undefined || dna.accessory === "aura"
	// uszy i rogi wystają zza korony; czułek i listek weszłyby jej w drogę
	const topper = !legend || dna.topper === 1 || dna.topper === 2
	// gradient bryły liczy się od bboxa kształtu, więc jeden cieniuje osobno
	// tułów, rączki, stópki, uszy i skrzydła
	const skin = `url(#skin-${uid})`
	const path = bodyPath(dna.body)
	const galaxy = dna.palette === 6
	// clip jest drogi w rastrze — tylko gdy jest co przycinać
	const clipped = galaxy || dna.pattern !== 0
	const ink = {
		stroke: pal.outline,
		strokeWidth: 5,
		strokeLinejoin: "round" as const,
	}
	const eyes = <Eyes variant={dna.eyes} palette={pal} />
	return (
		<svg {...root}>
			{/* gradienty i clip bez <defs>: same się nie rysują, a to węzeł mniej */}
			<SkinGradient id={`skin-${uid}`} palette={pal} />
			{legend && (
				<linearGradient
					id={`rb-${uid}`}
					x1={legend.axis[0]}
					y1={legend.axis[1]}
					x2={legend.axis[2]}
					y2={legend.axis[3]}
				>
					{legend.stops.map(([offset, color]) => (
						<stop key={`${offset}${color}`} offset={offset} stopColor={color} />
					))}
				</linearGradient>
			)}
			{aura && (
				<radialGradient id={`glow-${uid}`}>
					<stop offset="0.6" stopColor={pal.accent} stopOpacity="0.36" />
					<stop offset="1" stopColor={pal.accent} stopOpacity="0" />
				</radialGradient>
			)}
			{clipped && (
				<clipPath id={`clip-${uid}`}>
					<path d={path} />
				</clipPath>
			)}
			{/* legendarne mają koronę I aurę */}
			{aura && (
				<Aura
					palette={pal}
					fill={`url(#glow-${uid})`}
					animate={animate}
					sparks={legend?.sparks}
				/>
			)}
			{dna.accessory === "wings" && <Wings palette={pal} fill={skin} />}
			<Arms body={dna.body} mouth={dna.mouth} palette={pal} fill={skin} />
			{topper && (
				<Topper
					variant={dna.topper}
					body={dna.body}
					palette={pal}
					fill={skin}
				/>
			)}
			<path
				d={path}
				fill={legend ? `url(#rb-${uid})` : skin}
				{...(clipped ? null : ink)}
			/>
			{clipped && (
				<>
					<g clipPath={`url(#clip-${uid})`}>
						{galaxy && <GalaxyStars />}
						<PatternLayer variant={dna.pattern} palette={pal} />
					</g>
					{/* kontur dopiero tu: zakrywa krawędź przyciętego wzoru */}
					<path d={path} fill="none" {...ink} />
				</>
			)}
			<Belly palette={pal} />
			<Cheeks body={dna.body} />
			<Gloss body={dna.body} />
			<Feet palette={pal} fill={skin} />
			{legend && <Crown body={dna.body} art={legend.crown} />}
			{animate ? <g className="monster-eyes">{eyes}</g> : eyes}
			<Mouth variant={dna.mouth} palette={pal} />
		</svg>
	)
})
