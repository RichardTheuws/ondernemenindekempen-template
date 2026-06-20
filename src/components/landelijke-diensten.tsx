const diensten = [
	{
		name: "KvK Eindhoven",
		description: "Inschrijven, wijzigen en advies",
		address: "J.F. Kennedylaan 2, Eindhoven",
		phone: "088-585 2222",
		website: "https://www.kvk.nl",
	},
	{
		name: "Belastingdienst",
		description: "BTW, inkomstenbelasting, toeslagen",
		address: "Karel de Grotelaan 4, Eindhoven",
		phone: "0800-0443",
		website: "https://www.belastingdienst.nl",
	},
	{
		name: "RVO",
		description: "Subsidies, financiering en regelgeving",
		phone: "088-042 42 42",
		website: "https://www.rvo.nl",
	},
	{
		name: "UWV Eindhoven",
		description: "Werknemersverzekeringen en arbeidsmarkt",
		address: "Boschdijk 20, Eindhoven",
		phone: "088-898 92 94",
		website: "https://www.uwv.nl",
	},
	{
		name: "Ondernemersplein",
		description: "Centraal portaal voor ondernemers",
		website: "https://ondernemersplein.overheid.nl",
	},
	{
		name: "Brainport Eindhoven",
		description: "Innovatie-ecosysteem en MKB-ondersteuning",
		phone: "040-751 24 24",
		website: "https://brainporteindhoven.com",
	},
];

export default function LandelijkeDiensten() {
	return (
		<div className="rounded-lg border border-gray-200 bg-white p-6">
			<h3 className="mb-4 text-lg font-semibold text-gray-900">
				Landelijke diensten voor ondernemers
			</h3>
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{diensten.map((d) => (
					<div key={d.name} className="rounded-md bg-gray-50 p-3">
						<a
							href={d.website}
							target="_blank"
							rel="noopener noreferrer"
							className="text-sm font-semibold text-[#0C7ABF] hover:underline"
						>
							{d.name}
						</a>
						<p className="mt-0.5 text-xs text-gray-500">{d.description}</p>
						{d.address && <p className="mt-1 text-xs text-gray-600">{d.address}</p>}
						{d.phone && <p className="text-xs text-gray-600">Tel: {d.phone}</p>}
					</div>
				))}
			</div>
		</div>
	);
}
