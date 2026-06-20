import nodemailer from "nodemailer";

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT) || 587;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

export const EMAIL_FROM =
	process.env.EMAIL_FROM ?? "Ondernemen in de Kempen <noreply@ondernemenindekempen.nl>";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
	if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

	if (!transporter) {
		transporter = nodemailer.createTransport({
			host: SMTP_HOST,
			port: SMTP_PORT,
			secure: SMTP_PORT === 465,
			auth: { user: SMTP_USER, pass: SMTP_PASS },
		});
	}
	return transporter;
}

export function isEmailConfigured(): boolean {
	return Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);
}

export { getTransporter };
