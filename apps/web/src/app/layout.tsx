import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
 title:"AuctionMesh — Real-time Auction Studio",
 description:"The operating system for live cricket auctions. Multiplayer bidding, strategy and intelligent squad building.",
 openGraph:{title:"AuctionMesh",description:"Draft smarter. Bid live. Build champions."}
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en" suppressHydrationWarning><body className="font-sans antialiased"><ThemeProvider>{children}</ThemeProvider></body></html>;
}
