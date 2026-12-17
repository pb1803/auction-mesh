"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Check,Copy,Link as LinkIcon,Share2,Users } from "lucide-react";
import { Dialog,DialogContent,DialogTitle,DialogDescription,DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
export function ShareDialog({roomCode,children,open,onOpenChange}:{roomCode:string;children?:React.ReactNode;open?:boolean;onOpenChange?:(value:boolean)=>void}){
 const [copied,setCopied]=useState(false);
 async function copy(text:string){
  try{
   await navigator.clipboard.writeText(text);
   setCopied(true);
   toast.success("Invite copied to clipboard");
   setTimeout(()=>setCopied(false),1400);
  }catch{toast.error("Clipboard unavailable. Copy the code manually.");}
 }
 const link=typeof window!=="undefined"?window.location.origin+"/?join="+roomCode:"";
 return <Dialog open={open} onOpenChange={onOpenChange}>
  {children&&<DialogTrigger asChild>{children}</DialogTrigger>}
  <DialogContent>
   <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-indigo-100 text-primary dark:bg-indigo-500/15"><Share2 size={22}/></div>
   <Badge variant="subtle">ROOM INVITE</Badge>
   <DialogTitle className="mt-3 font-display text-2xl font-extrabold tracking-[-.05em]">Build your league.</DialogTitle>
   <DialogDescription className="mt-2 text-sm leading-6 text-muted-foreground">Invite up to seven more franchise owners. They can join before bidding begins.</DialogDescription>
   <div className="mt-7 rounded-2xl border border-dashed border-indigo-300 bg-[#f5f3ff] p-6 text-center dark:border-indigo-700 dark:bg-indigo-500/10">
    <p className="text-[10px] font-bold tracking-[.18em] text-[#8176be]">YOUR PRIVATE ROOM CODE</p>
    <strong className="mt-2 block font-mono text-[29px] font-black tracking-[.15em] text-[#4f41ce] dark:text-indigo-200">{roomCode}</strong>
   </div>
   <div className="mt-5 grid gap-3 sm:grid-cols-2">
    <Button variant="outline" onClick={()=>void copy(roomCode)}>{copied?<Check size={16}/>:<Copy size={16}/>} Copy code</Button>
    <Button onClick={()=>void copy(link)}><LinkIcon size={16}/> Copy invite link</Button>
   </div>
   <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Users size={15} className="mt-0.5 shrink-0"/> Only players with the code can discover your room. Host permissions stay with the creator.</p>
  </DialogContent>
 </Dialog>;
}
