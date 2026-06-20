// Brand Style Guide — Ondernemen in de Kempen
// Rich, warm, painterly visual identity inspired by Dutch Golden Age masters
// Reference: theuws.nl — Rembrandt/Vermeer lighting, atmospheric depth

export const BRAND = {
	style: [
		"rich oil painting style",
		"warm golden hour lighting",
		"atmospheric depth with subtle haze",
		"detailed textures and fine brushwork",
		"Dutch Golden Age inspired composition",
		"warm earthy color palette: amber, burnt sienna, forest green, cream, gold",
		"cinematic framing with depth of field",
		"inviting and professional atmosphere",
	].join(", "),
	negativePrompt: [
		"text",
		"letters",
		"words",
		"writing",
		"watermark",
		"logo",
		"signature",
		"flat design",
		"minimalist",
		"clipart",
		"cartoon",
		"anime",
		"3D render",
		"neon colors",
		"plastic",
		"stock photo",
		"generic",
		"low quality",
		"blurry",
		"ugly",
		"deformed hands",
		"extra fingers",
	].join(", "),
	model: "fal-ai/flux-pro/v1.1" as const,
	imageSize: {
		hero: { width: 1344, height: 768 },
		thumbnail: { width: 768, height: 768 },
	},
} as const;

const KEMPEN_SCENE_ELEMENTS = [
	"purple heather moorland",
	"pine forests",
	"sandy paths",
	"red brick farmhouses",
	"church tower in the distance",
	"gentle rolling landscape",
	"autumn birch trees",
	"small canal with reflections",
	"warm evening sky",
].join(", ");

const CATEGORY_SCENES: Record<string, string> = {
	ondernemen:
		"a confident entrepreneur standing at the doorway of their workshop overlooking the Kempen countryside at golden hour, tools and plans visible inside",
	starten:
		"dawn breaking over a quiet Dutch village square in the Kempen, morning light hitting the cobblestones and shop fronts, feeling of new beginnings and potential",
	team: "a small team of craftspeople gathered around a large oak table in a warm Brabant workshop, collaborating over their work, natural daylight streaming through tall windows",
	regio:
		"panoramic view of the Kempen landscape at golden hour: purple heather in the foreground, pine forest midground, village with church tower in the distance, dramatic warm sky",
	financien:
		"an accountant's office in a historic Kempen building, leather-bound ledgers and modern laptop on a warm wooden desk, afternoon light through leaded glass windows",
	juridisch:
		"a notary's study in a stately Brabant house, important documents spread on a mahogany desk, brass lamp casting warm light, bookshelves filled with law volumes",
	marketing:
		"a busy Kempen village market day seen from above, colorful market stalls, people gathering and connecting, warm sunlight creating long shadows",
	vastgoed:
		"a charming red-brick commercial building on a tree-lined Kempen village street, warm afternoon light, window displays showing thriving businesses inside",
	subsidies:
		"a lush Kempen landscape with a modern greenhouse and traditional farmhouse side by side, symbolizing innovation and tradition, warm golden light",
	digitaal:
		"a modern workspace blending traditional Brabant warmth with digital innovation — a wooden desk with a glowing laptop, brass and copper tech elements, warm ambient lighting through leaded glass windows overlooking the Kempen",
	ai: "a warm Kempen workshop where old and new meet — a craftsman's oak desk with a softly glowing terminal and holographic neural-network diagrams hovering subtly in the warm amber air, brass instruments and leather-bound books side by side with modern devices, a view through leaded glass windows onto heather moorland at golden hour, atmosphere of quiet collaboration between human and machine",
};

const EVENT_SCENES: Record<string, string> = {
	netwerkborrel:
		"entrepreneurs gathered for evening drinks in a warm Brabant café with exposed brick walls, candlelight reflecting off wine glasses, animated conversation, intimate atmosphere",
	workshop:
		"a praktische workshop in a bright atelier space with large windows overlooking Kempen countryside, participants engaged in creative work, warm natural light",
	lezing:
		"an inspiring speaker presenting in a beautifully restored Kempen farmhouse converted to event space, attentive audience, warm overhead lighting creating a cozy atmosphere",
	markt:
		"a bustling outdoor market on a Kempen village square, autumn morning light, vendor stalls with warm awnings, church tower rising behind the scene",
	overig:
		"a professional gathering in a warm Dutch meeting space with characteristic brick architecture, people in engaged conversation, warm ambient lighting",
};

export const PROMPT_TEMPLATES = {
	article: (title: string, category: string) => {
		const scene = CATEGORY_SCENES[category] ?? CATEGORY_SCENES.ondernemen;
		return `${BRAND.style}. Scene: ${scene}. This illustration accompanies an article titled "${title}". Richly detailed, atmospheric, no text no letters no words in the image. ${KEMPEN_SCENE_ELEMENTS} as environmental details where fitting.`;
	},

	event: (title: string, eventType: string) => {
		const scene = EVENT_SCENES[eventType] ?? EVENT_SCENES.overig;
		return `${BRAND.style}. Scene: ${scene}. This illustration accompanies a business event: "${title}". Warmly lit, inviting, capturing the energy of professional networking. No text no letters no words in the image.`;
	},

	gemeente: (name: string) => {
		return `${BRAND.style}. A beautiful panoramic landscape painting of the Dutch/Belgian municipality of ${name} in the Kempen region. Show characteristic local elements: ${KEMPEN_SCENE_ELEMENTS}. Warm golden hour lighting, atmospheric perspective, feeling of community and belonging. Richly detailed with fine textures. A place you would want to live and work. No text no letters no words in the image.`;
	},

	association: (name: string, section: string) => {
		const context =
			section === "koepel"
				? "a prestigious regional business alliance in an elegant meeting room, large windows overlooking Kempen countryside"
				: section === "bni"
					? "a dynamic morning networking breakfast with professionals exchanging business cards in a bright modern space"
					: section.includes("jong")
						? "young ambitious entrepreneurs brainstorming together in a creative co-working space with industrial-warm interior"
						: section === "vrouwen"
							? "professional women networking confidently in an elegant Brabant venue with warm atmospheric lighting"
							: section === "toerisme" || section === "winkeliers"
								? "a charming Kempen village high street with inviting shop fronts, hanging flower baskets and warm evening light"
								: "local business owners gathering in a warm Brabant meeting hall, engaged discussion, community spirit";
		return `${BRAND.style}. Scene: ${context}. This represents the association "${name}". Square composition, warm and inviting, richly detailed. No text no letters no words in the image.`;
	},

	category: (name: string) => {
		return `${BRAND.style}. A richly detailed scene representing the business category "${name}" in the Dutch Kempen region. Warm golden lighting, atmospheric depth, characteristic Dutch-Brabant architecture and landscape elements. Square composition. No text no letters no words in the image.`;
	},
};
