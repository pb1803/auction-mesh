cmake_minimum_required(VERSION 3.18)
project(AuctionMesh LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
add_subdirectory(packages/engine)
option(AUCTIONMESH_BUILD_SERVER "Build Drogon web server" OFF)
if(AUCTIONMESH_BUILD_SERVER)
  find_package(Drogon CONFIG REQUIRED)
  find_package(PostgreSQL REQUIRED)
  find_package(OpenSSL REQUIRED)
  find_package(Threads REQUIRED)
  find_package(PkgConfig REQUIRED)
  pkg_check_modules(HIREDIS REQUIRED IMPORTED_TARGET hiredis)
  add_executable(auctionmesh_server
    apps/server/src/main.cpp
    apps/server/src/store.cpp
    apps/server/src/redis_bridge.cpp)
  target_include_directories(auctionmesh_server PRIVATE apps/server/src)
  target_link_libraries(auctionmesh_server PRIVATE
    Drogon::Drogon PostgreSQL::PostgreSQL OpenSSL::Crypto
    Threads::Threads PkgConfig::HIREDIS auction_engine)
endif()
