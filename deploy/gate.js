import crypto from 'crypto'
import qs from 'querystring'

// Only a salted, repeated hash of the password is stored here.
const SALT = '27bd62122cbe928e64dff7511707785f'
const HASH = 'dcdd21096531632a3337d23b5a7e07c83b3479e0d9d5325d7c21a8244697c7e7'
const ROUNDS = 5000

function digest(password) {
  let h = crypto.createHash('sha256').update(SALT + password).digest('hex')
  for (let i = 0; i < ROUNDS; i++) {
    h = crypto.createHash('sha256').update(h + SALT + password).digest('hex')
  }
  return h
}

function login(r) {
  if (r.method !== 'POST') {
    r.return(405)
    return
  }
  const password = String(qs.parse(r.requestText || '').password || '')
  if (password.length > 200 || digest(password) !== HASH) {
    r.return(303, '/enter?wrong=1')
    return
  }
  r.headersOut['Set-Cookie'] =
    'charles_session=' + r.variables.session_key + '; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax'
  r.return(303, '/')
}

export default { login }
