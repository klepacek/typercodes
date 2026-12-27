import { GhostRaceView } from "@/components/GhostRaceView";

export const dynamic = "force-dynamic";

export default async function GhostRacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GhostRaceView resultId={id} />;
}
