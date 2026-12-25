import { getWork } from "@/server/public";
import { WorkDetail } from "../work-view";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: (await getWork((await params).slug)).work.title };
}

export default async function Project({ params }: Props) {
  const { work, doc } = await getWork((await params).slug);
  return <WorkDetail work={work} doc={doc} />;
}
