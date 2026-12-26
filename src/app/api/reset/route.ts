import { resetDb } from "@/lib/store";

export const POST = () => Response.json(resetDb());
