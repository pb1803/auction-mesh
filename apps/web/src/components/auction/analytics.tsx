"use client";
import { useMemo } from "react";
import { Bar,BarChart,CartesianGrid,Cell,Legend,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis } from "recharts";
import { ArrowUpRight,BarChart3,PieChart as PieIcon,ShieldCheck,TrendingUp,Trophy,Users,Wallet } from "lucide-react";
import { Card,CardContent,CardHeader,CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { credits } from "@/lib/utils";
import { ROLE_LABEL,type Role,type Snapshot } from "@/lib/types";
const COLORS=["#6857e6","#ff8a62","#7a9df3","#c2a0f3","#dfb566","#69a8d7","#9f91d5","#d897b7"];
export function Analytics({snapshot}:{snapshot:Snapshot}){
 const budgetData=useMemo(()=>snapshot.teams.map((t,i)=>({
  id:t.id,name:t.name.length>14?t.name.slice(0,11)+"…":t.name,
  spent:Math.max(0,1000-t.budget),remaining:t.budget,color:COLORS[i%COLORS.length]
 })),[snapshot.teams]);
 const roleData=useMemo(()=>{
  const counts=new Map<Role,number>();
  for(const p of snapshot.players)if(p.sold)counts.set(p.role,(counts.get(p.role)||0)+1);
  return Array.from(counts,([role,value])=>({name:ROLE_LABEL[role],value}));
 },[snapshot.players]);
 const highestRating=Math.max(0,...snapshot.players.filter(p=>p.sold).map(p=>p.performanceScore));
 const totalSpent=budgetData.reduce((sum,t)=>sum+t.spent,0);
 const sold=snapshot.players.filter(p=>p.sold).length;
 const complete=snapshot.players.filter(p=>p.auctioned).length;
 return <div className="space-y-5">
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
   <Metric label="TOTAL SPENT" value={credits(totalSpent)} suffix="credits" icon={<Wallet size={18}/>} />
   <Metric label="PLAYERS SOLD" value={String(sold)} suffix="across league" icon={<Trophy size={18}/>} />
   <Metric label="AUCTIONED LOTS" value={String(complete)} suffix={"of "+snapshot.players.length} icon={<BarChart3 size={18}/>} />
   <Metric label="TOP RATING SOLD" value={String(highestRating||"—")} suffix="performance points" icon={<TrendingUp size={18}/>} />
  </div>
  <div className="grid gap-5 xl:grid-cols-2">
   <Card>
    <CardHeader><p className="label-kicker">SPENDING INTELLIGENCE</p><CardTitle className="mt-2">Franchise budget breakdown</CardTitle><p className="mt-1 text-xs text-muted-foreground">Credits spent versus reserve left in each franchise.</p></CardHeader>
    <CardContent>
     {budgetData.length?<div className="h-[290px] min-w-0" role="img" aria-label="Stacked bars comparing franchise spending and remaining credits"><ResponsiveContainer width="100%" height="100%">
      <BarChart data={budgetData} margin={{top:10,right:10,left:-25,bottom:8}}>
       <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e8e7f0"/>
       <XAxis dataKey="name" tick={{fontSize:10,fill:"#9090a8"}} axisLine={false} tickLine={false}/>
       <YAxis tick={{fontSize:10,fill:"#9090a8"}} axisLine={false} tickLine={false}/>
       <Tooltip formatter={(value:number,name:string)=>[credits(value)+" credits",name]}/>
       <Bar dataKey="spent" stackId="budget" name="Spent" fill="#6957e6" radius={[0,0,3,3]}/>
       <Bar dataKey="remaining" stackId="budget" name="Remaining" fill="#e3dfff" radius={[4,4,0,0]}/>
      </BarChart>
     </ResponsiveContainer></div>:<p className="py-16 text-center text-sm text-muted-foreground">Franchises appear as they join the room.</p>}
     <div className="mt-3 flex justify-center gap-5 text-xs text-muted-foreground"><span className="flex items-center gap-2"><i className="size-2.5 rounded-sm bg-[#6957e6]"/> Spent</span><span className="flex items-center gap-2"><i className="size-2.5 rounded-sm bg-[#e3dfff]"/> Remaining</span></div>
    </CardContent>
   </Card>
   <Card>
    <CardHeader><p className="label-kicker">ROSTER COMPOSITION</p><CardTitle className="mt-2">Drafted role distribution</CardTitle><p className="mt-1 text-xs text-muted-foreground">Compare selected roles across every franchise.</p></CardHeader>
    <CardContent>
     {sold?<div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
      <div className="relative h-[220px] w-full max-w-[260px] flex-1">
       <ResponsiveContainer width="100%" height="100%">
        <PieChart><Pie data={roleData} dataKey="value" nameKey="name" innerRadius={67} outerRadius={91} paddingAngle={3} stroke="none">
         {roleData.map((entry,i)=><Cell key={entry.name} fill={COLORS[i%COLORS.length]}/>)}
        </Pie><Tooltip/></PieChart>
       </ResponsiveContainer>
       <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-3xl font-extrabold">{sold}</span><span className="text-[10px] font-bold text-muted-foreground">DRAFTED</span></div>
      </div>
      <div className="grid w-full flex-1 gap-3">{roleData.map((item,i)=><div key={item.name} className="flex items-center justify-between gap-3 text-xs"><span className="flex items-center gap-2 text-muted-foreground"><i className="size-2.5 rounded-full" style={{backgroundColor:COLORS[i%COLORS.length]}}/>{item.name}</span><strong>{item.value}</strong></div>)}</div>
     </div>:<div className="grid min-h-[220px] place-items-center"><div className="text-center"><PieIcon className="mx-auto mb-3 text-muted-foreground" size={26}/><p className="text-sm font-bold">No roster data yet.</p><p className="mt-1 text-xs text-muted-foreground">Charts populate as athletes are sold.</p></div></div>}
    </CardContent>
   </Card>
  </div>
  <Card>
   <CardHeader><p className="label-kicker">AUCTION CONTROL</p><CardTitle className="mt-2">System integrity and progress</CardTitle></CardHeader>
   <CardContent>
    <div className="grid gap-5 md:grid-cols-3">
     <div className="rounded-xl border border-border p-4"><ShieldCheck size={21} className="text-primary"/><p className="mt-3 text-xs font-bold">Transaction-safe bidding</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">The PostgreSQL room row serializes competing bids and settlements.</p></div>
     <div className="rounded-xl border border-border p-4"><Users size={21} className="text-[#de754b]"/><p className="mt-3 text-xs font-bold">Room membership</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{snapshot.teams.length} of 8 permitted franchises currently participate.</p></div>
     <div className="rounded-xl border border-border p-4"><BarChart3 size={21} className="text-primary"/><p className="mt-3 text-xs font-bold">Versioned event history</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Room state version {snapshot.version}, with a durable ordered event log.</p></div>
    </div>
   </CardContent>
  </Card>
 </div>;
}
function Metric({label,value,suffix,icon}:{label:string;value:string;suffix:string;icon:React.ReactNode}){
 return <Card className="p-5"><div className="flex items-center justify-between"><span className="label-kicker">{label}</span><span className="text-primary">{icon}</span></div><strong className="mt-5 block font-display text-3xl font-extrabold tracking-[-.06em]">{value}</strong><p className="mt-1 text-[11px] text-muted-foreground">{suffix}</p></Card>;
}
