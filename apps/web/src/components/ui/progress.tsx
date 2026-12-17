"use client";
import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";
export function Progress({value=0,className,indicatorClassName,...props}:React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>&{indicatorClassName?:string}){
 return <ProgressPrimitive.Root className={cn("relative h-2 w-full overflow-hidden rounded-full bg-muted",className)} value={value} {...props}>
 <ProgressPrimitive.Indicator className={cn("block h-full w-full rounded-full bg-primary transition-transform duration-500 ease-out",indicatorClassName)} style={{transform:"translateX(-"+(100-Math.max(0,Math.min(value??0,100)))+"%)"}}/>
 </ProgressPrimitive.Root>;
}
