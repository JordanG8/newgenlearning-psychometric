import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { questionAssets } from "@/lib/db/schema";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/assets/[id]">,
) {
  const { id } = await context.params;
  const db = getDb();
  const [asset] = await db
    .select()
    .from(questionAssets)
    .where(eq(questionAssets.id, id));

  if (!asset) {
    return Response.json({ error: "Asset not found" }, { status: 404 });
  }

  const bytes = Buffer.from(asset.dataBase64, "base64");
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
