"use client";
import { Activity,ArrowUpRight,Gavel,History,Radio,Target,Trophy,Users } from "lucide-react";
import { Card,CardHeader,CardTitle,CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { credits } from "@/lib/utils";
import type { AuctionEvent,Snapshot } from "@/lib/types";

function info(event:AuctionEvent,snapshot:Snapshot){
 const team=snapshot.teams.find(t=>t.id===event.teamId)?.name??"A franchise";
 const player=snapshot.players.find(p=>p.id===event.playerId)?.name??"Player";
 if(event.kind==="team_joined")return {title:team+" joined",sub:"New franchise joined the league",icon:Users,tone:"violet"};
 if(event.kind==="nominated")return {title:player+" nominated",sub:"The auction floor is open",icon:Target,tone:"blue"};
 if(event.kind==="bid_accepted")return {title:team+" placed a bid",sub:credits(event.amount)+" credits for "+player,icon:ArrowUpRight,tone:"orange"};
 if(event.kind==="sold")return {title:player+" sold",sub:team+" acquired the player for "+credits(event.amount),icon:Trophy,tone:"violet"};
 if(event.kind==="unsold")return {title:player+" went unsold",sub:"No franchise placed an offer",icon:Gavel,tone:"muted"};
 return {title:"Auction completed",sub:"The room has been officially settled",icon:Trophy,tone:"violet"};
}
export function ActivityFeed({snapshot,compact=false}:{snapshot:Snapshot;compact?:boolean}){
 const events=[...snapshot.events].reverse();
 return <Card className="min-w-0">
  <CardHeader className="flex flex-row items-center justify-between"><div><p className="label-kicker">IMMUTABLE EVENT STREAM</p><CardTitle className="mt-2">Auction activity</CardTitle></div><Badge variant="outline"><Radio size={12}/> {snapshot.events.length} events</Badge></CardHeader>
  <CardContent className="relative">
   {events.length===0?<div className="grid min-h-[180px] place-items-center text-center"><div><History size={23} className="mx-auto mb-3 text-muted-foreground"/><p className="text-sm font-semibold">Nothing on the tape yet.</p><p className="mt-1 text-xs text-muted-foreground">Bids and nominations appear here automatically.</p></div></div>:
    <div className="relative before:absolute before:bottom-3 before:left-[17px] before:top-4 before:w-px before:bg-border">
     {events.slice(0,compact?7:80).map(event=>{
      const entry=info(event,snapshot), Icon=entry.icon;
      return <div key={event.sequence} className="relative flex gap-3 py-3">
       <div className={"relative z-10 grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-card "+(entry.tone==="orange"?"text-orange-600":entry.tone==="blue"?"text-blue-600":"text-primary")}><Icon size={15}/></div>
       <div className="min-w-0 flex-1"><p className="text-xs font-bold text-foreground">{entry.title}</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{entry.sub}</p></div>
       <span className="shrink-0 pt-1 font-mono text-[10px] text-muted-foreground">#{String(event.sequence).padStart(3,"0")}</span>
      </div>;
     })}
    </div>
   }
  </CardContent>
 </Card>;
}
