"use client";
import { useMemo,useState } from "react";
import { ArrowDownUp,ArrowRight,Check,ChevronRight,Filter,Info,Search,Sparkles,Star,Target,Trophy,Users,X } from "lucide-react";
import { Card,CardHeader,CardTitle,CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog,DialogContent,DialogDescription,DialogTitle } from "@/components/ui/dialog";
import { Tabs,TabsList,TabsTrigger } from "@/components/ui/tabs";
import { credits,initials } from "@/lib/utils";
import { ROLE_COLOR,ROLE_LABEL,type Player,type Role,type Snapshot } from "@/lib/types";

type Filter="all"|Role;
type Sort="rating"|"price-low"|"price-high"|"name";
type Props={
 snapshot:Snapshot;isHost:boolean;busy:boolean;
 onNominate:(id:string)=>Promise<boolean>;
};
const allRoles:Filter[]=["all","batter","bowler","all_rounder","wicketkeeper"];
const scoreTone=(score:number)=>score>=90?"text-[#5d4de0] dark:text-indigo-300":score>=80?"text-[#b56b37]":"text-muted-foreground";

export function PlayerMarket({snapshot,isHost,busy,onNominate}:Props){
 const [filter,setFilter]=useState<Filter>("all");
 const [sort,setSort]=useState<Sort>("rating");
 const [search,setSearch]=useState("");
 const [active,setActive]=useState<Player|null>(null);
 const [onlyAvailable,setOnlyAvailable]=useState(false);
 const canNominate=isHost&&!snapshot.activePlayerId&&snapshot.phase!=="complete"&&snapshot.teams.length>=2;
 const players=useMemo(()=>{
  const list=snapshot.players.filter(p=>{
   if(filter!=="all"&&p.role!==filter)return false;
   if(onlyAvailable&&p.auctioned)return false;
   return p.name.toLowerCase().includes(search.trim().toLowerCase());
  });
  return list.sort((a,b)=>{
   if(sort==="rating")return b.performanceScore-a.performanceScore;
   if(sort==="price-low")return a.basePrice-b.basePrice;
   if(sort==="price-high")return b.basePrice-a.basePrice;
   return a.name.localeCompare(b.name);
  });
 },[snapshot.players,filter,sort,search,onlyAvailable]);

 const nominate=async(player:Player)=>{
  const accepted=await onNominate(player.id);
  if(accepted)setActive(null);
 };

 return <Card className="overflow-hidden">
  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
   <div><p className="label-kicker">SCOUTING DATABASE</p><CardTitle className="mt-2 text-xl">Player market <span className="text-muted-foreground">/ {snapshot.players.length}</span></CardTitle>
    <p className="mt-2 text-xs leading-5 text-muted-foreground">Discover, assess and nominate the right talent for the auction floor.</p>
   </div>
   <Badge variant="default"><Star size={12}/> {snapshot.players.filter(p=>!p.auctioned).length} AVAILABLE</Badge>
  </CardHeader>
  <div className="flex flex-col gap-4 border-y border-border bg-muted/30 p-4 sm:px-6">
   <div className="flex flex-wrap items-center gap-3">
    <label className="relative min-w-[200px] flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"/>
     <input className="form-input w-full pl-10" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search athletes…" aria-label="Search players"/>
    </label>
    <label className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground">
     <ArrowDownUp size={14}/><span className="sr-only">Sort player catalog</span>
     <select className="max-w-[140px] cursor-pointer bg-transparent py-2 text-foreground outline-none" value={sort} onChange={e=>setSort(e.target.value as Sort)}>
      <option value="rating">Highest rating</option><option value="price-low">Price: low first</option><option value="price-high">Price: high first</option><option value="name">Name A → Z</option>
     </select>
    </label>
    <button type="button" aria-pressed={onlyAvailable} className={"flex h-11 items-center gap-2 rounded-xl border px-3 text-xs font-bold "+(onlyAvailable?"border-[#bcb3ff] bg-[#f1efff] text-primary dark:bg-indigo-500/15":"border-border bg-card text-muted-foreground")}
      onClick={()=>setOnlyAvailable(x=>!x)}><Filter size={14}/> Available only</button>
   </div>
   <Tabs value={filter} onValueChange={value=>setFilter(value as Filter)}>
    <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-none bg-transparent p-0">
     {allRoles.map(role=><TabsTrigger key={role} value={role} className="shrink-0 px-3 py-2.5 text-[11px] data-[state=active]:bg-[#eeebff] data-[state=active]:text-[#5947d8] data-[state=active]:shadow-none dark:data-[state=active]:bg-indigo-500/15">{role==="all"?"All roles":ROLE_LABEL[role]}</TabsTrigger>)}
    </TabsList>
   </Tabs>
  </div>
  <CardContent className="px-0 pb-0 sm:px-0 sm:pb-0">
   <div className="overflow-x-auto">
    <table className="w-full min-w-[610px] border-collapse text-left">
     <thead><tr className="text-[10px] font-extrabold uppercase tracking-[.12em] text-muted-foreground">
      <th className="py-4 pl-6 font-extrabold">ATHLETE</th>
      <th className="px-3 font-extrabold">ROLE</th>
      <th className="px-3 font-extrabold">RATING</th>
      <th className="px-3 font-extrabold">BASE</th>
      <th className="px-3 font-extrabold">STATUS</th>
      <th className="py-4 pr-6 text-right font-extrabold">ACTION</th>
     </tr></thead>
     <tbody>{players.map((player,index)=>{
      const owner=snapshot.teams.find(t=>t.id===player.teamId);
      return <tr key={player.id} className="group border-t border-border/80 transition-colors hover:bg-[#faf9ff] dark:hover:bg-[#262640]">
       <td className="py-3.5 pl-6"><button className="flex items-center gap-3 text-left" onClick={()=>setActive(player)}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#efeaff] font-display text-[13px] font-extrabold text-[#6555cb] dark:bg-indigo-500/15 dark:text-indigo-200">{initials(player.name)}</span>
        <span><strong className="block text-xs font-extrabold group-hover:text-primary">{player.name}</strong><small className="mt-1 block text-[10px] text-muted-foreground">Player #{String(index+1).padStart(2,"0")}</small></span>
       </button></td>
       <td className="px-3"><span className={"inline-flex rounded-lg px-2.5 py-1.5 text-[10px] font-bold "+ROLE_COLOR[player.role]}>{ROLE_LABEL[player.role]}</span></td>
       <td className="px-3"><span className={"inline-flex items-center gap-1 font-display text-sm font-extrabold "+scoreTone(player.performanceScore)}><Star size={12} fill="currentColor"/>{player.performanceScore}</span></td>
       <td className="px-3 font-display text-xs font-bold">{credits(player.basePrice)}</td>
       <td className="px-3">{player.auctioned?<span className="text-[10px] font-extrabold text-muted-foreground">{player.sold?"SOLD • "+(owner?.name??"TEAM"):"UNSOLD"}</span>:
        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#6456cf]"><span className="size-1.5 rounded-full bg-[#7566f0]"/> AVAILABLE</span>}</td>
       <td className="py-3 pr-6 text-right"><Button size="xs" variant="outline" disabled={!canNominate||player.auctioned||busy} onClick={()=>void nominate(player)}>
        {isHost?"Nominate":"View"} <ChevronRight size={13}/>
       </Button></td>
      </tr>;
     })}</tbody>
    </table>
    {players.length===0&&<div className="py-16 text-center"><Search size={24} className="mx-auto mb-4 text-muted-foreground"/><p className="text-sm font-bold">No matching athletes.</p><p className="mt-1 text-xs text-muted-foreground">Try a different role or search query.</p></div>}
   </div>
   <div className="flex items-center justify-between border-t border-border px-6 py-4 text-[11px] text-muted-foreground"><span>Showing {players.length} of {snapshot.players.length} players</span><span>Fictional athletes · Virtual credits</span></div>
  </CardContent>
  <Dialog open={Boolean(active)} onOpenChange={open=>{if(!open)setActive(null)}}>
   <DialogContent>
    {active&&<>
     <div className="mb-5 flex items-center gap-4"><div className="grid size-20 place-items-center rounded-[22px] bg-gradient-to-br from-[#9792ff] to-[#5b4bd3] font-display text-2xl font-extrabold text-white">{initials(active.name)}</div>
      <div><Badge>{ROLE_LABEL[active.role]}</Badge><DialogTitle className="mt-2 font-display text-2xl font-extrabold tracking-[-.05em]">{active.name}</DialogTitle>
      <DialogDescription className="mt-1 text-xs">Fictional player profile</DialogDescription></div>
     </div>
     <div className="mb-5 grid grid-cols-3 gap-2 rounded-xl bg-muted p-4 text-center">
      <div><strong className="font-display text-2xl font-bold">{active.performanceScore}</strong><p className="mt-1 text-[10px] text-muted-foreground">Performance</p></div>
      <div><strong className="font-display text-2xl font-bold">{credits(active.basePrice)}</strong><p className="mt-1 text-[10px] text-muted-foreground">Base credits</p></div>
      <div><strong className="font-display text-2xl font-bold">{active.auctioned?"0":"1"}</strong><p className="mt-1 text-[10px] text-muted-foreground">Available</p></div>
     </div>
     <p className="mb-6 text-sm leading-6 text-muted-foreground">This profile displays simulated talent scores. Use it to compare price and squad fit before placing a real-time virtual bid.</p>
     <Button className="w-full" disabled={!canNominate||active.auctioned||busy} onClick={()=>void nominate(active)}>Nominate for auction <ArrowRight size={16}/></Button>
    </>}
   </DialogContent>
  </Dialog>
 </Card>;
}
