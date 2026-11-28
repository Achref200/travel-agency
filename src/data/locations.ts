export type RouteCategory = "airport" | "hotel" | "hospital" | "district" | "mall";

export type Route = {
  from: string;
  to: string;
  price: number;
  category: RouteCategory;
};

export const routeCategories: RouteCategory[] = [
  "airport",
  "hotel",
  "hospital",
  "district",
  "mall",
];
