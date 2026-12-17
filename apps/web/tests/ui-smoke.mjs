import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";

const BASE=(process.env.SMOKE_URL??"https://auction-mesh.vercel.app").replace(/\/$/,"");
const OUT="ui-artifacts";
async function preflight(){
 for(let i=0;i<4;i++){
  try{
   const response=await fetch(BASE+"/api/ready",{signal:AbortSignal.timeout(65000)});
   if(response.ok){
    const data=await response.json();
    if(data.ok)return;
   }
  }catch{/* Cold-start retry for free services. */}
  await new Promise(resolve=>setTimeout(resolve,5000*(i+1)));
 }
 throw new Error("Production API did not become ready for browser test");
}
const browser=await chromium.launch({headless:true});
const errors=[];
await mkdir(OUT,{recursive:true});
try{
 await preflight();
 const hostContext=await browser.newContext({viewport:{width:1440,height:900},permissions:["clipboard-read","clipboard-write"]});
 const host=await hostContext.newPage();
 host.on("pageerror",error=>errors.push("host: "+error.message));
 await host.goto(BASE,{waitUntil:"domcontentloaded",timeout:90000});
 await host.getByRole("heading",{name:/the draft is yours/i}).waitFor({timeout:35000});
 await host.screenshot({path:OUT+"/landing-desktop.png",fullPage:true});
 await host.getByPlaceholder("What should we call you?").fill("Browser QA Host");
 await host.getByPlaceholder("e.g. Mumbai Meteors").fill("Browser QA Comets");
 await host.getByRole("button",{name:/Launch my auction/i}).click();
 await host.getByRole("heading",{name:/the auction is on/i}).waitFor({timeout:90000});
 const hostSession=await host.evaluate(()=>JSON.parse(sessionStorage.getItem("auctionmesh.session.v2")??"null"));
 assert.equal(hostSession?.roomCode?.length,8);
 await host.screenshot({path:OUT+"/overview-desktop.png",fullPage:true});
 const code=hostSession.roomCode;

 const mobileContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1});
 const guest=await mobileContext.newPage();
 guest.on("pageerror",error=>errors.push("guest: "+error.message));
 await guest.goto(BASE+"/?join="+code,{waitUntil:"domcontentloaded",timeout:90000});
 await guest.getByRole("heading",{name:/the draft is yours/i}).waitFor({timeout:35000});
 await guest.getByPlaceholder("What should we call you?").fill("Browser QA Guest");
 await guest.getByPlaceholder("e.g. Mumbai Meteors").fill("Browser QA Meteors");
 await guest.getByRole("button",{name:/Join this auction/i}).click();
 await guest.getByRole("heading",{name:/the auction is on/i}).waitFor({timeout:90000});
 await guest.screenshot({path:OUT+"/overview-mobile.png",fullPage:true});
 await host.getByRole("button",{name:"Refresh auction"}).click();
 await host.getByRole("button",{name:"Player market"}).click();
 await host.getByRole("heading",{name:/find the next star/i}).waitFor({timeout:15000});
 await host.screenshot({path:OUT+"/player-market-desktop.png",fullPage:true});

 const row=host.getByRole("table").getByRole("row").nth(1);
 await row.getByRole("button",{name:/Nominate/i}).waitFor({state:"visible"});
 await row.getByRole("button",{name:/Nominate/i}).click();
 await host.getByRole("button",{name:"Overview"}).click();
 await host.getByRole("button",{name:/Close current lot/i}).waitFor({state:"visible",timeout:30000});

 const place=guest.getByRole("button",{name:/Place bid/i});
 await place.waitFor({state:"visible",timeout:30000});
 await place.click();
 await host.getByRole("button",{name:/Close current lot/i}).click();
 await guest.getByText("1 / 11").first().waitFor({timeout:30000});
 await guest.screenshot({path:OUT+"/after-bid-mobile.png",fullPage:true});

 await host.getByRole("button",{name:"Analytics"}).click();
 await host.getByRole("heading",{name:/draft by the numbers/i}).waitFor({timeout:15000});
 await host.screenshot({path:OUT+"/analytics-desktop.png",fullPage:true});
 await host.getByRole("button",{name:"Toggle dark mode"}).click();
 await host.waitForFunction(()=>document.documentElement.classList.contains("dark"),{timeout:10000});
 await host.screenshot({path:OUT+"/dark-mode.png",fullPage:true});

 assert.deepEqual(errors,[],"Browser should have no uncaught page errors");
 console.log("PASS: Next.js hydration, room entry, mobile layout, host nomination, guest bid, live updates, analytics, dark mode.");
 console.log("Screenshots stored in GitHub Actions artifact.");
}finally{
 await browser.close();
}
