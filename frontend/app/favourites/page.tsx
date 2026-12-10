import type { Metadata } from "next";
import { FavouriteList } from "./favourite-list";

export const metadata: Metadata = { title: "Favourites · Atlas", robots: { index: false } };

export default function FavouritesPage() {
  return <FavouriteList />;
}
