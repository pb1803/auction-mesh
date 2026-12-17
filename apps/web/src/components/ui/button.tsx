import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants=cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0",
  {variants:{
    variant:{
      default:"bg-primary text-primary-foreground shadow-[0_5px_16px_rgba(83,67,217,.18)] hover:bg-[#5143ce]",
      secondary:"bg-secondary text-secondary-foreground hover:bg-[#e4e4f4] dark:hover:bg-[#303354]",
      outline:"border border-border bg-card text-foreground hover:bg-accent",
      ghost:"bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
      destructive:"bg-rose-600 text-white hover:bg-rose-700"
    },
    size:{default:"h-11 px-5 py-2",sm:"h-9 px-3.5 text-xs",lg:"h-12 px-6",icon:"size-10",xs:"h-8 px-3 text-xs"},
  },defaultVariants:{variant:"default",size:"default"}}
);
type Props=React.ButtonHTMLAttributes<HTMLButtonElement>&VariantProps<typeof buttonVariants>&{asChild?:boolean};
export function Button({className,variant,size,asChild=false,...props}:Props) {
 const Comp=asChild?Slot:"button";
 return <Comp className={cn(buttonVariants({variant,size}),className)} {...props}/>;
}
