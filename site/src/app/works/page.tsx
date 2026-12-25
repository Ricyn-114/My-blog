import { PageBanner } from "@/components/page-banner";
import { WithProfile } from "@/components/profile";
import { getWorks } from "@/server/public";
import { WorkList } from "./work-view";

export const metadata = { title: "作品" };

export const dynamic = "force-dynamic";

export default async function Works() {
  return <>
    <PageBanner title="作品" />
    <WithProfile>
      <WorkList items={await getWorks()} />
    </WithProfile>
  </>;
}
