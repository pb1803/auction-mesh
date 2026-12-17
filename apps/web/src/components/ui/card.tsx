import * as React from "react";
import { cn } from "@/lib/utils";
export function Card({className,...props}:React.HTMLAttributes<HTMLDivElement>){
 return <div className={cn("rounded-2xl border border-border bg-card shadow-[0_5px_24px_rgba(27,28,55,.035)]",className)} {...props}/>;
}
export function CardHeader({className,...props}:React.HTMLAttributes<HTMLDivElement>){
 return <div className={cn("flex flex-col gap-1 p-5 sm:p-6",className)} {...props}/>;
}
export function CardTitle({className,...props}:React.HTMLAttributes<HTMLHeadingElement>){
 return <h2 className={cn("font-display text-base font-bold tracking-[-.04em] text-foreground",className)} {...props}/>;
}
export function CardContent({className,...props}:React.HTMLAttributes<HTMLDivElement>){
 return <div className={cn("px-5 pb-5 sm:px-6 sm:pb-6",className)} {...props}/>;
}
