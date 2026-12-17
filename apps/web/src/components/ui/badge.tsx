import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const styles=cva("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.07em] uppercase",{
  variants:{variant:{
    default:"border-transparent bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200",
    subtle:"border-border bg-muted text-muted-foreground",
    warning:"border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10",
    outline:"border-border bg-transparent text-muted-foreground",
    success:"border-indigo-200 bg-indigo-50 text-indigo-800 dark:bg-indigo-500/10"
  }},defaultVariants:{variant:"default"}
});
type Props=React.HTMLAttributes<HTMLSpanElement>&VariantProps<typeof styles>;
export function Badge({className,variant,...props}:Props) {
 return <span className={cn(styles({variant}),className)} {...props}/>;
}
