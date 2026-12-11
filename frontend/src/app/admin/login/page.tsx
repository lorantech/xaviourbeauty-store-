import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};


import ClientPage from "./ClientPage";

export default function Page() {
  return <ClientPage />;
}
