"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
export const Dialog=DialogPrimitive.Root;
export const DialogTrigger=DialogPrimitive.Trigger;
export const DialogClose=DialogPrimitive.Close;
export const DialogTitle=DialogPrimitive.Title;
export const DialogDescription=DialogPrimitive.Description;
export function DialogContent({children,className,...props}:React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>){
 return <DialogPrimitive.Portal>
 <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0e102a]/60 backdrop-blur-[3px] data-[state=open]:animate-in" />
 <DialogPrimitive.Content className={cn("fixed left-1/2 top-1/2 z-50 w-[min(93vw,540px)] max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border border-border bg-card p-7 text-foreground shadow-2xl focus:outline-none",className)} {...props}>
  {children}
  <DialogPrimitive.Close className="absolute right-5 top-5 grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground hover:text-foreground" aria-label="Close dialog"><X size={16}/></DialogPrimitive.Close>
 </DialogPrimitive.Content>
 </DialogPrimitive.Portal>;
}
