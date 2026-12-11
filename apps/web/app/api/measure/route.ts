import { latestMeasurement, runMeasurement } from "@/lib/measure-service";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  try {
    return Response.json(await latestMeasurement() ?? { message: "No locked measurement yet." });
  } catch {
    return Response.json({ error: "Could not verify the latest measurement." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const secret = process.env.KEEPER_SECRET;
  if (!secret) return Response.json({ error: "Measurement endpoint disabled." }, { status: 404 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const result = await runMeasurement();
    if (!result) return Response.json({ error: "Measurement in progress or started within ten minutes." }, { status: 429 });
    return Response.json(result, { status: result.persisted ? 201 : 502 });
  } catch {
    return Response.json({ error: "Could not lock the measurement." }, { status: 502 });
  }
}
