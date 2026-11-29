import "server-only";

import type { Prisma } from "@/generated/prisma/client";

/** A package's images, poster first: admin order, then upload time. */
export const PACKAGE_IMAGE_ORDER = [
  { sortOrder: "asc" },
  { createdAt: "asc" },
  { id: "asc" },
] satisfies Prisma.ImageOrderByWithRelationInput[];
