#include "store.hpp"
#include "redis_bridge.hpp"
#include "auction/optimizer.hpp"
#include <libpq-fe.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <algorithm>
#include <array>
#include <cctype>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <unordered_map>
#include <limits>
#include <memory>
#include <sstream>
#include <utility>
#include <string>
#include <vector>
#include <chrono>
#include <optional>

namespace auctionmesh {
namespace {
constexpr std::int64_t kIncrement = 10;
constexpr std::size_t kRosterLimit = 11;
using Result = std::unique_ptr<PGresult, decltype(&PQclear)>;

class Db {
public:
  explicit Db(const std::string& url): conn_(PQconnectdb(url.c_str()), &PQfinish) {
    if(!conn_ || PQstatus(conn_.get()) != CONNECTION_OK)
      throw ApiError(503, "database_unavailable", "Database is unavailable");
  }
  Result query(const std::string& sql, std::initializer_list<std::string> args = {}) {
    std::vector<const char*> values;
    values.reserve(args.size());
    for(const auto& value : args) values.push_back(value.c_str());
    Result r(PQexecParams(conn_.get(), sql.c_str(), static_cast<int>(values.size()), nullptr,
                          values.empty() ? nullptr : values.data(), nullptr, nullptr, 0), &PQclear);
    if(!r) throw ApiError(503,"database_unavailable","Database operation failed");
    const auto status=PQresultStatus(r.get());
    if(status!=PGRES_TUPLES_OK && status!=PGRES_COMMAND_OK) {
      const char* state=PQresultErrorField(r.get(),PG_DIAG_SQLSTATE);
      if(state && std::string(state)=="23505")
        throw ApiError(409,"conflict","That name or identifier is already in use");
      if(state && std::string(state)=="23503")
        throw ApiError(409,"reference_conflict","Related record no longer exists");
      std::cerr << "PostgreSQL query error: " << PQresultErrorMessage(r.get()) << '\n';
      throw ApiError(500,"database_error","Database operation failed");
    }
    return r;
  }
private:
  std::unique_ptr<PGconn, decltype(&PQfinish)> conn_;
};
std::string field(const Result& r,int row,const char* col) {
  const int index=PQfnumber(r.get(),col);
  if(index<0 || PQgetisnull(r.get(),row,index))return {};
  return PQgetvalue(r.get(),row,index);
}
std::int64_t number(const Result& r,int row,const char* col) {
  return std::stoll(field(r,row,col));
}
std::string hex(const unsigned char* bytes, std::size_t n) {
  constexpr char digits[]="0123456789abcdef";
  std::string out;out.reserve(n*2);
  for(std::size_t i=0;i<n;++i) {out.push_back(digits[bytes[i]>>4]);out.push_back(digits[bytes[i]&15]);}
  return out;
}
std::string random_hex(std::size_t n) {
  std::vector<unsigned char> bytes(n);
  if(RAND_bytes(bytes.data(),static_cast<int>(n))!=1)
    throw ApiError(500,"crypto_error","Unable to initialize secure session");
  return hex(bytes.data(),bytes.size());
}
std::string uuid() {
  std::string raw=random_hex(16);
  raw[12]='4'; // UUIDv4
  const int variant=std::stoi(raw.substr(16,1),nullptr,16);
  raw[16]="89ab"[variant%4];
  return raw.substr(0,8)+"-"+raw.substr(8,4)+"-"+raw.substr(12,4)+"-"+
         raw.substr(16,4)+"-"+raw.substr(20);
}
std::string digest(const std::string& value) {
  std::array<unsigned char,SHA256_DIGEST_LENGTH> bytes{};
  SHA256(reinterpret_cast<const unsigned char*>(value.data()),value.size(),bytes.data());
  return hex(bytes.data(),bytes.size());
}
void validate_name(const std::string& value,const char* label) {
  if(value.size()<2 || value.size()>70 ||
     std::all_of(value.begin(),value.end(),[](unsigned char c){return std::isspace(c);}))
    throw ApiError(400,"invalid_name",std::string(label)+" must contain 2–70 characters");
  for(unsigned char c:value) if(c<32 || c==127)
    throw ApiError(400,"invalid_name","Control characters are not allowed");
}
std::string room_code(std::string code) {
  if(code.size()!=8) throw ApiError(400,"invalid_room_code","Room code must contain 8 characters");
  for(auto& c:code) {
    c=static_cast<char>(std::toupper(static_cast<unsigned char>(c)));
    if(!std::isxdigit(static_cast<unsigned char>(c)))
      throw ApiError(400,"invalid_room_code","Invalid room code");
  }
  return code;
}
void ensure_token(const std::string& token) {
  if(token.size()!=64 ||
     !std::all_of(token.begin(),token.end(),[](unsigned char c){return std::isxdigit(c)!=0;}))
    throw ApiError(401,"unauthorized","Valid bearer token required");
}
struct Access {
  std::string room;
  std::string user;
  std::string team;
  bool host{false};
};
Access authenticate(Db& db,const std::string& code,const std::string& token) {
  ensure_token(token);
  const auto r=db.query(R"SQL(
    SELECT r.id::text AS room_id, s.user_id::text AS user_id,
           COALESCE(t.id::text,'') AS team_id, (r.host_user_id=s.user_id) AS is_host
    FROM rooms r JOIN member_sessions s ON s.room_id=r.id
    LEFT JOIN teams t ON t.room_id=r.id AND t.owner_user_id=s.user_id
    WHERE r.room_code=$1 AND s.token_hash=$2 AND s.expires_at>now()
  )SQL",{room_code(code),digest(token)});
  if(PQntuples(r.get())!=1 || field(r,0,"team_id").empty())
    throw ApiError(401,"unauthorized","No active membership in this room");
  return {field(r,0,"room_id"),field(r,0,"user_id"),field(r,0,"team_id"),field(r,0,"is_host")=="t"};
}
void require_host(const Access& a) {
  if(!a.host)throw ApiError(403,"host_only","Only the room host may perform this action");
}
Json::Value success(std::uint64_t version,const std::string& event) {
  Json::Value j;
  j["ok"]=true;j["event"]=event;j["version"]=Json::UInt64(version);
  return j;
}
std::uint64_t append(Db& db,const std::string& room,const std::string& kind,
                     const std::string& team,const std::string& player,std::int64_t amount) {
  const auto next=db.query("UPDATE rooms SET version=version+1 WHERE id=$1 RETURNING version::text AS seq",{room});
  const auto seq=field(next,0,"seq");
  Json::Value payload;
  payload["teamId"]=team;payload["playerId"]=player;payload["amount"]=Json::Int64(amount);
  Json::StreamWriterBuilder writer;writer["indentation"]="";
  const auto body=Json::writeString(writer,payload);
  db.query("INSERT INTO room_events (room_id,seq,kind,payload) VALUES ($1,$2,$3,$4::jsonb)",
           {room,seq,kind,body});
  return static_cast<std::uint64_t>(std::stoull(seq));
}
Result locked_room(Db& db,const std::string& room) {
  auto r=db.query(R"SQL(
    SELECT status,COALESCE(active_player_id::text,'') AS active,
           COALESCE(leader_team_id::text,'') AS leader, leading_bid,
           (lot_deadline IS NOT NULL AND lot_deadline <= clock_timestamp()) AS expired
    FROM rooms WHERE id=$1 FOR UPDATE
  )SQL",{room});
  if(PQntuples(r.get())!=1)throw ApiError(404,"not_found","Room not found");
  return r;
}
Json::Value snapshot_data(Db& db,const std::string& code) {
  const auto rooms=db.query(R"SQL(
    SELECT id::text AS id, status, version,COALESCE(active_player_id::text,'') AS active,
           COALESCE(leader_team_id::text,'') AS leader,leading_bid,
           COALESCE(to_char(lot_deadline AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'') AS deadline
    FROM rooms WHERE room_code=$1
  )SQL",{room_code(code)});
  if(PQntuples(rooms.get())!=1)throw ApiError(404,"not_found","Room not found");
  const auto room=field(rooms,0,"id");
  Json::Value j;
  j["roomCode"]=room_code(code);
  j["phase"]=field(rooms,0,"status");
  j["version"]=Json::UInt64(number(rooms,0,"version"));
  const auto active=field(rooms,0,"active"), leader=field(rooms,0,"leader");
  j["activePlayerId"]=active.empty()?Json::Value(Json::nullValue):Json::Value(active);
  j["leaderTeamId"]=leader.empty()?Json::Value(Json::nullValue):Json::Value(leader);
  j["leadingBid"]=Json::Int64(number(rooms,0,"leading_bid"));
  const auto deadline=field(rooms,0,"deadline");
  j["lotDeadline"]=deadline.empty()?Json::Value(Json::nullValue):Json::Value(deadline);
  j["teams"]=Json::Value(Json::arrayValue);
  const auto teams=db.query(R"SQL(
    SELECT t.id::text AS id,t.name,t.budget,
           COALESCE((SELECT json_agg(p.id ORDER BY p.name)::text
                     FROM players p WHERE p.sold_to_team_id=t.id),'[]') AS player_ids
    FROM teams t WHERE t.room_id=$1 ORDER BY t.name
  )SQL",{room});
  for(int i=0;i<PQntuples(teams.get());++i) {
    Json::Value team;
    team["id"]=field(teams,i,"id");team["name"]=field(teams,i,"name");
    team["budget"]=Json::Int64(number(teams,i,"budget"));
    Json::CharReaderBuilder reader;Json::Value ids;std::string errs;
    const auto encoded=field(teams,i,"player_ids");
    std::istringstream input(encoded);
    if(!Json::parseFromStream(reader,input,&ids,&errs))ids=Json::Value(Json::arrayValue);
    team["playerIds"]=ids;
    j["teams"].append(team);
  }
  j["players"]=Json::Value(Json::arrayValue);
  const auto players=db.query(R"SQL(
    SELECT id::text AS id,name,role,base_price,auctioned,performance_score,
           COALESCE(sold_to_team_id::text,'') AS team_id
    FROM players WHERE room_id=$1 ORDER BY name
  )SQL",{room});
  for(int i=0;i<PQntuples(players.get());++i) {
    Json::Value player;
    player["id"]=field(players,i,"id");player["name"]=field(players,i,"name");
    player["role"]=field(players,i,"role");
    player["basePrice"]=Json::Int64(number(players,i,"base_price"));
    player["performanceScore"]=number(players,i,"performance_score");
    player["auctioned"]=field(players,i,"auctioned")=="t";
    const auto owner=field(players,i,"team_id");
    player["sold"]=!owner.empty();player["teamId"]=owner;
    j["players"].append(player);
  }
  j["events"]=Json::Value(Json::arrayValue);
  const auto events=db.query(R"SQL(
    SELECT seq,kind,COALESCE(payload->>'teamId','') AS team_id,
           COALESCE(payload->>'playerId','') AS player_id,
           COALESCE(payload->>'amount','0') AS amount
    FROM (SELECT * FROM room_events WHERE room_id=$1 ORDER BY seq DESC LIMIT 80) recent
    ORDER BY seq
  )SQL",{room});
  for(int i=0;i<PQntuples(events.get());++i) {
    Json::Value event;
    event["sequence"]=Json::UInt64(number(events,i,"seq"));event["kind"]=field(events,i,"kind");
    event["teamId"]=field(events,i,"team_id");event["playerId"]=field(events,i,"player_id");
    event["amount"]=Json::Int64(number(events,i,"amount"));
    j["events"].append(event);
  }
  return j;
}

std::optional<Json::Value> get_cached(RedisBridge* redis,Db& db,const std::string& code){
 if(!redis || !redis->enabled())return std::nullopt;
 const auto room=db.query("SELECT version FROM rooms WHERE room_code=$1",{code});
 if(PQntuples(room.get())!=1)throw ApiError(404,"not_found","Room not found");
 const auto bytes=redis->snapshot(code,static_cast<std::uint64_t>(number(room,0,"version")));
 if(!bytes)return std::nullopt;
 Json::Value doc;Json::CharReaderBuilder reader;std::string errors;
 std::istringstream input(*bytes);
 if(!Json::parseFromStream(reader,input,&doc,&errors) || !doc.isObject() || doc["version"].asUInt64()!=
    static_cast<std::uint64_t>(number(room,0,"version")))return std::nullopt;
 return doc;
}
void store_cached(RedisBridge* redis,const std::string& code,const Json::Value& data){
 if(!redis || !redis->enabled())return;
 Json::StreamWriterBuilder writer;writer["indentation"]="";
 redis->cache_snapshot(code,data["version"].asUInt64(),Json::writeString(writer,data));
}
} // namespace
ApiError::ApiError(int status,std::string code,std::string message)
  :std::runtime_error(std::move(message)),status_(status),code_(std::move(code)) {}
Store::Store(RedisBridge* redis):redis_(redis) {
  if(const char* raw=std::getenv("AUCTION_LOT_SECONDS")){
    try {lot_seconds_=std::clamp(std::stoi(raw),5,300);}catch(...){}
  }
  const char* url=std::getenv("DATABASE_URL");
  if(!url || !*url)throw ApiError(500,"config_error","DATABASE_URL is required");
  connection_string_=url;
}
bool Store::healthy() const {
  try {Db db(connection_string_);db.query("SELECT 1");return true;}
  catch(...) {return false;}
}
Json::Value Store::create_room(const std::string& name,const std::string& team_name) {
  validate_name(name,"Display name");validate_name(team_name,"Team name");
  Db db(connection_string_);
  const auto uid=uuid(),rid=uuid(),tid=uuid();
  auto code=random_hex(4);
  std::transform(code.begin(),code.end(),code.begin(),[](unsigned char c){return std::toupper(c);});
  const auto token=random_hex(32);
  db.query("BEGIN");
  db.query("INSERT INTO users(id,display_name) VALUES($1,$2)",{uid,name});
  db.query("INSERT INTO rooms(id,room_code,host_user_id) VALUES($1,$2,$3)",{rid,code,uid});
  db.query("INSERT INTO teams(id,room_id,owner_user_id,name,budget) VALUES($1,$2,$3,$4,1000)",
           {tid,rid,uid,team_name});
  db.query("INSERT INTO member_sessions(token_hash,room_id,user_id) VALUES($1,$2,$3)",
           {digest(token),rid,uid});
  struct Seed {const char* name;const char* role;int price;int score;};
  constexpr Seed seed[]={
    {"Aarav Mehta","batter",100,91},{"Vihaan Rao","bowler",80,85},
    {"Kabir Shah","all_rounder",120,94},{"Reyansh Patil","wicketkeeper",90,83},
    {"Arjun Nair","batter",75,77},{"Ishaan Verma","bowler",85,82},
    {"Dev Malhotra","all_rounder",105,88},{"Rudra Joshi","batter",95,86},
    {"Neil Kapoor","bowler",70,73},{"Rohan Kulkarni","wicketkeeper",65,71},
    {"Aditya Desai","batter",110,92},{"Samar Iyer","bowler",115,89}
  };
  for(const auto& p:seed)
    db.query("INSERT INTO players(id,room_id,name,role,base_price,performance_score) VALUES ($1,$2,$3,$4,$5,$6)",
             {uuid(),rid,p.name,p.role,std::to_string(p.price),std::to_string(p.score)});
  db.query("COMMIT");
  Json::Value result;result["roomCode"]=code;result["token"]=token;
  result["teamId"]=tid;result["isHost"]=true;
  return result;
}
Json::Value Store::join_room(const std::string& raw,const std::string& name,const std::string& team_name) {
  validate_name(name,"Display name");validate_name(team_name,"Team name");
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN");
  const auto r=db.query("SELECT id::text AS id,status FROM rooms WHERE room_code=$1 FOR UPDATE",{code});
  if(PQntuples(r.get())!=1)throw ApiError(404,"room_not_found","No room matches that code");
  if(field(r,0,"status")!="lobby")
    throw ApiError(409,"room_started","Only lobby rooms accept new teams");
  const auto room=field(r,0,"id");
  const auto count=db.query("SELECT count(*) AS n FROM teams WHERE room_id=$1",{room});
  if(number(count,0,"n")>=8)throw ApiError(409,"room_full","Room has reached eight teams");
  const auto existing=db.query("SELECT 1 FROM teams WHERE room_id=$1 AND lower(name)=lower($2)",
                               {room,team_name});
  if(PQntuples(existing.get())>0)throw ApiError(409,"name_taken","Choose another franchise name");
  const auto uid=uuid(),tid=uuid(),token=random_hex(32);
  db.query("INSERT INTO users(id,display_name) VALUES ($1,$2)",{uid,name});
  db.query("INSERT INTO teams(id,room_id,owner_user_id,name,budget) VALUES($1,$2,$3,$4,1000)",
           {tid,room,uid,team_name});
  db.query("INSERT INTO member_sessions(token_hash,room_id,user_id) VALUES ($1,$2,$3)",
           {digest(token),room,uid});
  const auto version=append(db,room,"team_joined",tid,"",0);
  db.query("COMMIT");
  Json::Value result;result["roomCode"]=code;result["token"]=token;
  result["teamId"]=tid;result["isHost"]=false;result["version"]=Json::UInt64(version);
  return result;
}
Json::Value Store::snapshot(const std::string& raw,const std::string& token) const {
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const auto a=authenticate(db,code,token);
  auto cached=get_cached(redis_,db,code);
  auto j=cached?*cached:snapshot_data(db,code);
  const auto name=db.query("SELECT display_name FROM users WHERE id=$1",{a.user});
  j["me"]["teamId"]=a.team;j["me"]["isHost"]=a.host;
  j["me"]["displayName"]=field(name,0,"display_name");
  db.query("COMMIT");
  if(!cached){
    Json::Value public_copy=j;public_copy.removeMember("me");
    store_cached(redis_,code,public_copy);
  }
  return j;
}
Json::Value Store::public_snapshot(const std::string& raw) const {
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  auto cached=get_cached(redis_,db,code);
  auto data=cached?*cached:snapshot_data(db,code);
  db.query("COMMIT");
  if(!cached)store_cached(redis_,code,data);
  return data;
}

Json::Value Store::recommendations(const std::string& code,const std::string& token) const {
  const auto snap=snapshot(code,token);
  const auto me=snap["me"]["teamId"].asString();
  Json::Value own;
  for(const auto& team:snap["teams"])if(team["id"].asString()==me)own=team;
  if(own.isNull())throw ApiError(403,"team_missing","Franchise membership is missing");
  auction::SquadConstraints constraints;
  constraints.budget=own["budget"].asInt64();
  const auto owned=own["playerIds"].size();
  constraints.max_players=owned>=11?0:11-owned;
  std::array<int,4> have{};
  auto position=[](const std::string& role)->int {
    if(role=="batter")return 0;
    if(role=="bowler")return 1;
    if(role=="all_rounder")return 2;
    return 3;
  };
  std::vector<auction::Candidate> candidates;
  std::unordered_map<std::string,Json::Value> available;
  for(const auto& p:snap["players"]) {
    if(p["teamId"].asString()==me)++have[position(p["role"].asString())];
    if(!p["auctioned"].asBool()) {
      const auto role=p["role"].asString();
      const auto kind=role=="batter"?auction::Role::Batter:
                      role=="bowler"?auction::Role::Bowler:
                      role=="all_rounder"?auction::Role::AllRounder:
                                         auction::Role::Wicketkeeper;
      const auto id=p["id"].asString();
      candidates.push_back({id,kind,p["basePrice"].asInt64(),p["performanceScore"].asInt()});
      available.emplace(id,p);
    }
  }
  constraints.min_batters=std::max(0,4-have[0]);
  constraints.min_bowlers=std::max(0,3-have[1]);
  constraints.min_all_rounders=std::max(0,2-have[2]);
  constraints.min_wicketkeepers=std::max(0,1-have[3]);
  Json::Value output;
  output["budget"]=Json::Int64(constraints.budget);
  output["slotsAvailable"]=static_cast<unsigned int>(constraints.max_players);
  output["selected"]=Json::Value(Json::arrayValue);
  if(constraints.max_players==0) {
    const bool feasible=constraints.min_batters+constraints.min_bowlers+
                        constraints.min_all_rounders+constraints.min_wicketkeepers==0;
    output["feasible"]=feasible;output["totalCost"]=Json::Int64(0);
    output["totalScore"]=0;output["nodesExplored"]=0;return output;
  }
  // The exact solver is bounded to 24 candidates; prevent silent approximation.
  if(candidates.size()>24)
    throw ApiError(409,"too_many_candidates","Optimizer currently supports up to 24 available players");
  const auto result=auction::optimize_squad(candidates,constraints);
  output["feasible"]=result.feasible;
  output["totalCost"]=Json::Int64(result.total_cost);
  output["totalScore"]=result.total_score;
  output["nodesExplored"]=static_cast<Json::UInt64>(result.nodes_explored);
  for(const auto& id:result.selected_ids) {
    const auto& p=available.at(id);
    Json::Value item;
    item["id"]=id;item["name"]=p["name"];item["role"]=p["role"];
    item["price"]=p["basePrice"];item["score"]=p["performanceScore"];
    output["selected"].append(item);
  }
  return output;
}

Json::Value Store::leaderboard(const std::string& raw,const std::string& token) const {
  const auto code=room_code(raw);
  auto snap=snapshot(code,token); // authenticate against PostgreSQL even on cache hits
  const auto version=snap["version"].asUInt64();
  if(redis_){
    if(auto body=redis_->leaderboard(code,version)){
      Json::Value cached;Json::CharReaderBuilder reader;std::string err;
      std::istringstream input(*body);
      if(Json::parseFromStream(reader,input,&cached,&err) &&
         cached["version"].asUInt64()==version)return cached;
    }
  }
  Json::Value out;out["version"]=Json::UInt64(version);
  out["standings"]=Json::Value(Json::arrayValue);
  std::vector<Json::Value> standings;
  for(const auto& t:snap["teams"]){
    std::int64_t rating=0,players=0;
    for(const auto& p:snap["players"])
      if(p["sold"].asBool() && p["teamId"].asString()==t["id"].asString()){
        rating+=p["performanceScore"].asInt();++players;
      }
    Json::Value item;item["teamId"]=t["id"];item["teamName"]=t["name"];
    item["remainingCredits"]=t["budget"];item["rosterSize"]=Json::Int64(players);
    item["totalRating"]=Json::Int64(rating);
    standings.push_back(item);
  }
  std::sort(standings.begin(),standings.end(),[](const auto& a,const auto& b){
    if(a["totalRating"].asInt64()!=b["totalRating"].asInt64())
      return a["totalRating"].asInt64()>b["totalRating"].asInt64();
    return a["teamName"].asString()<b["teamName"].asString();
  });
  for(auto& item:standings)out["standings"].append(item);
  if(redis_){
    Json::StreamWriterBuilder writer;writer["indentation"]="";
    redis_->cache_leaderboard(code,version,Json::writeString(writer,out));
  }
  return out;
}
Json::Value Store::presence(const std::string& raw,const std::string& token) const {
  const auto code=room_code(raw);
  const auto snap=snapshot(code,token); // permission check independent of Redis
  std::vector<std::string> teams;
  for(const auto& team:snap["teams"])teams.push_back(team["id"].asString());
  const auto p=redis_?redis_->presence(code,teams):RedisBridge::Presence{};
  Json::Value out;out["roomCode"]=code;out["source"]=p.authoritative?"redis":"local_only";
  out["onlineTeamIds"]=Json::Value(Json::arrayValue);
  if(p.authoritative)for(const auto& team:p.teams)out["onlineTeamIds"].append(team);
  return out;
}
std::vector<RoomChange> Store::expire_lots(){
  Db read(connection_string_);
  const auto expired=read.query(R"SQL(
    SELECT room_code FROM rooms
    WHERE status='bidding' AND active_player_id IS NOT NULL AND
          lot_deadline IS NOT NULL AND lot_deadline<=clock_timestamp()
    ORDER BY lot_deadline LIMIT 25
  )SQL");
  std::vector<RoomChange> updates;
  for(int i=0;i<PQntuples(expired.get());++i){
    const auto code=field(expired,i,"room_code");
    try{
      Db db(connection_string_);db.query("BEGIN");
      const auto room=db.query(R"SQL(
        SELECT id::text AS id,COALESCE(active_player_id::text,'') AS active,
               COALESCE(leader_team_id::text,'') AS leader,leading_bid
        FROM rooms WHERE room_code=$1 AND status='bidding' FOR UPDATE
      )SQL",{code});
      if(PQntuples(room.get())!=1 || field(room,0,"active").empty())continue;
      const auto due=db.query("SELECT lot_deadline <= clock_timestamp() AS due FROM rooms WHERE id=$1",{field(room,0,"id")});
      if(field(due,0,"due")!="t")continue;
      const auto rid=field(room,0,"id"),pid=field(room,0,"active"),
                 leader=field(room,0,"leader");
      const auto amount=number(room,0,"leading_bid");
      if(!leader.empty()){
        const auto paid=db.query("UPDATE teams SET budget=budget-$1::bigint WHERE id=$2 AND room_id=$3 "
                    "AND budget >= $1::bigint RETURNING budget",
                    {std::to_string(amount),leader,rid});
        if(PQntuples(paid.get())!=1)throw ApiError(409,"budget_conflict","Expired lot budget conflict");
        db.query("UPDATE players SET auctioned=TRUE,sold_to_team_id=$2::uuid,sold_price=$3::bigint "
                 "WHERE id=$1 AND room_id=$4",{pid,leader,std::to_string(amount),rid});
      } else db.query("UPDATE players SET auctioned=TRUE WHERE id=$1 AND room_id=$2",{pid,rid});
      db.query("UPDATE rooms SET active_player_id=NULL,leader_team_id=NULL,leading_bid=0,lot_deadline=NULL WHERE id=$1",{rid});
      const auto version=append(db,rid,leader.empty()?"unsold":"sold",leader,pid,amount);
      db.query("COMMIT");
      updates.push_back({code,version});
    }catch(const std::exception& e){
      std::cerr<<"Lot expiry skipped for "<<code<<": "<<e.what()<<'\n';
    }
  }
  return updates;
}
Json::Value Store::events(const std::string& raw,const std::string& token,std::uint64_t after) const {
  const auto code=room_code(raw);
  Db db(connection_string_);
  const auto access=authenticate(db,code,token);
  const auto result=db.query(R"SQL(
    SELECT seq,kind,COALESCE(payload->>'teamId','') AS team_id,
           COALESCE(payload->>'playerId','') AS player_id,
           COALESCE(payload->>'amount','0') AS amount
    FROM room_events WHERE room_id=$1 AND seq>$2 ORDER BY seq LIMIT 200
  )SQL",{access.room,std::to_string(after)});
  Json::Value out(Json::arrayValue);
  for(int i=0;i<PQntuples(result.get());++i) {
    Json::Value event;event["sequence"]=Json::UInt64(number(result,i,"seq"));
    event["kind"]=field(result,i,"kind");event["teamId"]=field(result,i,"team_id");
    event["playerId"]=field(result,i,"player_id");event["amount"]=Json::Int64(number(result,i,"amount"));
    out.append(event);
  }
  return out;
}
Json::Value Store::nominate(const std::string& raw,const std::string& token,const std::string& player) {
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN");
  const auto a=authenticate(db,code,token);require_host(a);
  const auto room=locked_room(db,a.room);
  if(field(room,0,"status")=="complete")throw ApiError(409,"finished","Auction is completed");
  if(!field(room,0,"active").empty())throw ApiError(409,"lot_active","Close the current lot first");
  const auto count=db.query("SELECT count(*) AS n FROM teams WHERE room_id=$1",{a.room});
  if(number(count,0,"n")<2)throw ApiError(409,"need_teams","At least two teams are required");
  const auto p=db.query(R"SQL(
    SELECT base_price,auctioned FROM players WHERE id::text=$1 AND room_id=$2
  )SQL",{player,a.room});
  if(PQntuples(p.get())==0)throw ApiError(404,"player_not_found","Player is not in this room");
  if(field(p,0,"auctioned")=="t")throw ApiError(409,"already_auctioned","Player was already auctioned");
  db.query("UPDATE rooms SET status='bidding',active_player_id=$2::uuid,"
           "leader_team_id=NULL,leading_bid=0,lot_deadline=clock_timestamp()+$3::integer * interval '1 second' WHERE id=$1",{a.room,player,std::to_string(lot_seconds_)});
  const auto version=append(db,a.room,"nominated","",player,number(p,0,"base_price"));
  db.query("COMMIT");
  return success(version,"nominated");
}
Json::Value Store::bid(const std::string& raw,const std::string& token,std::int64_t amount,
                       const std::string& idempotency_key) {
  if(!idempotency_key.empty()) {
    if(idempotency_key.size()>80 ||
       !std::all_of(idempotency_key.begin(),idempotency_key.end(),[](unsigned char c){
         return std::isalnum(c) || c=='-' || c=='_' || c=='.';
       }))throw ApiError(400,"invalid_idempotency_key","Invalid Idempotency-Key header");
  }
  if(amount<=0)throw ApiError(400,"invalid_amount","Bid must be a positive integer");
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN");
  const auto a=authenticate(db,code,token);
  const auto room=locked_room(db,a.room);
  if(!idempotency_key.empty()){
    const auto prior=db.query("SELECT amount,accepted_version FROM bid_requests "
                             "WHERE room_id=$1 AND token_hash=$2 AND request_key=$3",
                             {a.room,digest(token),idempotency_key});
    if(PQntuples(prior.get())==1){
      if(number(prior,0,"amount")!=amount)
        throw ApiError(409,"idempotency_conflict","This request key was used for another amount");
      db.query("COMMIT");
      auto result=success(number(prior,0,"accepted_version"),"bid_accepted");
      result["replayed"]=true;
      return result;
    }
  }
  if(field(room,0,"expired")=="t")
    throw ApiError(409,"lot_expired","Bidding window is closed");
  const auto player=field(room,0,"active"),leader=field(room,0,"leader");
  if(field(room,0,"status")!="bidding" || player.empty())
    throw ApiError(409,"no_active_lot","No player is open for bids");
  if(a.team==leader)throw ApiError(409,"already_leading","Your franchise already leads");
  const auto t=db.query("SELECT budget FROM teams WHERE id=$1 AND room_id=$2",{a.team,a.room});
  if(PQntuples(t.get())!=1)throw ApiError(401,"team_missing","No team for this membership");
  const auto budget=number(t,0,"budget");
  const auto count=db.query("SELECT count(*) AS n FROM players WHERE sold_to_team_id=$1",{a.team});
  if(number(count,0,"n")>=static_cast<std::int64_t>(kRosterLimit))
    throw ApiError(409,"roster_full","Squad has reached eleven players");
  const auto p=db.query("SELECT base_price FROM players WHERE id=$1 AND room_id=$2",{player,a.room});
  const auto current=number(room,0,"leading_bid");
  if(!leader.empty() && current>std::numeric_limits<std::int64_t>::max()-kIncrement)
    throw ApiError(409,"bid_limit","Maximum bid reached");
  const auto required=leader.empty()?number(p,0,"base_price"):current+kIncrement;
  if(amount<required)throw ApiError(409,"bid_too_low","Minimum bid is "+std::to_string(required));
  if(amount>budget)throw ApiError(409,"insufficient_budget","Not enough remaining credits");
  // Check the authoritative database clock again immediately before admitting a bid.
  const auto deadline=db.query("SELECT lot_deadline>clock_timestamp() AS open FROM rooms WHERE id=$1",{a.room});
  if(field(deadline,0,"open")!="t")
    throw ApiError(409,"lot_expired","Bidding window is closed");
  db.query("INSERT INTO bids(room_id,player_id,team_id,amount) VALUES ($1,$2,$3,$4)",
           {a.room,player,a.team,std::to_string(amount)});
  db.query("UPDATE rooms SET leader_team_id=$2::uuid,leading_bid=$3::bigint WHERE id=$1",
           {a.room,a.team,std::to_string(amount)});
  const auto version=append(db,a.room,"bid_accepted",a.team,player,amount);
  if(!idempotency_key.empty())
    db.query("INSERT INTO bid_requests(room_id,token_hash,request_key,amount,accepted_version) "
             "VALUES($1,$2,$3,$4,$5)",
             {a.room,digest(token),idempotency_key,std::to_string(amount),std::to_string(version)});
  db.query("COMMIT");
  return success(version,"bid_accepted");
}
Json::Value Store::close_lot(const std::string& raw,const std::string& token) {
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN");
  const auto a=authenticate(db,code,token);require_host(a);
  const auto room=locked_room(db,a.room);
  const auto player=field(room,0,"active"),leader=field(room,0,"leader");
  if(player.empty() || field(room,0,"status")!="bidding")
    throw ApiError(409,"no_active_lot","No active lot to close");
  const auto amount=number(room,0,"leading_bid");
  if(!leader.empty()) {
    const auto updated=db.query("UPDATE teams SET budget=budget-$1::bigint "
                                "WHERE id=$2 AND room_id=$3 AND budget >= $1::bigint RETURNING budget",
                                {std::to_string(amount),leader,a.room});
    if(PQntuples(updated.get())!=1)
      throw ApiError(409,"budget_conflict","Could not settle winner's budget");
    db.query("UPDATE players SET sold_to_team_id=$2::uuid,sold_price=$3::bigint,auctioned=TRUE "
             "WHERE id=$1 AND room_id=$4",{player,leader,std::to_string(amount),a.room});
  } else {
    db.query("UPDATE players SET auctioned=TRUE WHERE id=$1 AND room_id=$2",{player,a.room});
  }
  db.query("UPDATE rooms SET active_player_id=NULL,leader_team_id=NULL,leading_bid=0,lot_deadline=NULL WHERE id=$1",
           {a.room});
  const auto version=append(db,a.room,leader.empty()?"unsold":"sold",leader,player,amount);
  db.query("COMMIT");
  return success(version,leader.empty()?"unsold":"sold");
}
Json::Value Store::finish(const std::string& raw,const std::string& token) {
  const auto code=room_code(raw);
  Db db(connection_string_);db.query("BEGIN");
  const auto a=authenticate(db,code,token);require_host(a);
  const auto room=locked_room(db,a.room);
  if(!field(room,0,"active").empty())
    throw ApiError(409,"lot_active","Close the active lot before finishing");
  if(field(room,0,"status")=="complete")
    throw ApiError(409,"already_complete","Auction already completed");
  db.query("UPDATE rooms SET status='complete' WHERE id=$1",{a.room});
  const auto version=append(db,a.room,"completed","","",0);
  db.query("COMMIT");
  return success(version,"completed");
}
std::string Store::issue_ticket(const std::string& raw,const std::string& token) {
  const auto code=room_code(raw);
  Db db(connection_string_);
  const auto a=authenticate(db,code,token);
  const auto ticket=random_hex(32);
  db.query("INSERT INTO ws_tickets(token_hash,room_id,user_id) VALUES($1,$2,$3)",
           {digest(ticket),a.room,a.user});
  return ticket;
}
SocketIdentity Store::consume_ticket(const std::string& ticket) {
  ensure_token(ticket);
  Db db(connection_string_);
  const auto r=db.query(R"SQL(
    WITH consumed AS (
      DELETE FROM ws_tickets WHERE token_hash=$1 AND expires_at>now()
      RETURNING room_id,user_id
    )
    SELECT r.room_code,t.id::text AS team_id
    FROM rooms r JOIN consumed c ON c.room_id=r.id
    JOIN teams t ON t.room_id=r.id AND t.owner_user_id=c.user_id
  )SQL",{digest(ticket)});
  if(PQntuples(r.get())!=1)throw ApiError(401,"invalid_ticket","WebSocket ticket expired or used");
  return {field(r,0,"room_code"),field(r,0,"team_id")};
}
} // namespace auctionmesh
