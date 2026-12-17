"use client";
import { useState } from "react";
import { ArrowRight,BrainCircuit,ChartNoAxesCombined,Check,ChevronRight,Lightbulb,LoaderCircle,Sparkles,Target,WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog,DialogContent,DialogDescription,DialogTitle } from "@/components/ui/dialog";
import { credits } from "@/lib/utils";
import { ROLE_LABEL,type OptimizerResult } from "@/lib/types";
type Props={strategy:OptimizerResult|null;loading:boolean;onOptimize:()=>Promise<void>};
export function StrategyPanel({strategy,loading,onOptimize}:Props){
 const [open,setOpen]=useState(false);
 const run=()=>{setOpen(true);void onOptimize();};
 return <>
  <Card className="relative overflow-hidden border-[#dad6ff] bg-gradient-to-br from-[#f4f1ff] via-card to-[#fff8f4] p-6 dark:border-[#454077] dark:from-[#242342] dark:to-[#26203a]">
   <div className="absolute -right-12 -top-20 size-56 rounded-full border-[25px] border-[#7564ee]/8"/>
   <div className="relative z-10">
    <div className="flex size-11 items-center justify-center rounded-2xl bg-[#ebe7ff] text-[#6350d6] dark:bg-indigo-500/15 dark:text-indigo-200"><BrainCircuit size={23}/></div>
    <Badge variant="default" className="mt-5">C++ ALGORITHM</Badge>
    <h3 className="mt-3 max-w-xs font-display text-xl font-extrabold tracking-[-.05em]">Your next move, mathematically optimized.</h3>
    <p className="mt-3 max-w-[320px] text-xs leading-[1.8] text-muted-foreground">Let the exact branch-and-bound solver find your best feasible squad within roster, role and budget limits.</p>
    <Button className="mt-6 w-full sm:w-auto" onClick={run} disabled={loading}>{loading?<LoaderCircle className="animate-spin" size={16}/>:<WandSparkles size={16}/>} Run squad optimizer <ArrowRight size={16}/></Button>
    <p className="mt-3 text-[10px] text-muted-foreground">Real C++20 algorithm · No AI-generated recommendations</p>
   </div>
  </Card>
  <Dialog open={open} onOpenChange={setOpen}>
   <DialogContent className="w-[min(95vw,650px)]">
    <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-indigo-100 text-primary dark:bg-indigo-500/15"><BrainCircuit size={24}/></div>
    <Badge variant="default">EXACT OPTIMIZATION</Badge>
    <DialogTitle className="mt-3 font-display text-2xl font-extrabold tracking-[-.05em]">Squad strategy lab</DialogTitle>
    <DialogDescription className="mt-2 text-sm leading-6 text-muted-foreground">The C++ solver maximizes simulated performance while respecting your franchise budget, available slots and role composition.</DialogDescription>
    {loading?<div className="grid min-h-[250px] place-items-center"><div className="text-center"><LoaderCircle size={28} className="mx-auto animate-spin text-primary"/><p className="mt-3 text-xs text-muted-foreground">Exploring feasible combinations…</p></div></div>:
    strategy?<div className="mt-6 space-y-5">
     {strategy.feasible?<><div className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-4 text-center">
       <div><strong className="font-display text-2xl font-bold">{strategy.totalScore}</strong><p className="mt-1 text-[10px] text-muted-foreground">Total score</p></div>
       <div><strong className="font-display text-2xl font-bold">{credits(strategy.totalCost)}</strong><p className="mt-1 text-[10px] text-muted-foreground">Credits</p></div>
       <div><strong className="font-display text-2xl font-bold">{strategy.selected.length}</strong><p className="mt-1 text-[10px] text-muted-foreground">Selections</p></div>
      </div>
      <div className="max-h-[300px] space-y-2 overflow-auto pr-2">
       {strategy.selected.map(item=><div key={item.id} className="flex items-center justify-between rounded-xl border border-border px-4 py-3"><div><p className="text-xs font-bold">{item.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{ROLE_LABEL[item.role]} · {credits(item.price)} credits</p></div><Badge variant="outline">{item.score} PTS</Badge></div>)}
      </div></>:
      <div className="rounded-xl border border-orange-200 bg-orange-50 p-5 text-center dark:border-orange-500/20 dark:bg-orange-500/10"><Target size={24} className="mx-auto text-orange-500"/><p className="mt-2 text-sm font-bold">No feasible team found</p><p className="mt-2 text-xs leading-6 text-muted-foreground">With the remaining budget, available athletes and role minimums, no full legal squad can be assembled.</p></div>}
     <p className="text-[11px] text-muted-foreground"><Lightbulb className="mr-1 inline" size={13}/>{credits(strategy.nodesExplored)} candidate-search nodes examined by the exact solver. Scores are simulated, not predictions.</p>
    </div>:<p className="mt-7 text-sm text-muted-foreground">Optimization results appear here.</p>}
   </DialogContent>
  </Dialog>
 </>;
}
