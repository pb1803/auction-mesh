"use client";
import type { ReactNode } from "react";
import { Activity,BarChart3,ChevronDown,ChevronRight,Command,Copy,ExternalLink,Gavel,LayoutDashboard,LogOut,Medal,Menu,Radio,RefreshCw,Share2,ShieldCheck,Trophy,Users,Wallet,Wifi,WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Wordmark,ThemeToggle } from "@/components/auction/wordmark";
import { initials } from "@/lib/utils";
import type { RoomSession,Snapshot,View } from "@/lib/types";

const NAV_ITEMS:{key:View;label:string;icon:typeof LayoutDashboard}[]=[
 {key:"overview",label:"Overview",icon:LayoutDashboard},
 {key:"players",label:"Player market",icon:Users},
 {key:"franchises",label:"Franchises",icon:Trophy},
 {key:"analytics",label:"Analytics",icon:BarChart3},
 {key:"results",label:"Results",icon:Medal}
];
type Props={
 children:ReactNode;session:RoomSession;snapshot:Snapshot;view:View;setView:(view:View)=>void;
 connection:"connected"|"connecting"|"reconnecting";onInvite:()=>void;
 onRefresh:()=>void;onLeave:()=>void;
};
export function DashboardShell({children,session,snapshot,view,setView,connection,onInvite,onRefresh,onLeave}:Props){
 const connected=connection==="connected";
 const host=Boolean(snapshot.me?.isHost);
 const active=String(snapshot.me?.displayName??"League member");
 return <div className="flex min-h-screen bg-background text-foreground">
  <aside className="hidden w-[248px] shrink-0 flex-col border-r border-border bg-card lg:sticky lg:top-0 lg:flex lg:h-screen">
   <div className="px-7 pb-8 pt-7"><Wordmark/></div>
   <div className="px-5">
    <div className="mb-4 px-3 text-[10px] font-extrabold tracking-[.14em] text-muted-foreground">WORKSPACE</div>
    <nav aria-label="Main navigation" className="space-y-1">
     {NAV_ITEMS.map(item=>{
      const Icon=item.icon;
      return <button key={item.key} onClick={()=>setView(item.key)} aria-current={view===item.key?"page":undefined}
       className={"flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[13px] font-bold transition-all "+(view===item.key?"bg-[#eeeaff] text-[#5645d0] dark:bg-indigo-500/15 dark:text-indigo-200":"text-muted-foreground hover:bg-muted hover:text-foreground")}>
       <Icon size={19} strokeWidth={view===item.key?2.4:1.9}/>{item.label}
       {view===item.key&&<span className="ml-auto size-1.5 rounded-full bg-[#6859e8]"/>}
      </button>;
     })}
    </nav>
   </div>
   <div className="mt-10 px-5"><div className="mb-4 px-3 text-[10px] font-extrabold tracking-[.14em] text-muted-foreground">YOUR AUCTION</div>
    <div className="space-y-1">
     <button onClick={onInvite} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-xs font-bold text-muted-foreground hover:bg-muted"><Share2 size={18}/> Invite team owners</button>
     <button onClick={onRefresh} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-xs font-bold text-muted-foreground hover:bg-muted"><RefreshCw size={18}/> Sync auction state</button>
    </div>
   </div>
   <div className="mt-auto px-5 pb-6">
    <div className="rounded-2xl border border-[#dcd9fc] bg-gradient-to-br from-[#f5f3ff] to-[#faf8ff] p-4 dark:border-[#383554] dark:from-[#2a2947] dark:to-[#22233b]">
     <div className="flex items-center gap-2 text-[10px] font-extrabold text-[#6352da] dark:text-indigo-200"><ShieldCheck size={15}/> ENGINEERING-GRADE</div>
     <p className="mt-2 text-xs font-bold leading-5">Every bid is verified on the server.</p>
     <p className="mt-1 text-[11px] leading-5 text-muted-foreground">C++20 · PostgreSQL · WebSockets</p>
    </div>
    <div className="mt-5 flex items-center gap-2 border-t border-border pt-5">
     <div className="grid size-9 place-items-center rounded-xl bg-[#e8e6ff] font-display text-xs font-extrabold text-[#6656d8] dark:bg-indigo-500/15">{initials(active)}</div>
     <div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold">{active}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{host?"Auction host":"Franchise owner"}</p></div>
     <button aria-label="Leave room" title="Leave room" onClick={onLeave} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-rose-600"><LogOut size={17}/></button>
    </div>
   </div>
  </aside>

  <div className="flex min-w-0 flex-1 flex-col">
   <header className="sticky top-0 z-30 flex h-[73px] items-center justify-between gap-2 border-b border-border bg-card/95 px-4 backdrop-blur-xl sm:px-7 lg:px-10">
    <div className="flex min-w-0 items-center gap-3">
     <div className="lg:hidden"><Wordmark compact/></div>
     <div className="hidden items-center gap-2 text-xs font-semibold text-muted-foreground sm:flex"><span>Workspace</span><ChevronRight size={14}/><span className="capitalize text-foreground">{view}</span></div>
     <Badge variant="outline" className="min-w-0 max-w-[115px] truncate px-2.5 font-mono tracking-[.12em] lg:ml-2">{session.roomCode}</Badge>
    </div>
    <div className="flex items-center gap-2">
     <span className={"mr-1 hidden items-center gap-2 rounded-full px-3 py-2 text-[10px] font-extrabold tracking-[.12em] sm:inline-flex "+(connected?"bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-200":"bg-orange-50 text-orange-700 dark:bg-orange-500/10")}>
      <span className={"size-1.5 rounded-full "+(connected?"bg-[#6b5aee]":"animate-pulse bg-orange-500")}/>{connected?"LIVE SYNC":"RECONNECTING"}
     </span>
     <ThemeToggle/>
     <Button variant="outline" size="icon" onClick={onRefresh} aria-label="Refresh auction" title="Refresh room"><RefreshCw size={17}/></Button>
     <Button size="sm" onClick={onInvite} className="hidden sm:inline-flex"><Share2 size={15}/> Invite league</Button>
     <Button size="icon" onClick={onInvite} aria-label="Invite participants" className="sm:hidden"><Share2 size={16}/></Button>
    </div>
   </header>

   <div className="flex-1">{children}</div>
   <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-6 text-[10px] font-bold tracking-[.1em] text-muted-foreground sm:px-10">
    <span>© 2026 AUCTIONMESH · BUILD SMARTER SQUADS</span>
    <span className="flex items-center gap-2"><span className={"size-1.5 rounded-full "+(connected?"bg-indigo-500":"bg-orange-500")}/>{connected?"STATE SYNCHRONIZED":"RECONNECTING TO SERVER"}</span>
   </footer>
  </div>

  <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-[0_-10px_30px_rgba(27,28,55,.05)] backdrop-blur-xl lg:hidden">
   {NAV_ITEMS.map(item=>{
    const Icon=item.icon;
    return <button key={item.key} onClick={()=>{setView(item.key);window.scrollTo({top:0,behavior:"smooth"});}}
     aria-current={view===item.key?"page":undefined}
     className={"flex min-h-[59px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-bold "+(view===item.key?"bg-[#eeeaff] text-[#6050d9] dark:bg-indigo-500/15":"text-muted-foreground")}>
     <Icon size={19}/><span>{item.key==="franchises"?"Teams":item.key==="overview"?"Overview":item.key==="players"?"Players":item.key==="results"?"Results":"Analytics"}</span>
    </button>;
   })}
  </nav>
 </div>;
}
