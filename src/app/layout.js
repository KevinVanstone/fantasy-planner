import "./globals.scss";
import SiteHeader from "@/components/SiteHeader/SiteHeader";

export const metadata = {
  title: {
    default: "School's In Session",
    template: "%s | School's In Session"
  },
  description: "Open-data fantasy football draft analysis."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
