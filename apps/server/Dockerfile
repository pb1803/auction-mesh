FROM ubuntu:24.04 AS builder
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
  cmake g++ make git pkg-config libdrogon-dev libhiredis-dev libjsoncpp-dev libssl-dev zlib1g-dev uuid-dev \
  libmariadb-dev libpq-dev libsqlite3-dev libbrotli-dev libyaml-cpp-dev \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /project
COPY . .
RUN cmake -S . -B build -DAUCTIONMESH_BUILD_SERVER=ON -DCMAKE_BUILD_TYPE=Release && \
    cmake --build build --parallel 2 && ctest --test-dir build --output-on-failure
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
  libdrogon1t64 libhiredis1.1.0 libpq5 libssl3t64 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=builder /project/build/auctionmesh_server /usr/local/bin/auctionmesh_server
ENV PORT=8080 AUCTIONMESH_BIND=0.0.0.0
EXPOSE 8080
CMD ["auctionmesh_server"]
