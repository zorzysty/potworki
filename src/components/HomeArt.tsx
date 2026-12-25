// Decorative vector art shares the game's palette and stays available offline.
// Sceny sięgają krawędzi (slice), więc ważne detale trzymają się środka i dołu.
function Pine({
	x,
	y,
	s = 1,
	fill,
}: {
	x: number
	y: number
	s?: number
	fill: string
}) {
	return (
		<g transform={`translate(${x} ${y}) scale(${s})`}>
			<path d="M-3 0h6v8h-6Z" fill="#61505a" />
			<path d="m0-44 13 20H7l11 24h-36l11-24h-6Z" fill={fill} />
			<path d="m0-44 13 20H7L18 0H0Z" fill="#252e46" opacity=".16" />
		</g>
	)
}

export function HomeArt({
	kind,
}: {
	kind: "landscape" | "collection" | "village" | "map" | "achievements"
}) {
	if (kind === "landscape") {
		return (
			<svg
				className="home-landscape"
				viewBox="0 0 440 300"
				preserveAspectRatio="xMidYMax slice"
				aria-hidden="true"
			>
				<linearGradient id="home-sky" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#413575" />
					<stop offset=".45" stopColor="#6a5aa8" />
					<stop offset=".78" stopColor="#a897c9" />
				</linearGradient>
				<radialGradient id="home-glow">
					<stop offset="0" stopColor="#faf0d8" stopOpacity=".75" />
					<stop offset="1" stopColor="#eed3e4" stopOpacity="0" />
				</radialGradient>
				<linearGradient id="home-meadow" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#98cfae" />
					<stop offset="1" stopColor="#619082" />
				</linearGradient>
				<path d="M0 0h440v300H0Z" fill="url(#home-sky)" />
				<g fill="#ffe69b">
					<path d="m65 72 3 10 10 3-10 3-3 10-3-10-10-3 10-3Zm63-22 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
					<circle cx="28" cy="118" r="2.5" />
					<circle cx="104" cy="112" r="2.5" />
					<circle cx="306" cy="66" r="2.5" />
					<circle cx="412" cy="128" r="2.5" />
					<circle cx="330" cy="132" r="2" />
				</g>
				<circle cx="372" cy="88" r="27" fill="#f9f0d5" />
				<g fill="#ead9b4">
					<circle cx="363" cy="80" r="6" />
					<circle cx="381" cy="96" r="4.5" />
					<circle cx="383" cy="78" r="3" />
				</g>
				{/* dalekie góry — jaśniejsze, zlewają się z łuną zachodu */}
				<path
					d="M0 232 62 132l48 62 36-34 66 82 78-76 42 40 58-84 50 66v112H0Z"
					fill="#987eb7"
				/>
				<path
					d="m44 161 18-29 23 30-12 8-11-10-9 9Zm328-14 18-25 22 29-12 6-10-9-9 7Z"
					fill="#f6e9f4"
				/>
				<circle cx="220" cy="190" r="140" fill="url(#home-glow)" />
				{/* las na wzgórzach */}
				<path d="M0 226q62-34 128 4t104 6 96-12 112-10v86H0Z" fill="#574e85" />
				<Pine x={22} y={222} fill="#5f7d94" />
				<Pine x={52} y={217} s={1.25} fill="#63888f" />
				<Pine x={88} y={222} s={0.9} fill="#5f7d94" />
				<Pine x={352} y={224} s={0.95} fill="#5f7d94" />
				<Pine x={388} y={220} s={1.3} fill="#63888f" />
				<Pine x={424} y={222} fill="#5f7d94" />
				{/* łąka — przyjaciel stoi NA niej, nie na talerzu */}
				<path d="M0 244q110-22 220-16t220 10v62H0Z" fill="url(#home-meadow)" />
				<path
					d="M0 244q110-22 220-16t220 10"
					fill="none"
					stroke="#c6ebd0"
					strokeWidth="4"
				/>
				<ellipse
					cx="220"
					cy="258"
					rx="82"
					ry="10"
					fill="#3b5a5b"
					opacity=".4"
				/>
				<g fill="none" stroke="#ddf7e1" strokeWidth="3" strokeLinecap="round">
					<path d="m112 262 4-9 4 9m212-6 4-9 4 9M150 280l3-7 4 7m134 4 3-7 4 7" />
				</g>
				{/* muchomor i kwiaty na pierwszym planie */}
				<path d="M53 262h15l3 24H50Z" fill="#fbf3e5" />
				<path d="M33 266q2-28 28-28t28 28q-28 8-56 0Z" fill="#c87c8a" />
				<g fill="#fbf3e5">
					<circle cx="50" cy="253" r="4.5" />
					<circle cx="66" cy="247" r="3.5" />
					<circle cx="75" cy="259" r="4" />
				</g>
				<g fill="#edd38a">
					<circle cx="372" cy="262" r="5" />
					<circle cx="392" cy="276" r="5" />
					<circle cx="112" cy="282" r="4" />
				</g>
				<g fill="#e3b2c9">
					<circle cx="352" cy="280" r="5" />
					<circle cx="410" cy="260" r="4" />
				</g>
				<path
					d="M-4 304q-2-30 18-26 10-14 24 2 16-4 18 24Zm448 0q4-34-16-30-12-14-24 4-16-2-18 26Z"
					fill="#466866"
				/>
			</svg>
		)
	}
	return (
		<svg
			className="home-nav-art"
			viewBox="0 0 180 90"
			preserveAspectRatio="xMidYMax slice"
			fill="none"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			{kind === "collection" && (
				<>
					<path d="M0 70q90-22 180 0v20H0Z" fill="#7769a8" />
					{(
						[
							[46, 60, -14, "#edd38a", "#b79159"],
							[134, 60, 14, "#aad8c6", "#5a8676"],
							[90, 53, 0, "#dea5b8", "#a26175"],
						] as const
					).map(([x, y, rot, fill, line]) => (
						<g key={x} transform={`translate(${x} ${y}) rotate(${rot})`}>
							<rect
								x="-22"
								y="-29"
								width="44"
								height="60"
								rx="9"
								fill="#fffdf8"
								stroke="#574d89"
								strokeWidth="3"
							/>
							<path
								d="M-14 6q-3-16-1-26l7 6q8-4 16 0l7-6q2 10-1 26-14 8-28 0Z"
								fill={fill}
								stroke={line}
								strokeWidth="2.5"
							/>
							<g fill="#302a48">
								<circle cx="-5" cy="-4" r="2.6" />
								<circle cx="5" cy="-4" r="2.6" />
							</g>
							<path d="M-4 2q4 4 8 0" stroke="#302a48" strokeWidth="2" />
						</g>
					))}
				</>
			)}
			{kind === "village" && (
				<>
					<path d="M0 56q46-22 92-6t88-8v48H0Z" fill="#aed5ab" />
					<path d="M0 70q60-18 180 2v18H0Z" fill="#82b48f" />
					<Pine x={24} y={68} s={0.8} fill="#5d8974" />
					<Pine x={158} y={66} s={0.95} fill="#5d8974" />
					<Pine x={140} y={72} s={0.62} fill="#6c9c82" />
					<g strokeWidth="3">
						<path d="M66 44h48v34H66Z" fill="#fff2cc" stroke="#8c705d" />
						<path d="M100 26V12h9v20" fill="#b77e76" stroke="#895656" />
						<path d="m57 46 33-29 33 29Z" fill="#da9f8d" stroke="#99625f" />
						<path d="M83 78V62q7-9 14 0v16" fill="#8d73a3" stroke="#624d78" />
					</g>
					<g fill="#f0dca0" stroke="#8c705d" strokeWidth="2">
						<rect x="70" y="52" width="9" height="10" rx="2" />
						<rect x="101" y="52" width="9" height="10" rx="2" />
					</g>
					<path d="M85 78q-2 6-14 12h34q-7-6-7-12Z" fill="#f5e4bf" />
					<g fill="#fff">
						<circle cx="44" cy="78" r="2.5" />
						<circle cx="126" cy="82" r="2.5" />
						<circle cx="54" cy="84" r="2" />
					</g>
				</>
			)}
			{kind === "map" && (
				<>
					<path d="M0 62q90-12 180 0v28H0Z" fill="#6186ad" />
					<path
						d="M8 76q8-5 16 0t16 0m98 6q8-5 16 0t16 0"
						stroke="#d0e3ef"
						strokeWidth="3"
					/>
					<path d="M8 60q28-20 62 0-6 14-31 14T8 60Z" fill="#a47d5c" />
					<path d="M8 59q28-20 62 0-30 12-62 0Z" fill="#f1d5a2" />
					<path d="m24 56 15-26 16 26Z" fill="#deae8f" />
					<path d="m39 30 16 26H41Z" fill="#b9856d" />
					<path d="M104 52q32-24 68 0-6 17-34 17t-34-17Z" fill="#5d856d" />
					<path d="M104 51q32-24 68 0-34 13-68 0Z" fill="#aed5ab" />
					<Pine x={122} y={50} s={0.55} fill="#5d8974" />
					<path d="M148 49V22" stroke="#61505a" strokeWidth="3" />
					<path d="m149 21 18 6-18 8Z" fill="#c87c8a" />
					<path
						d="M56 58q16 26 40 12t28-14"
						stroke="#fff"
						strokeWidth="4"
						strokeDasharray="1 8"
					/>
				</>
			)}
			{kind === "achievements" && (
				<>
					<path
						d="M90 48 34 0h30Zm0 0L82 0h20Zm0 0 34-48h28Zm0 0L0 22v26Zm0 0 90-26v26Z"
						fill="#faf3cf"
						opacity=".6"
					/>
					<path d="M0 76q90-16 180 0v14H0Z" fill="#d79868" />
					<path
						d="M44 90V74q0-5 5-5h82q5 0 5 5v16Z"
						fill="#8b78c0"
						stroke="#574d89"
						strokeWidth="3"
					/>
					<path
						d="M72 20H58v9q0 17 21 17m29-26h14v9q0 17-21 17"
						stroke="#b48454"
						strokeWidth="6"
					/>
					<path
						d="M70 10h40v20q0 24-20 24T70 30Z"
						fill="#f0d589"
						stroke="#b48454"
						strokeWidth="3"
					/>
					<path d="M90 55v10m-13 3h26" stroke="#b48454" strokeWidth="7" />
					<path d="m90 18 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#fff" />
					<g fill="#fff">
						<path d="m32 40 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm116-10 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
					</g>
				</>
			)}
		</svg>
	)
}
