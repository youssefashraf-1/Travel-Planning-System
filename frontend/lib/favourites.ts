export type FavouriteType = "hotel" | "itinerary";

export interface Favourite {
  type: FavouriteType;
  id: string;
  title: string;
  subtitle: string;
  photoUrl?: string;
  available: boolean;
  savedAt: string;
}

export const favouritePath = (f: Pick<Favourite, "type" | "id">) => (f.type === "hotel" ? `/hotels/${f.id}` : `/explore/${f.id}`);
