import { NextResponse } from "next/server";

// Gedeelde HTML-render helpers voor de herzienings-flow.
// Eén klein bestand zodat /api/profiel/herziening/bevestigen en /intrekken
// dezelfde stijl/structuur kunnen hergebruiken.

export const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

export function htmlPage(title: string, body: string, status = 200): NextResponse {
	const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Ondernemen in de Kempen</title>
  <style>
    body { margin: 0; padding: 0; background: #FAFAF8; font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #333; }
    .container { max-width: 560px; margin: 64px auto; padding: 40px; background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
    h1 { font-size: 22px; color: #111; margin: 0 0 16px; }
    p { font-size: 15px; line-height: 1.6; color: #555; margin: 0 0 16px; }
    .btn { display: inline-block; background: #0C7ABF; color: #fff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; margin-top: 8px; border: 0; cursor: pointer; font-family: inherit; }
    .btn:hover { background: #0a6aa3; }
    .btn-danger { background: #b91c1c; }
    .btn-danger:hover { background: #991b1b; }
    .btn-secondary { display: inline-block; background: transparent; color: #555; text-decoration: underline; padding: 12px 0; font-size: 14px; margin-top: 4px; margin-left: 16px; border: 0; cursor: pointer; font-family: inherit; }
    .biz-card { padding: 16px; background: #FDF8F3; border-radius: 8px; margin: 16px 0; border: 1px solid #e8dfd1; }
    .biz-name { font-weight: 600; color: #111; font-size: 16px; }
    .icon { font-size: 48px; margin-bottom: 16px; text-align: center; }
    .center { text-align: center; }
    .footer { font-size: 12px; color: #888; margin-top: 24px; text-align: center; }
  </style>
</head>
<body>
  <div class="container">${body}</div>
</body>
</html>`;
	return new NextResponse(html, {
		status,
		headers: { "Content-Type": "text/html; charset=utf-8" },
	});
}

export function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

export function invalidOrExpired(): NextResponse {
	return htmlPage(
		"Link ongeldig",
		`<div class="icon">⚠️</div>
		 <h1 class="center">Link ongeldig of verlopen</h1>
		 <p class="center">Deze herzienings-link is ongeldig, verlopen of al gebruikt. Herzienings-links zijn 30 dagen geldig en kunnen één keer worden gebruikt.</p>
		 <p class="center">Heb je vragen? Mail naar <a href="mailto:privacy@ondernemenindekempen.nl">privacy@ondernemenindekempen.nl</a></p>`,
	);
}
