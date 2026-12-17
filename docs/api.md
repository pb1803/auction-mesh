# API contract (prototype)

GET /api/health -> {ok:true,service:"auctionmesh-api"}
GET /api/rooms/demo -> snapshot
POST /api/rooms/demo/nominate {playerId}
POST /api/rooms/demo/bids {teamId,amount}
POST /api/rooms/demo/close {}
POST /api/rooms/demo/finish {}
WebSocket /ws/rooms/demo broadcasts {type:"snapshot",data:snapshot} after mutations.

The starter service uses a seeded demonstration room and has no authentication yet. Do not deploy publicly before M5.
