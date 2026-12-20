export type Role="batter"|"bowler"|"all_rounder"|"wicketkeeper";
export type Phase="lobby"|"bidding"|"complete";
export type Player={
 id:string;name:string;role:Role;basePrice:number;performanceScore:number;
 auctioned:boolean;sold:boolean;teamId:string;
};
export type Team={id:string;name:string;budget:number;playerIds:string[]};
export type AuctionEvent={
 sequence:number;kind:string;teamId:string;playerId:string;amount:number;
};
export type RoomSession={
 roomCode:string;token:string;teamId:string;isHost:boolean;
};
export type Snapshot={
 roomCode:string;phase:Phase;version:number;
 activePlayerId:string|null;leaderTeamId:string|null;leadingBid:number;lotDeadline:string|null;
 teams:Team[];players:Player[];events:AuctionEvent[];
 me?:{teamId:string;isHost:boolean;displayName:string};
};
export type OptimizerResult={
 budget:number;slotsAvailable:number;feasible:boolean;
 totalCost:number;totalScore:number;nodesExplored:number;
 selected:{id:string;name:string;role:Role;score:number;price:number}[];
};
export type View="overview"|"players"|"franchises"|"analytics"|"results";
export const ROLE_LABEL:Record<Role,string>={
 batter:"Batter",bowler:"Bowler",all_rounder:"All-rounder",wicketkeeper:"Wicketkeeper"
};
export const ROLE_COLOR:Record<Role,string>={
 batter:"text-violet-700 bg-violet-50 dark:text-violet-200 dark:bg-violet-500/10",
 bowler:"text-blue-700 bg-blue-50 dark:text-blue-200 dark:bg-blue-500/10",
 all_rounder:"text-amber-700 bg-amber-50 dark:text-amber-200 dark:bg-amber-500/10",
 wicketkeeper:"text-rose-700 bg-rose-50 dark:text-rose-200 dark:bg-rose-500/10"
};
