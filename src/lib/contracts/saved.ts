import { z } from "zod";
/** The browser names a plan it was given; it can never submit plan content. */
export const SavePlanRequestSchema = z.strictObject({
  planId: z.uuid(),
  optionId: z.string().regex(/^[a-z_-]{1,120}$/),
});
export const SavePlanResponseSchema = z.strictObject({ id: z.uuid() });
export const SavedPlanIdSchema = z.uuid();
export const EmptyActionSchema = z.strictObject({});
