// Rody legendarnych: wygląd wynika z POCHODZENIA (originOf), nie z DNA — wszystkie
// legendarne mają w DNA tę samą paletę i koronę, więc bez tego zlewały się w
// jedno. Ród daje kolory rączek, koronę i drobinki; każdy potworek w rodzie ma
// własny gradient tułowia. Czysta prezentacja: zero wpływu na katalog i zapis.
import { MONSTERS } from "./catalog"
import {
	anchors,
	aroundAura,
	dot,
	n,
	PALETTES,
	type Palette,
	star4,
} from "./parts"
import { originOf } from "./world"

export type Clan = ReturnType<typeof originOf>["kind"]

type Stop = readonly [offset: number, color: string]

export interface Legend {
	palette: Palette
	// kierunek gradientu tułowia: [x1, y1, x2, y2]
	axis: readonly [number, number, number, number]
	stops: readonly Stop[]
	crown: CrownArt
	sparks: string
}

interface CrownArt {
	d: string
	fill: string
	stroke: string
	details: readonly { d: string; fill?: string; stroke?: string }[]
}

const DIAGONAL = [0.05, 0, 0.95, 1] as const
const DOWN = [0.3, 0, 0.5, 1] as const
const ACROSS = [0, 0, 1, 0] as const

// kolory rozłożone równo
const blend = (...colors: string[]): Stop[] =>
	colors.map((c, i) => [n(0.05 + (i * 0.92) / (colors.length - 1), 2), c])
// dwie połowy z ostrą granicą (Most Dzielników)
const halves = (a: string, b: string): Stop[] => [
	[0.5, a],
	[0.5, b],
]
// odbicie lustrzane (Zakątek Pamięci: para kart)
const mirror = (edge: string, center: string): Stop[] => [
	[0, edge],
	[0.5, center],
	[1, edge],
]

const crystal = (x: number, y: number, r: number) =>
	`M${x} ${y - r}L${n(x + r * 0.55)} ${y}L${x} ${y + r}L${n(x - r * 0.55)} ${y}Z`
const moon = (x: number, y: number, r: number) =>
	`M${n(x + r * 0.5)} ${n(y - r * 0.85)}A${r} ${r} 0 1 0 ${n(x + r * 0.5)} ${n(y + r * 0.85)}A${n(r * 0.95)} ${n(r * 0.95)} 0 0 1 ${n(x + r * 0.5)} ${n(y - r * 0.85)}Z`
const twins = (x: number, y: number, r: number) =>
	dot(x - r * 0.6, y, r * 0.5) + dot(x + r * 0.6, y, r * 0.5)
const leaf = (x: number, y: number, r: number) =>
	`M${x - r} ${n(y + r * 0.7)}C${x - r} ${n(y - r * 0.6)} ${x} ${y - r} ${x + r} ${n(y - r * 0.8)}C${x + r} ${n(y + r * 0.5)} ${x} ${y + r} ${x - r} ${n(y + r * 0.7)}Z`
const heart = (x: number, y: number, r: number) =>
	`M${x} ${y + r}C${n(x - r * 1.5)} ${y} ${n(x - r * 0.8)} ${n(y - r * 1.2)} ${x} ${n(y - r * 0.35)}C${n(x + r * 0.8)} ${n(y - r * 1.2)} ${n(x + r * 1.5)} ${y} ${x} ${y + r}Z`

// Korony siedzą podstawą na łuku y≈48–57 i mieszczą się w x 52–148
const CLANS: Record<
	Clan,
	Omit<Legend, "stops"> & { bodies: readonly (readonly Stop[])[] }
