"use client";

import Link from "next/link";
import { useRef, useState, useTransition, useEffect, type FormEvent } from "react";
import { ArrowRight, FilePenLine, ImagePlus, LogOut, PenLine, X } from "lucide-react";
import { signOut } from "@/app/admin/actions";
import { listDrafts, saveProfile, visitorView } from "@/app/owner-actions";
import type { ProfileData } from "@/server/owner";
import s from "./owner-tools.module.css";

const avatarDefault = "/local-preview/avatar-320.webp";
const backgroundDefault = "/local-preview/sky-1440.webp";
const media = (id: string, fallback: string) => id ? "/media/" + id : fallback;
type Mode = "profile" | "background" | "about" | "drafts";

export function EditTrigger({mode,data}: { mode: Exclude<Mode,"drafts">; data:ProfileData }) {
  const [open,setOpen]=useState(false);
  return <><button className={mode==="background"?s.change:s.edit} type="button"
    onClick={()=>setOpen(true)}>
    {mode==="background"?<ImagePlus size={16}/>:<PenLine size={15}/>}
    {{profile:"编辑资料",background:"换背景",about:"编辑介绍"}[mode]}
  </button>{open&&<Settings mode={mode} data={data} close={()=>setOpen(false)}/>}</>;
}

export function ReturnToOwner() {
  const [pending,start] = useTransition();
  return <button className={s.back} disabled={pending} onClick={()=>start(()=>visitorView(false))}>
    返回站长模式 <ArrowRight size={16}/>
  </button>;
}

function Settings({data,mode,close}: {data:ProfileData; mode: Mode; close:()=>void}) {
  const [pending,start] = useTransition();
  const [drafts,setDrafts] = useState<Awaited<ReturnType<typeof listDrafts>>|null>(null);
  const [error,setError] = useState("");
  const [file,setFile] = useState<File|null>(null);
  const [preview,setPreview] = useState("");
  const [reset,setReset] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const background = mode==="background";
  const imageField = background?"background":"avatar";
  const defaultImg = background?backgroundDefault:avatarDefault;
  const url = preview || (reset?defaultImg:media(data[imageField],defaultImg));

  useEffect(()=>{
    const dialog=modal.current!;
    dialog.showModal();
    if(mode==="drafts") listDrafts().then(setDrafts).catch(()=>setError("无法读取草稿，请重新登录后再试。"));
    return ()=>dialog.close();
  },[mode]);
  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview)},[preview]);

  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    for (const [key,value] of Object.entries(data)) if(!form.has(key)) form.set(key,String(value));
    if(reset) form.set(imageField,"");
    setError("");
    start(async()=>{
      try {
        if(file){
          const upload = new FormData();
          upload.set("file",file);
          const response = await fetch("/admin/upload",{method:"POST",body:upload});
          const result = await response.json();
          if(!response.ok || !result.id) { setError(result.error || "上传失败"); return; }
          form.set(imageField,result.id);
        }
        const message=await saveProfile(form);
        if(message) setError(message); else close();
      } catch { setError("未能确认保存结果，请检查登录状态和网络。"); }
    });
  }
  return <dialog ref={modal} className={s.modal} aria-labelledby="owner-heading" onCancel={e=>{e.preventDefault();if(!pending)close()}}>
    <div className={s.top}><h2 id="owner-heading">{{profile:"编辑资料",background:"首页背景",drafts:"草稿箱",about:"编辑介绍"}[mode]}</h2>
      <button type="button" disabled={pending} onClick={close} aria-label="关闭"><X size={19}/></button>
    </div>
    {mode==="drafts"?<>
      {!drafts&&!error&&<p>正在读取草稿…</p>}
      {drafts?.length===0&&<p>还没有草稿。写下的文章会自动保存在这里。</p>}
      {drafts?.map(d=><Link key={d.id} href={"/write/"+d.id} className={s.draft}>
        <span>{d.title}</span><small>{d.state} · {d.date}</small>
      </Link>)}
      <div className={s.row}><Link href="/admin?view=drafts">管理全部稿件</Link><Link className={s.save} href="/write/new">新建文章</Link></div>
    </>:<form onSubmit={submit}>
      <fieldset disabled={pending}>
      {mode!=="about"&&<>
        <div className={s.pick}>
          <div className={background?s.bg:s.portrait} style={{backgroundImage:'url("'+url+'")'}} />
          <label className={s.choose}>{background?"选择图片":"更换头像"}
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={background?"选择背景图片":"选择头像"}
              onChange={e=>{
                const selected=e.target.files?.[0];e.target.value="";
                if(!selected)return;
                if(!["image/jpeg","image/png","image/webp"].includes(selected.type)||selected.size>8388608){
                  setError("请选择 8 MB 以内的 JPG、PNG 或 WebP 图片。");return;
                }
                setError(""); setFile(selected); setReset(false); setPreview(URL.createObjectURL(selected));
              }}/>
          </label>
          {(data[imageField]||preview)&&!reset&&<button type="button" onClick={()=>{setPreview("");setFile(null);setReset(true);setError("")}}>恢复默认</button>}
        </div>
      </>}
      {mode==="profile"&&<>
        <label>昵称<input name="name" maxLength={20} required defaultValue={data.name}/></label>
        <label>签名<input name="bio" maxLength={60} defaultValue={data.bio}/></label>
      </>}
      {mode==="about"&&<>
        <label>关于我<textarea name="intro" maxLength={3000} rows={7} defaultValue={data.intro}/></label>
        <label>关于这个小站<textarea name="site" maxLength={2000} rows={4} defaultValue={data.site}/></label>
      </>}
      <p>保存后访客就能看到修改。</p>
      <div className={s.row}><button type="button" onClick={close}>取消</button>
        <button className={s.save} type="submit">{pending?"保存中…":"保存修改"}</button></div>
      </fieldset>
    </form>}
    {error&&<p role="alert">{error}</p>}
  </dialog>;
}

export function OwnerTools({data}: {data:ProfileData}) {
  const [mode,setMode] = useState<Mode|null>(null);
  const [pending,start] = useTransition();
  const menu=useRef<HTMLDivElement>(null);
  return <div className={s.tools}>
    <Link className={s.write} href="/write/new" aria-label="写文章"><PenLine size={16}/><span>写文章</span></Link>
    <button className={s.avatar} style={{backgroundImage:'url("'+media(data.avatar,avatarDefault)+'")'}}
      popoverTarget="owner-menu" aria-label="站长菜单" title="站长菜单" />
    <div className={s.menu} id="owner-menu" ref={menu} popover="auto" onClick={()=>menu.current?.hidePopover()}>
      <small>{data.name} · 站长模式</small>
      <button onClick={()=>setMode("drafts")}><FilePenLine size={16}/>草稿箱</button>
      <button onClick={()=>setMode("profile")}>修改资料</button>
      <Link href="/admin">写作室</Link>
      <Link href="/guestbook">管理留言</Link>
      <button disabled={pending} onClick={()=>start(()=>visitorView(true))}>以访客身份查看</button>
      <form action={signOut}><button><LogOut size={15}/>退出登录</button></form>
    </div>
    {mode&&<Settings data={data} mode={mode} close={()=>setMode(null)}/>}
  </div>;
}
