import { ricyn } from "../work";
import { notFound } from "next/navigation";
import { showExamples } from "@/server/public";
import { WorkDetail } from "../work-view";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return (await showExamples()) ? { title: ricyn.title } : {};
}

export default async function Ricyn() {
  if (!(await showExamples())) notFound();
  return <WorkDetail work={ricyn} />;
}
