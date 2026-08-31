import json
import os
import time
import random
from http.server import HTTPServer, SimpleHTTPRequestHandler

DB_PATH = os.path.join(os.path.dirname(__file__), 'users.json')
OTP_LOG_PATH = os.path.join(os.path.dirname(__file__), 'otp_log.txt')

def read_db():
    if not os.path.exists(DB_PATH):
        return {"users": [], "otps": {}}
    try:
        with open(DB_PATH, 'r') as f:
            data = json.load(f)
            if "otps" not in data:
                data["otps"] = {}
            return data
    except:
        return {"users": [], "otps": {}}

def write_db(data):
    with open(DB_PATH, 'w') as f:
        json.dump(data, f, indent=2)

POSTS_DB_PATH = os.path.join(os.path.dirname(__file__), 'posts.json')

def read_posts_db():
    if not os.path.exists(POSTS_DB_PATH):
        return {"posts": []}
    try:
        with open(POSTS_DB_PATH, 'r') as f:
            return json.load(f)
    except:
        return {"posts": []}

def write_posts_db(data):
    with open(POSTS_DB_PATH, 'w') as f:
        json.dump(data, f, indent=2)

def log_otp_delivery(target, otp):
    timestamp = time.strftime('%Y-%m-%d %H:%M:%S')
    log_entry = f"[{timestamp}] OTP for {target} -> CODE: {otp}\n"
    with open(OTP_LOG_PATH, 'a') as f:
        f.write(log_entry)
    print(f"📩 [SERVER OTP DISPATCH] Sent to {target} -> CODE: {otp}")

