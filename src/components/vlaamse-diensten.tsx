const diensten = [
	{
		name: "KBO (Kruispuntbank van Ondernemingen)",
		description: "Ondernemingsnummer, inschrijving en wijzigingen",
		website: "https://kbopub.economie.fgov.be",
	},
	{
		name: "VLAIO",
		description: "Vlaams Agentschap Innoveren & Ondernemen — subsidies en advies",
		phone: "1700",
		website: "https://www.vlaio.be",
	},
	{
		name: "FOD Financien",
		description: "Belastingen, BTW en fiscale verplichtingen",
		phone: "02-572 57 57",
		website: "https://financien.belgium.be",
	},
	{
		name: "VDAB",
		description: "Werk, opleiding en loopbaanbegeleiding",
		phone: "0800-30 700",
		website: "https://www.vdab.be",
	},
	{
		name: "1819 Vlaanderen",
		description: "Gratis informatielijn voor ondernemers",
		phone: "1819",
		website: "https://www.1819.vlaanderen.be",
	},
	{
		name: "Voka Kempen",
		description: "Kamer van Koophandel — netwerk en belangenbehartiging",
		address: "Grote Markt 44, Turnhout",
		website: "https://www.voka.be/kempen",
	},
	{
		name: "Unizo",
		description: "Vereniging voor zelfstandige ondernemers en KMO's",
		phone: "078-35 11 80",
		website: "https://www.unizo.be",
	},
];

export default function VlaamseDiensten() {
	return (
		<div className="rounded-lg border border-gray-200 bg-white p-6">
			<h3 className="mb-4 text-lg font-semibold text-gray-900">
				Vlaamse en federale diensten voor ondernemers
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
