"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowRight, BadgeCheck, Check, ChevronRight, CircleDollarSign,
  Copy, Database, Gavel, Github, Layers3, LockKeyhole, LogOut,
  Radio, RefreshCw, ShieldCheck, Sparkles, Trophy, Users, Wifi, WifiOff
} from "lucide-react";

type Role = "batter" | "bowler" | "all_rounder" | "wicketkeeper";
type Player = {
  id:string;name:string;role:Role;basePrice:number;performanceScore:number;
  sold:boolean;auctioned:boolean;teamId:string
};
type Team = {id:string;name:string;budget:number;playerIds:string[]};
type AuctionEvent = {sequence:number;kind:string;teamId:string;playerId:string;amount:number};
type Session = {roomCode:string;token:string;teamId:string;isHost:boolean};
type Recommendation = {
  budget:number;slotsAvailable:number;feasible:boolean;totalCost:number;
  totalScore:number;nodesExplored:number;
  selected:{id:string;name:string;price:number;score:number;role:Role}[]
};
type Snapshot = {
  roomCode:string;phase:"lobby"|"bidding"|"complete";version:number;
  activePlayerId:string|null;leaderTeamId:string|null;leadingBid:number;
  players:Player[];teams:Team[];events:AuctionEvent[];
  me?:{teamId:string;isHost:boolean;displayName:string}
};
const STORAGE_KEY="auctionmesh.session.v2";
const roles:Record<Role,string>={
  batter:"Batter",bowler:"Bowler",all_rounder:"All-rounder",wicketkeeper:"Wicketkeeper"
};
const fmt=(n:number)=>new Intl.NumberFormat("en-IN").format(n);
const initials=(v:string)=>v.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const labelRole=(role:Role)=>roles[role];