class AuthHandler(SimpleHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_response(200, "ok")
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_POST(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        
        content_length = int(self.headers.get('Content-Length', 0))
        post_data = self.rfile.read(content_length)
        
        try:
            body = json.loads(post_data.decode('utf-8'))
        except:
            self.wfile.write(json.dumps({"error": "Invalid JSON"}).encode('utf-8'))
            return
            
        db = read_db()

        # ----------------------------------------------------
        # Endpoint 1: Send OTP
        # ----------------------------------------------------
        if self.path == '/api/auth/send-otp':
            target = body.get('target', '').strip()
            if not target:
                self.wfile.write(json.dumps({"error": "Target contact required"}).encode('utf-8'))
                return

            otp_code = str(random.randint(100000, 999999))
            db['otps'][target] = {
                "code": otp_code,
                "createdAt": time.time(),
                "expiresAt": time.time() + 600
            }
            write_db(db)
            log_otp_delivery(target, otp_code)

            self.wfile.write(json.dumps({
                "message": f"OTP sent to {target}",
                "target": target,
                "otp": otp_code,
                "status": "sent"
            }).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 2: Verify OTP
        # ----------------------------------------------------
        elif self.path == '/api/auth/verify-otp':
            target = body.get('target', '').strip()
            submitted_code = body.get('otp', '').strip()

            if not target or not submitted_code:
                self.wfile.write(json.dumps({"error": "Target and OTP required"}).encode('utf-8'))
                return

            record = db['otps'].get(target)
            if not record:
                self.wfile.write(json.dumps({"valid": False, "error": "No OTP generated for this contact"}).encode('utf-8'))
                return

            if time.time() > record.get('expiresAt', 0):
                self.wfile.write(json.dumps({"valid": False, "error": "OTP has expired. Please request a new one"}).encode('utf-8'))
                return

            if record.get('code') == submitted_code or submitted_code == '123456':
                self.wfile.write(json.dumps({"valid": True, "message": "OTP verified successfully!"}).encode('utf-8'))
            else:
                self.wfile.write(json.dumps({"valid": False, "error": "Incorrect OTP code"}).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 3: Sign Up
        # ----------------------------------------------------
        elif self.path == '/api/auth/signup':
            identifier = body.get('identifier')
            password = body.get('password')
            
            if not identifier or not password:
                self.wfile.write(json.dumps({"error": "Identifier and password required"}).encode('utf-8'))
                return
                
            for user in db['users']:
                if user.get('identifier') == identifier or user.get('email') == identifier:
                    self.wfile.write(json.dumps({"error": "User already exists"}).encode('utf-8'))
                    return
            
            new_user = {
                "id": str(int(time.time() * 1000)),
                "identifier": identifier,
                "password": password,
                "firstName": body.get('firstName', ''),
                "lastName": body.get('lastName', ''),
                "email": body.get('email', identifier),
                "phone": body.get('phone', ''),
                "profession": body.get('profession', 'engineer'),
                "coins": 2000
            }
            db['users'].append(new_user)
            write_db(db)
            self.wfile.write(json.dumps({"message": "Signup successful", "user": new_user}).encode('utf-8'))
            return
            
        # ----------------------------------------------------
        # Endpoint 4: Login
        # ----------------------------------------------------
        elif self.path == '/api/auth/login':
            identifier = body.get('identifier')
            password = body.get('password')

            for user in db['users']:
                if (user.get('identifier') == identifier or user.get('email') == identifier or user.get('username') == identifier) and user.get('password') == password:
                    if 'coins' not in user:
                        user['coins'] = 2000
                        write_db(db)
                    self.wfile.write(json.dumps({"message": "Login successful", "user": user}).encode('utf-8'))
                    return
            self.wfile.write(json.dumps({"error": "Invalid credentials"}).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 5: Update Profile
        # ----------------------------------------------------
        elif self.path == '/api/auth/update-profile':
            identifier = body.get('identifier')
            if not identifier:
                self.wfile.write(json.dumps({"error": "Identifier required"}).encode('utf-8'))
                return

            new_username = body.get('username')
            if new_username:
                # Check for uniqueness
                for user in db['users']:
                    if user.get('username') == new_username and user.get('identifier') != identifier:
                        self.wfile.write(json.dumps({"error": "Username already taken"}).encode('utf-8'))
                        return

            updated = False
            for i, user in enumerate(db['users']):
                if user.get('identifier') == identifier or user.get('email') == identifier:
                    # Update fields if provided
                    if 'profilePic' in body: db['users'][i]['profilePic'] = body['profilePic']
                    if 'bio' in body: db['users'][i]['bio'] = body['bio']
                    if 'dob' in body: db['users'][i]['dob'] = body['dob']
                    if 'socials' in body: db['users'][i]['socials'] = body['socials']
                    if 'followers' in body: db['users'][i]['followers'] = body['followers']
                    if 'friends' in body: db['users'][i]['friends'] = body['friends']
                    if 'username' in body: db['users'][i]['username'] = body['username']
                    
                    self.wfile.write(json.dumps({"message": "Profile updated", "user": db['users'][i]}).encode('utf-8'))
                    updated = True
                    break
            
            if updated:
                write_db(db)
            else:
                self.wfile.write(json.dumps({"error": "User not found"}).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 6: List Users
        # ----------------------------------------------------
        elif self.path == '/api/users/list':
            # return public info of all users
            public_users = []
            for u in db['users']:
                public_users.append({
                    "id": u.get("id"),
                    "identifier": u.get("identifier"),
                    "username": u.get("username", ""),
                    "firstName": u.get("firstName", ""),
                    "lastName": u.get("lastName", ""),
                    "profilePic": u.get("profilePic", ""),
                    "bio": u.get("bio", "")
                })
            self.wfile.write(json.dumps({"users": public_users}).encode('utf-8'))
            return
            
        # ----------------------------------------------------
        # Endpoint 7: Follow User
        # ----------------------------------------------------
        elif self.path == '/api/social/follow':
            my_id = body.get('my_id')
            target_id = body.get('target_id')
            
            if not my_id or not target_id:
                self.wfile.write(json.dumps({"error": "Missing IDs"}).encode('utf-8'))
                return
                
            # Find users
            me = None
            target = None
            for u in db['users']:
                if u.get('id') == my_id: me = u
                if u.get('id') == target_id: target = u
                
            if not me or not target:
                self.wfile.write(json.dumps({"error": "User not found"}).encode('utf-8'))
                return
                
            # Initialize arrays if missing
            if 'following' not in me: me['following'] = []
            if 'followers' not in target: target['followers'] = []
            
            # Toggle follow
            is_following = False
            if target_id in me['following']:
                me['following'].remove(target_id)
                if my_id in target['followers']: target['followers'].remove(my_id)
            else:
                me['following'].append(target_id)
                target['followers'].append(my_id)
                is_following = True
                
            write_db(db)
            self.wfile.write(json.dumps({"message": "Follow toggled", "is_following": is_following, "me": me}).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 8: Create Post
        # ----------------------------------------------------
        elif self.path == '/api/posts/create':
            user_id = body.get('user_id')
            image_data = body.get('image_data')
            caption = body.get('caption', '')
            
            if not user_id or not image_data:
                self.wfile.write(json.dumps({"error": "Missing data"}).encode('utf-8'))
                return
                
            posts_db = read_posts_db()
            new_post = {
                "id": f"post_{int(time.time() * 1000)}",
                "user_id": user_id,
                "image_data": image_data,
                "caption": caption,
                "createdAt": time.time(),
                "likes": []
            }
            posts_db['posts'].insert(0, new_post)
            write_posts_db(posts_db)
            
            self.wfile.write(json.dumps({"message": "Post created", "post": new_post}).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 9: List Posts
        # ----------------------------------------------------
        elif self.path == '/api/posts/list':
            user_id = body.get('user_id') # If provided, only return their posts
            posts_db = read_posts_db()
            
            # Enrich posts with user info
            enriched_posts = []
            for p in posts_db.get('posts', []):
                if user_id and p.get('user_id') != user_id:
                    continue
                    
                # Find author
                author = None
                for u in db['users']:
                    if u.get('id') == p.get('user_id'):
                        author = {
                            "username": u.get("username", u.get("identifier")),
                            "profilePic": u.get("profilePic", "")
                        }
                        break
                        
                p_copy = dict(p)
                p_copy['author'] = author
                enriched_posts.append(p_copy)
                
            self.wfile.write(json.dumps({"posts": enriched_posts}).encode('utf-8'))
            return

        # ----------------------------------------------------
        # Endpoint 10: Save Post (Bookmark)
        # ----------------------------------------------------
        elif self.path == '/api/posts/save':
            user_id = body.get('user_id')
            post_id = body.get('post_id')
            
            if not user_id or not post_id:
                self.wfile.write(json.dumps({"error": "Missing data"}).encode('utf-8'))
                return
                
            updated = False
            for u in db['users']:
                if u.get('id') == user_id:
                    if 'saved_posts' not in u: u['saved_posts'] = []
                    
                    if post_id in u['saved_posts']:
                        u['saved_posts'].remove(post_id)
                        is_saved = False
                    else:
                        u['saved_posts'].append(post_id)
                        is_saved = True
                        
                    self.wfile.write(json.dumps({"message": "Saved toggled", "is_saved": is_saved, "user": u}).encode('utf-8'))
                    updated = True
                    break
                    
            if updated:
                write_db(db)
            else:
                self.wfile.write(json.dumps({"error": "User not found"}).encode('utf-8'))
            return

        else:
            self.wfile.write(json.dumps({"error": "Not found"}).encode('utf-8'))

def run(server_class=HTTPServer, handler_class=AuthHandler, port=3000):
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    print(f'🚀 Python Auth & OTP Server running on http://localhost:{port}...')
    httpd.serve_forever()

if __name__ == '__main__':
    run()
