"use client";
import { useMemo,useState } from "react";
import { Activity,ArrowRight,ArrowUpRight,BarChart3,Check,ChevronRight,Command,Crown,Database,Gavel,Layers3,LoaderCircle,Radio,RefreshCw,ShieldCheck,Sparkles,Target,Trophy,Users,Wallet,WifiOff } from "lucide-react";
import { toast } from "sonner";
import { ActivityFeed } from "@/components/auction/activity-feed";
import { Analytics } from "@/components/auction/analytics";
import { AuctionStage } from "@/components/auction/auction-stage";
import { DashboardShell } from "@/components/auction/dashboard-shell";
import { EntryScreen } from "@/components/auction/entry-screen";
import { FranchiseGrid,FranchiseStandings } from "@/components/auction/franchise";
import { PlayerMarket } from "@/components/auction/player-market";
import { ResultsBoard } from "@/components/auction/results";
import { ShareDialog } from "@/components/auction/share-dialog";
import { StrategyPanel } from "@/components/auction/strategy-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuctionRoom } from "@/hooks/use-auction-room";
import { credits,initials } from "@/lib/utils";
import { ROLE_LABEL,type Player,type Snapshot,type Team,type View } from "@/lib/types";

export default function Home(){
 const room=useAuctionRoom();
 const [view,setView]=useState<View>("overview");
 const [inviteOpen,setInviteOpen]=useState(false);
 const {ready,session,snapshot,connection,busy,error,enter,act,optimize,refresh,leave,strategy,strategyBusy,onlineTeams}=room;
 const myTeam=useMemo(()=>snapshot?.teams.find(team=>team.id===snapshot.me?.teamId),[snapshot]);
 const isHost=Boolean(snapshot?.me?.isHost);
 const current=snapshot?.players.find(p=>p.id===snapshot.activePlayerId);
 const totalBid=snapshot?.events.filter(e=>e.kind==="bid_accepted").length??0;
 const settled=snapshot?.players.filter(p=>p.auctioned).length??0;
 const playersWon=myTeam?.playerIds.length??0;
 const spend=myTeam?1000-myTeam.budget:0;
 const openInvite=()=>setInviteOpen(true);
 const navigate=(target:View)=>{setView(target);window.scrollTo({top:0,behavior:"smooth"});};

 if(!ready)return <StartupScreen/>;
 if(!session)return <EntryScreen busy={busy} error={error} onEnter={enter}/>;
 if(!snapshot)return <StartupScreen isReconnecting onLeave={leave}/>;

 return <DashboardShell
  session={session} snapshot={snapshot} view={view} setView={navigate} connection={connection}
  onInvite={openInvite} onRefresh={()=>void refresh().then(()=>toast.success("Room state synchronized")).catch(e=>toast.error(e instanceof Error?e.message:"Could not refresh room"))} onLeave={leave}
 >
  <div className="mx-auto max-w-[1600px] space-y-6 px-4 pb-28 pt-7 sm:px-7 sm:pt-9 lg:px-10 lg:pb-10">
   <div className="flex flex-wrap items-center justify-between gap-4">
    <div>
     <div className="mb-3 flex flex-wrap items-center gap-2">
      <Badge className="border-0 bg-[#f0edff] text-[#5d4fd1] dark:bg-indigo-500/15 dark:text-indigo-200"><span className="size-1.5 rounded-full bg-[#7262ef]"/> LIVE LEAGUE STUDIO</Badge>
      <Badge variant="outline">{isHost?"HOST ACCESS":"FRANCHISE ACCESS"}</Badge>
     </div>
     <h1 className="font-display text-[clamp(26px,3vw,39px)] font-extrabold tracking-[-.065em]">
      {view==="overview"?"The auction is on.":view==="players"?"Find the next star.":view==="franchises"?"Every team. One arena.":view==="results"?"Every bid has a story.":"Draft by the numbers."}
      <span className="text-[#7666f0]"> ✦</span>
     </h1>
     <p className="mt-2 text-sm leading-6 text-muted-foreground">
      {view==="overview"?"Your live control center for every bid, pick and strategic decision.":view==="players"?"Scout available talent and compare price, performance and role fit.":view==="franchises"?"Compare rosters, squad quality and credit utilization across your league.":view==="results"?"Explore provisional leaders, final standings and exportable league results.":"Understand your league's spending, roster composition and auction dynamics."}
     </p>
    </div>
    <div className="hidden shrink-0 items-center gap-2 sm:flex">
     <div className="flex flex-col rounded-xl border border-border bg-card px-4 py-2.5"><span className="label-kicker">AUCTION STATUS</span><b className="mt-0.5 text-xs capitalize">{snapshot.phase}</b></div>
     <Button variant="outline" onClick={openInvite}><Users size={16}/> Invite players</Button>
    </div>
   </div>

   {connection!=="connected"&&<div role="status" className="flex items-center gap-3 rounded-xl border border-orange-200 bg-[#fff8f2] px-4 py-3 text-xs font-semibold text-[#9f572e] dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-200">
    <LoaderCircle size={16} className="animate-spin"/> Reconnecting to the auction server. We will recover the latest room state automatically.
   </div>}
   {error&&<div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200"><p>{error}</p><Button variant="outline" size="xs" onClick={()=>void refresh().catch(()=>{})}>Try again</Button></div>}

   {view==="overview"&&<>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
     <DashboardMetric label="MY CREDITS" value={credits(myTeam?.budget??0)} caption={credits(spend)+" used out of 1,000"} icon={<Wallet size={19}/>} color="violet" />
     <DashboardMetric label="SQUAD BUILT" value={playersWon+" / 11"} caption="Players acquired" icon={<Users size={19}/>} color="blue" />
     <DashboardMetric label="FRANCHISES JOINED" value={String(snapshot.teams.length).padStart(2,"0")} caption={onlineTeams.length+" recently online · 8 max"} icon={<Trophy size={19}/>} color="orange" />
     <DashboardMetric label="BIDS RECORDED" value={String(totalBid).padStart(2,"0")} caption={"Event version "+snapshot.version} icon={<Activity size={19}/>} color="violet" />
    </div>

    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(310px,.8fr)]">
     <AuctionStage snapshot={snapshot} myTeam={myTeam} isHost={isHost} busy={busy}
      onBid={amount=>act("bid",{amount})} onClose={()=>act("close")} onFinish={()=>act("finish")} onBrowse={()=>navigate("players")} onInvite={openInvite}/>
     <FranchiseStandings snapshot={snapshot} me={myTeam?.id} onlineTeams={onlineTeams} onViewAll={()=>navigate("franchises")}/>
    </div>

    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,.8fr)_minmax(0,1.65fr)]">
     <StrategyPanel strategy={strategy} loading={strategyBusy} onOptimize={optimize}/>
     <TopPicks snapshot={snapshot} isHost={isHost} busy={busy}
      onBrowse={()=>navigate("players")} onNominate={id=>act("nominate",{playerId:id})}/>
    </div>

    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
     <ActivityFeed snapshot={snapshot} compact/>
     <RoomSummary snapshot={snapshot} myTeam={myTeam} onInvite={openInvite} onNavigate={()=>navigate("analytics")}/>
    </div>
   </>}

   {view==="players"&&<PlayerMarket snapshot={snapshot} isHost={isHost} busy={busy} onNominate={id=>act("nominate",{playerId:id})}/>}

   {view==="franchises"&&<>
    <div className="grid gap-3 sm:grid-cols-3">
     <DashboardMetric label="TOTAL FRANCHISES" value={String(snapshot.teams.length)} caption="In this private league" icon={<Users size={18}/>} color="violet"/>
     <DashboardMetric label="PLAYERS SOLD" value={String(snapshot.players.filter(p=>p.sold).length)} caption={settled+" auctioned lots"} icon={<Trophy size={18}/>} color="orange"/>
     <DashboardMetric label="TOTAL CREDITS IN PLAY" value={credits(snapshot.teams.reduce((sum,t)=>sum+t.budget,0))} caption="Available across all franchises" icon={<Wallet size={18}/>} color="blue"/>
    </div>
    <FranchiseGrid snapshot={snapshot} me={myTeam?.id} onlineTeams={onlineTeams}/>
   </>}

   {view==="analytics"&&<>
    <Analytics snapshot={snapshot}/>
    <ActivityFeed snapshot={snapshot}/>
    <StrategyPanel strategy={strategy} loading={strategyBusy} onOptimize={optimize}/>
   </>}
   {view==="results"&&<ResultsBoard snapshot={snapshot} myTeamId={myTeam?.id}/>}
  </div>
  <ShareDialog open={inviteOpen} onOpenChange={setInviteOpen} roomCode={session.roomCode}/>
 </DashboardShell>;
}

