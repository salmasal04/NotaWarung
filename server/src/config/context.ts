import type { PrismaClient } from "../generated/prisma/client.js";
import type { ProductConfig } from "./loadConfig.js";

export interface AppContext {
  produk: string;
  fitur: ProductConfig["fitur"];
  prisma: PrismaClient;
  sessionSecret: string;
}
