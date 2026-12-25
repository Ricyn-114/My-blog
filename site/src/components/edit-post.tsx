import Link from "next/link";
import { PenLine } from "lucide-react";
import { editablePosts } from "@/server/owner";
import s from "./owner-tools.module.css";

export async function EditPost({slug,inList=false}:{slug:string;inList?:boolean}){
  const draft=(await editablePosts()).get(slug);
  if (!draft) return null;
  return <div className={inList?s.quick:"mb-5"}>
    <Link className={s.edit} href={"/write/"+draft.id} prefetch={false}>
      <PenLine size={15}/>{draft.changed?"继续编辑草稿":"编辑文章"}
    </Link>
  </div>;
}
