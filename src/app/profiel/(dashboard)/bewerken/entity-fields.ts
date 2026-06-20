export interface EntityField {
	name: string;
	label: string;
	type: "text" | "textarea" | "email" | "tel" | "url" | "urls" | "logo" | "images";
	maxLength?: number;
	group?: string;
	placeholder?: string;
}

export const ENTITY_FIELDS: Record<string, EntityField[]> = {
	business: [
		{ name: "name", label: "Bedrijfsnaam", type: "text", group: "Bedrijfsgegevens" },
		{ name: "kvk", label: "KvK-nummer", type: "text", group: "Bedrijfsgegevens" },
		{ name: "btw", label: "BTW-nummer", type: "text", group: "Bedrijfsgegevens" },
		{ name: "street", label: "Straat + huisnummer", type: "text", group: "Adres" },
		{ name: "postalCode", label: "Postcode", type: "text", group: "Adres" },
		{ name: "city", label: "Plaats", type: "text", group: "Adres" },
		{ name: "province", label: "Provincie", type: "text", group: "Adres" },
		{ name: "contactPerson", label: "Contactpersoon", type: "text", group: "Contact" },
		{ name: "email", label: "E-mail", type: "email", group: "Contact" },
		{ name: "phone", label: "Telefoon", type: "tel", group: "Contact" },
		{ name: "website", label: "Website", type: "url", group: "Contact" },
		{
			name: "shortDescription",
			label: "Korte omschrijving",
			type: "text",
			maxLength: 140,
			group: "Profiel",
		},
		{ name: "longDescription", label: "Omschrijving", type: "textarea", group: "Profiel" },
		{ name: "logoUrl", label: "Logo", type: "logo", group: "Media" },
		{
			name: "imageUrls",
			label: "Afbeeldingen",
			type: "images",
			group: "Media",
		},
	],
	association: [
		{ name: "description", label: "Beschrijving", type: "textarea" },
		{ name: "url", label: "Website", type: "url" },
		{ name: "location", label: "Locatie", type: "text" },
		{ name: "contactName", label: "Contactpersoon", type: "text" },
		{ name: "contactPhone", label: "Telefoon", type: "tel" },
		{ name: "logoUrl", label: "Logo", type: "logo" },
	],
	gemeente: [
		{ name: "description", label: "Beschrijving", type: "textarea" },
		{ name: "website", label: "Website", type: "url" },
		{ name: "contactName", label: "Contactpersoon", type: "text" },
		{ name: "contactPhone", label: "Telefoon", type: "tel" },
		{ name: "logoUrl", label: "Logo", type: "logo" },
	],
};
