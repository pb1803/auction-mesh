"use client";
import { ArrowUpRight,Check,ChevronRight,ShieldCheck,Users,Wallet } from "lucide-react";
import { Card,CardHeader,CardTitle,CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { credits,initials } from "@/lib/utils";
import type { Snapshot,Team } from "@/lib/types";
const SWATCHES=[
 "bg-[#edecff] text-[#5d50c9] dark:bg-indigo-500/10 dark:text-indigo-200",
 "bg-[#fff0e8] text-[#c45c3c] dark:bg-orange-500/10 dark:text-orange-200",
 "bg-[#e8f1ff] text-[#467bcb] dark:bg-blue-500/10 dark:text-blue-200",
 "bg-[#fff1e8] text-[#c27731] dark:bg-amber-500/10 dark:text-amber-200",
 "bg-[#f5eafb] text-[#9b62b9] dark:bg-fuchsia-500/10 dark:text-fuchsia-200",
 "bg-[#edf3fc] text-[#667dac] dark:bg-slate-500/10 dark:text-slate-200",
 "bg-[#ffe8ef] text-[#b45c87] dark:bg-pink-500/10 dark:text-pink-200",
 "bg-[#e9eafd] text-[#6771ae] dark:bg-violet-500/10 dark:text-violet-200"
];
export function TeamIdentity({team,index=0,size="md"}:{team:Team;index?:number;size?:"md"|"lg"}){
 return <span className={"inline-flex shrink-0 items-center justify-center rounded-xl font-display font-extrabold "+(size==="lg"?"size-14 text-lg":"size-10 text-sm")+" "+SWATCHES[index%SWATCHES.length]}>{initials(team.name)}</span>;
}
export function FranchiseStandings({snapshot,me,onViewAll,onlineTeams=[]}:{snapshot:Snapshot;me?:string;onViewAll?:()=>void;onlineTeams?:string[]}){
 return <Card className="min-w-0">
  <CardHeader className="flex flex-row items-center justify-between">
   <div><p className="label-kicker">LEAGUE OVERVIEW</p><CardTitle className="mt-2">Franchise standings</CardTitle></div>
   <Badge variant="outline"><Users size={12}/>{snapshot.teams.length} / 8</Badge>
  </CardHeader>
  <CardContent className="space-y-2">
   {snapshot.teams.map((team,index)=><div key={team.id} className="group flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-3 transition-colors hover:border-border hover:bg-muted/50">
    <TeamIdentity team={team} index={index}/>
    <div className="min-w-0 flex-1"><div className="flex items-center gap-2">
     <p className="flex min-w-0 items-center gap-2 truncate text-xs font-bold">{team.name}
     {onlineTeams.includes(team.id)&&<span aria-label="Online" title="Recently active" className="size-1.5 shrink-0 rounded-full bg-[#7463f3]"/>}</p>
     {team.id===me&&<span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[9px] font-extrabold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-200">YOU</span>}
    </div>
     <p className="mt-1 text-[11px] text-muted-foreground">{team.playerIds.length} / 11 rostered</p>
     <Progress className="mt-2 h-1" value={team.playerIds.length/11*100}/>
    </div>
    <div className="text-right"><strong className="font-display text-sm font-extrabold">{credits(team.budget)}</strong><p className="mt-1 text-[10px] text-muted-foreground">credits left</p></div>
   </div>)}
   {snapshot.teams.length<2&&<p className="px-3 py-3 text-xs text-muted-foreground">The host needs at least two teams to start the auction.</p>}
   {onViewAll&&<button onClick={onViewAll} className="mt-2 flex w-full items-center justify-between rounded-xl border border-border px-4 py-3 text-xs font-bold text-primary hover:bg-muted">View franchise breakdown <ArrowUpRight size={16}/></button>}
  </CardContent>
 </Card>;
}
export function FranchiseGrid({snapshot,me,onlineTeams=[]}:{snapshot:Snapshot;me?:string;onlineTeams?:string[]}){
 return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
  {snapshot.teams.map((team,index)=>{
   const owned=snapshot.players.filter(p=>p.teamId===team.id);
   const spent=1000-team.budget;
   const efficiency=owned.length?Math.round(owned.reduce((sum,p)=>sum+p.performanceScore,0)/owned.length):0;
   return <Card key={team.id} className="min-w-0 overflow-hidden">
    <div className="h-1 w-full bg-gradient-to-r from-[#7365e7] via-[#a7a1fb] to-[#ff896b]"/>
    <CardHeader className="flex flex-row items-center gap-3">
     <TeamIdentity team={team} index={index} size="lg"/>
     <div className="min-w-0"><CardTitle className="truncate">{team.name}</CardTitle><p className="mt-1 text-[11px] text-muted-foreground">{team.id===me?"Your franchise":"Competing franchise"} · {onlineTeams.includes(team.id)?"Online":"Not recently active"}</p></div>
     {team.id===me&&<Badge className="ml-auto">YOU</Badge>}
    </CardHeader>
    <CardContent>
     <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-3 text-center">
      <div><strong className="font-display text-xl font-bold">{owned.length}</strong><p className="mt-0.5 text-[10px] text-muted-foreground">Players</p></div>
      <div><strong className="font-display text-xl font-bold">{credits(spent)}</strong><p className="mt-0.5 text-[10px] text-muted-foreground">Spent</p></div>
      <div><strong className="font-display text-xl font-bold">{efficiency||"—"}</strong><p className="mt-0.5 text-[10px] text-muted-foreground">Avg. rating</p></div>
     </div>
     <div className="mb-2 flex justify-between text-[11px] font-semibold"><span>Budget utilization</span><span className="text-muted-foreground">{Math.round(spent/10)}%</span></div>
     <Progress value={spent/10} className="mb-5 h-2" indicatorClassName={index%2===0?"bg-[#6a57e9]":"bg-[#ff8864]"}/>
     <div className="flex flex-wrap gap-2">{owned.length?owned.map(player=><span key={player.id} title={player.name} className="rounded-lg border border-border px-2 py-1.5 text-[10px] font-semibold text-muted-foreground">{player.name.split(" ")[0]}</span>):<p className="py-1 text-xs text-muted-foreground">No players acquired yet. The draft is open.</p>}</div>
    </CardContent>
   </Card>;
  })}
 </div>;
}
