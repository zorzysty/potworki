// Wygląd tajnego potworka (SECRET_MONSTER): narysowany ręcznie wg zabawki
// dziecka, nie z DNA — włochata kula z jednym okiem i skrzydełkami, bez rączek
// i stópek. Obowiązuje budżet wydajności z parts.tsx.
import { both, dot, n, SkinGradient } from "./parts"

const OUTLINE = "#0B4A5C"
const SKIN = { light: "#5CD0D2", base: "#1FA3B0", shade: "#157E90" }

type Point = readonly [x: number, y: number]

// Prawa połowa futra z góry na dół: każdy kosmyk wybrzusza się i kończy szpicem
// w dół, potem ścieżka cofa się do nasady następnego. [szpic, nasada]
const FRINGE: readonly (readonly [Point, Point])[] = [
	[
		[171, 126],
		[165, 125],
	],
	[
		[168, 143],
		[161, 141],
	],
	[
		[161, 159],
		[153, 156],
	],
	[
		[148, 173],
		[141, 169],
	],
	[
		[131, 182],
		[125, 178],
	],
	[
		[113, 186],
		[107, 181],
	],
]

const BODY = (() => {
	let right = ""
	let left = ""
	let from: Point = [170, 108]
	for (const [tip, root] of FRINGE) {
		// punkt kontrolny odsunięty od środka kuli = brzuszek kosmyka
		const cx = n(100 + ((from[0] + tip[0]) / 2 - 100) * 1.09)
		const cy = n(112 + ((from[1] + tip[1]) / 2 - 112) * 1.09)
		right += `Q${cx} ${cy} ${tip[0]} ${tip[1]}L${root[0]} ${root[1]}`
		// lewa strona rysuje się od dołu, więc te same punkty w odwrotnej kolejności
		left = `L${200 - tip[0]} ${tip[1]}Q${n(200 - cx)} ${cy} ${200 - from[0]} ${from[1]}${left}`
		from = root
	}
	return `M100 44C140 44 170 72 170 108${right}Q100 186 93 181${left}C30 72 60 44 100 44Z`
})()

// kosmyk na czubku: listek od nasady do zaokrąglonego końca
const tuft = ([bx, by]: Point, [tx, ty]: Point, w: number) => {
	const len = Math.hypot(tx - bx, ty - by)
	const px = (-(ty - by) / len) * w
	const py = ((tx - bx) / len) * w
	return `M${n(bx + px * 0.5)} ${n(by + py * 0.5)}C${n(bx + px)} ${n(by + py)} ${n(tx + px)} ${n(ty + py)} ${tx} ${ty}C${n(tx - px)} ${n(ty - py)} ${n(bx - px)} ${n(by - py)} ${n(bx - px * 0.5)} ${n(by - py * 0.5)}Z`
}
const TUFTS =
	tuft([66, 72], [40, 59], 9) +
	tuft([134, 72], [161, 58], 9) +
	tuft([78, 62], [52, 43], 11) +
	tuft([122, 62], [146, 42], 11) +
	tuft([92, 58], [76, 30], 11) +
	tuft([100, 60], [122, 25], 13)

const WINGS = both(
	"M40 122C34 118 30 118 27 123C23 124 20 121 19 114C15 110 11 111 8 115C3 114 2 108 3 101C5 87 13 77 25 71C27 82 34 90 44 94Z",
)

const FANGS = both("M75 133.5L81 147Q84 148 86 145L90 136.5Z")

const MOUTH =
	"M66 131Q100 141 134 131C133 150 122 163 100 163C78 163 67 150 66 131Z"

const ink = {
	stroke: OUTLINE,
	strokeWidth: 5,
	strokeLinejoin: "round" as const,
}

const EYE = (
	<>
		<path d={dot(100, 92, 29)} fill="#F6F0FF" {...ink} strokeWidth={4} />
		<path d={dot(100, 93, 19.5)} fill="#C45BE3" />
		<path d={dot(100, 93, 14)} fill="#9A3BC4" />
		<path d={dot(100, 93, 11)} fill="#1D1533" />
		<path d={dot(104.5, 88, 4.2) + dot(95, 98.5, 1.8)} fill="#fff" />
	</>
)

export function SecretArt({ uid, animate }: { uid: string; animate: boolean }) {
	const skin = `url(#skin-${uid})`
	return (
		<>
			<SkinGradient id={`skin-${uid}`} palette={SKIN} />
			<path
				d={WINGS}
				fill="#CFDD35"
				stroke="#6B7A12"
				strokeWidth={4.5}
				strokeLinejoin="round"
			/>
			<path d={TUFTS} fill={skin} {...ink} />
			<path d={BODY} fill={skin} {...ink} />
			{animate ? <g className="monster-eyes">{EYE}</g> : EYE}
			<path d={MOUTH} fill="#1C1B3D" />
			<path
				d="M79 155C86 148 114 148 121 155C115 161 108 163 100 163C92 163 85 161 79 155Z"
				fill="#F0525A"
			/>
			<path d={FANGS} fill="#fff" />
			<path d={MOUTH} fill="none" {...ink} strokeWidth={4.5} />
		</>
	)
}
