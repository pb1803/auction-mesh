"use client";
import { useCallback,useEffect,useRef,useState } from "react";
import { toast } from "sonner";
import { api,ApiError } from "@/lib/api";
import type { RoomSession,Snapshot,OptimizerResult } from "@/lib/types";

const SESSION_KEY="auctionmesh.session.v2";
type Connection="connecting"|"connected"|"reconnecting";

export function useAuctionRoom(){
 const [ready,setReady]=useState(false);
 const [session,setSession]=useState<RoomSession|null>(null);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [connection,setConnection]=useState<Connection>("connecting");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [strategy,setStrategy]=useState<OptimizerResult|null>(null);
 const [strategyBusy,setStrategyBusy]=useState(false);
 const [onlineTeams,setOnlineTeams]=useState<string[]>([]);
 const socketRef=useRef<WebSocket|null>(null);
 const sessionRef=useRef<RoomSession|null>(null);

 useEffect(()=>{
  try{
   const saved=sessionStorage.getItem(SESSION_KEY);
   if(saved){
    const parsed=JSON.parse(saved) as Partial<RoomSession>;
    if(typeof parsed.roomCode==="string"&&typeof parsed.token==="string"&&
       typeof parsed.teamId==="string"&&typeof parsed.isHost==="boolean"){
       const restored=parsed as RoomSession;
       sessionRef.current=restored;
       setSession(restored);
    }
   }
  }catch{/* Invalid client session should not block the app. */}
  setReady(true);
 },[]);

 const refresh=useCallback(async(s?:RoomSession)=>{
  const active=s??sessionRef.current;
  if(!active)return null;
  const data=await api<Snapshot>("/rooms/"+active.roomCode,active.token);
  if(active.token===sessionRef.current?.token){
   setSnapshot(previous=>(!previous||data.version>=previous.version)?data:previous);
   setError("");
  }
  return data;
 },[]);

 useEffect(()=>{
  if(!session)return;
  let cancelled=false;
  let attempts=0;
  let retryTimer:ReturnType<typeof setTimeout>|undefined;
  let heartbeat:ReturnType<typeof setInterval>|undefined;
  let reconciliation:ReturnType<typeof setInterval>|undefined;
  const open=async()=>{
   if(cancelled)return;
   try{
    await refresh(session);
    if(cancelled)return;
    const {ticket}=await api<{ticket:string}>("/rooms/"+session.roomCode+"/ws-ticket",session.token,{});
    if(cancelled)return;
    const endpoint=process.env.NEXT_PUBLIC_WS_URL??"ws://127.0.0.1:8080/ws";
    const url=new URL(endpoint);
    url.searchParams.set("ticket",ticket);
    const ws=new WebSocket(url.toString());
    socketRef.current=ws;
    ws.onopen=()=>{
     if(cancelled)return;
     attempts=0;
     ws.send("ping");
     if(heartbeat)clearInterval(heartbeat);
     heartbeat=setInterval(()=>{if(ws.readyState===WebSocket.OPEN)ws.send("ping")},15000);
     if(reconciliation)clearInterval(reconciliation);
     reconciliation=setInterval(()=>{void refresh(session).catch(()=>{})},20000);
     setConnection("connected");
     setError("");
    };
    ws.onmessage=event=>{
     if(cancelled)return;
     try{
      const message=JSON.parse(event.data) as {type:string;data:Snapshot};
      if(message.type!=="snapshot")return;
      setSnapshot(previous=>(!previous || message.data.version>=previous.version)?{
       ...message.data,
       me:previous?.me
      }:previous);
     }catch{/* Drop malformed frames rather than losing the room. */}
    };
    ws.onclose=()=>{
     if(heartbeat)clearInterval(heartbeat);
     if(reconciliation)clearInterval(reconciliation);
     if(cancelled)return;
     setConnection("reconnecting");
     retryTimer=setTimeout(()=>{void open()},Math.min(12000,1000*2**Math.min(attempts++,4)));
    };
    ws.onerror=()=>{
     if(!cancelled)setConnection("reconnecting");
    };
   }catch(reason){
    if(cancelled)return;
    const message=reason instanceof Error?reason.message:"Unable to synchronize room";
    setError(message);
    setConnection("reconnecting");
    if(reason instanceof ApiError && reason.status===401){
     toast.error("Your room session expired. You can leave and join a new room.");
    }else{
     retryTimer=setTimeout(()=>{void open()},Math.min(12000,1000*2**Math.min(attempts++,4)));
    }
   }
  };
  void open();
  return()=>{
   cancelled=true;
   if(retryTimer)clearTimeout(retryTimer);
   if(heartbeat)clearInterval(heartbeat);
   if(reconciliation)clearInterval(reconciliation);
   socketRef.current?.close();
   socketRef.current=null;
  };
 },[session,refresh]);

 useEffect(()=>{
  if(!session)return;
  let cancelled=false;
  const poll=async()=>{
   try{
    const data=await api<{onlineTeamIds:string[]}>("/rooms/"+session.roomCode+"/presence",session.token);
    if(!cancelled && Array.isArray(data.onlineTeamIds))setOnlineTeams(data.onlineTeamIds);
   }catch{/* Presence is advisory; losing it must not interrupt bidding. */}
  };
  void poll();
  const id=setInterval(()=>{void poll()},15000);
  return()=>{cancelled=true;clearInterval(id)};
 },[session]);

 const enter=useCallback(async(args:{
  mode:"create"|"join";displayName:string;teamName:string;roomCode?:string;
 })=>{
  setBusy(true);setError("");
  try{
   const room=await api<RoomSession>(args.mode==="create"?"/rooms":"/rooms/join",undefined,
    args.mode==="create"
     ?{displayName:args.displayName.trim(),teamName:args.teamName.trim()}
     :{roomCode:(args.roomCode??"").trim().toUpperCase(),displayName:args.displayName.trim(),teamName:args.teamName.trim()});
   sessionStorage.setItem(SESSION_KEY,JSON.stringify(room));
   sessionRef.current=room;
   setSnapshot(null);
   setStrategy(null);
   setOnlineTeams([]);
   setConnection("connecting");
   setSession(room);
   toast.success(args.mode==="create"?"Auction room created":"You're in the auction!");
   return true;
  }catch(reason){
   const message=reason instanceof Error?reason.message:"Could not enter room.";
   setError(message);
   toast.error(message);
   return false;
  }finally{setBusy(false);}
 },[]);

 const act=useCallback(async(
  action:"nominate"|"bid"|"close"|"finish",
  body:Record<string,string|number>={}
 )=>{
  const current=sessionRef.current;
  if(!current)return false;
  setBusy(true);setError("");
  try{
   await api("/rooms/"+current.roomCode+"/"+action,current.token,body,
     action==="bid"&&typeof crypto!=="undefined"&&typeof crypto.randomUUID==="function"?crypto.randomUUID():undefined);
   await refresh(current);
   const message={
    nominate:"Player nominated. Bidding is open.",
    bid:"Bid accepted by the auction engine!",
    close:"Lot settled and recorded.",
    finish:"Auction completed successfully."
   }[action];
   toast.success(message);
   setStrategy(null);
   return true;
  }catch(reason){
   const message=reason instanceof Error?reason.message:"Action rejected.";
   setError(message);
   toast.error(message);
   return false;
  }finally{setBusy(false);}
 },[refresh]);

 const optimize=useCallback(async()=>{
  const current=sessionRef.current;
  if(!current)return;
  setStrategyBusy(true);
  try{
   const result=await api<OptimizerResult>("/rooms/"+current.roomCode+"/recommendations",current.token);
   setStrategy(result);
   if(result.feasible)toast.success("Optimal squad generated by C++ engine");
   else toast.info("No feasible squad satisfies every role constraint.");
  }catch(reason){toast.error(reason instanceof Error?reason.message:"Optimizer unavailable");}
  finally{setStrategyBusy(false);}
 },[]);

 const leave=useCallback(()=>{
  sessionStorage.removeItem(SESSION_KEY);
  socketRef.current?.close();
  sessionRef.current=null;
  setSession(null);
  setSnapshot(null);
  setStrategy(null);
  setOnlineTeams([]);
  setError("");
  setConnection("connecting");
 },[]);

 return {ready,session,snapshot,connection,busy,error,strategy,strategyBusy,
  enter,act,optimize,refresh,leave,setError,onlineTeams};
}
