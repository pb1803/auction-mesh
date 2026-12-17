import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "AuctionMesh — Real-time Auction Engineering",
  description: "C++-powered real-time auction orchestration and intelligent squad building."
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
