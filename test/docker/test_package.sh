#!/usr/bin/env bash
# Docker rehearsal of the StartOS package: the image built from the upstream submodule's Dockerfile, run with the
# package's command, user, environment, volume layout and health check, behind an emulated StartOS proxy.
# Nothing here is packaged or run by StartOS. Results are printed as PASS/FAIL lines; the exit code is the
# number of failures.
set -uo pipefail
P="$(cd "$(dirname "$0")" && pwd)"
UPSTREAM="$P/../../upstream-project"
[ -f "$UPSTREAM/Dockerfile" ] || { echo "upstream-project is empty: run git submodule update --init"; exit 1; }
W="$P/.work"
IMG=brokerbane-startos-test
HAPROXY=haproxy@sha256:6e68cf7542cc9e23f052ce6bf95af9d3373685fe1f766caa58a6620188f34099
CURL=curlimages/curl@sha256:c1fe1679c34d9784c1b0d1e5f62ac0a79fca01fb6377cdd33e90473c6f9f9a69
NET=bb-test
OS_IP=10.89.0.2          # stands in for sdk.getOsIp: the address the proxy reaches the service from
BB_IP=10.89.0.10
HTTPS=https://$OS_IP:8443  # StartOS terminates TLS (LAN, a domain)
HTTP=http://$OS_IP:8000    # plain HTTP through the proxy (Tor)
DIRECT=http://$BB_IP:8080  # a container on the same network, bypassing the proxy
MS_ID=00000000-0000-0000-0000-000000000000  # a placeholder: the test never signs in to Microsoft
PW1='package test password one'
PW2='package test password two'
# The package's oneshot and daemon, as in startos/main.ts.
PREPARE='chown -R 1000:1000 /data && chmod 700 /data'
HEALTH="import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/healthz', timeout=4)"

FAILS=0
check() { # check <name> <command...>
  local name=$1; shift
  if "$@" >/dev/null 2>&1; then echo "PASS  $name"; else echo "FAIL  $name"; FAILS=$((FAILS + 1)); fi
}
known() { # known <name> <command...>: an upstream defect, reported but not counted until upstream fixes it
  local name=$1; shift
  if "$@" >/dev/null 2>&1; then echo "PASS  $name (fixed upstream: make this a check)"; else echo "KNOWN $name"; fi
}
eq() { [ "$1" = "$2" ] || { echo "      expected [$2], got [$1]" >&2; return 1; }; }

cleanup() {
  docker rm -f bb-test bb-proxy bb-alice bb-bob bb-stranger >/dev/null 2>&1
  docker network rm $NET >/dev/null 2>&1
  [ -d "$W" ] && docker run --rm -u root -v "$P":/p --entrypoint rm $IMG -rf /p/.work >/dev/null 2>&1
}

echo "== build the image from the upstream submodule's Dockerfile"
docker build -q -t $IMG "$UPSTREAM" >/dev/null || { echo "FAIL  image build"; exit 1; }
cleanup
trap cleanup EXIT
mkdir -p "$W/certs"

# The main volume, mounted at /data. StartOS mounts volumes root-owned.
new_volume() { # new_volume <dir>
  docker run --rm -u root -v "$W":/w --entrypoint sh $IMG -c "mkdir -p /w/$1 && chown 0:0 /w/$1 && chmod 755 /w/$1"
}
VOL=main
start_bb() { # start_bb [docker run options...]: prepare oneshot as root, then the daemon as brokerbane
  docker run --rm -u root -v "$W/$VOL:/data" --entrypoint sh $IMG -c "$PREPARE" || return 1
  docker run -d --name bb-test --network $NET --ip $BB_IP -u brokerbane -v "$W/$VOL:/data" \
    -e BROKERBANE_IN_CONTAINER=1 -e BROKERBANE_TRUSTED_PROXIES=$OS_IP "$@" \
    --entrypoint brokerbane $IMG --data /data serve --host 0.0.0.0 --port 8080 >/dev/null || return 1
  local i
  for i in $(seq 1 60); do
    if health; then READY_AFTER=$i; return 0; fi
    sleep 1
  done
  return 1
}
stop_bb() { docker stop -t 60 bb-test >/dev/null; docker rm bb-test >/dev/null; }
health() { docker exec -u brokerbane bb-test python -c "$HEALTH" >/dev/null 2>&1; }
in_bb() { docker exec bb-test sh -c "$1"; }

