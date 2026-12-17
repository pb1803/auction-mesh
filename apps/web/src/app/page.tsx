"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowDownRight, ArrowRight, Check, ChevronDown, CircleDollarSign, CircleHelp, Command, Crown, Database, Gavel, Github, Layers3, Radio, RefreshCw, ShieldCheck, Sparkles, Timer, Trophy, Users, Wifi, WifiOff } from "lucide-react";

type Role = "batter"|"bowler"|"all_rounder"|"wicketkeeper";
type Player = {id:string;name:string;role:Role;basePrice:number;sold:boolean;teamId:string};
type Team = {id:string;name:string;budget:number;playerIds:string[]};
type AuctionEvent = {sequence:number;kind:string;teamId:string;playerId:string;amount:number};
type Snapshot = {phase:"lobby"|"bidding"|"complete";version:number;activePlayerId:string|null;leaderTeamId:string|null;leadingBid:number;players:Player[];teams:Team[];events:AuctionEvent[]};
const fallback:Snapshot={phase:"lobby",version:0,activePlayerId:null,leaderTeamId:null,leadingBid:0,players:[],teams:[],events:[]};
const roleLabel:Record<Role,string>={batter:"Batter",bowler:"Bowler",all_rounder:"All-rounder",wicketkeeper:"Wicketkeeper"};
const currency=(n:number)=>new Intl.NumberFormat("en-IN").format(n);
function initial(name:string){return name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase();}
function roleColor(role:Role){return role==="batter"?"var(--blue)":role==="bowler"?"var(--purple)":role==="all_rounder"?"var(--green)":"var(--orange)";}

