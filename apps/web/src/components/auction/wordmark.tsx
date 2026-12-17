"use client";
import { Layers3, Moon, Sun } from "lucide-react";
import { useEffect,useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Wordmark({compact=false,className}:{compact?:boolean;className?:string}){
 return <div className={cn("flex items-center gap-2.5 select-none",className)}>
  <div className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-[#6252ec] text-white shadow-[0_6px_18px_rgba(95,78,232,.22)]">
   <Layers3 size={21} strokeWidth={2.4}/>
  </div>
  {!compact&&<span className="font-display text-[19px] font-extrabold tracking-[-.065em] text-foreground">Auction<span className="text-[#6252ec] dark:text-[#ad9dff]">Mesh</span></span>}
 </div>;
}
export function ThemeToggle(){
 const {theme,setTheme}=useTheme();
 const [mounted,setMounted]=useState(false);
 useEffect(()=>setMounted(true),[]);
 return <Button variant="outline" size="icon" aria-label="Toggle dark mode" title="Toggle theme"
   onClick={()=>setTheme(theme==="dark"?"light":"dark")}>
   {mounted&&theme==="dark"?<Sun size={17}/>:<Moon size={17}/>}
  </Button>;
}
