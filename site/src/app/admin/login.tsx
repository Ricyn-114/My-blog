"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { useActionState, useState } from "react";
import { GlassEdge } from "@/components/scenery";
import { Theme } from "@/components/theme";
import { signIn } from "./actions";
import styles from "./login.module.css";

function Password({ setup, repeat = false }: { setup: boolean; repeat?: boolean }) {
  const [visible, setVisible] = useState(false);
  const name = repeat ? "确认密码" : "作者密码";
  return <div className={styles.field}>
    <LockKeyhole size={18} aria-hidden="true" />
    <input name={repeat ? "repeat" : "password"} aria-label={name} placeholder={repeat ? "再次输入密码" : setup ? "设置站长密码" : "站长密码"}
      type={visible ? "text" : "password"} autoComplete={setup ? "new-password" : "current-password"}
      required minLength={setup ? 15 : 1} maxLength={128} />
    <button type="button" aria-label={(visible ? "隐藏" : "显示") + name} onClick={() => setVisible(!visible)}>
      {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
    </button>
  </div>;
}

function Captcha({ pending, attempt }: { pending: boolean; attempt: number }) {
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  return <>
    <div className={styles.field}>
      <ShieldCheck size={18} aria-hidden="true" />
      <input key={version} name="captcha" aria-label="图片验证码" placeholder="图片验证码" required
        autoComplete="off" autoCapitalize="characters" spellCheck={false} pattern="[A-Za-z0-9]{4}" maxLength={4}
        title="请输入图片里的 4 位字母或数字，不区分大小写" />
      <button type="button" className={styles.refresh} aria-label="刷新图片验证码" title="换一张"
        disabled={pending || status === "loading"} onClick={() => {
          setStatus("loading");
          setVersion(v => v + 1);
        }}>
        {status === "error" ? "重新加载" : (
          // next/image with onError reassigns src on hydration, issuing a second challenge.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={version} src={`/admin/captcha?v=${attempt}-${version}`} alt="验证码" width={114} height={44}
            ref={image => {
              if (image?.complete) setStatus(image.naturalWidth ? "ready" : "error");
            }}
            onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
        )}
        <RefreshCw size={15} aria-hidden="true" />
      </button>
    </div>
    {status === "error" && <p role="alert">验证码加载失败，请稍后刷新。</p>}
  </>;
}

export function Login({ setup, unavailable = false, avatar = "" }: { setup: boolean; unavailable?: boolean; avatar?: string }) {
  const [state, action, pending] = useActionState(async (previous: { error: string; attempt: number }, form: FormData) => {
    const error = await signIn(previous.error, form);
    return { error, attempt: previous.attempt + 1 };
  }, { error: "", attempt: 0 });
  return <section className={styles.login}>
    <div className={styles.banner}>
      <div className={styles.bar}>
        <Link href="/" className="home-wordmark">ricyn</Link>
        <Theme />
      </div>
      <GlassEdge />
    </div>
    <div className={styles.content}>
      <Image unoptimized className={styles.avatar} src={avatar?"/media/"+avatar:"/local-preview/avatar-320.webp"} alt="" width={106} height={106} />
      <h1>{setup ? "设置站长密码" : "回到小站"}</h1>
      {unavailable ? <p>站长账号尚未在服务器上初始化。</p> : <form action={action}>
        <input type="hidden" name="mode" value={setup ? "setup" : "login"} />
        <Password setup={setup} />
        {setup ? <Password setup repeat /> : <Captcha key={state.attempt} attempt={state.attempt} pending={pending} />}
        {state.error && <p role="alert">{state.error}</p>}
        <button className={styles.submit} disabled={pending}>
          {pending ? "正在验证…" : setup ? "设置密码并进入" : "登录并返回首页"} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p>{setup ? "首次设置至少 15 个字符，请妥善保存密码。" : "验证码不区分大小写，点击图片可换一张。"}</p>
      </form>}
      <Link href="/" className={styles.visitor}>以访客身份浏览</Link>
    </div>
  </section>;
}
