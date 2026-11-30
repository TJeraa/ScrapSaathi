import type { Metadata } from "next";
import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/source-sans-3";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-gurmukhi";
import "../src/styles.css";
import "../src/yard.css";

export const metadata: Metadata = { title: "ScrapSaathi · Your yard", description: "Your voice ledger for scrap purchases, deliveries and payments." };

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en" data-mantine-color-scheme="light"><body>
    <MantineProvider forceColorScheme="light" theme={{
      primaryColor: "yardOrange",
      primaryShade: 7,
      colors: { yardOrange: ["#fff5ec", "#ffedde", "#ffdabd", "#ffc395", "#ffa25c", "#ee8238", "#d56720", "#b74c0d", "#953b08", "#77330d"] },
      defaultRadius: "md",
      fontFamily: "var(--font-body)",
      headings: { fontFamily: "var(--font-heading)" },
    }}>{children}</MantineProvider>
  </body></html>;
}
