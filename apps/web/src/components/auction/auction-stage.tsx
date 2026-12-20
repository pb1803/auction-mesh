"use client";
import { useEffect,useMemo,useState,type FormEvent } from "react";
import { ArrowRight,ArrowUpRight,CircleDollarSign,Clock3,Gavel,Minus,Plus,Radio,ShieldCheck,Sparkles,Target,TimerReset,Trophy,Users,Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog,DialogContent,DialogTitle,DialogDescription,DialogTrigger } from "@/components/ui/dialog";
import { credits,initials } from "@/lib/utils";
import { ROLE_LABEL,type Snapshot,type Team } from "@/lib/types";

type Props={
 snapshot:Snapshot;myTeam?:Team;isHost:boolean;busy:boolean;
 onBid:(amount:number)=>Promise<boolean>;
 onClose:()=>Promise<boolean>;onFinish:()=>Promise<boolean>;
 onBrowse:()=>void;onInvite:()=>void;
};
export function AuctionStage({snapshot,myTeam,isHost,busy,onBid,onClose,onFinish,onBrowse,onInvite}:Props){
 const player=snapshot.players.find(p=>p.id===snapshot.activePlayerId);
 const leader=snapshot.teams.find(t=>t.id===snapshot.leaderTeamId);
 const current=snapshot.leadingBid;
 const [clock,setClock]=useState(()=>Date.now());
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),250);return ()=>clearInterval(timer)},[]);
 const remaining=snapshot.lotDeadline?Math.max(0,Math.ceil((Date.parse(snapshot.lotDeadline)-clock)/1000)):null;
 const expired=remaining===0;
 const minimum=leader?current+10:player?.basePrice??0;
 const soldCount=snapshot.players.filter(x=>x.auctioned).length;
 const canBid=!!(player&&!expired&&myTeam&&myTeam.id!==leader?.id&&myTeam.playerIds.length<11&&myTeam.budget>=minimum);
 const isDone=snapshot.phase==="complete";
 const leadChanges=snapshot.events.filter(event=>event.kind==="bid_accepted").length;

 return <Card className="overflow-hidden">
  <div className="stage-banner relative overflow-hidden">
   <div className="stage-orb stage-orb-one"/>
   <div className="stage-orb stage-orb-two"/>
   <div className="relative z-10 flex items-start justify-between gap-3 px-6 pt-6 sm:px-8 sm:pt-7">
    <div className="flex items-center gap-3">
     <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold tracking-[.14em] text-white"><span className="size-1.5 animate-pulse rounded-full bg-[#ff986e]"/> {isDone?"COMPLETED":"AUCTION FLOOR"}</span>
     <span className="hidden font-mono text-[10px] tracking-[.12em] text-indigo-200 sm:inline">LOT {String(soldCount+(player?1:0)).padStart(2,"0")}</span>
     {player&&remaining!==null&&<span role="timer" aria-live="off" className={"rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold "+(remaining<=10?"bg-[#ff866b] text-[#201c3b]":"bg-white/10 text-white")}>
      {String(Math.floor(remaining/60)).padStart(2,"0")}:{String(remaining%60).padStart(2,"0")}
     </span>}
    </div>
    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#c7c7ec]"><Radio size={15}/> {snapshot.teams.length} franchises</div>
   </div>

   {player?<div className="relative z-10 grid min-h-[265px] grid-cols-[minmax(0,1fr)_120px] items-center gap-2 px-6 pb-6 pt-7 sm:grid-cols-[1fr_190px] sm:px-9 sm:pt-9">
    <div className="min-w-0">
     <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[.09em] text-indigo-100">{ROLE_LABEL[player.role]}</span>
      <span className="rounded-full bg-[#ff8b64]/20 px-3 py-1 text-[10px] font-bold text-[#ffb69c]">RATING {player.performanceScore}</span>
     </div>
     <p className="mt-8 text-[11px] font-bold uppercase tracking-[.2em] text-[#b6b6e7]">Currently on the block</p>
     <h2 className="mt-2 max-w-[450px] font-display text-[clamp(27px,3.1vw,47px)] font-extrabold leading-[1.12] tracking-[-.065em] text-white">{player.name}</h2>
     <p className="mt-3 text-xs font-semibold text-[#b9bae3]">Starting price <span className="font-bold text-white">{credits(player.basePrice)}</span> credits</p>
    </div>
    <div className="stage-avatar-shell relative">
     <div className="absolute -inset-5 rounded-full border border-white/10"/>
     <div className="absolute -inset-2 rounded-full border border-white/20"/>
     <div className="stage-avatar relative grid aspect-square place-items-center overflow-hidden rounded-[30%] border border-white/20 bg-gradient-to-br from-[#a2a0ff] via-[#615fe8] to-[#3e418a] font-display text-4xl font-extrabold tracking-[-.1em] text-white shadow-[0_25px_65px_rgba(0,0,0,.2)] sm:text-6xl">
      <span className="absolute -right-9 top-0 size-32 rounded-full bg-white/15 blur-2xl"/><span className="relative">{initials(player.name)}</span>
     </div>
    </div>
   </div>:<div className="relative z-10 flex min-h-[265px] flex-col items-center justify-center px-6 py-8 text-center sm:min-h-[290px]">
    <div className="mb-5 flex size-16 items-center justify-center rounded-[22px] border border-white/20 bg-white/10 text-white"><Gavel size={27}/></div>
    <h2 className="font-display text-2xl font-extrabold tracking-[-.05em] text-white sm:text-3xl">
     {isDone?"The hammer has fallen.":snapshot.phase==="lobby"?"The arena is almost ready.":"Next player. Next opportunity."}
    </h2>
    <p className="mt-3 max-w-[385px] text-sm leading-6 text-[#c4c6e9]">
     {isDone?"Review your rosters, auction results and franchise standings.":snapshot.phase==="lobby"?"Invite at least one other franchise. The host can then nominate the first player.":isHost?"Select the next available athlete from the player market.":"The host will nominate the next athlete shortly."}
    </p>
    <Button variant="secondary" size="sm" className="mt-6 bg-white text-[#35306d] hover:bg-[#f0ecff]" onClick={snapshot.phase==="lobby"?onInvite:onBrowse}>
     {snapshot.phase==="lobby"?"Invite participants":"Explore player market"} <ArrowRight size={15}/>
    </Button>
   </div>}
  </div>

  <div className="grid gap-5 px-6 py-6 sm:grid-cols-[minmax(0,1fr)_minmax(210px,.84fr)] sm:gap-8 sm:px-8">
   <div className="space-y-2">
    <p className="label-kicker">CURRENT HIGHEST BID</p>
    <div className="flex items-baseline gap-2">
     <span className="font-display text-[clamp(36px,4vw,52px)] font-extrabold leading-none tracking-[-.07em] text-foreground">{credits(current)}</span>
     <span className="text-sm font-semibold text-muted-foreground">credits</span>
    </div>
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
     {leader?<><Trophy size={15} className="text-orange-500"/> <b className="text-foreground">{leader.name}</b> leads the bidding</>:<><Target size={15}/> Waiting for the opening bid</>}
    </div>
    <div className="mt-5 grid max-w-sm grid-cols-2 gap-3 border-t border-border pt-4">
     <div><p className="label-kicker">MINIMUM NEXT BID</p><strong className="mt-1 block font-display text-lg font-extrabold">{player?credits(minimum):"—"}</strong></div>
     <div><p className="label-kicker">BIDS PLACED</p><strong className="mt-1 block font-display text-lg font-extrabold">{leadChanges}</strong></div>
    </div>
   </div>
   <div className="flex flex-col justify-center gap-3 rounded-2xl border border-border bg-[#fafafe] p-4 dark:bg-[#22243c] sm:p-5">
    <div className="flex items-center justify-between gap-3">
     <div><p className="label-kicker">YOUR FRANCHISE</p><p className="mt-1 max-w-[175px] truncate text-sm font-extrabold text-foreground">{myTeam?.name??"Loading…"}</p></div>
     <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#ece9ff] text-[#6655dc] dark:bg-indigo-500/15"><Wallet size={20}/></div>
    </div>
    <div className="flex items-baseline gap-1"><strong className="font-display text-2xl font-extrabold tracking-[-.05em]">{credits(myTeam?.budget??0)}</strong><span className="text-xs text-muted-foreground">available credits</span></div>
    <Button size="lg" className="w-full" disabled={!canBid||busy} onClick={()=>void onBid(minimum)}>
     <Gavel size={17}/> Place bid · {player?credits(minimum):"—"}
    </Button>
    <BidDialog minBid={minimum} maxBid={myTeam?.budget??0} disabled={!canBid||busy} onBid={onBid}/>
    {player&&leader?.id===myTeam?.id&&<p className="text-center text-[11px] font-semibold text-[#7b6cdb] dark:text-indigo-300">You have the highest bid.</p>}
   </div>
  </div>
  {isHost&&!isDone&&<div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-[#fdfcff] px-6 py-4 dark:bg-[#22243c] sm:px-8">
   <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><ShieldCheck size={15} className="text-[#6655dd]"/> You are the host — settlement is authoritative.</div>
   {player?<Button size="sm" variant="outline" disabled={busy} onClick={()=>void onClose()}><Gavel size={15}/> Close current lot</Button>:
    snapshot.phase==="bidding"?<Button size="sm" variant="outline" disabled={busy} onClick={()=>void onFinish()}><Trophy size={15}/> End auction</Button>:
    <Button size="sm" onClick={onBrowse}>Nominate first player <ArrowRight size={15}/></Button>}
  </div>}
 </Card>;
}

function BidDialog({minBid,maxBid,disabled,onBid}:{minBid:number;maxBid:number;disabled:boolean;onBid:(value:number)=>Promise<boolean>}){
 const [open,setOpen]=useState(false);
 const [amount,setAmount]=useState(minBid);
 useEffect(()=>setAmount(minBid),[minBid]);
 const valid=Number.isSafeInteger(amount)&&amount>=minBid&&amount<=maxBid;
 const submit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(!valid)return;
  void onBid(amount).then(ok=>{if(ok)setOpen(false);});
 };
 return <Dialog open={open} onOpenChange={setOpen}>
  <DialogTrigger asChild><Button variant="outline" size="sm" className="w-full" disabled={disabled}>Custom amount <ArrowUpRight size={15}/></Button></DialogTrigger>
  <DialogContent>
   <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-indigo-100 text-primary dark:bg-indigo-500/15"><CircleDollarSign size={23}/></div>
   <DialogTitle className="font-display text-2xl font-extrabold tracking-[-.055em]">Place a strategic bid.</DialogTitle>
   <DialogDescription className="mt-2 text-sm text-muted-foreground">Choose your bid in virtual credits. The auction engine validates your offer against the live room state.</DialogDescription>
   <form onSubmit={submit} className="mt-7 space-y-4">
    <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground"><span>Minimum</span><b className="text-foreground">{credits(minBid)}</b><span>Available</span><b className="text-foreground">{credits(maxBid)}</b></div>
    <label className="block space-y-2"><span className="text-xs font-bold">Your offer</span><input type="number" required min={minBid} max={maxBid} step={1} value={Number.isFinite(amount)?amount:""}
      onChange={e=>setAmount(Number(e.target.value))} className="form-input font-display text-xl font-extrabold"/></label>
    <div className="grid grid-cols-3 gap-2">{[10,25,50].map(add=><Button key={add} type="button" variant="outline" size="sm" disabled={amount+add>maxBid} onClick={()=>setAmount(old=>old+add)}>+{add}</Button>)}</div>
    {!valid&&<p className="text-xs text-rose-600">Bid must be between {credits(minBid)} and {credits(maxBid)} credits.</p>}
    <Button disabled={!valid} size="lg" type="submit" className="w-full">Submit offer <ArrowRight size={16}/></Button>
   </form>
  </DialogContent>
 </Dialog>;
}
