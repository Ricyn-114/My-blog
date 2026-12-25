"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AudioLines, Play, Pause, SkipForward, X } from "lucide-react";
import { tracks } from "@/preview/content";
import { Blossom, Sprig } from "./marks";

function Vinyl() {
  return <span className="vinyl" aria-hidden="true">
    <span className="label">
      <svg viewBox="-22 -22 44 44"><Blossom /></svg>
    </span>
    <svg className="arm" viewBox="0 0 84 84" fill="none">
      <circle cx="75" cy="10" r="6.5" fill="#c4c0bd" stroke="#494457" />
      <circle cx="75" cy="10" r="4.3" fill="#77727b" stroke="#fffcf9" />
      <path d="M75 9L79 40Q80 45 76 51L71 58" stroke="#302d3b" strokeWidth="5" />
      <path d="M75 9L79 40Q80 45 76 51L71 58" stroke="#ded9d6" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M74 10L78 40Q79 45 75 51L71 58" stroke="white" />
      <path d="M74 53L69 61" stroke="#eee5dc" strokeWidth="6" />
      <path d="M69 61L68 63" stroke="#ed90a4" strokeWidth="4" />
    </svg>
  </span>;
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2,"0");
}

type AudioRef = RefObject<HTMLAudioElement | null>;

function Transport({ audio, duration, seek }: { audio: AudioRef; duration: number; seek: (time: number) => void }) {
  const [time, setTime] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = audio.current!;
    const sync = () => {
      setTime(el.currentTime);
      setReady(el.readyState > 0 && !el.error);
    };
    sync();
    const events = ["timeupdate", "loadedmetadata", "error", "emptied"];
    events.forEach(name => el.addEventListener(name, sync));
    return () => events.forEach(name => el.removeEventListener(name, sync));
  }, [audio]);
  return <div className="transport">
    <time>{clock(time)}</time>
    <input type="range" aria-label="播放进度" aria-valuetext={clock(time)}
      min={0} max={duration} step={0.1} value={time}
      disabled={!ready}
      style={{ "--progress": Math.min(time / duration * 100,100) + "%" } as React.CSSProperties}
      onChange={event => {
        const value = event.target.valueAsNumber;
        seek(value);
        setTime(value);
      }} />
    <time>{clock(Math.round(duration))}</time>
  </div>;
}

export function Player() {
  const panel = useRef<HTMLDialogElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"待播放" | "加载中" | "正在播放" | "已暂停" | "播放失败">("待播放");
  const playing = status === "正在播放";
  const active = playing || status === "加载中";
  const error = status === "播放失败";

  // 唱片跟随音频时钟。暂停、拖动和从后台回来时不必重新计算起点。
  useEffect(() => {
    const el = audio.current;
    if (!el || !player.current) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const labels = player.current.querySelectorAll<HTMLElement>(".label");
    let frame = 0;
    function paint() {
      cancelAnimationFrame(frame);
      if (!el || motion.matches) return;
      const angle = (el.currentTime / 3.8) % 1;
      labels.forEach(label => { label.style.transform = "rotate(" + angle + "turn)"; });
      if (playing) frame = requestAnimationFrame(paint);
    }
    paint();
    el.addEventListener("seeked", paint);
    motion.addEventListener("change", paint);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("seeked", paint);
      motion.removeEventListener("change", paint);
    };
  }, [playing, index]);

  if (!tracks.length) return null;

  function play(i: number) {
    const el = audio.current;
    if (!el) return;
    const attempt = ++request.current;
    setStatus("加载中");
    if (el.getAttribute("src") !== tracks[i].src || el.error) {
      el.pause();
      setIndex(i);
      el.src = tracks[i].src;
    }
    el.play().catch(reason => {
      if (attempt === request.current && reason.name !== "AbortError") {
        setStatus("播放失败");
      }
    });
  }
  function toggle() {
    const el = audio.current;
    if (!el || el.paused || el.error) return play(index);
    ++request.current;
    el.pause();
  }
  const next = () => play((index + 1) % tracks.length);
  function seek(seconds: number) {
    if (audio.current) audio.current.currentTime = seconds;
  }
  const track = tracks[index];
  const Control = active ? Pause : Play;
  return <div className={"player" + (playing ? " playing" : "")} ref={player} data-track={index}>
    <audio ref={audio} preload="none"
      onPlaying={e => { if (!e.currentTarget.paused) setStatus("正在播放"); }}
      onPause={e => {
        const el = e.currentTarget;
        if (el.paused && !el.ended && !el.error) setStatus("已暂停");
      }}
      onWaiting={e => { if (!e.currentTarget.paused) setStatus("加载中"); }}
      onEnded={next} onError={e => {
        if (e.currentTarget.error) setStatus("播放失败");
      }} />
    <button className="music-open" aria-label="打开歌单" aria-haspopup="dialog" aria-expanded={open}
      title={playing ? "正在播放 · " + track.title : "打开歌单"}
      onClick={() => {
        panel.current?.showModal();
        control.current?.focus({ preventScroll: true });
        setOpen(true);
      }}>
      <Vinyl />
      {error && <span className="error-dot" role="status"><span className="sr-only">播放失败，请切歌</span></span>}
    </button>
    <dialog ref={panel} aria-label="音乐试听" className="playlist" onClose={() => setOpen(false)}
      onClick={e => { if (e.target === e.currentTarget) panel.current?.close(); }}>
      <div className="deck">
        <div className="deck-heading">
          <h2><Sprig />歌单</h2>
          <button onClick={next} aria-label="下一首"><SkipForward size={18} fill="currentColor" /></button>
          <button onClick={() => panel.current?.close()} aria-label="关闭歌单"><X size={20} /></button>
        </div>
        <div className="deck-body">
          <button ref={control} className="machine" onClick={toggle} aria-label={active ? "暂停音乐" : "播放音乐"}>
            <Vinyl />
            <span className="keycap"><Control size={16} fill="currentColor" /></span>
            <span className="lamp" />
          </button>
          <div className="now"><strong>{track.title}</strong>{status}</div>
        </div>
        {error && <p role="alert">暂时无法播放，请重试或切歌。</p>}
        {open && <Transport key={track.src} audio={audio} duration={track.duration} seek={seek} />}
        <div className="songs">
          {tracks.map((song, i) => <button key={song.src} className="track" aria-current={i === index}
            onClick={() => i === index ? toggle() : play(i)}>
            {i === index && playing ? <AudioLines size={17} /> : <span className="track-number">{String(i+1).padStart(2,"0")}</span>}
            <span className="song-title">{song.title}</span>
            <time>{clock(Math.round(song.duration))}</time>
            {i === index && active ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          </button>)}
        </div>
      </div>
    </dialog>
  </div>;
}
