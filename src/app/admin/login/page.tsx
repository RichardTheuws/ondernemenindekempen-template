import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
	title: "Inloggen | Admin",
	robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
	return (
		<div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
			<div className="w-full max-w-sm">
				<h1 className="mb-8 text-center text-2xl font-bold text-gray-900">Admin Login</h1>
				<Suspense>
					<LoginForm />
				</Suspense>
			</div>
		</div>
	);
}
