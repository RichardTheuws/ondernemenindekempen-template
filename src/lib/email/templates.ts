const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

/**
 * Shared HTML email wrapper — gray-scale design matching Theuws Design System.
 */
export function wrapTemplate(content: string, options?: { unsubscribeToken?: string }): string {
	const unsubscribeLink = options?.unsubscribeToken
		? `<p style="margin-top: 24px;"><a href="${SITE_URL}/nieuwsbrief/afmelden?token=${options.unsubscribeToken}" style="color: #9CA3AF; font-size: 12px;">Afmelden voor de nieuwsbrief</a></p>`
		: "";

	return `<!DOCTYPE html>
<html lang="nl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin: 0; padding: 0; background-color: #F9FAFB; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F9FAFB; padding: 32px 16px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width: 480px; background-color: #FFFFFF; border-radius: 8px; border: 1px solid #E5E7EB;">
<tr><td style="padding: 24px 24px 0;">
  <h1 style="margin: 0 0 4px; font-size: 16px; font-weight: 700; color: #111827;">Ondernemen in de Kempen</h1>
  <div style="height: 1px; background: #E5E7EB; margin: 16px 0;"></div>
</td></tr>
<tr><td style="padding: 0 24px 24px;">
  ${content}
</td></tr>
<tr><td style="padding: 16px 24px; border-top: 1px solid #E5E7EB; background-color: #F9FAFB; border-radius: 0 0 8px 8px;">
  <p style="margin: 0; font-size: 12px; color: #9CA3AF;">
    <a href="${SITE_URL}" style="color: #9CA3AF;">ondernemenindekempen.nl</a> — Gratis bedrijvengids voor de Kempen
  </p>
  <p style="margin: 8px 0 0; font-size: 11px; color: #9CA3AF; line-height: 1.5;">
    Deze site en onze berichten worden deels met AI opgesteld en altijd door Richard Theuws gecontroleerd.
    <a href="${SITE_URL}/over-ai" style="color: #9CA3AF;">Zo werkt dat</a>.
  </p>
  ${unsubscribeLink}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/**
 * Replace {{variable}} placeholders in a template string.
 */
export function renderVariables(template: string, variables: Record<string, string>): string {
	let result = template;
	for (const [key, value] of Object.entries(variables)) {
		result = result.replaceAll(`{{${key}}}`, value);
	}
	return result;
}
