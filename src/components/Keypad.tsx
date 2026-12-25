import { useGame } from "../store/store"

const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

export function Keypad() {
	const pressDigit = useGame((s) => s.pressDigit)
	const pressBackspace = useGame((s) => s.pressBackspace)
	const pressConfirm = useGame((s) => s.pressConfirm)
	const hasAnswer = useGame((s) => (s.round?.answer.length ?? 0) > 0)

	return (
		<div className="play-keypad">
			{KEYS.map((digit) => (
				<button
					key={digit}
					type="button"
					className="play-key"
					onClick={() => pressDigit(digit)}
				>
					{digit}
				</button>
			))}
			<button
				type="button"
				className="play-key play-key-soft"
				onClick={pressBackspace}
				aria-label="Usuń cyfrę"
			>
				<svg
					viewBox="0 0 32 24"
					width="38"
					height="28"
					fill="none"
					stroke="currentColor"
					strokeWidth="3"
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true"
				>
					<path d="M11 3h15a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H11l-8.5-9Z" />
					<path d="m15 8.5 7 7m0-7-7 7" />
				</svg>
			</button>
			<button type="button" className="play-key" onClick={() => pressDigit(0)}>
				0
			</button>
			<button
				type="button"
				className="play-key play-key-confirm"
				data-ready={hasAnswer}
				onClick={pressConfirm}
				aria-label="Zatwierdź"
			>
				<svg
					viewBox="0 0 24 24"
					width="36"
					height="36"
					fill="none"
					stroke="currentColor"
					strokeWidth="4"
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true"
				>
					<path d="m4 13 5.5 5.5L20 6.5" />
				</svg>
			</button>
		</div>
	)
}
