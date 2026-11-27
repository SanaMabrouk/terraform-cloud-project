import { createPhone, listPhones, validateNewPhone } from "@/lib/phones";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    return Response.json(await listPhones(), { headers });
  } catch (err) {
    console.error("[api/phones] list failed:", (err as Error).message);
    return Response.json({ error: "Database unreachable" }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400, headers });
  }

  const result = validateNewPhone(body);
  if (!result.ok) {
    return Response.json({ errors: result.errors }, { status: 400, headers });
  }

  try {
    const phone = await createPhone(result.value);
    return Response.json(phone, { status: 201, headers });
  } catch (err) {
    console.error("[api/phones] insert failed:", (err as Error).message);
    return Response.json({ error: "Could not save the phone, database unreachable" }, { status: 503, headers });
  }
}
