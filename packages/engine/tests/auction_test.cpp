#include "auction/auction.hpp"
#include <cassert>
#include <iostream>
#include <thread>
#include <vector>

using namespace auction;
static void require(bool ok) { assert(ok); }
int main() {
  AuctionEngine engine(10, 1);
  require(engine.add_team({"t1", "Falcons", 100}).ok);
  require(engine.add_team({"t2", "Titans", 200}).ok);
  require(!engine.add_team({"t1", "Duplicate", 100}).ok);
  require(engine.add_player({"p1", "Aarav", Role::Batter, 20}).ok);
  require(engine.add_player({"p2", "Vihaan", Role::Bowler, 30}).ok);
  require(!engine.bid("t1", 30).ok);
  require(engine.nominate("p1").ok);
  require(!engine.nominate("p2").ok);
  require(!engine.bid("unknown", 20).ok);
  require(!engine.bid("t1", 19).ok);
  require(engine.bid("t1", 20).ok);
  require(!engine.bid("t1", 30).ok);
  require(!engine.bid("t2", 25).ok);
  require(engine.bid("t2", 30).ok);
  require(!engine.bid("t1", 101).ok);
  require(engine.bid("t1", 40).ok);
  require(engine.close_lot().ok);
  auto s = engine.snapshot();
  require(s.teams.at(0).budget == 60);
  require(s.players.at(0).sold);
  require(s.players.at(0).team_id == "t1");
  require(!engine.nominate("p1").ok);
  require(engine.nominate("p2").ok);
  require(!engine.bid("t1", 30).ok); // roster capacity
  require(engine.bid("t2", 30).ok);
  require(engine.close_lot().ok);
  require(engine.finish().ok);
  require(!engine.nominate("p2").ok);
  s = engine.snapshot();
  require(s.phase == Phase::Complete);
  for (std::size_t i=1; i<s.events.size(); ++i) require(s.events[i].sequence == s.events[i-1].sequence + 1);
  AuctionEngine concurrent(1, 20);
  require(concurrent.add_team({"a", "Alpha", 1000000}).ok);
  require(concurrent.add_team({"b", "Beta", 1000000}).ok);
  require(concurrent.add_player({"x", "Player", Role::Batter, 1}).ok);
  require(concurrent.nominate("x").ok);
  std::vector<std::thread> workers;
  for (int i=0; i<8; ++i) workers.emplace_back([&, i] {
    for (int j=0; j<100; ++j) {
      auto snap = concurrent.snapshot();
      concurrent.bid(i%2 ? "a" : "b", snap.leading_bid+1);
    }
  });
  for (auto& worker: workers) worker.join();
  require(concurrent.close_lot().ok);
  auto end = concurrent.snapshot();
  require(end.players.at(0).sold);
  std::cout << "AuctionMesh engine tests passed\n";
}