# Clients: long-lived curl containers at fixed addresses, each with its own cookie jar.
client() { docker run -d --name "bb-$1" --network $NET --ip "$2" --entrypoint sleep $CURL infinity >/dev/null; }
req() { local who=$1; shift; docker exec "bb-$who" curl -sk -b /tmp/jar -c /tmp/jar "$@"; }
code() { local who=$1; shift; req "$who" -o /dev/null -w '%{http_code}' "$@"; }
post() { local who=$1 url=$2 body=$3; shift 3; req "$who" -X POST -H 'X-Brokerbane: 1' -H 'Content-Type: application/json' -d "$body" "$@" "$url"; }
post_code() { post "$@" -o /dev/null -w '%{http_code}'; }
cookie_of() { post "$@" -D - -o /dev/null | tr -d '\r' | grep -i '^set-cookie: bb_session='; }
json() { req "$1" "$2" | jq -r "$3"; }
has_person() { [ "$(json "$1" $HTTPS/api/instance "any(.people[]; .id == \"$PERSON\")")" = true ]; }

echo "== network, emulated StartOS proxy and clients"
docker network create --subnet 10.89.0.0/24 $NET >/dev/null
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=brokerbane.test" \
  -keyout "$W/certs/key.pem" -out "$W/certs/cert.pem" >/dev/null 2>&1
cat "$W/certs/cert.pem" "$W/certs/key.pem" > "$W/certs/haproxy.pem"; chmod 644 "$W/certs/haproxy.pem"
cat > "$W/haproxy.cfg" <<EOF
defaults
  mode http
  timeout connect 5s
  timeout client 60s
  timeout server 60s
frontend tls
  bind :8443 ssl crt /certs/haproxy.pem
  option forwardfor
  http-request set-header X-Forwarded-Proto https
  default_backend brokerbane
frontend plain
  bind :8000
  option forwardfor
  http-request set-header X-Forwarded-Proto http
  default_backend brokerbane
backend brokerbane
  server bb $BB_IP:8080
EOF
docker run -d --name bb-proxy --network $NET --ip $OS_IP -v "$W/haproxy.cfg:/usr/local/etc/haproxy/haproxy.cfg:ro" \
  -v "$W/certs:/certs:ro" $HAPROXY >/dev/null
client alice 10.89.0.21
client bob 10.89.0.22
client stranger 10.89.0.9

echo "== T1 non-root on a root-owned volume (prepare oneshot, then the daemon as uid 1000)"
new_volume main
check "volume starts root-owned" eq "$(docker run --rm -v "$W/main:/data" --entrypoint stat $IMG -c '%u' /data)" 0
check "service becomes healthy (Microsoft client ID set by the action)" start_bb -e BROKERBANE_MS_CLIENT_ID=$MS_ID
echo "      health command passed after ~${READY_AFTER:-?} s"
check "daemon runs as uid 1000" eq "$(in_bb 'stat -c %u /proc/1')" 1000
check "/data is 1000:1000, mode 700" eq "$(in_bb 'stat -c "%u:%g %a" /data')" "1000:1000 700"
check "every file in /data belongs to uid 1000" eq "$(in_bb 'find /data ! -uid 1000 | wc -l')" 0

echo "== T2 health check command"
check "exit 0 while the dashboard is up" health
check "/healthz reports engine and database ok" eq "$(in_bb "python -c \"import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8080/healthz').read().decode())\"" | jq -r '.engine + .database')" okok
check "fails when nothing listens" bash -c "! docker run --rm -u brokerbane --entrypoint python $IMG -c \"$HEALTH\""
check "fails on a 503 answer" bash -c "! docker run --rm -u brokerbane --entrypoint python $IMG -c \"
import threading, http.server, urllib.request
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s): s.send_response(503); s.end_headers()
    def log_message(s, *a): pass