export default function Home(){
  const [snapshot,setSnapshot]=useState<Snapshot>(fallback);
  const [connected,setConnected]=useState(false);
  const [selectedTeam,setSelectedTeam]=useState("falcons");
  const [status,setStatus]=useState("Connecting to C++ server...");
  const [busy,setBusy]=useState(false);
  const [activeTab,setActiveTab]=useState<"players"|"activity">("players");
  const [filter,setFilter]=useState<"all"|Role>("all");
  const websocket=useRef<WebSocket|null>(null);
  const refresh=useCallback(async()=>{try{
    const response=await fetch("/api/rooms/demo",{cache:"no-store"});
    if(!response.ok) throw new Error("Backend unavailable");
    setSnapshot(await response.json());setStatus("Demo room synchronized");
  }catch{setStatus("C++ backend offline — start the server on port 8080");}},[]);
  useEffect(()=>{
    let disposed=false;let socket:WebSocket|null=null;
    void refresh();
    const url=process.env.NEXT_PUBLIC_WS_URL??"ws://127.0.0.1:8080/ws/rooms/demo";
    try {
      socket=new WebSocket(url);websocket.current=socket;
      socket.onopen=()=>{if(!disposed){setConnected(true);setStatus("Live auction connection established");}};
      socket.onmessage=(event)=>{if(disposed)return;try{const msg=JSON.parse(event.data);if(msg.type==="snapshot")setSnapshot(msg.data);}catch{}};
      socket.onerror=()=>{if(!disposed)setStatus("WebSocket offline — REST refresh still available");};
      socket.onclose=()=>{if(!disposed)setConnected(false);};
    }catch{setConnected(false);}
    return()=>{disposed=true;socket?.close();};
  },[refresh]);
  const command=async(path:string,body:Record<string,string|number>={})=>{
    setBusy(true);try{
      const response=await fetch(`/api/rooms/demo/${path}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json();
      if(!response.ok||!result.ok){setStatus(result.message??result.error??"Request rejected");return;}
      setStatus(`Action completed: ${result.code}`);await refresh();
    }catch{setStatus("Request failed: check your C++ API server");}finally{setBusy(false);}
  };
  const current=snapshot.players.find(p=>p.id===snapshot.activePlayerId);
  const leader=snapshot.teams.find(t=>t.id===snapshot.leaderTeamId);
  const selected=snapshot.teams.find(t=>t.id===selectedTeam);
  const sold=snapshot.players.filter(p=>p.sold).length;
  const visiblePlayers=useMemo(()=>snapshot.players.filter(p=>filter==="all"||p.role===filter),[snapshot.players,filter]);
  const nextBid=snapshot.leadingBid>0?snapshot.leadingBid+10:(current?.basePrice??0);
  const canBid=Boolean(current&&selected&&selected.budget>=nextBid&&selected.id!==snapshot.leaderTeamId&&selected.playerIds.length<11);
  return <main className="app">
    <aside className="sidebar">
      <div className="logo"><div className="logo-mark"><Layers3 size={23}/></div><div><strong>Auction<span>Mesh</span></strong><small>ENGINEERING THE BID</small></div></div>
      <div className="side-heading">WORKSPACE</div>
      <nav aria-label="Primary navigation"><a href="#overview" className="nav-item active"><Activity size={18}/> Overview</a><a href="#arena" className="nav-item"><Gavel size={18}/> Live auction <span className="live-pill">LIVE</span></a><a href="#franchises" className="nav-item"><Users size={18}/> Franchises</a><a href="#catalog" className="nav-item"><Database size={18}/> Player catalog</a><a href="#activity" className="nav-item"><Timer size={18}/> Event log</a></nav>
      <div className="side-heading section-break">SYSTEM</div><div className="nav-item muted"><ShieldCheck size={18}/> C++ authoritative engine</div><div className="nav-item muted"><Radio size={18}/> Real-time transport</div>
      <div className="side-bottom"><div className="system-status"><span className={connected?"status-dot":"status-dot offline"}/><div><strong>{connected?"System connected":"Offline demo"}</strong><small>{connected?"WebSocket stream active":"Start backend for live state"}</small></div></div><a className="github-link" href="https://github.com/pb1803/auction-mesh" target="_blank" rel="noreferrer"><Github size={17}/> View source <ArrowRight size={15}/></a></div>
    </aside>
    <section className="workspace" id="overview">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Auction dashboard <span>/</span> <b>Demo room</b></div><div className="top-actions"><span className="env-label">DEVELOPMENT</span><button className="icon-btn" onClick={()=>void refresh()} aria-label="Refresh room"><RefreshCw size={17}/></button><div className="avatar">AM</div></div></header>
      <div className="content">
        <div className="headline-row"><div><div className="eyebrow"><span className="eyebrow-dot"/> REAL-TIME AUCTION PLATFORM</div><h1>Auction Command Center<span className="heading-dot">.</span></h1><p className="subtitle">One authoritative engine. Every franchise. Every bid. Perfectly synchronized.</p></div><div className="room-chip"><div><small>ACTIVE ROOM</small><strong>DEMO-2026</strong></div><Command size={20}/></div></div>
        <div className="notice"><Sparkles size={17}/><span>{status}</span><span className="notice-right">{connected?<><Wifi size={15}/> WEBSOCKET LIVE</>:<><WifiOff size={15}/> OFFLINE</>}</span></div>
        <div className="metrics"><div className="metric"><div className="metric-top"><span>PARTICIPATING TEAMS</span><Users size={18}/></div><strong>{snapshot.teams.length.toString().padStart(2,"0")}</strong><small><span className="trend"><ArrowDownRight size={14}/></span> registered franchises</small></div><div className="metric"><div className="metric-top"><span>PLAYER POOL</span><Database size={18}/></div><strong>{snapshot.players.length.toString().padStart(2,"0")}</strong><small>across four positions</small></div><div className="metric"><div className="metric-top"><span>PLAYERS SOLD</span><Trophy size={18}/></div><strong>{sold.toString().padStart(2,"0")}</strong><small>{snapshot.players.length-sold} still available</small></div><div className="metric"><div className="metric-top"><span>ROOM VERSION</span><Activity size={18}/></div><strong>{snapshot.version.toString().padStart(2,"0")}</strong><small>monotonic event sequence</small></div></div>
        <div className="split" id="arena"><section className="auction-card"><div className="card-top"><div><span className="overline">LIVE AUCTION</span><h2>On the auction block</h2></div><span className="stage-badge"><span className="pulse"/> {snapshot.phase.toUpperCase()}</span></div>
          {current?<div className="spotlight"><div className="player-portrait">{initial(current.name)}</div><div className="spotlight-info"><span className="role-tag">{roleLabel[current.role]}</span><h3>{current.name}</h3><p>Base price · {currency(current.basePrice)} credits</p></div></div>:<div className="empty-block"><div className="empty-icon"><Gavel size={29}/></div><h3>{snapshot.phase==="complete"?"Auction completed":"Ready for the next nomination"}</h3><p>Choose an available player from the catalog to begin a round of competitive bidding.</p></div>}
          <div className="bid-panel"><div><span>CURRENT HIGHEST BID</span><div className="bid-value"><CircleDollarSign size={28}/>{currency(snapshot.leadingBid)}<small>credits</small></div><p>{leader?`Leading: ${leader.name}`:"Waiting for the opening bid"}</p></div><div className="bid-controls"><label htmlFor="team">BIDDING FRANCHISE</label><select id="team" value={selectedTeam} onChange={e=>setSelectedTeam(e.target.value)}>{snapshot.teams.map(t=><option key={t.id} value={t.id}>{t.name} · {currency(t.budget)}</option>)}</select><button disabled={!canBid||busy} onClick={()=>void command("bids",{teamId:selectedTeam,amount:nextBid})}>Place bid · {currency(nextBid)} <ArrowRight size={16}/></button></div></div>
          <div className="auction-foot"><span><ShieldCheck size={15}/> Server-validated transactions</span><button disabled={!current||busy} className="text-btn" onClick={()=>void command("close")}>Close lot <ArrowRight size={15}/></button></div></section>
          <section className="franchise-card" id="franchises"><div className="card-top"><div><span className="overline">TEAM OVERVIEW</span><h2>Franchise standings</h2></div><span className="subtle-label">{snapshot.teams.length} TEAMS</span></div><div className="team-list">{snapshot.teams.map((team,i)=><div className="team" key={team.id}><div className={`team-emblem emblem-${i%4}`}>{team.name.slice(0,2).toUpperCase()}</div><div className="team-name"><strong>{team.name}</strong><small>{team.playerIds.length} / 11 players</small></div><div className="team-budget"><strong>{currency(team.budget)}</strong><small>credits left</small></div></div>)}{snapshot.teams.length===0&&<p className="placeholder">Connect the backend to load franchises.</p>}</div><div className="team-bottom"><span><Crown size={16}/> Squad building in real time</span><span>4–8 TEAMS</span></div></section></div>
        <div className="lower-grid"><section className="catalog-card" id="catalog"><div className="card-top"><div><span className="overline">PLAYER INTELLIGENCE</span><h2>Auction player catalog</h2></div><div className="tabs"><button className={activeTab==="players"?"selected":""} onClick={()=>setActiveTab("players")}>Players</button><button className={activeTab==="activity"?"selected":""} onClick={()=>setActiveTab("activity")}>Activity</button></div></div>{activeTab==="players"?<><div className="filters">{(["all","batter","bowler","all_rounder","wicketkeeper"] as const).map(r=><button className={filter===r?"on":""} key={r} onClick={()=>setFilter(r)}>{r==="all"?"All players":roleLabel[r]}</button>)}</div><div className="player-table"><div className="table-header"><span>PLAYER</span><span>ROLE</span><span>BASE</span><span>STATUS</span><span/></div>{visiblePlayers.map(player=><div className="table-row" key={player.id}><div className="table-player"><div className="mini-avatar" style={{borderColor:roleColor(player.role)}}>{initial(player.name)}</div><strong>{player.name}</strong></div><span className="table-role">{roleLabel[player.role]}</span><span className="table-price">{currency(player.basePrice)}</span><span className={player.sold?"sold-tag":"available-tag"}>{player.sold?"Sold":"Available"}</span><button title="Nominate player" aria-label={`Nominate ${player.name}`} disabled={player.sold||Boolean(current)||busy||snapshot.phase==="complete"} onClick={()=>void command("nominate",{playerId:player.id})}><ArrowRight size={17}/></button></div>)}{visiblePlayers.length===0&&<p className="placeholder">No players loaded.</p>}</div></>:<div className="event-log" id="activity">{[...snapshot.events].reverse().slice(0,30).map(e=><div key={e.sequence} className="event"><span>#{e.sequence}</span><strong>{e.kind.replaceAll("_"," ")}</strong><small>{e.teamId} {e.playerId} {e.amount?currency(e.amount):""}</small></div>)}</div>}</section><section className="about-card"><div className="about-icon"><Layers3 size={24}/></div><span className="overline">BUILT DIFFERENT</span><h2>Engineering fairness into every bid.</h2><p>AuctionMesh is powered by a C++20 server-authoritative auction engine. Client requests are validated, serialized, and broadcast to connected participants with ordered events.</p><div className="tech-list"><div><Check size={16}/> Native C++ domain engine</div><div><Check size={16}/> Mutex-protected state transitions</div><div><Check size={16}/> WebSocket synchronization</div><div><Check size={16}/> PostgreSQL persistence planned</div></div><a href="https://github.com/pb1803/auction-mesh" target="_blank" rel="noreferrer">Explore the engineering <ArrowRight size={16}/></a></section></div>
        <footer><span>© 2026 AUCTIONMESH · SOFTWARE ENGINEERING PROJECT</span><span><Activity size={14}/> Built on concurrency, consistency & clean design</span></footer>
      </div>
    </section>
  </main>;
}
