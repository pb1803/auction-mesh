import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export const credits = (value: number) => new Intl.NumberFormat("en-IN").format(value);
export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase();
}
export function getRole(role:string) {
  return ({batter:"Batter",bowler:"Bowler",all_rounder:"All-rounder",wicketkeeper:"Wicketkeeper"} as Record<string,string>)[role] ?? role;
}
