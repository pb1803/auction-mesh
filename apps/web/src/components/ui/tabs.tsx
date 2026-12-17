"use client";
import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";
export const Tabs=TabsPrimitive.Root;
export function TabsList({className,...props}:React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>){
 return <TabsPrimitive.List className={cn("inline-flex h-11 items-center gap-1 rounded-xl bg-muted p-1",className)} {...props}/>;
}
export function TabsTrigger({className,...props}:React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>){
 return <TabsPrimitive.Trigger className={cn("rounded-lg px-4 py-2 text-xs font-semibold text-muted-foreground transition-colors data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",className)} {...props}/>;
}
export const TabsContent=TabsPrimitive.Content;