function DashboardMetric({label,value,caption,icon,color}:{label:string;value:string;caption:string;icon:React.ReactNode;color:"violet"|"orange"|"blue"}){
 const tone={violet:"bg-[#f0edff] text-[#6353e0] dark:bg-indigo-500/15 dark:text-indigo-200",
 orange:"bg-[#fff0e8] text-[#dd754d] dark:bg-orange-500/15",
 blue:"bg-[#e9f1ff] text-[#587dd5] dark:bg-blue-500/15"}[color];
 return <Card className="flex min-h-[149px] flex-col justify-between p-5">
  <div className="flex items-center justify-between"><span className="label-kicker">{label}</span><span className={"grid size-9 place-items-center rounded-xl "+tone}>{icon}</span></div>
  <div className="mt-4"><strong className="font-display text-[28px] font-extrabold leading-none tracking-[-.06em] sm:text-[32px]">{value}</strong><p className="mt-2 text-[11px] font-medium text-muted-foreground">{caption}</p></div>
 </Card>;
}
function TopPicks({snapshot,isHost,busy,onBrowse,onNominate}:{snapshot:Snapshot;isHost:boolean;busy:boolean;onBrowse:()=>void;onNominate:(id:string)=>Promise<boolean>}){
 const top=snapshot.players.filter(p=>!p.auctioned).sort((a,b)=>b.performanceScore-a.performanceScore).slice(0,4);
 return <Card className="min-w-0 overflow-hidden">
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-5 sm:px-6">
   <div><p className="label-kicker">SCOUTING SHORTLIST</p><h2 className="mt-2 font-display text-lg font-extrabold tracking-[-.045em]">Top available talent</h2></div>
   <Button variant="outline" size="sm" onClick={onBrowse}>Open market <ArrowRight size={15}/></Button>
  </div>
  <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
   {top.length?top.map((player,i)=><div key={player.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3.5 transition-shadow hover:shadow-md">
    <div className={"grid size-11 shrink-0 place-items-center rounded-xl font-display text-xs font-extrabold "+(i%2===0?"bg-[#e9e6ff] text-[#6455d7] dark:bg-indigo-500/15":"bg-[#fff1e8] text-[#c16d49] dark:bg-orange-500/15")}>{initials(player.name)}</div>
    <div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold">{player.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{ROLE_LABEL[player.role]} · {credits(player.basePrice)} credits</p></div>
    <div className="flex flex-col items-end gap-1"><strong className="font-display text-sm text-[#6a57e8]">{player.performanceScore}</strong><span className="text-[9px] text-muted-foreground">RATING</span></div>
   </div>):<p className="col-span-2 py-10 text-center text-sm text-muted-foreground">All available athletes have been auctioned.</p>}
  </div>
  <div className="flex items-center justify-between border-t border-border px-6 py-3.5 text-[11px] text-muted-foreground">
   <span>{snapshot.players.filter(p=>!p.auctioned).length} candidates remaining</span><span className="flex items-center gap-1"><Sparkles size={13}/> Simulated performance scores</span>
  </div>
 </Card>;
}
function RoomSummary({snapshot,myTeam,onInvite,onNavigate}:{snapshot:Snapshot;myTeam?:Team;onInvite:()=>void;onNavigate:()=>void}){
 const complete=snapshot.players.filter(p=>p.auctioned).length;
 const percent=snapshot.players.length?Math.round(complete/snapshot.players.length*100):0;
 return <Card className="min-w-0 p-6">
  <div className="flex items-start justify-between"><div><p className="label-kicker">YOUR LEAGUE PULSE</p><h2 className="mt-2 font-display text-lg font-extrabold tracking-[-.045em]">Auction progress</h2></div><Badge variant="outline">{snapshot.phase.toUpperCase()}</Badge></div>
  <div className="my-6 flex items-end justify-between"><strong className="font-display text-[48px] font-extrabold leading-none tracking-[-.08em]">{percent}<span className="text-2xl">%</span></strong><p className="text-right text-xs leading-5 text-muted-foreground">{complete} of {snapshot.players.length} lots<br/>have been processed</p></div>
  <Progress value={percent} className="h-3" indicatorClassName="bg-gradient-to-r from-[#6957eb] to-[#ff9775]"/>
  <div className="mt-7 grid grid-cols-2 gap-3">
   <div className="rounded-xl bg-muted p-4"><p className="label-kicker">YOUR ROSTER</p><p className="mt-2 font-display text-xl font-extrabold">{myTeam?.playerIds.length??0}<span className="text-sm text-muted-foreground"> / 11</span></p></div>
   <div className="rounded-xl bg-muted p-4"><p className="label-kicker">LEAGUE ACTIVITY</p><p className="mt-2 font-display text-xl font-extrabold">{snapshot.version}<span className="ml-1 text-xs text-muted-foreground">events</span></p></div>
  </div>
  <div className="mt-5 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={onInvite}><Users size={15}/> Invite franchise</Button><Button variant="ghost" size="sm" onClick={onNavigate}>See analytics <ArrowUpRight size={15}/></Button></div>
 </Card>;
}
function StartupScreen({isReconnecting=false,onLeave}:{isReconnecting?:boolean;onLeave?:()=>void}){
 return <div className="grid min-h-screen place-items-center bg-background p-6 text-center">
  <div className="w-full max-w-[390px]">
   <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-primary text-white shadow-xl"><Layers3 size={26}/></div>
   <h1 className="font-display text-2xl font-extrabold tracking-[-.05em]">{isReconnecting?"Rejoining your auction":"Starting AuctionMesh"}</h1>
   <p className="mt-3 text-sm leading-6 text-muted-foreground">{isReconnecting?"Recovering your private room and the latest stored auction state.":"Preparing your real-time auction studio."}</p>
   <div className="mx-auto mt-7 max-w-xs space-y-3"><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-4/5"/><Skeleton className="h-4 w-3/5"/></div>
   {isReconnecting&&onLeave&&<Button variant="outline" className="mt-8" onClick={onLeave}>Leave room and return to start</Button>}
  </div>
 </div>;
}
