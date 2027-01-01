import { z } from "zod";
import { isAllowedLink } from "@/lib/security/links";

export const LinkSchema = z.strictObject({
  label: z.enum(["Open on BookMyShow", "Open on District", "Open on Swiggy Dineout", "Open in Maps", "Find where to watch", "Order on Swiggy", "Open on Swiggy", "Blinkit", "Instamart", "Open the full route"]),
  /** The last gate before the browser: no URL outside the allow-list can be serialised. */
  url: z.string().max(600).refine(isAllowedLink, "Link is not on the allow-list"),
});
export type PlanLink = z.infer<typeof LinkSchema>;