> = {
	// zwykłe krainy: tęczowe oryginały, każdy zaczyna tęczę od innego koloru
	region: {
		palette: PALETTES[7] as Palette,
		axis: DIAGONAL,
		bodies: [
			blend("#FF8FB1", "#FFC27D", "#FFF08F", "#8FEBB2", "#7CCBFF", "#B490FF"),
			blend("#7CCBFF", "#B490FF", "#FF8FB1", "#FFC27D", "#FFF08F"),
			blend("#FFF08F", "#8FEBB2", "#7CCBFF", "#B490FF", "#FF8FB1"),
			blend("#FFE066", "#FFB84D", "#FF8FB1", "#D79BFF", "#7CCBFF"),
		],
		sparks: aroundAura(star4),
		crown: {
			d: `M70 48L65 20L83 31L100 9L117 31L135 20L130 48Q100 58 70 48Z${dot(65, 18, 4)}${dot(100, 8, 4.5)}${dot(135, 18, 4)}`,
			fill: "#FFD23F",
			stroke: "#94650B",
			details: [
				{
					d: "M112 38L117 31L135 20L130 48Q118 52 108 52ZM100 9L107 18L103 36L100 36Z",
					fill: "#F6B82C",
				},
				{ d: "M71 26L75 44L80 45.5L79 31Z", fill: "#FFF6C2" },
				{ d: "M100 34L106 42L100 50L94 42Z", fill: "#FF4F86" },
				{ d: dot(83, 44, 3) + dot(117, 44, 3), fill: "#4CC9F0" },
			],
		},
	},
	// Wyspa Ilorazów: lód
	island: {
		palette: {
			light: "#EFFCFF",
			base: "#A8E4FA",
			shade: "#55AEE6",
			belly: "#F7FEFF",
			accent: "#38BDF8",
			outline: "#1C5C96",
			iris: "#0E7FC2",
			glow: "#8CF0FF",
		},
		axis: DOWN,
		bodies: [
			blend("#E9FBFF", "#8FE3FF", "#4AA8F0"),
			blend("#C9FFE9", "#5FD9D0", "#2B8FC9"),
			blend("#F4E9FF", "#B9B4FF", "#5C9DF2"),
			blend("#FFFFFF", "#9FF0F0", "#6F86EE"),
		],
		sparks: aroundAura(crystal),
		crown: {
			d: "M70 49L62 28L74 17L82 33L88 14L100 6L112 14L118 33L126 17L138 28L130 49Q100 58 70 49Z",
			fill: "#C9F4FF",
			stroke: "#1C5C96",
			details: [
				{
					d: "M88 14L100 6L100 53L90 52ZM74 17L82 33L80 51L74 49Z",
					fill: "#fff",
				},
				{ d: "M118 33L126 17L138 28L130 49L120 52Z", fill: "#7CCDF2" },
			],
		},
	},
	// Dolina Zagadek: zmierzch
	valley: {
		palette: {
			light: "#E58CFF",
			base: "#A24BD8",
			shade: "#6426A6",
			belly: "#FFD9F6",
			accent: "#FFC94D",
			outline: "#43147A",
			iris: "#C026D3",
			glow: "#FFB3F5",
		},
		axis: DOWN,
		bodies: [
			blend("#5B2BB5", "#B044D8", "#FF8A7A"),
			blend("#2E3CA8", "#7A4BE0", "#F472D0"),
			blend("#8B1E8F", "#E0499B", "#FFB45C"),
			blend("#3A1C86", "#5E5BE8", "#4FD6E8"),
		],
		sparks: aroundAura(moon),
		crown: {
			d: "M70 49L68 28Q76 34 84 30Q72 14 100 6Q92 18 104 23Q112 21 112 12Q124 21 116 30Q124 34 132 28L130 49Q100 58 70 49Z",
			fill: "#FFC94D",
			stroke: "#6B3A08",
			details: [
				{ d: dot(100, 43, 6), fill: "#D946EF" },
				{ d: dot(82, 43, 3) + dot(118, 43, 3), fill: "#fff" },
			],
		},
	},
	// Most Dzielników: dwie połowy (24 = ? × ?)
	bridge: {
		palette: {
			light: "#FFFFFF",
			base: "#FFE9C2",
			shade: "#F2B96B",
			belly: "#FFFBF0",
			accent: "#FF8A3D",
			outline: "#6A3A1F",
			iris: "#C2571A",
			glow: "#FFD27A",
		},
		axis: ACROSS,
		bodies: [
			halves("#FF7B7B", "#35C9B9"),
			halves("#FFD447", "#8E6BF0"),
			halves("#FF8CC6", "#4DB5F5"),
			halves("#A6DE4B", "#FF9A3D"),
		],
		sparks: aroundAura(twins),
		crown: {
			d: `M70 49L68 14L84 29L96 8L100 31L104 8L116 29L132 14L130 49Q100 58 70 49Z${dot(68, 13, 4)}${dot(132, 13, 4)}`,
			fill: "#FFD23F",
			stroke: "#6A3A1F",
			details: [
				{
					d: "M100 31L104 8L116 29L132 14L130 49Q116 54 100 54Z",
					fill: "#F4F1FF",
				},
				{ d: dot(84, 43, 4), fill: "#2EC4B6" },
				{ d: dot(116, 43, 4), fill: "#FF5D73" },
			],
		},
	},
	// Sad Łakomczuchów: owoce
	orchard: {
		palette: {
			light: "#E3F9A8",
			base: "#A4D94F",
			shade: "#5FA62F",
			belly: "#FFFBE0",
			accent: "#EF4444",
			outline: "#33601B",
			iris: "#B4232C",
			glow: "#FF9C7A",
		},
		axis: DIAGONAL,
		bodies: [
			blend("#FFD966", "#FF7A59", "#E02D4F"),
			blend("#FFF07A", "#FFB52E", "#F2661F"),
			blend("#F3FFB0", "#9BE15D", "#2FA866"),
			blend("#FFB3D9", "#C265D9", "#6A3FBF"),
		],
		sparks: aroundAura(leaf),
		crown: {
			d: "M68 50C54 42 52 28 58 19C70 22 76 29 78 37C76 22 86 11 100 6C114 11 124 22 122 37C124 29 130 22 142 19C148 28 146 42 132 50Q100 60 68 50Z",
			fill: "#6CC644",
			stroke: "#33601B",
			details: [
				{
					d: "M100 12V40M63 25Q70 34 74 44M137 25Q130 34 126 44",
					stroke: "#4A8F2B",
				},
				{
					d: dot(88, 45, 7) + dot(112, 45, 7) + dot(100, 49, 7),
					fill: "#EF4444",
				},
				{
					d: dot(86, 43, 1.8) + dot(110, 43, 1.8) + dot(98, 47, 1.8),
					fill: "#fff",
				},
			],
		},
	},
	// Zakątek Pamięci: lustrzane odbicie
	nook: {
		palette: {
			light: "#FFF0F6",
			base: "#FFC2DA",
			shade: "#F285B2",
			belly: "#FFFFFF",
			accent: "#FF6FA5",
			outline: "#8A2C5E",
			iris: "#0D9488",
			glow: "#7FF0DC",
		},
		axis: ACROSS,
		bodies: [
			mirror("#3CC9B0", "#C8FFF0"),
			mirror("#FF7FB0", "#FFF0C9"),
			mirror("#8B8CF5", "#FFD6F2"),
			mirror("#FFB347", "#FFFBD1"),
		],
		sparks: aroundAura(heart),
		crown: {
			d: `${dot(68, 38, 11)}${dot(84, 26, 11)}${dot(100, 20, 12)}${dot(116, 26, 11)}${dot(132, 38, 11)}M70 34L70 50Q100 58 130 50L130 34Z`,
			fill: "#FFD0E3",
			stroke: "#8A2C5E",
			details: [
				{ d: "M77 43Q100 50 123 43L126 51Q100 58 74 51Z", fill: "#4FB99F" },
				{ d: dot(84, 26, 11) + dot(116, 26, 11), fill: "#BDF3E6" },
				{ d: dot(100, 20, 12), fill: "#FFE08A" },
				{
					d:
						dot(68, 38, 4) +
						dot(84, 26, 4) +
						dot(100, 20, 4.5) +
						dot(116, 26, 4) +
						dot(132, 38, 4),
					fill: "#FF6FA5",
				},
			],
		},
	},
}

