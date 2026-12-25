import { RaceRoom } from "@/components/RaceRoom";

export default async function RaceRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <RaceRoom code={code.toUpperCase()} />;
}
