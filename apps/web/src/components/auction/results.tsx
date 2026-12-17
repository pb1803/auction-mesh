"use client";
import { ArrowRight,ArrowUpRight,BarChart3,Check,Copy,Download,Gavel,Medal,Share2,Sparkles,Star,Target,Trophy,Users,Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardHeader,CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { credits,initials } from "@/lib/utils";
import type { Player,Snapshot,Team } from "@/lib/types";

type Standing={
 team:Team;players:Player[];score:number;spent:number;average:number;
};
export function ResultsBoard({snapshot,myTeamId}:{snapshot:Snapshot;myTeamId?:string}){
 const standings:Standing[]=snapshot.teams.map(team=>{
  const players=snapshot.players.filter(p=>p.sold&&p.teamId===team.id);
  const score=players.reduce((sum,p)=>sum+p.performanceScore,0);
  return {team,players,score,spent:1000-team.budget,average:players.length?Math.round(score/players.length):0};
 }).sort((a,b)=>b.score-a.score||b.players.length-a.players.length||b.team.budget-a.team.budget||a.team.name.localeCompare(b.team.name));
 const finalized=snapshot.phase==="complete";
 const leader=standings[0];
 const purchases=snapshot.events.filter(e=>e.kind==="sold").map(e=>{
  const player=snapshot.players.find(p=>p.id===e.playerId);
  const team=snapshot.teams.find(t=>t.id===e.teamId);
  return {...e,player,team};
 }).filter(x=>x.player);
 const topSale=[...purchases].sort((a,b)=>b.amount-a.amount)[0];
 const bestValue=[...purchases].filter(x=>x.amount>0).sort((a,b)=>
  (b.player?.performanceScore??0)/b.amount-(a.player?.performanceScore??0)/a.amount
 )[0];
 const totalSale=purchases.reduce((sum,x)=>sum+x.amount,0);
 const topScore=Math.max(1,...standings.map(x=>x.score));

 const exportCsv=()=>{
  const rows=[
   ["Rank","Franchise","Players","Simulated roster score","Average rating","Credits spent","Credits remaining"],
   ...standings.map((x,index)=>[
    String(index+1),x.team.name,String(x.players.length),String(x.score),
    String(x.average),String(x.spent),String(x.team.budget)
   ])
  ];
  const csv=rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(",")).join("\r\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;
  a.download="auctionmesh-results-"+snapshot.roomCode+".csv";
  document.body.appendChild(a);a.click();a.remove();
  URL.revokeObjectURL(url);
  toast.success("Standings exported as CSV");
 };
 const share=async()=>{
  const text=[
   (finalized?"FINAL":"LIVE")+" AUCTIONMESH STANDINGS — "+snapshot.roomCode,
   ...standings.map((x,index)=>String(index+1)+". "+x.team.name+
      " | "+x.score+" pts | "+x.players.length+" players | "+x.team.budget+" credits left"),
   "Virtual credits · Fictional players · https://auction-mesh.vercel.app"
  ].join("\n");
  try{await navigator.clipboard.writeText(text);toast.success("League standings copied");}
  catch{toast.error("Clipboard unavailable; use Export CSV instead.");}
 };

 return <div className="space-y-5">
  <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#272759] via-[#302e73] to-[#554abe] p-6 text-white shadow-[0_20px_55px_rgba(48,43,127,.15)] sm:p-9">
   <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full border-[60px] border-white/10"/>
   <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
    <div className="max-w-[540px]">
     <Badge variant="outline" className="border-white/25 text-white/80"><Trophy size={13}/>{finalized?"AUCTION COMPLETED":"LIVE STANDINGS"}</Badge>
     <h2 className="mt-5 font-display text-3xl font-extrabold leading-tight tracking-[-.06em] sm:text-4xl">{finalized?"The final standings are in.":"The race to the top is on."}</h2>
     <p className="mt-3 max-w-md text-sm leading-6 text-[#cecaf4]">
      {finalized?"Every sold player, franchise budget and team score is recorded in PostgreSQL.": "These are provisional rankings based on current simulated squad ratings. More bidding can change the order."}
     </p>
    </div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20" onClick={()=>void share()}><Share2 size={15}/> Share</Button><Button className="bg-white text-[#383178] shadow-none hover:bg-[#eceaff]" onClick={exportCsv}><Download size={15}/> Export CSV</Button></div>
   </div>
   {leader&&leader.score>0&&<div className="relative z-10 mt-8 flex flex-wrap items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-5 sm:gap-6">
    <div className="grid size-16 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 font-display text-xl font-extrabold"><Trophy size={28}/></div>
    <div className="flex-1"><p className="text-[10px] font-extrabold tracking-[.13em] text-[#d8d3ff]">{finalized?"TOP-RANKED FRANCHISE":"CURRENT LEADER"}</p><p className="mt-1 font-display text-2xl font-extrabold tracking-[-.05em]">{leader.team.name}</p><p className="mt-1 text-xs text-[#d9d5f9]">{leader.players.length} players · {credits(leader.spent)} credits invested</p></div>
    <div className="text-right"><strong className="font-display text-3xl font-extrabold">{leader.score}</strong><p className="text-[10px] font-bold tracking-[.08em] text-[#d4cff7]">SIMULATED POINTS</p></div>
   </div>}
  </div>

  <div className="grid gap-3 sm:grid-cols-3">
   <ResultMetric icon={<Gavel size={18}/>} label="COMPLETED SALES" value={String(purchases.length)} sub="Players acquired by teams"/>
   <ResultMetric icon={<Wallet size={18}/>} label="TOTAL CREDITS PAID" value={credits(totalSale)} sub="Across all franchise purchases"/>
   <ResultMetric icon={<Users size={18}/>} label="RANKED FRANCHISES" value={String(standings.length)} sub="Compared by roster performance"/>
  </div>

  <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,.9fr)]">
   <Card>
    <CardHeader className="flex flex-row items-center justify-between"><div><p className="label-kicker">LEAGUE LEADERBOARD</p><CardTitle className="mt-2">Squad strength ranking</CardTitle><p className="mt-2 text-xs text-muted-foreground">Total simulated performance points of acquired players.</p></div><Badge variant="subtle">{finalized?"FINAL":"PROVISIONAL"}</Badge></CardHeader>
    <CardContent className="space-y-3">
     {standings.map((row,index)=><div key={row.team.id} className={"rounded-xl border px-4 py-4 "+(row.team.id===myTeamId?"border-[#c9c2ff] bg-[#f8f6ff] dark:border-[#544b94] dark:bg-indigo-500/10":"border-border bg-card")}>
      <div className="flex items-center gap-3">
       <div className={"grid size-9 shrink-0 place-items-center rounded-xl font-display text-sm font-extrabold "+(index===0?"bg-[#fff0dd] text-[#b47724]":index===1?"bg-[#eeeff6] text-[#727491]":index===2?"bg-[#ffede8] text-[#bc785d]":"bg-muted text-muted-foreground")}>{String(index+1).padStart(2,"0")}</div>
       <div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold">{row.team.name} {row.team.id===myTeamId&&<span className="ml-1 text-[9px] text-primary">YOU</span>}</p><p className="mt-1 text-[10px] text-muted-foreground">{row.players.length} players · {credits(row.team.budget)} credits left</p></div>
       <div className="text-right"><strong className="font-display text-base font-extrabold">{row.score}</strong><p className="text-[10px] text-muted-foreground">pts</p></div>
      </div>
      <Progress className="mt-3 h-1.5" value={row.score/topScore*100} indicatorClassName={index===0?"bg-[#ff9c6d]":"bg-[#7464e9]"}/>
     </div>)}
    </CardContent>
   </Card>

   <div className="space-y-5">
    <Card>
     <CardHeader><p className="label-kicker">AUCTION HIGHLIGHTS</p><CardTitle className="mt-2">Notable acquisitions</CardTitle></CardHeader>
     <CardContent className="space-y-4">
      {topSale?<div className="rounded-xl bg-[#f4f1ff] p-4 dark:bg-indigo-500/10"><div className="mb-2 flex items-center gap-2 text-primary"><Trophy size={16}/><span className="text-[10px] font-extrabold tracking-[.1em]">HIGHEST WINNING BID</span></div><strong className="block text-sm font-extrabold">{topSale.player?.name}</strong><p className="mt-1 text-xs text-muted-foreground">{topSale.team?.name} · {credits(topSale.amount)} credits</p></div>:<p className="rounded-xl bg-muted p-4 text-xs leading-6 text-muted-foreground">Once a player is sold, the highest purchase will appear here.</p>}
      {bestValue?<div className="rounded-xl bg-[#fff5ee] p-4 dark:bg-orange-500/10"><div className="mb-2 flex items-center gap-2 text-[#c97d50]"><Sparkles size={16}/><span className="text-[10px] font-extrabold tracking-[.1em]">BEST RATING PER CREDIT</span></div><strong className="block text-sm font-extrabold">{bestValue.player?.name}</strong><p className="mt-1 text-xs text-muted-foreground">Rating {bestValue.player?.performanceScore} · {credits(bestValue.amount)} credits</p></div>:null}
      <p className="text-[11px] leading-5 text-muted-foreground">Awards are calculated from fictional player ratings and settled bid amounts. They do not represent real match performance.</p>
     </CardContent>
    </Card>
    <Card>
     <CardHeader><p className="label-kicker">TRANSPARENCY</p><CardTitle className="mt-2">Reproducible results</CardTitle></CardHeader>
     <CardContent><p className="text-xs leading-6 text-muted-foreground">Rankings are computed from the same PostgreSQL-backed players and teams visible to every participant. Export a CSV to inspect the numbers or share the current league table.</p></CardContent>
    </Card>
   </div>
  </div>
 </div>;
}
function ResultMetric({label,value,sub,icon}:{label:string;value:string;sub:string;icon:React.ReactNode}){
 return <Card className="p-5"><div className="flex items-center justify-between"><p className="label-kicker">{label}</p><span className="text-primary">{icon}</span></div><strong className="mt-4 block font-display text-[28px] font-extrabold tracking-[-.06em]">{value}</strong><p className="mt-1 text-[11px] text-muted-foreground">{sub}</p></Card>;
}
