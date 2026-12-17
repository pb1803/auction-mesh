"use client";
import { useEffect,useState,type FormEvent } from "react";
import { ArrowRight,Check,ChevronRight,Gavel,Globe2,LockKeyhole,Radio,Sparkles,Trophy,Users,Wallet } from "lucide-react";
import { Wordmark,ThemeToggle } from "@/components/auction/wordmark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
type Props={
 busy:boolean;error:string;
 onEnter:(input:{mode:"create"|"join";displayName:string;teamName:string;roomCode?:string})=>Promise<boolean>;
};

export function EntryScreen({busy,error,onEnter}:Props){
 const [mode,setMode]=useState<"create"|"join">("create");
 const [displayName,setDisplayName]=useState("");
 const [teamName,setTeamName]=useState("");
 const [roomCode,setRoomCode]=useState("");

 useEffect(()=>{
  const code=new URLSearchParams(window.location.search).get("join");
  if(code){setMode("join");setRoomCode(code.toUpperCase().slice(0,8));}
 },[]);
 const submit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  void onEnter({mode,displayName,teamName,roomCode});
 };

 return <div className="min-h-screen overflow-hidden bg-background text-foreground">
  <div className="pointer-events-none absolute -top-44 -right-36 size-[540px] rounded-full bg-indigo-300/15 blur-[110px] dark:bg-indigo-400/10"/>
  <header className="relative z-10 mx-auto flex max-w-[1360px] items-center justify-between px-5 py-6 sm:px-10 lg:px-14">
   <Wordmark/>
   <div className="flex items-center gap-3">
    <Badge variant="outline" className="hidden sm:inline-flex"><span className="inline-block size-1.5 rounded-full bg-orange-500"/> C++ ENGINE • REAL-TIME</Badge>
    <ThemeToggle/>
   </div>
  </header>

  <main className="relative z-10 mx-auto grid min-h-[calc(100vh-155px)] max-w-[1360px] items-center gap-12 px-5 pb-14 pt-6 sm:px-10 lg:grid-cols-[minmax(0,1.1fr)_430px] lg:gap-16 lg:px-14 lg:pt-0">
   <div className="min-w-0">
    <Badge className="mb-7 border-0 bg-[#eeeaff] text-[#5b4bc8] dark:bg-indigo-500/15 dark:text-indigo-200">
     <Sparkles size={12}/> THE LIVE AUCTION STUDIO
    </Badge>
    <h1 className="max-w-[720px] font-display text-[clamp(43px,5.25vw,78px)] font-extrabold leading-[1.06] tracking-[-.074em]">
     The draft is yours.<br/><span className="relative inline-block text-[#6252ec] dark:text-[#ad9dff]">Make it count.<span className="absolute bottom-0 left-0 h-[4px] w-[82%] -rotate-1 rounded-full bg-[#ff865b] opacity-85"/></span>
    </h1>
    <p className="mt-7 max-w-[545px] text-base leading-[1.8] text-muted-foreground sm:text-lg">
     A modern command center for live team auctions. Invite your league, outbid rivals and build the highest-value squad — in real time.
    </p>

    <div className="mt-9 grid max-w-[570px] grid-cols-3 gap-3">
     <FeatureNumber number="08" label="Franchises" icon={<Users size={16}/>}/>
     <FeatureNumber number="01" label="Shared auction" icon={<Radio size={16}/>}/>
     <FeatureNumber number="∞" label="Possibilities" icon={<Trophy size={16}/>}/>
    </div>

    <div className="relative mt-10 max-w-[580px] rounded-[24px] border border-[#e0dafa] bg-card p-4 shadow-[0_30px_85px_rgba(59,50,112,.09)] dark:border-[#33345b] sm:p-5">
     <div className="flex items-center justify-between px-1 pb-4">
      <div className="flex items-center gap-2 text-[11px] font-bold tracking-[.13em] text-muted-foreground"><span className="size-2 rounded-full bg-[#ff875a] shadow-[0_0_0_4px_rgba(255,135,90,.14)]"/> IN-APP EXPERIENCE</div>
      <div className="flex gap-1"><span className="size-2 rounded-full bg-[#d7d5e4]"/><span className="size-2 rounded-full bg-[#d7d5e4]"/><span className="size-2 rounded-full bg-[#d7d5e4]"/></div>
     </div>
     <div className="overflow-hidden rounded-2xl bg-[#171a3a] text-white">
      <div className="relative min-h-[180px] overflow-hidden p-6 sm:min-h-[215px]">
       <div className="absolute -right-12 -top-14 size-64 rounded-full border-[40px] border-[#5552ab]/35"/>
       <div className="absolute bottom-[-85px] right-[-10px] size-52 rounded-full bg-[#655ef6]/60 blur-[55px]"/>
       <Badge variant="outline" className="relative border-white/20 text-white/75">PLAYER ON THE BLOCK</Badge>
       <div className="relative z-10 mt-5 flex items-end justify-between gap-2">
        <div><p className="text-xs font-semibold text-[#c3c2e8]">All-rounder • Rating 94</p><h3 className="mt-2 font-display text-[31px] font-extrabold tracking-[-.06em] sm:text-[35px]">Kabir Shah</h3><p className="mt-2 text-xs text-[#c4c4e6]">Bidding starts at 120 credits</p></div>
        <div className="stage-preview-avatar grid size-24 shrink-0 place-items-center rounded-full border-2 border-white/15 bg-[#544feb] font-display text-3xl font-extrabold shadow-xl sm:size-28 sm:text-4xl">KS</div>
       </div>
      </div>
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 border-t border-white/10 bg-white/5 p-4 sm:p-5">
       <div><p className="text-[10px] font-bold tracking-[.12em] text-[#b9badd]">CURRENT LEADING BID</p><div className="mt-1 flex items-baseline gap-2"><strong className="font-display text-2xl font-extrabold">280</strong><span className="text-xs text-[#babbe1]">credits</span></div></div>
       <span className="rounded-xl bg-[#ff875a] px-4 py-3 text-xs font-extrabold text-[#1d1a35]">PLACE BID <ArrowRight size={13} className="ml-1 inline"/></span>
      </div>
     </div>
     <p className="mt-3 text-center text-[10px] text-muted-foreground">Illustrative interface preview · Fictional athletes · Virtual credits</p>
    </div>
   </div>

   <Card className="entry-form-card relative z-10 border-[#e5e4f2] p-6 shadow-[0_28px_90px_rgba(43,39,96,.095)] dark:border-border sm:p-8">
    <div className="mb-7 flex items-start justify-between">
     <div className="flex size-12 items-center justify-center rounded-2xl bg-[#f0edff] text-primary dark:bg-indigo-500/15"><Gavel size={23}/></div>
     <Badge variant="subtle"><LockKeyhole size={11}/> PRIVATE ROOMS</Badge>
    </div>
    <h2 className="font-display text-2xl font-extrabold tracking-[-.055em]">Enter the auction.</h2>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">Your room. Your franchise. Your next great pick.</p>

    <div className="mt-7 grid grid-cols-2 rounded-xl bg-muted p-1" role="group" aria-label="Room action">
     {(["create","join"] as const).map(item=><button key={item} type="button" onClick={()=>setMode(item)} className={cn(
      "rounded-lg px-4 py-3 text-xs font-bold transition-all",
      mode===item?"bg-card text-foreground shadow-sm":"text-muted-foreground hover:text-foreground"
     )}>{item==="create"?"Create a room":"Join a room"}</button>)}
    </div>
    <form className="mt-6 space-y-4" onSubmit={submit}>
     {mode==="join"&&<label className="block space-y-2">
      <span className="text-xs font-bold text-foreground">Invite code</span>
      <input required autoComplete="off" maxLength={8} placeholder="E.g. 4C3AE21B" value={roomCode}
       onChange={e=>setRoomCode(e.target.value.toUpperCase())} className="form-input font-mono uppercase tracking-widest"/>
     </label>}
     <label className="block space-y-2"><span className="text-xs font-bold text-foreground">Your name</span>
      <input required minLength={2} maxLength={70} value={displayName} onChange={e=>setDisplayName(e.target.value)}
       autoComplete="given-name" className="form-input" placeholder="What should we call you?"/>
     </label>
     <label className="block space-y-2"><span className="text-xs font-bold text-foreground">Franchise name</span>
      <input required minLength={2} maxLength={70} value={teamName} onChange={e=>setTeamName(e.target.value)}
       className="form-input" placeholder="e.g. Mumbai Meteors"/>
     </label>
     {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
     <Button type="submit" className="mt-1 w-full" size="lg" disabled={busy}>
      {busy?"Connecting to auction…":mode==="create"?"Launch my auction":"Join this auction"}
      {busy?<span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/>:<ArrowRight size={17}/>}
     </Button>
    </form>
    <div className="mt-6 flex items-center gap-2 border-t border-border pt-5 text-xs leading-5 text-muted-foreground"><Check size={16} className="shrink-0 text-indigo-500"/> No registration required. Your session is private to this browser tab.</div>
   </Card>
  </main>
  <footer className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-6 text-[10px] font-bold tracking-[.14em] text-muted-foreground sm:px-10 lg:px-14">
   <span>AUCTIONMESH © 2026</span><span className="flex items-center gap-1.5"><Globe2 size={13}/> BUILT FOR REAL-TIME STRATEGY <ChevronRight size={13}/></span>
  </footer>
 </div>;
}
function FeatureNumber({number,label,icon}:{number:string;label:string;icon:React.ReactNode}){
 return <div className="rounded-2xl border border-border bg-card/65 px-4 py-4">
  <span className="flex items-center gap-2 text-[#776ae8]">{icon}<span className="font-display text-[25px] font-extrabold tracking-[-.055em] text-foreground">{number}</span></span>
  <p className="mt-1 text-[11px] font-semibold text-muted-foreground">{label}</p>
 </div>;
}