function errorMessage(data:unknown):string {
  if(data && typeof data==="object" && "message" in data && typeof data.message==="string")
    return data.message;
  return "Request failed. Please retry.";
}
async function request<T>(path:string,token?:string,body?:unknown):Promise<T> {
  const response=await fetch("/api"+path,{
    method:body===undefined?"GET":"POST",
    headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
    body:body===undefined?undefined:JSON.stringify(body),
    cache:"no-store"
  });
  const data:unknown=await response.json();
  if(!response.ok)throw new Error(errorMessage(data));
  return data as T;
}
function Meta({label,value}:{label:string;value:string|number}) {
  return <div className="metric"><span className="metric-label">{label}</span><strong>{value}</strong></div>;
}
export default function Home() {
  const [session,setSession]=useState<Session|null>(null);
  const [ready,setReady]=useState(false);
  const [mode,setMode]=useState<"create"|"join">("create");
  const [displayName,setDisplayName]=useState("");
  const [teamName,setTeamName]=useState("");
  const [joinCode,setJoinCode]=useState("");
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [connecting,setConnecting]=useState(false);
  const [connected,setConnected]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [filter,setFilter]=useState<"all"|Role>("all");
  const [tab,setTab]=useState<"catalog"|"activity">("catalog");
  const [strategy,setStrategy]=useState<Recommendation|null>(null);
  const [strategyBusy,setStrategyBusy]=useState(false);
  const socket=useRef<WebSocket|null>(null);

  useEffect(()=>{
    try {
      const value=sessionStorage.getItem(STORAGE_KEY);
      if(value) {
        const parsed=JSON.parse(value) as Session;
        if(parsed.roomCode && parsed.token && parsed.teamId)setSession(parsed);
      }
    } catch {/* A corrupt session is treated as signed out. */}
    setReady(true);
  },[]);
  const sync=useCallback(async (s:Session)=>{
    const state=await request<Snapshot>("/rooms/"+s.roomCode,s.token);
    setSnapshot(state);
    return state;
  },[]);
  useEffect(()=>{
    if(!session)return;
    let cancelled=false;
    let retry=0;
    let timeout:ReturnType<typeof setTimeout>|undefined;
    const run=async()=>{
      try {
        await sync(session);
        if(cancelled)return;
        const {ticket}=await request<{ticket:string}>(
          "/rooms/"+session.roomCode+"/ws-ticket",session.token,{}
        );
        if(cancelled)return;
        const endpoint=process.env.NEXT_PUBLIC_WS_URL??"ws://127.0.0.1:8080/ws";
        const url=new URL(endpoint);
        url.searchParams.set("ticket",ticket);
        const ws=new WebSocket(url.toString());
        socket.current=ws;
        ws.onopen=()=>{if(!cancelled){setConnected(true);retry=0;setStatus("");}};
        ws.onmessage=(event)=>{
          if(cancelled)return;
          try {
            const message=JSON.parse(event.data) as {type:string;data:Snapshot};
            if(message.type==="snapshot")setSnapshot(previous=>({
              ...message.data,
              me:previous?.me
            }));
          } catch{/* Ignore malformed frames. */}
        };
        ws.onclose=()=>{
          if(cancelled)return;
          setConnected(false);
          timeout=setTimeout(run,Math.min(12000,1000*Math.pow(2,Math.min(retry++,4))));
        };
        ws.onerror=()=>{if(!cancelled)setConnected(false);};
      } catch(err) {
        if(cancelled)return;
        setStatus(err instanceof Error?err.message:"Unable to connect");
        setConnected(false);
        timeout=setTimeout(run,Math.min(12000,1000*Math.pow(2,Math.min(retry++,4))));
      }
    };
    void run();
    return()=>{
      cancelled=true;
      if(timeout)clearTimeout(timeout);
      socket.current?.close();
      socket.current=null;
    };
  },[session,sync]);

  const createOrJoin=async (event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setConnecting(true);setStatus("");
    try {
      const response=await request<Session>(
        mode==="create"?"/rooms":"/rooms/join",undefined,
        mode==="create"?{displayName,teamName}:{roomCode:joinCode.trim().toUpperCase(),displayName,teamName}
      );
      sessionStorage.setItem(STORAGE_KEY,JSON.stringify(response));
      setSnapshot(null);
      setSession(response);
    } catch(err) {
      setStatus(err instanceof Error?err.message:"Unable to create or join a room");
    } finally {setConnecting(false);}
  };
  const mutate=async(path:string,body:Record<string,number|string>={})=>{
    if(!session||busy)return;
    setBusy(true);setStatus("");
    try {
      await request("/rooms/"+session.roomCode+"/"+path,session.token,body);
      await sync(session);
    }catch(err){setStatus(err instanceof Error?err.message:"Action rejected");}
    finally{setBusy(false);}
  };
  const recommend=async()=>{
    if(!session || strategyBusy)return;
    setStrategyBusy(true);setStatus("");
    try {
      setStrategy(await request<Recommendation>("/rooms/"+session.roomCode+"/recommendations",session.token));
    } catch(err){setStatus(err instanceof Error?err.message:"Optimization failed");}
    finally{setStrategyBusy(false);}
  };
  const logout=()=>{
    sessionStorage.removeItem(STORAGE_KEY);socket.current?.close();
    setSession(null);setSnapshot(null);setConnected(false);setStatus("");setStrategy(null);
  };
  const current=snapshot?.players.find(p=>p.id===snapshot.activePlayerId);
  const leader=snapshot?.teams.find(t=>t.id===snapshot.leaderTeamId);
  const myTeam=snapshot?.teams.find(t=>t.id===snapshot.me?.teamId);
  const isHost=Boolean(snapshot?.me?.isHost);
  const nextBid=snapshot?.leadingBid? snapshot.leadingBid+10 : (current?.basePrice??0);
  const canBid=Boolean(current && myTeam && myTeam.budget>=nextBid &&
    myTeam.id!==snapshot?.leaderTeamId && myTeam.playerIds.length<11);
  const visible=useMemo(()=>snapshot?.players.filter(p=>filter==="all"||p.role===filter)??[],
    [snapshot?.players,filter]);
  const sold=snapshot?.players.filter(p=>p.sold).length??0;
  const nameForTeam=(id:string)=>snapshot?.teams.find(x=>x.id===id)?.name??"Unassigned";
  const nameForPlayer=(id:string)=>snapshot?.players.find(x=>x.id===id)?.name??"";
  const noteForEvent=(e:AuctionEvent)=>{
    if(e.kind==="team_joined")return nameForTeam(e.teamId)+" joined the room";
    if(e.kind==="nominated")return nameForPlayer(e.playerId)+" nominated";
    if(e.kind==="bid_accepted")return nameForTeam(e.teamId)+" bid "+fmt(e.amount)+" credits";
    if(e.kind==="sold")return nameForPlayer(e.playerId)+" sold to "+nameForTeam(e.teamId);
    if(e.kind==="unsold")return nameForPlayer(e.playerId)+" went unsold";
    return "Auction completed";
  };
  if(!ready)return <div className="loading-screen">Loading AuctionMesh…</div>;
  if(!session)return <div className="entry-page">
    <header className="entry-nav"><a href="/" className="brand"><span className="brand-symbol"><Layers3 size={22}/></span>Auction<span>Mesh</span></a>
      <a href="https://github.com/pb1803/auction-mesh" target="_blank" rel="noreferrer" className="entry-repo"><Github size={17}/> Source code</a>
    </header>
    <div className="entry-layout">
      <section className="entry-intro">
        <div className="eyebrow"><span className="green-dot"/> THE REAL-TIME DRAFTING ENGINE</div>
        <h1>Build a team.<br/><em>Own the auction.</em></h1>
        <p>A real-time multiplayer auction built on server-authoritative C++, durable PostgreSQL transactions and live WebSocket updates.</p>
        <div className="entry-benefits">
          <div><ShieldCheck size={20}/><span><strong>Fair by design</strong>Every bid is verified on the server.</span></div>
          <div><Radio size={20}/><span><strong>Live everywhere</strong>Everyone sees the same auction state.</span></div>
          <div><Database size={20}/><span><strong>State that survives</strong>Persistent PostgreSQL-backed rooms.</span></div>
        </div>
      </section>
      <section className="entry-card">
        <div className="entry-card-title"><div className="entry-icon"><Gavel size={22}/></div><h2>Enter the arena</h2><p>Create a room or join an existing auction.</p></div>
        <div className="mode-switch" role="group" aria-label="Choose room action">
          <button type="button" className={mode==="create"?"selected":""} onClick={()=>{setMode("create");setStatus("");}}>Create room</button>
          <button type="button" className={mode==="join"?"selected":""} onClick={()=>{setMode("join");setStatus("");}}>Join room</button>
        </div>
        <form onSubmit={e=>void createOrJoin(e)} className="entry-form">
          {mode==="join"&&<label>Room code<input required maxLength={8} value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} placeholder="8-character code" autoComplete="off"/></label>}
          <label>Your name<input required minLength={2} maxLength={70} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="e.g. Alex Morgan"/></label>
          <label>Franchise name<input required minLength={2} maxLength={70} value={teamName} onChange={e=>setTeamName(e.target.value)} placeholder="e.g. Mumbai Falcons"/></label>
          {status&&<p className="form-error" role="alert">{status}</p>}
          <button className="primary-btn" disabled={connecting} type="submit">{connecting?"Connecting…":mode==="create"?"Create auction room":"Join auction"} <ArrowRight size={17}/></button>
        </form>
        <div className="entry-foot"><LockKeyhole size={15}/> Your private session stays in this browser tab.</div>
      </section>
    </div>
    <footer className="entry-footer">AUCTIONMESH / REAL-TIME SYSTEMS ENGINEERING</footer>
  </div>;

  return <div className="app">
    <aside className="sidebar">
      <a href="/" className="logo brand"><span className="brand-symbol"><Layers3 size={22}/></span>Auction<span>Mesh</span></a>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Dashboard">
        <a className="nav-item active" href="#overview"><Activity size={18}/> Overview</a>
        <a className="nav-item" href="#arena"><Gavel size={18}/> Live bidding</a>
        <a className="nav-item" href="#franchises"><Users size={18}/> Franchises</a>
        <a className="nav-item" href="#catalog"><Database size={18}/> Player pool</a>
      </nav>
      <div className="sidebar-label nav-label-2">ENGINEERING</div>
      <div className="nav-item muted"><ShieldCheck size={18}/> Verified bidding</div>
      <div className="nav-item muted"><Radio size={18}/> Event synchronization</div>
      <div className="sidebar-bottom"><div className="side-status"><span className={connected?"green-dot":"amber-dot"}/><div><strong>{connected?"Connected":"Reconnecting"}</strong><small>PostgreSQL-powered room</small></div></div><button className="exit-link" onClick={logout}><LogOut size={17}/> Leave on this device</button></div>
    </aside>
    <main className="workspace" id="overview">
      <header className="topbar"><div className="breadcrumb">Workspace <ChevronRight size={13}/> <strong>{session.roomCode}</strong></div><div className="top-actions"><span className="dev-chip">{isHost?"ROOM HOST":"FRANCHISE OWNER"}</span><button title="Refresh" aria-label="Refresh" className="icon-btn" onClick={()=>void sync(session).catch(err=>setStatus(String(err)))}><RefreshCw size={17}/></button><div className="profile">{initials(snapshot?.me?.displayName??"AM")}</div></div></header>
      <div className="dashboard">
        <div className="heading-row"><div><div className="eyebrow"><span className="green-dot"/> LIVE AUCTION PLATFORM</div><h1>Auction Command Center<span>.</span></h1><p>Every franchise. Every bid. One consistent state.</p></div>
          <button className="room-code" title="Copy invite code" onClick={()=>void navigator.clipboard.writeText(session.roomCode)}><div><small>INVITE CODE</small><strong>{session.roomCode}</strong></div><Copy size={17}/></button></div>
        {status&&<div className="notice error" role="alert">{status}</div>}
        <div className="notice"><Sparkles size={17}/><span>{snapshot?.phase==="complete"?"Auction completed":snapshot?.phase==="lobby"?"Share your code and invite franchises.":"Auction in progress — bids are server verified."}</span><span className="connection-indicator">{connected?<><Wifi size={15}/> LIVE</>:<><WifiOff size={15}/> SYNCING</>}</span></div>
        <div className="metrics">
          <Meta label="PARTICIPATING TEAMS" value={snapshot?.teams.length??"—"}/>
          <Meta label="PLAYER POOL" value={snapshot?.players.length??"—"}/>
          <Meta label="PLAYERS SOLD" value={sold}/>
          <Meta label="ROOM VERSION" value={snapshot?.version??"—"}/>
        </div>
        <div className="primary-grid">
          <section className="panel auction-panel" id="arena">
            <div className="panel-title"><div><span className="overline">AUCTION ROOM</span><h2>On the auction block</h2></div><span className="phase-pill"><span className="green-dot"/>{snapshot?.phase??"Loading"}</span></div>
            {current?<div className="player-spotlight"><div className="player-initial">{initials(current.name)}</div><div><span className="role-pill">{labelRole(current.role)}</span><h3>{current.name}</h3><p>Base price · {fmt(current.basePrice)} credits</p></div></div>
            :<div className="empty-spotlight"><div className="empty-circle"><Gavel size={28}/></div><h3>{snapshot?.phase==="complete"?"Auction complete":snapshot?.phase==="lobby"?"Ready to start":"Next nomination"}</h3><p>{snapshot?.phase==="complete"?"Final squad results are listed below.":isHost?"Pick an available player below to start a lot.":"The host nominates each player. Invite other franchises to participate."}</p></div>}
            <div className="bid-area"><div className="current-bid"><small>CURRENT HIGHEST BID</small><strong><CircleDollarSign size={29}/>{fmt(snapshot?.leadingBid??0)}</strong><span>{leader?leader.name+" is leading":"No active bid"}</span></div><div className="bid-action"><label>YOUR FRANCHISE</label><div className="franchise-identity">{myTeam?.name??"Loading…"}</div><button className="primary-btn" disabled={!canBid||busy} onClick={()=>void mutate("bid",{amount:nextBid})}>Bid {fmt(nextBid)} credits <ArrowRight size={16}/></button></div></div>
            <div className="panel-footer"><span><ShieldCheck size={15}/> Atomic server-side settlement</span>{isHost&&current&&<button className="text-button" disabled={busy} onClick={()=>void mutate("close")}>Close lot <ArrowRight size={15}/></button>}{isHost&&!current&&snapshot?.phase!=="complete"&&snapshot?.phase!=="lobby"&&<button className="text-button" disabled={busy} onClick={()=>void mutate("finish")}>Finish auction <ArrowRight size={15}/></button>}</div>
          </section>
          <section className="panel" id="franchises"><div className="panel-title"><div><span className="overline">TEAM OVERVIEW</span><h2>Franchise standings</h2></div><span className="subtle-text">{snapshot?.teams.length??0} TEAMS</span></div>
            <div className="team-list">{snapshot?.teams.map((team,i)=><div className="team-row" key={team.id}><div className={"team-emblem emblem-"+i%4}>{initials(team.name)}</div><div className="team-info"><strong>{team.name} {team.id===snapshot.me?.teamId&&<span className="you-chip">YOU</span>}</strong><small>{team.playerIds.length}/11 players</small></div><div className="team-money"><strong>{fmt(team.budget)}</strong><small>credits left</small></div></div>)}</div>
            <div className="panel-footer"><span><Trophy size={15}/> Drafting excellence</span><span className="subtle-text">MAX 8 TEAMS</span></div></section>
        </div>
        <div className="secondary-grid">
          <section className="panel" id="catalog"><div className="panel-title"><div><span className="overline">PLAYER INTELLIGENCE</span><h2>Player catalog & activity</h2></div><div className="segment"><button className={tab==="catalog"?"active":""} onClick={()=>setTab("catalog")}>Players</button><button className={tab==="activity"?"active":""} onClick={()=>setTab("activity")}>Activity</button></div></div>
            {tab==="catalog"?<><div className="filters">{(["all","batter","bowler","all_rounder","wicketkeeper"] as const).map(r=><button key={r} className={filter===r?"selected":""} onClick={()=>setFilter(r)}>{r==="all"?"All players":roles[r]}</button>)}</div><div className="player-list"><div className="player-row player-list-head"><span>PLAYER</span><span>ROLE</span><span>BASE</span><span>STATUS</span><span/></div>
              {visible.map(p=><div className="player-row" key={p.id}><div className="player-name"><span className="small-avatar">{initials(p.name)}</span><strong>{p.name}</strong></div><span className="role-text">{labelRole(p.role)}</span><strong className="price-text">{fmt(p.basePrice)}</strong><span className={p.auctioned?"player-status unavailable":"player-status"}>{p.sold?"SOLD":p.auctioned?"UNSOLD":"AVAILABLE"}</span><button className="nominate-btn" aria-label={"Nominate "+p.name} title={isHost?"Nominate":"Host controls nominations"} disabled={!isHost||p.auctioned||Boolean(current)||busy||snapshot?.phase==="complete"||(snapshot?.teams.length??0)<2} onClick={()=>void mutate("nominate",{playerId:p.id})}><ArrowRight size={16}/></button></div>)}</div></>
            :<div className="event-list">{[...(snapshot?.events??[])].reverse().map(e=><div className="event-row" key={e.sequence}><span className="sequence">#{e.sequence}</span><span>{noteForEvent(e)}</span><small>{e.kind.replaceAll("_"," ")}</small></div>)}{!snapshot?.events.length&&<p className="empty-caption">No events recorded yet.</p>}</div>}
          </section>
          <section className="panel insights-panel"><div className="insights-icon"><BadgeCheck size={25}/></div><span className="overline">BUILT FOR CORRECTNESS</span><h2>Concurrency without compromise.</h2><p>Bids are serialized in PostgreSQL transactions. A client never chooses its own team identity or declares a winner.</p><button className="strategy-button" onClick={()=>void recommend()} disabled={strategyBusy}>
          {strategyBusy?"Optimizing squad…":"Run C++ squad optimizer"} <ArrowRight size={16}/>
        </button>
        {strategy&&<div className="strategy-results">
          <strong>{strategy.feasible?"Optimized squad available":"No feasible squad"}</strong>
          <span>{strategy.feasible?fmt(strategy.totalCost)+" credits · "+strategy.totalScore+" performance points":"Budget or player roles cannot satisfy every constraint."}</span>
          {strategy.selected.slice(0,5).map(item=><div className="strategy-row" key={item.id}><span>{item.name}</span><b>{item.score} pts</b></div>)}
          {strategy.selected.length>5&&<small>+{strategy.selected.length-5} more selections</small>}
          <small>{fmt(strategy.nodesExplored)} search nodes explored</small>
        </div>}
        <div className="checklist"><span><Check size={16}/> Transactional room locks</span><span><Check size={16}/> Hashed room memberships</span><span><Check size={16}/> Ephemeral WebSocket tickets</span><span><Check size={16}/> Deterministic event sequence</span></div><a href="https://github.com/pb1803/auction-mesh" target="_blank" rel="noreferrer">Explore source code <ArrowRight size={16}/></a></section>
        </div>
        <footer><span>AUCTIONMESH · SOFTWARE ENGINEERING PORTFOLIO</span><span><Activity size={14}/> C++20 + PostgreSQL + WebSockets</span></footer>
      </div>
    </main>
  </div>;
}
