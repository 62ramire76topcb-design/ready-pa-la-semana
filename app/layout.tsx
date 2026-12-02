import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sabor Meals | Comida rica. Semana resuelta.",
  description:
    "Meal prep semanal en Charlotte NC. Comidas tradicionales, saludables y personalizadas listas para llevar. Menu de la semana y pedidos a tu gusto.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
