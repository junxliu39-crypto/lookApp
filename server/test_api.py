import urllib.request
import urllib.parse
import json
import time
import uuid
import hashlib

BASE_URL = "http://localhost:8080"
SECRET_KEY = "HnRwKj_2026_TopSecurity_Salt"

def http_post(path, data, headers={}):
    url = f"{BASE_URL}{path}"
    req_data = urllib.parse.urlencode(data).encode('utf-8')
    req = urllib.request.Request(url, data=req_data, headers=headers)
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        print(f"HTTP Error: {e.code} - {e.read().decode('utf-8')}")
        raise e

def http_get(path, headers={}):
    # Convert query parameters or just append them to URL
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as response:
        return json.loads(response.read().decode('utf-8'))

def generate_signature(device_id, nonce, timestamp):
    raw = f"{device_id}{nonce}{timestamp}{SECRET_KEY}"
    return hashlib.md5(raw.encode('utf-8')).hexdigest()

def make_headers(device_id, token=""):
    nonce = uuid.uuid4().hex
    timestamp = str(int(time.time()))
    sign = generate_signature(device_id, nonce, timestamp)
    headers = {
        "X-Sign": sign,
        "X-Nonce": nonce,
        "X-Timestamp": timestamp,
        "X-Device-Id": device_id,
        "Content-Type": "application/x-www-form-urlencoded"
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers

def register_user(phone, device_id):
    login_data = {"phone": phone, "device_id": device_id}
    res = http_post("/g/logins.ashx", login_data)
    return res["data"]

def main():
    print("=== Step 1: Registering 3 Users for Referral Chain ===")
    # User A (Grandmaster)
    a_data = register_user("13800000001", "dev_grandmaster_001")
    print(f"User A (Grandmaster) Registered. ID: {a_data['user_id']}, Invite Code: {a_data['invite_code']}")
    
    # User B (Master)
    b_data = register_user("13800000002", "dev_master_002")
    print(f"User B (Master) Registered. ID: {b_data['user_id']}, Invite Code: {b_data['invite_code']}")

    # User C (Disciple)
    c_data = register_user("13800000003", "dev_disciple_003")
    print(f"User C (Disciple) Registered. ID: {c_data['user_id']}, Invite Code: {c_data['invite_code']}")

    print("\n=== Step 2: Setting up Referral Chain (B binds to A, C binds to B) ===")
    
    # B binds A
    b_headers = make_headers("dev_master_002", b_data["token"])
    bind_b_res = http_post("/g/confirmInvitation.ashx", {
        "user_id": str(b_data["user_id"]),
        "code": a_data["invite_code"]
    }, headers=b_headers)
    print(f"User B bound Master A: {bind_b_res['msg']}, Master Phone: {bind_b_res['data']['master_phone']}")

    # C binds B
    c_headers = make_headers("dev_disciple_003", c_data["token"])
    bind_c_res = http_post("/g/confirmInvitation.ashx", {
        "user_id": str(c_data["user_id"]),
        "code": b_data["invite_code"]
    }, headers=c_headers)
    print(f"User C bound Master B: {bind_c_res['msg']}, Master Phone: {bind_c_res['data']['master_phone']}")

    print("\n=== Step 3: Disciple C watches an Ad to trigger gold coins ===")
    c_headers = make_headers("dev_disciple_003", c_data["token"])
    reward_res = http_post("/g/AdrewardReceive.ashx", {
        "user_id": str(c_data["user_id"]),
        "action_type": "WATCH_AD",
        "relation_id": "ad_video_cascade_01"
    }, headers=c_headers)
    print(f"Disciple C watch ad response: {reward_res['msg']} (Awarded: {reward_res['data']['reward_coins']})")

    print("\n=== Step 4: Waiting for Batch Queue to Distribute Commissions ===")
    time.sleep(1.0)

    print("\n=== Step 5: Verifying Wallets across the Referral Chain ===")
    # Query A (Grandmaster)
    a_headers = make_headers("dev_grandmaster_001", a_data["token"])
    a_configs = http_get(f"/g/GetUserInviteCode.ashx?user_id={a_data['user_id']}", headers=a_headers)
    print(f"Grandmaster A Wallet: Balance = {a_configs['data']['coin_balance']} coins (Expected: 15 coins (5%))")

    # Query B (Master)
    b_configs = http_get(f"/g/GetUserInviteCode.ashx?user_id={b_data['user_id']}", headers=b_headers)
    print(f"Master B Wallet: Balance = {b_configs['data']['coin_balance']} coins (Expected: 30 coins (10%))")
    print(f"Master B Status: Bound to Master = {b_configs['data']['is_bound_inviter']}, Master Phone = {b_configs['data']['master_phone']}")

    # Query C (Disciple)
    c_configs = http_get(f"/g/GetUserInviteCode.ashx?user_id={c_data['user_id']}", headers=c_headers)
    print(f"Disciple C Wallet: Balance = {c_configs['data']['coin_balance']} coins (Expected: 300 coins)")

    print("\n=== Step 6: Verifying Master B's Disciple Contribution List ===")
    b_disciples = http_get(f"/g/PopularizeDisciples.ashx?user_id={b_data['user_id']}", headers=b_headers)
    print(json.dumps(b_disciples, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    main()