// id → wygląd. Kolejny w rodzie bierze kolejny gradient tułowia.
const LEGENDS: ReadonlyMap<number, Legend> = (() => {
	const seen: Partial<Record<Clan, number>> = {}
	const map = new Map<number, Legend>()
	for (const { id, rarity } of MONSTERS) {
		if (rarity !== "legendary") continue
		const clan = originOf(id).kind
		const { bodies, ...look } = CLANS[clan]
		const nth = seen[clan] ?? 0
		seen[clan] = nth + 1
		map.set(id, {
			...look,
			stops: bodies[nth % bodies.length] as readonly Stop[],
		})
	}
	return map
})()

export function legendOf(id: number): Legend | undefined {
	return LEGENDS.get(id)
}

export function Crown({ body, art }: { body: number; art: CrownArt }) {
	return (
		<g transform={`translate(0 ${anchors(body)[4]})`}>
			<path
				d={art.d}
				fill={art.fill}
				stroke={art.stroke}
				strokeWidth={8}
				strokeLinejoin="round"
				paintOrder="stroke"
			/>
			{art.details.map(({ d, fill = "none", stroke }) => (
				<path
					key={d}
					d={d}
					fill={fill}
					stroke={stroke}
					strokeWidth={stroke && 2.5}
					strokeLinecap={stroke ? "round" : undefined}
				/>
			))}
		</g>
	)
}
