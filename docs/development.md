# Local development guide

## Engine (no dependencies beyond CMake + C++20)
```bash
cmake -S . -B build
cmake --build build --parallel
ctest --test-dir build --output-on-failure
```

## C++ API/WebSocket server
Install Drogon development package, then:
```bash
cmake -S . -B build-server -DAUCTIONMESH_BUILD_SERVER=ON
cmake --build build-server --parallel
./build-server/auctionmesh_server
```
The demonstration server listens on 127.0.0.1:8080 by default.
To run a container, provide AUCTIONMESH_BIND=0.0.0.0 and PORT.

## Frontend
```bash
cd apps/web
cp .env.example .env.local
npm install
npm run dev
```
Open http://localhost:3000. HTTP API calls proxy through Next rewrites; WS connects directly to localhost:8080.

## Important
The current demo backend does not authenticate room members or restrict host-only actions. Never deploy it on a public IP before the authentication milestone. Data currently lives in RAM and resets when the server restarts. The SQL schema is not yet wired to the engine.
