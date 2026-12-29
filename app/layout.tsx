import "./globals.css";
export const metadata = {
  title: "Ambra — Ristorante",
  description:
    "Walk through our lakeside dining room, browse the Italian menu and request a table.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
