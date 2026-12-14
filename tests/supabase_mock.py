"""Faux Supabase pour les tests navigateur : reproduit les points d'accès utilisés par le jeu
(/auth/v1/signup, /auth/v1/token, /auth/v1/logout, /rest/v1/rpc/<fonction>) et exécute les vraies
fonctions SQL de supabase/online.sql dans la base locale (tests/pg_online_setup.sh), avec les rôles
anon / authenticated et auth.uid() comme sur Supabase."""
import json, subprocess, time, uuid
from urllib.parse import urlparse, parse_qs

PSQL = ['psql', '-h', '/tmp/pgo', '-p', '5498', '-U', 'postgres', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1']
HOST = 'https://jzksymrhldlrjbyplyli.supabase.co'
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Content-Type': 'application/json'}


def sql(q):
    r = subprocess.run(PSQL + ['-c', q], capture_output=True, text=True)
    return r.returncode, r.stdout.strip(), r.stderr.strip()


def lit(v):
    if v is None: return 'null'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, float)): return str(v)
    if isinstance(v, (list, dict)): v = json.dumps(v)
    return "'" + str(v).replace("'", "''") + "'"


class Mock:
    def __init__(self, key='sb_publishable_rE2UoemFAQi7OWTIWfSSNA_jgVC-EoY', ttl=3600):
        self.key, self.ttl = key, ttl
        self.users = {}      # e-mail -> [uid, mot de passe]
        self.tokens = {}     # jeton d'accès -> uid
        self.refresh = {}    # jeton de rafraîchissement -> uid
        self.calls = []      # (fonction, statut) pour les vérifications
        self.n = 0

    def session(self, uid, email):
        self.n += 1
        at, rt = f'at.{uid}.{self.n}', f'rt.{uid}.{self.n}'
        self.tokens[at] = uid; self.refresh[rt] = uid
        return {'access_token': at, 'token_type': 'bearer', 'expires_in': self.ttl, 'expires_at': int(time.time()) + self.ttl,
                'refresh_token': rt, 'user': {'id': uid, 'email': email}}

    def reply(self, route, status, body=None):
        route.fulfill(status=status, headers=CORS, body='' if body is None else json.dumps(body))

    def __call__(self, route, request):
        if request.method == 'OPTIONS': return self.reply(route, 204)
        u = urlparse(request.url); path = u.path
        if request.headers.get('apikey') != self.key: return self.reply(route, 401, {'message': 'Invalid API key'})
        try: body = json.loads(request.post_data or '{}')
        except Exception: body = {}
        auth = request.headers.get('authorization', '')
        if path == '/auth/v1/signup':
            email, pw = body.get('email', '').lower(), body.get('password', '')
            if email in self.users: return self.reply(route, 422, {'code': 422, 'error_code': 'user_already_exists', 'msg': 'User already registered'})
            if len(pw) < 6: return self.reply(route, 422, {'code': 422, 'error_code': 'weak_password', 'msg': 'Password should be at least 6 characters.'})
            uid = str(uuid.uuid4()); sql(f"insert into auth.users values ('{uid}')"); self.users[email] = [uid, pw]
            return self.reply(route, 200, self.session(uid, email))
        if path == '/auth/v1/token':
            gt = parse_qs(u.query).get('grant_type', [''])[0]
            if gt == 'password':
                email = body.get('email', '').lower(); rec = self.users.get(email)
                if not rec or rec[1] != body.get('password'): return self.reply(route, 400, {'code': 400, 'error_code': 'invalid_credentials', 'msg': 'Invalid login credentials'})
                return self.reply(route, 200, self.session(rec[0], email))
            if gt == 'refresh_token':
                uid = self.refresh.pop(body.get('refresh_token'), None)
                if not uid: return self.reply(route, 400, {'code': 400, 'error_code': 'refresh_token_not_found', 'msg': 'Invalid Refresh Token: Refresh Token Not Found'})
                email = next((e for e, r in self.users.items() if r[0] == uid), '')
                self.calls.append(('refresh', 200)); return self.reply(route, 200, self.session(uid, email))
            return self.reply(route, 400, {'msg': 'unsupported_grant_type'})
        if path == '/auth/v1/logout':
            self.tokens.pop(auth.replace('Bearer ', ''), None); return self.reply(route, 204)
        if path.startswith('/rest/v1/rpc/'):
            fn = path.rsplit('/', 1)[1]
            uid = None
            if auth.startswith('Bearer '):
                uid = self.tokens.get(auth[7:])
                if not uid: return self.reply(route, 401, {'code': 'PGRST301', 'message': 'JWT expired'})
            args = ', '.join(f'{k} => {lit(v)}' for k, v in body.items())
            role = 'authenticated' if uid else 'anon'
            rc, out, err = sql(f"set role {role}; set request.uid = '{uid or ''}'; select public.{fn}({args});")
            if rc:
                line = next((l for l in err.splitlines() if l.startswith('ERROR:')), err)
                msg = line.replace('ERROR:', '').strip()
                if 'permission denied' in msg:
                    self.calls.append((fn, 401)); return self.reply(route, 401, {'code': '42501', 'message': msg})
                self.calls.append((fn, 400)); return self.reply(route, 400, {'code': 'P0001', 'message': msg})
            self.calls.append((fn, 200))
            val = None if out == '' else True if out == 't' else False if out == 'f' else json.loads(out)
            return self.reply(route, 200 if val is not None else 204, val)
        return self.reply(route, 404, {'message': 'not found'})
