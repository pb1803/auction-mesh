#include <drogon/drogon.h>
#include <drogon/WebSocketController.h>
#include <drogon/WebSocketConnection.h>
#include "auction/auction.hpp"
#include <cstdlib>
#include <functional>
#include <memory>
#include <mutex>
#include <set>
#include <string>
using namespace drogon;
namespace {
auction::AuctionEngine engine(10, 11);
std::mutex connection_mutex;
std::set<WebSocketConnectionPtr> connections;

std::string phase_name(auction::Phase p) {
  switch(p) {case auction::Phase::Lobby:return "lobby"; case auction::Phase::Bidding:return "bidding"; default:return "complete";}
}
std::string role_name(auction::Role r) {
  switch(r) {case auction::Role::Batter:return "batter";case auction::Role::Bowler:return "bowler";case auction::Role::AllRounder:return "all_rounder";default:return "wicketkeeper";}
}
Json::Value snapshot_json() {
  auto s = engine.snapshot();
  Json::Value j(Json::objectValue);
  j["phase"] = phase_name(s.phase);
  j["version"] = Json::UInt64(s.version);
  j["activePlayerId"] = s.active_player_id ? Json::Value(*s.active_player_id) : Json::Value(Json::nullValue);
  j["leaderTeamId"] = s.leader_team_id ? Json::Value(*s.leader_team_id) : Json::Value(Json::nullValue);
  j["leadingBid"] = Json::Int64(s.leading_bid);
  j["teams"] = Json::Value(Json::arrayValue);
  for(const auto& t:s.teams) {
    Json::Value x;
    x["id"]=t.id; x["name"]=t.name; x["budget"]=Json::Int64(t.budget);
    x["playerIds"]=Json::Value(Json::arrayValue);
    for(const auto& id:t.player_ids) x["playerIds"].append(id);
    j["teams"].append(x);
  }
  j["players"] = Json::Value(Json::arrayValue);
  for(const auto& p:s.players) {
    Json::Value x;
    x["id"]=p.id;x["name"]=p.name;x["role"]=role_name(p.role);
    x["basePrice"]=Json::Int64(p.base_price);x["sold"]=p.sold;x["teamId"]=p.team_id;
    j["players"].append(x);
  }
  j["events"]=Json::Value(Json::arrayValue);
  for(const auto& e:s.events) {
    Json::Value x;
    x["sequence"]=Json::UInt64(e.sequence);x["kind"]=e.kind;
    x["teamId"]=e.team_id;x["playerId"]=e.player_id;x["amount"]=Json::Int64(e.amount);
    j["events"].append(x);
  }
  return j;
}
HttpResponsePtr json_response(Json::Value data, HttpStatusCode status = k200OK) {
  auto response=HttpResponse::newHttpJsonResponse(data);response->setStatusCode(status);return response;
}
void broadcast() {
  Json::Value msg;msg["type"]="snapshot";msg["data"]=snapshot_json();
  const auto payload=msg.toStyledString();
  std::lock_guard lock(connection_mutex);
  for(const auto& connection:connections) if(connection->connected()) connection->send(payload);
}
void respond(const auction::Result& r, std::function<void(const HttpResponsePtr&)>& callback) {
  Json::Value j;
  j["ok"]=r.ok;j["code"]=r.code;j["message"]=r.message;j["version"]=Json::UInt64(r.version);
  callback(json_response(j,r.ok?k200OK:k400BadRequest));
  if(r.ok) broadcast();
}
class RoomSocket final:public WebSocketController<RoomSocket> {
public:
  void handleNewMessage(const WebSocketConnectionPtr&,std::string&&,const WebSocketMessageType&) override {
    // Client messages never mutate state: all commands go through REST.
  }
  void handleNewConnection(const HttpRequestPtr&,const WebSocketConnectionPtr& connection) override {
    {std::lock_guard lock(connection_mutex);connections.insert(connection);}
    Json::Value msg;msg["type"]="snapshot";msg["data"]=snapshot_json();
    connection->send(msg.toStyledString());
  }
  void handleConnectionClosed(const WebSocketConnectionPtr& connection) override {
    std::lock_guard lock(connection_mutex);connections.erase(connection);
  }
  WS_PATH_LIST_BEGIN
  WS_PATH_ADD("/ws/rooms/demo");
  WS_PATH_LIST_END
};

void seed() {
  engine.add_team({"falcons","Falcons",1000});
  engine.add_team({"titans","Titans",1000});
  engine.add_team({"royals","Royals",1000});
  engine.add_team({"warriors","Warriors",1000});
  engine.add_player({"p1","Aarav Mehta",auction::Role::Batter,100});
  engine.add_player({"p2","Vihaan Rao",auction::Role::Bowler,80});
  engine.add_player({"p3","Kabir Shah",auction::Role::AllRounder,120});
  engine.add_player({"p4","Reyansh Patil",auction::Role::Wicketkeeper,90});
  engine.add_player({"p5","Arjun Nair",auction::Role::Batter,75});
  engine.add_player({"p6","Ishaan Verma",auction::Role::Bowler,85});
}
}
int main() {
  seed();
  app().registerController(std::make_shared<RoomSocket>());
  app().registerHandler("/api/health",[](const HttpRequestPtr&,std::function<void(const HttpResponsePtr&)>&& callback) {
    Json::Value j;j["ok"]=true;j["service"]="auctionmesh-api";callback(json_response(j));
  },{Get});
  app().registerHandler("/api/rooms/demo",[](const HttpRequestPtr&,std::function<void(const HttpResponsePtr&)>&& callback) {
    callback(json_response(snapshot_json()));
  },{Get});
  app().registerHandler("/api/rooms/demo/nominate",[](const HttpRequestPtr& req,std::function<void(const HttpResponsePtr&)>&& callback) {
    auto j=req->getJsonObject();
    if(!j || !(*j)["playerId"].isString()) {Json::Value e;e["error"]="playerId required";callback(json_response(e,k400BadRequest));return;}
    respond(engine.nominate((*j)["playerId"].asString()),callback);
  },{Post});
  app().registerHandler("/api/rooms/demo/bids",[](const HttpRequestPtr& req,std::function<void(const HttpResponsePtr&)>&& callback) {
    auto j=req->getJsonObject();
    if(!j || !(*j)["teamId"].isString() || !(*j)["amount"].isInt64()) {
      Json::Value e;e["error"]="teamId and integer amount required";callback(json_response(e,k400BadRequest));return;
    }
    respond(engine.bid((*j)["teamId"].asString(),(*j)["amount"].asInt64()),callback);
  },{Post});
  app().registerHandler("/api/rooms/demo/close",[](const HttpRequestPtr&,std::function<void(const HttpResponsePtr&)>&& callback) {
    respond(engine.close_lot(),callback);
  },{Post});
  app().registerHandler("/api/rooms/demo/finish",[](const HttpRequestPtr&,std::function<void(const HttpResponsePtr&)>&& callback) {
    respond(engine.finish(),callback);
  },{Post});
  const char* p=std::getenv("PORT");
  const int port=p?std::atoi(p):8080;
  const std::string bind=std::getenv("AUCTIONMESH_BIND")?std::getenv("AUCTIONMESH_BIND"):"127.0.0.1";
  app().setLogLevel(trantor::Logger::kWarn).addListener(bind,port).setThreadNum(2).run();
}