srv = http.server.HTTPServer(('127.0.0.1', 8080), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
$HEALTH\""

echo "== T3 first run through the TLS-terminating proxy"
check "GET / is 200 through the proxy" eq "$(code alice $HTTPS/)" 200
check "security headers survive the proxy" bash -c "docker exec bb-alice curl -skI $HTTPS/ | grep -qi '^x-frame-options: deny'"
check "first visit asks for a password" eq "$(json alice $HTTPS/api/auth/state .setup_needed)" true
check "setup without the X-Brokerbane header is refused (403)" eq "$(req alice -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d "{\"password\":\"$PW1\"}" $HTTPS/api/auth/setup)" 403
check "a short password is refused" eq "$(post_code alice $HTTPS/api/auth/setup '{"password":"short"}')" 400
SETUP_COOKIE=$(cookie_of alice $HTTPS/api/auth/setup "{\"password\":\"$PW1\"}")
check "setup sets an HttpOnly, SameSite=Strict session cookie" bash -c "grep -qi 'httponly' <<<'$SETUP_COOKIE' && grep -qi 'samesite=strict' <<<'$SETUP_COOKIE'"
check "the cookie is Secure over https (X-Forwarded-Proto trusted from the proxy)" bash -c "grep -qiE ';[[:space:]]*secure' <<<'$SETUP_COOKIE'"
check "signed in after setup" eq "$(json alice $HTTPS/api/auth/state .signed_in)" true
check "vault unlocked after setup" eq "$(json alice $HTTPS/api/vault .state)" unlocked
PERSON=$(post alice $HTTPS/api/people '{"display_name":"Package Test"}' | jq -r .id)
check "a person can be added" bash -c "[ -n '$PERSON' ] && [ '$PERSON' != null ]"
check "Microsoft sign-in is available with the client ID set" eq "$(json alice "$HTTPS/api/p/$PERSON/mail/oauth/status" .configured)" true

echo "== T4 plain HTTP through the proxy (as over Tor)"
TOR_COOKIE=$(cookie_of bob $HTTP/api/auth/login "{\"password\":\"$PW1\"}")
check "sign-in works over plain HTTP" eq "$(json bob $HTTP/api/auth/state .signed_in)" true
check "the cookie is not Secure over plain HTTP (it would be dropped)" bash -c "[ -n '$TOR_COOKIE' ] && ! grep -qiE ';[[:space:]]*secure' <<<'$TOR_COOKIE'"

echo "== T5 trusted proxy: the sign-in throttle sees each client's own address"
for i in 1 2 3 4 5; do
  post_code alice $HTTPS/api/auth/login '{"password":"wrong password here"}' -H "X-Forwarded-For: 192.0.2.$i" >/dev/null
done
check "alice is throttled after 5 wrong passwords, despite forged X-Forwarded-For (429)" \
  eq "$(post_code alice $HTTPS/api/auth/login '{"password":"wrong password here"}' -H 'X-Forwarded-For: 192.0.2.99')" 429
check "bob, through the same proxy, is not throttled" eq "$(post_code bob $HTTPS/api/auth/login "{\"password\":\"$PW1\"}")" 200
check "the access log shows alice's own address, not the proxy's or a forged one" bash -c "docker logs bb-test 2>&1 | grep -q '10.89.0.21:.*/api/auth/login' && ! docker logs bb-test 2>&1 | grep -q '192.0.2.'"
for i in 1 2 3 4 5; do
  post_code stranger $DIRECT/api/auth/login '{"password":"wrong password here"}' -H "X-Forwarded-For: 198.51.100.$i" >/dev/null
done
check "a client bypassing the proxy cannot spoof its address to dodge the throttle (429)" \
  eq "$(post_code stranger $DIRECT/api/auth/login '{"password":"wrong password here"}' -H 'X-Forwarded-For: 198.51.100.99')" 429
SPOOF_COOKIE=$(cookie_of bob $DIRECT/api/auth/login "{\"password\":\"$PW1\"}" -H 'X-Forwarded-Proto: https')
# Upstream sets the cookie's Secure flag from the raw header too (api.py _set_cookie), not only from the scheme
# uvicorn derives from trusted proxies. Only a client bypassing the proxy can send it, and it only changes its own cookie.
known "X-Forwarded-Proto from anyone but the proxy is ignored (no Secure cookie)" bash -c "[ -n '$SPOOF_COOKIE' ] && ! grep -qiE ';[[:space:]]*secure' <<<'$SPOOF_COOKIE'"

echo "== T6 restart (Microsoft Sign-in action cleared): the vault locks, data stays"
START=$(date +%s)
docker stop -t 60 bb-test >/dev/null
check "stops cleanly on SIGTERM within the grace period" bash -c "[ \$(( \$(date +%s) - $START )) -lt 30 ] && [ \"\$(docker inspect -f '{{.State.ExitCode}}' bb-test)\" = 0 ]"
docker rm bb-test >/dev/null
check "service becomes healthy again (no client ID)" start_bb
check "the session survives the restart" eq "$(json bob $HTTPS/api/auth/state .signed_in)" true
check "the vault is locked after the restart" eq "$(json bob $HTTPS/api/vault .state)" locked
check "the person is still there" has_person bob
check "Microsoft sign-in is off without a client ID" eq "$(json bob "$HTTPS/api/p/$PERSON/mail/oauth/status" .configured)" false
check "unlock with a wrong password is refused (401)" eq "$(post_code bob $HTTPS/api/vault/unlock '{"password":"wrong password here"}')" 401
check "unlock with the instance password" eq "$(post bob $HTTPS/api/vault/unlock "{\"password\":\"$PW1\"}" | jq -r .state)" unlocked

echo "== T7 Reset Password action: vault reset as root in a temporary container while stopped, then a start"
stop_bb
check "vault reset answers 'reset' and exits 0" bash -c "echo reset | docker run --rm -i -u root -v '$W/main:/data' $IMG --data /data vault reset"
echo "      files not owned by uid 1000 after the reset: $(docker run --rm -v "$W/main:/data" --entrypoint find $IMG /data ! -uid 1000 | wc -l)"
check "service becomes healthy after the start" start_bb -e BROKERBANE_MS_CLIENT_ID=$MS_ID
check "prepare gave every file back to uid 1000" eq "$(in_bb 'find /data ! -uid 1000 | wc -l')" 0
check "everyone was signed out" eq "$(json bob $HTTPS/api/auth/state .signed_in)" false
check "the next visit asks for a new password" eq "$(json bob $HTTPS/api/auth/state .setup_needed)" true
check "a new password can be set" eq "$(post_code bob $HTTPS/api/auth/setup "{\"password\":\"$PW2\"}")" 200
check "the person survived the reset" has_person bob

echo "== T8 backup and restore of the volume (restored files root-owned, the worst case)"
stop_bb
docker run --rm -u root -v "$W":/w --entrypoint sh $IMG -c 'cp -a /w/main /w/restored && chown -R 0:0 /w/restored'
VOL=restored
check "restored service becomes healthy" start_bb -e BROKERBANE_MS_CLIENT_ID=$MS_ID
check "restored files belong to uid 1000" eq "$(in_bb 'find /data ! -uid 1000 | wc -l')" 0
check "the old password no longer works on the restored copy" eq "$(post_code bob $HTTPS/api/auth/login "{\"password\":\"$PW1\"}")" 401
check "sign-in with the password in use at backup time" eq "$(post_code bob $HTTPS/api/auth/login "{\"password\":\"$PW2\"}")" 200
check "signing in unlocks the restored vault" eq "$(json bob $HTTPS/api/vault .state)" unlocked
check "the person is in the restored copy" has_person bob

echo "== brokerbane log (warnings and errors)"
docker logs bb-test 2>&1 | grep -i -E 'warn|error|traceback' | tail -8 || true

echo
if [ "$FAILS" = 0 ]; then echo "ALL PASSED"; else echo "$FAILS FAILED"; fi
exit "$FAILS"
