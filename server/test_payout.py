import urllib.request
import urllib.parse
import json
import time
import hashlib

BASE_URL = "http://localhost:8080"
DEVICE_ID = "test_device_pay_100"
APP_SALT = "HnRwKj_2026_TopSecurity_Salt"

def generate_signature(timestamp, nonce, device_id, secret):
    sign_src = f"{device_id}{nonce}{timestamp}{secret}"
    return hashlib.md5(sign_src.encode('utf-8')).hexdigest()

def http_post(path, data, headers=None):
    url = f"{BASE_URL}{path}"
    req_headers = {
        "Content-Type": "application/x-www-form-urlencoded"
    }
    if headers:
        req_headers.update(headers)
        
    encoded_data = urllib.parse.urlencode(data).encode('utf-8')
    req = urllib.request.Request(url, data=encoded_data, headers=req_headers)
    with urllib.request.urlopen(req) as response:
        return json.loads(response.read().decode('utf-8'))

def http_get(path):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url)
    with urllib.request.urlopen(req) as response:
        return json.loads(response.read().decode('utf-8'))

def main():
    print("=== Step 1: Login User ===")
    login_res = http_post("/g/logins.ashx", {
        "phone": "15999999999",
        "device_id": DEVICE_ID
    })
    user_id = login_res["data"]["user_id"]
    print(f"User login successful. ID: {user_id}")

    # Watch ads to accumulate 110,000 coins (needs 367 ads of 300 coins, or we can just run 370 loop POSTs)
    # 370 POSTs run instantly because they are queued in memory by the server!
    print("\nWatching 370 ads to accumulate coins for manual withdrawal...")
    for i in range(370):
        timestamp = str(int(time.time()))
        nonce = f"nonce_{i}_{int(time.time() * 1000)}"
        ad_params = {
            "user_id": str(user_id),
            "action_type": "WATCH_AD",
            "relation_id": f"ad_play_pay_{i}"
        }
        ad_sign = generate_signature(timestamp, nonce, DEVICE_ID, APP_SALT)
        ad_headers = {
            "X-Sign": ad_sign,
            "X-Nonce": nonce,
            "X-Timestamp": timestamp,
            "X-Device-Id": DEVICE_ID
        }
        http_post("/g/AdrewardReceive.ashx", ad_params, ad_headers)
        
    print("Waiting 1.5s for coin consumer worker to flush wallet balances...")
    time.sleep(1.5)

    # Verify wallet balance
    timestamp = str(int(time.time()))
    nonce = "rand_nonce_9921"
    params = {"user_id": str(user_id)}
    sign = generate_signature(timestamp, nonce, DEVICE_ID, APP_SALT)
    headers = {
        "X-Sign": sign,
        "X-Nonce": nonce,
        "X-Timestamp": timestamp,
        "X-Device-Id": DEVICE_ID
    }
    
    wallet_res = http_post("/g/GetUserInviteCode.ashx", params, headers)
    coin_balance = wallet_res["data"]["coin_balance"]
    print(f"User Current Wallet Balance: {coin_balance} coins (Needed: 111,000 for both tests)")

    print("\n=== Step 2: Submitting 0.30 Yuan Payout request (Auto-Payout) ===")
    withdraw_params = {
        "user_id": str(user_id),
        "amount": "0.30",
        "channel": "WXPAY",
        "account": "openid_wechat_test_payout_account"
    }
    withdraw_sign = generate_signature(timestamp, nonce, DEVICE_ID, APP_SALT)
    withdraw_headers = {
        "X-Sign": withdraw_sign,
        "X-Nonce": nonce,
        "X-Timestamp": timestamp,
        "X-Device-Id": DEVICE_ID
    }
    
    apply_res = http_post("/g/withdrawalApply.ashx", withdraw_params, withdraw_headers)
    print("Withdrawal request response:", apply_res)

    print("\n=== Step 3: Verifying Auto-Pay status in Payout Queue ===")
    admin_list = http_get("/g/admin/withdraw/list")
    for o in admin_list["data"]:
        if o["user_id"] == user_id and float(o["amount"]) == 0.30:
            print(f"Auto-Pay Order: {o['order_no']}, Status: {o['status']} (Expected: 2 = PAID), Transaction Out Reference: {o.get('out_trade_no')}")
            break

    # Manual audit flow test
    print("\n=== Step 4: Submitting 10.00 Yuan Manual Payout request ===")
    withdraw_params["amount"] = "10.00"
    withdraw_params["channel"] = "ALIPAY"
    withdraw_params["account"] = "alipay_test_manual@qq.com"
    withdraw_sign = generate_signature(timestamp, nonce, DEVICE_ID, APP_SALT)
    withdraw_headers["X-Sign"] = withdraw_sign
    
    apply_res = http_post("/g/withdrawalApply.ashx", withdraw_params, withdraw_headers)
    print("10.00 Yuan Withdrawal response:", apply_res)

    # Find the manual audit order
    admin_list = http_get("/g/admin/withdraw/list")
    manual_order = None
    for o in admin_list["data"]:
        if o["user_id"] == user_id and o["status"] == 0 and float(o["amount"]) == 10.00:
            manual_order = o
            break
            
    if manual_order:
        print(f"Manual Audit Order registered: {manual_order['order_no']}, Risk Level: {manual_order['risk_level']}")
        
        # Admin approves the 10.00 Yuan order (Executing Alipay Uni-Transfer SDK API!)
        print("Admin approving the 10.00 Yuan order...")
        audit_res = http_post("/g/admin/withdraw/audit", {
            "order_no": manual_order["order_no"],
            "status": "2" # 2 = APPROVED/PAID
        })
        print("Admin audit approval response:", audit_res)
        
        # Verify order is updated to PAID
        admin_list = http_get("/g/admin/withdraw/list")
        for o in admin_list["data"]:
            if o["order_no"] == manual_order["order_no"]:
                print(f"Final Order Status in DB: {o['status']} (Expected: 2), Transaction Out Reference: {o.get('out_trade_no')}")
                break

if __name__ == "__main__":
    main()
